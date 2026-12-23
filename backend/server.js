const { randomUUID } = require("node:crypto");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
const express = require("express");
const multer = require("multer");
const cors = require("cors");
const ai = require("./ai");
const prompts = require("./prompts");
const { choosePages, describePages } = require("./context");
const { tidyCitations } = require("./citations");
const { readQuiz } = require("./quiz");
const { readPages } = require("./pdf");
const { makePicture } = require("./pictures");
const { createNotebook, getNotebook } = require("./notebooks");
const { answerNotFound, installHostedApp } = require("./hosted");

const app = express();
const port = Number(process.env.PORT) || 5000;
const serveApp = require.main === module && process.argv.includes("--serve-app");
const maximumDocuments = 8;

app.disable("x-powered-by");
app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
const host = serveApp ? installHostedApp(app) : "127.0.0.1";
if (!serveApp) app.use(cors({ origin: ["http://localhost:3000", "http://127.0.0.1:3000"] }));
app.use(express.json());

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });

const fail = (res, status, error) => res.status(status).json({ error });

function requireNotebook(req, res, next) {
    req.notebook = getNotebook(req.get("X-Notebook-ID"));
    if (!req.notebook) return fail(res, 410, "This notebook has expired. Add a PDF to start again.");
    next();
}

function requireAI(_req, res, next) {
    if (!ai.available) return fail(res, 503, "AI is unavailable. Set GROQ_API_KEY in backend/.env and restart the API.");
    next();
}

function requireSources(req, res, next) {
    if (!req.notebook.documents.length) return fail(res, 400, "Add a PDF to this notebook first.");
    next();
}

const studying = [requireNotebook, requireAI, requireSources];

// What the browser may know about a notebook. The full text is sent for one source at a time.
function listSources(notebook) {
    return {
        sources: (notebook?.documents ?? []).map(({ id, fileName, pages }) => ({
            id, fileName, pages: pages.length,
            opening: (pages.find(Boolean) ?? "").replace(/\s+/g, " ").slice(0, 140)
        }))
    };
}

// Which sources the numbers in a reply stand for, and how much of them the model read.
const describeReading = ({ documents }, pages) => ({
    sources: documents.map(({ id, fileName }) => ({ id, fileName })),
    read: { pages: pages.length, of: documents.reduce((sum, document) => sum + document.pages.length, 0) }
});

if (!serveApp) app.get("/health", (_req, res) => res.json({ ok: true, ai: ai.available, model: ai.model }));

app.get("/sources", (req, res) => {
    res.json(listSources(getNotebook(req.get("X-Notebook-ID"))));
});

app.get("/sources/:id", requireNotebook, (req, res) => {
    const document = req.notebook.documents.find(({ id }) => id === req.params.id);
    if (!document) return fail(res, 404, "This source is no longer in the notebook.");
    res.json({ id: document.id, fileName: document.fileName, pages: document.pages });
});

app.delete("/sources/:id", requireNotebook, (req, res) => {
    const { documents } = req.notebook;
    const index = documents.findIndex(({ id }) => id === req.params.id);
    if (index < 0) return fail(res, 404, "This source is no longer in the notebook.");
    documents.splice(index, 1);
    res.json(listSources(req.notebook));
});

app.post("/upload", upload.single("pdf"), async (req, res) => {
    if (!req.file) return fail(res, 400, "Choose a PDF file.");
    // Multer reads multipart names as Latin-1, which breaks accents and Arabic.
    const fileName = Buffer.from(req.file.originalname, "latin1").toString("utf8");
    if (!fileName.toLowerCase().endsWith(".pdf")) return fail(res, 400, "Choose a PDF file.");

    let pages;
    try {
        pages = await readPages(req.file.buffer);
    } catch (error) {
        console.error("PDF reading failed:", error.name, error.message);
        return fail(res, 422, "This PDF could not be read. Check that it opens and is unlocked.");
    }
    if (!pages.some(Boolean)) return fail(res, 422, "This PDF has no text to read. Scanned pages need text recognition first.");

    const notebook = getNotebook(req.get("X-Notebook-ID")) ?? createNotebook();
    if (!notebook) return fail(res, 503, "Too many notebooks are open. Please try again later.");
    if (notebook.documents.length >= maximumDocuments) return fail(res, 422, "A notebook can hold up to eight PDFs.");

    const id = randomUUID();
    notebook.documents.push({ id, fileName, pages });
    res.json({ notebookId: notebook.id, added: id, ...listSources(notebook) });
});

