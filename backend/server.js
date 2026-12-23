const { randomUUID } = require("node:crypto");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const express = require("express");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const cors = require("cors");
const Groq = require("groq-sdk");
const { createNotebook, getNotebook } = require("./notebooks");
const { installHostedApp } = require("./hosted");

const app = express();
const port = Number(process.env.PORT) || 5000;
const serveApp = require.main === module && process.argv.includes("--serve-app");

app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
const host = serveApp ? installHostedApp(app) : "127.0.0.1";
if (!serveApp) app.use(cors({ origin: ["http://localhost:3000", "http://127.0.0.1:3000"] }));
app.use(express.json());

const maximumDocumentBytes = 10 * 1024 * 1024;
const maximumDocuments = 8;
const maxContextLength = 20000;
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maximumDocumentBytes, files: 1 }
});

const key = process.env.GROQ_API_KEY?.trim();
const groq = key ? new Groq({ apiKey: key }) : null;
const model = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";

function requireAI(req, res, next) {
    if (!groq) return res.status(503).json({
        error: "AI is unavailable. Set GROQ_API_KEY in backend/.env and restart the API."
    });
    next();
}

function cleanAIResponse(text) {
    return text.replace(/```json/g, "").replace(/```/g, "").trim();
}

// Helper to get combined context
function getCombinedContext(notebook) {
    return notebook.documents
        .map(d => `--- DOCUMENT: ${d.fileName} ---\n${d.text}`)
        .join("\n\n")
        .slice(0, maxContextLength);
}

function requireSources(req, res, next) {
    const notebook = getNotebook(req.get("X-Notebook-ID"));
    if (!notebook) {
        return res.status(410).json({ error: "This notebook has expired. Add a PDF to start again." });
    }
    req.notebook = notebook;
    next();
}

// Helper: safe Groq call with Retry Logic (Backoff)
async function callGroqWithRetry(messages, model, jsonMode = false, retries = 3) {
    for (let i = 0; i < retries; i++) {
        try {
            const options = {
                messages,
                model,
            };
            if (jsonMode) {
                options.response_format = { type: "json_object" };
            }

            const completion = await groq.chat.completions.create(options);
            return completion;

        } catch (error) {
            // Check for Rate Limit (429)
            if (error.status === 429) {
                console.warn(`[Groq] Rate limit hit. Retry ${i + 1}/${retries}...`);

                // Extract 'retry-after' header if available, default to exponential backoff
                const retryAfter = error.headers && error.headers['retry-after']
                    ? parseInt(error.headers['retry-after']) * 1000
                    : 2000 * Math.pow(2, i); // 2s, 4s, 8s

                await new Promise(resolve => setTimeout(resolve, retryAfter));
            } else {
                // If it's not a rate limit (e.g. 400 or 500), throw immediately
                throw error;
            }
        }
    }
    throw new Error(`Groq API failed after ${retries} retries.`);
}


// DIAGNOSTIC ENDPOINT
if (!serveApp) app.get("/health", (_req, res) => res.json({ ok: true, ai: Boolean(groq) }));

// What the browser may know about the sources. The full text stays on the server.
function listSources(notebook) {
    const documents = notebook?.documents ?? [];
    return {
        allFiles: documents.map(document => document.fileName),
        sources: documents.map(({ id, fileName, pages, text }) => ({
            id, fileName, pages, opening: text.replace(/\s+/g, " ").slice(0, 140)
        }))
    };
}

app.get("/sources", (req, res) => {
    res.json(listSources(getNotebook(req.get("X-Notebook-ID"))));
});

app.delete("/sources/:id", requireSources, (req, res) => {
    const { documents } = req.notebook;
    const index = documents.findIndex(document => document.id === req.params.id);
    if (index < 0) return res.status(404).json({ error: "This source is no longer in the notebook." });
    documents.splice(index, 1);
    res.json(listSources(req.notebook));
});