app.post("/chat", studying, async (req, res) => {
    const question = String(req.body?.message ?? "").trim().slice(0, 2_000);
    if (!question) return fail(res, 422, "Write a question first.");
    // The last turns let "explain that again" make sense.
    const history = (Array.isArray(req.body.history) ? req.body.history : []).slice(-3).map(turn => ({
        question: String(turn?.question ?? "").slice(0, 500), answer: String(turn?.answer ?? "").slice(0, 1_500)
    }));

    const { documents } = req.notebook;
    const pages = choosePages(documents, [question, history.at(-1)?.question].join(" "));
    const answer = await ai.ask(prompts.chat.system, prompts.chat.user(describePages(documents, pages), question, history));
    res.json({ answer: tidyCitations(answer, documents), ...describeReading(req.notebook, pages) });
});

app.post("/briefing", studying, async (req, res) => {
    const { documents } = req.notebook;
    const pages = choosePages(documents);
    const reply = await ai.askFor("briefing", prompts.briefing.schema, prompts.briefing.system, prompts.briefing.user(describePages(documents, pages)));
    const tidy = value => tidyCitations(value, documents);
    const entries = (list, ...keys) => (Array.isArray(list) ? list : [])
        .map(entry => Object.fromEntries(keys.map(key => [key, tidy(entry?.[key])])))
        .filter(entry => keys.every(key => entry[key]));
    const briefing = {
        title: tidy(reply?.title), summary: tidy(reply?.summary),
        points: entries(reply?.points, "title", "text"), terms: entries(reply?.terms, "term", "meaning")
    };
    if (!briefing.summary || !briefing.points.length) return fail(res, 502, "The model sent an incomplete briefing. Try again.");
    res.json({ briefing, ...describeReading(req.notebook, pages) });
});

app.post("/quiz", studying, async (req, res) => {
    const count = Number(req.body?.numQuestions ?? 10);
    if (!Number.isInteger(count) || count < 1 || count > 20) return fail(res, 422, "Enter a whole number between 1 and 20.");

    const { documents } = req.notebook;
    const pages = choosePages(documents);
    const reply = await ai.askFor("quiz", prompts.quiz.schema, prompts.quiz.system, prompts.quiz.user(describePages(documents, pages), count));
    const quiz = readQuiz(reply, documents).slice(0, count);
    if (!quiz.length) return fail(res, 502, "The model sent no question that can be marked. Try again.");
    res.json({ quiz, ...describeReading(req.notebook, pages) });
});

app.post("/generate-image", async (req, res) => {
    const prompt = String(req.body?.prompt ?? "").trim().slice(0, 1_000);
    if (!prompt) return fail(res, 422, "Describe the picture first.");
    try {
        res.json({ imageUrl: await makePicture(prompt) });
    } catch (error) {
        console.error("Picture request failed:", error.message);
        fail(res, 502, "The picture service did not answer. Try again.");
    }
});

answerNotFound(app);

app.use((error, _req, res, _next) => {
    if (error.code === "LIMIT_FILE_SIZE") return fail(res, 413, "Choose a PDF smaller than 10 MB.");
    if (error instanceof multer.MulterError) return fail(res, 400, "Upload one PDF at a time.");
    if (error.status >= 400 && error.status < 600) return fail(res, error.status, error.status < 500 && error.type ? "This request could not be read." : error.message);
    console.error("Request failed:", error.name);
    fail(res, 500, "Something went wrong. Try again.");
});

if (require.main === module) {
    app.listen(port, host, () => console.log(`NotebookCW API on port ${port}`));
}

module.exports = app;