app.post("/upload", upload.single("pdf"), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "No PDF file uploaded" });
        }

        // Multer reads multipart names as Latin-1, which breaks accents and Arabic.
        const fileName = Buffer.from(req.file.originalname, "latin1").toString("utf8");
        if (!fileName.toLowerCase().endsWith(".pdf")) {
            return res.status(400).json({ error: "Choose a PDF file." });
        }

        const pdf = await pdfParse(Uint8Array.from(req.file.buffer));
        const extractedText = pdf.text.trim();
        if (!extractedText) {
            return res.status(422).json({ error: "This PDF has no extractable text. Try a text-based PDF." });
        }

        const notebook = getNotebook(req.get("X-Notebook-ID")) ?? createNotebook();
        if (!notebook) {
            return res.status(503).json({ error: "Too many active notebooks. Please try again later." });
        }
        if (notebook.documents.length >= maximumDocuments) {
            return res.status(422).json({ error: "A notebook can hold up to eight PDFs." });
        }
        notebook.documents.push({
            id: randomUUID(),
            fileName,
            pages: pdf.numpages,
            text: extractedText.slice(0, maxContextLength)
        });

        // Generate Suggestions: STATIC now, per requirements (Never call AI during PDF upload)
        const suggestions = [
            "Summarize this document",
            "What are the key findings?",
            "Explain the main topic"
        ];

        return res.json({
            success: true,
            notebookId: notebook.id,
            fileName,
            ...listSources(notebook),
            suggestions,
            message: "PDF Processed."
        });

    } catch (err) {
        console.error("PDF parsing failed:", err.name);
        res.status(422).json({ error: "This PDF could not be read. Check that it opens and is unlocked." });
    }
});

app.post("/chat", requireSources, requireAI, async (req, res) => {
    try {
        const { message } = req.body;
        const context = getCombinedContext(req.notebook);

        if (!context) {
            return res.status(400).json({ error: "No documents loaded. Please upload a PDF first." });
        }

        const systemInstruction = `You are NoteBookCW, an intelligent PDF document analysis assistant.
Rules:
1. Answer strictly based on the provided PDF documents.
2. Do not use external knowledge or invent answers.
3. Be concise, structured, and professional.
4. If the user uploads large PDFs, process them in smaller chunks to avoid hitting token limits.
5. If you hit a rate-limit error, pause and retry automatically up to 3 times. Use the 'retry-after' header if provided.`;

        const userPrompt = `
      DOCUMENTS CONTENT:
      """
      ${context}
      """

      USER QUESTION: ${message}
      
      Answer based ONLY on the documents provided.  If the answer is not in the documents, clearly state "Information not available in provided documents."
    `;

        const completion = await callGroqWithRetry([
            { role: "system", content: systemInstruction },
            { role: "user", content: userPrompt }
        ],
            model
        );

        const answer = completion.choices[0]?.message?.content || "";

        return res.json({ answer });

    } catch (err) {
        console.error("Groq request failed:", err.name);
        const statusCode = err.status || 500;
        res.status(statusCode).json({
            error: "AI processing failed."
        });
    }
});

app.post("/briefing", requireSources, requireAI, async (req, res) => {
    try {
        const context = getCombinedContext(req.notebook);
        if (!context) return res.status(400).json({ error: "No PDF loaded" });

        console.log(`[BRIEFING] Generating for context length: ${context.length} chars...`);

        const systemInstruction = `You are NoteBookCW, an intelligent PDF document analysis assistant.
Rules:
1. Answer strictly based on the provided PDF documents.
2. Do not use external knowledge or invent answers.
3. Be concise, structured, and professional.`;

        const userPrompt = `
      Create a "NotebookCW Briefing Doc" for these documents.
      Include:
      1. A flexible summary of the main argument across all files.
      2. Key Themes (bullet points).
      3. A Glossary of key terms (if applicable).
      Format the output in clean Markdown.

      Documents:
      """${context}"""
    `;

        const completion = await callGroqWithRetry([
            { role: "system", content: systemInstruction },
            { role: "user", content: userPrompt }
        ],
            model
        );

        const briefing = completion.choices[0]?.message?.content || "";
        return res.json({ briefing });

    } catch (err) {
        console.error("[BRIEFING ERROR]", err.name);
        res.status(500).json({
            error: "Could not generate a briefing. Try again."
        });
    }
});

app.post("/quiz", requireSources, requireAI, async (req, res) => {
    try {
        const { numQuestions = 10 } = req.body; // Default to 10
        const count = Number(numQuestions);
        if (!Number.isInteger(count) || count < 1 || count > 20) {
            return res.status(422).json({ error: "Enter a whole number between 1 and 20." });
        }

        const context = getCombinedContext(req.notebook);
        if (!context) return res.status(400).json({ error: "No PDF loaded" });

        console.log(`[QUIZ] Generating ${count} questions for context length: ${context.length} chars...`);

        const systemInstruction = `You are NoteBookCW. Generate a quiz in strict JSON format.`;

        const userPrompt = `
      Generate a Quiz (Multiple Choice / QCM) based on these documents.
      Create ${count} questions.
      Return the output strictly as a JSON array of objects.
      Format:
      [
        {
          "question": "Question text here?",
          "options": ["A", "B", "C", "D"],
          "answer": "The correct answer text (must match one option exactly)"
        }
      ]

      Documents:
      """${context}"""
    `;

        const completion = await callGroqWithRetry([
            { role: "system", content: systemInstruction },
            { role: "user", content: userPrompt }
        ],
            model,
            true // JSON mode
        );

        const text = completion.choices[0]?.message?.content || "";
        let quiz = [];
        try {
            const parsed = JSON.parse(cleanAIResponse(text));
            // Handle potential { "quiz": [...] } wrapper from AI
            if (Array.isArray(parsed)) {
                quiz = parsed;
            } else if (parsed.quiz && Array.isArray(parsed.quiz)) {
                quiz = parsed.quiz;
            } else if (parsed.questions && Array.isArray(parsed.questions)) {
                quiz = parsed.questions;
            } else {
                // fallback if it's just a single object or something else
                console.error("Unexpected JSON structure for quiz.");
            }
        } catch (e) {
            console.error("Failed to parse quiz JSON:", e.name);
            return res.status(500).json({ error: "The AI service returned an invalid quiz. Try again." });
        }

        return res.json({ quiz });

    } catch (err) {
        console.error("[QUIZ ERROR]", err.name);
        res.status(500).json({
            error: "Could not generate a quiz. Try again."
        });
    }
});

// Image Generation Endpoint
app.post("/generate-image", async (req, res) => {
    try {
        const { prompt } = req.body;
        if (!prompt) {
            return res.status(400).json({ error: "Prompt is required" });
        }

        const response = await fetch("https://subnp.com/api/free/generate", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
                // Authorization header removed as it may conflict with the free endpoint
            },
            body: JSON.stringify({
                prompt,
                model: "magic"
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Subnp API error (${response.status}): ${errorText || response.statusText}`);
        }

        // Subnp API returns a stream (SSE)
        const decoder = new TextDecoder();
        let imageUrl = null;
        let errorMessage = null;
        let buffer = "";

        // Using for-await-of for cleaner stream processing in Node.js
        for await (const value of response.body) {
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");

            // Keep the last partial line in the buffer
            buffer = lines.pop();

            for (const line of lines) {
                const trimmedLine = line.trim();
                if (trimmedLine.startsWith("data: ")) {
                    try {
                        const data = JSON.parse(trimmedLine.slice(6));
                        console.log(`[IMAGE GEN CHUNK] status: ${data.status}`);

                        if (data.status === "complete" && data.imageUrl) {
                            imageUrl = data.imageUrl;
                        } else if (data.status === "error") {
                            errorMessage = data.message || data.error || "Subnp service error";
                        }
                    } catch (e) {
                        console.warn("[IMAGE GEN] JSON parse error on chunk", e.name);
                    }
                }
            }
            if (imageUrl || errorMessage) break;
        }

        if (imageUrl) {
            return res.json({ imageUrl });
        } else {
            throw new Error(errorMessage || "Failed to generate image URL from stream.");
        }

    } catch (err) {
        console.error("[IMAGE GEN ERROR]", err.name);
        res.status(500).json({
            error: "Could not generate an image. Try again."
        });
    }
});

app.use((error, _req, res, next) => {
    if (!(error instanceof multer.MulterError)) return next(error);
    if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "Choose a PDF smaller than 10 MB." });
    }
    return res.status(400).json({ error: "Upload one PDF at a time." });
});

if (require.main === module) {
    app.listen(port, host, () => {
        console.log("NotebookCW server listening on port " + port);
    });
}

module.exports = app;
