const assert = require("node:assert/strict");
const { once } = require("node:events");
const http = require("node:http");
const { after, before, test } = require("node:test");
const { textPdf } = require("./helpers");

let api, app, notebook;
const asked = [];
const replies = [];
const listen = async server => {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    return "http://127.0.0.1:" + server.address().port;
};

// A stand-in for Groq. It records each request and sends back the next prepared reply.
const groq = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    asked.push(JSON.parse(body));
    const { status = 200, content } = replies.shift();
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(status === 200 ? { choices: [{ message: { content } }] } : { error: { message: "no" } }));
});

const post = (path, body) => fetch(api + path, {
    method: "POST", headers: { "Content-Type": "application/json", "X-Notebook-ID": notebook }, body: JSON.stringify(body ?? {})
});

before(async () => {
    process.env.GROQ_API_KEY = "test-key";
    process.env.GROQ_MODEL = "";
    process.env.GROQ_BASE_URL = await listen(groq);
    app = http.createServer(require("../server"));
    api = await listen(app);
    for (const [name, ...pages] of [
        ["orbits.pdf", "A satellite at 500 km circles Earth in 95 minutes", "A pass lasts up to twelve minutes"],
        ["station.pdf", "Point the antenna before the pass begins"]
    ]) {
        const form = new FormData();
        form.append("pdf", textPdf(...pages), name);
        const response = await fetch(api + "/upload", { method: "POST", body: form, headers: notebook ? { "X-Notebook-ID": notebook } : {} });
        notebook = (await response.json()).notebookId;
    }
});
after(() => { app.close(); groq.close(); });

test("a question sends numbered pages to a current model and returns only citations that exist", async () => {
    replies.push({ content: "A pass is short 【1:2】. It starts late [2:1, 7:1]. Nobody knows [1:9]." });
    const body = await (await post("/chat", { message: "How long is a pass?", history: [{ question: "Hi?", answer: "Hello." }] })).json();
    assert.equal(body.answer, "A pass is short [1:2]. It starts late [2:1]. Nobody knows.");
    assert.deepEqual(body.sources.map(source => source.fileName), ["orbits.pdf", "station.pdf"]);
    assert.deepEqual(body.read, { pages: 3, of: 3 });

    const { model, messages, reasoning_effort: effort } = asked.at(-1);
    assert.equal(model, "openai/gpt-oss-20b");
    assert.equal(effort, "low");
    assert.match(messages[1].content, /<source number="1" file="orbits.pdf">\n<page number="1">/);
    assert.match(messages[1].content, /<page number="2">\nA pass lasts up to twelve minutes/);
    assert.match(messages[1].content, /Question: Hi\?\nAnswer: Hello\.[\s\S]*Question: How long is a pass\?$/);
});

test("a briefing follows its schema and drops empty entries", async () => {
    replies.push({ content: JSON.stringify({
        title: "Satellite passes", summary: "Passes are short [1:2].",
        points: [{ title: "Timing", text: "Twelve minutes at most [1:2] [4:4]." }, { title: "", text: "Lost" }],
        terms: [{ term: "Pass", meaning: "The time above the horizon [1:2]." }]
    }) });
    const { briefing } = await (await post("/briefing")).json();
    assert.deepEqual(briefing.points, [{ title: "Timing", text: "Twelve minutes at most [1:2]." }]);
    assert.equal(briefing.terms.length, 1);
    const format = asked.at(-1).response_format;
    assert.equal(format.type, "json_schema");
    assert.equal(format.json_schema.strict, true);
    assert.deepEqual(format.json_schema.schema.required, ["title", "summary", "points", "terms"]);
});

test("a quiz keeps only questions that can be marked and points to their page", async () => {
    const options = ["95 minutes", "12 minutes", "24 hours", "3 days"];
    replies.push({ content: JSON.stringify({ questions: [
        { question: "How long is one orbit?", options, answer: "95 minutes", why: "It is given for 500 km.", source: 1, page: 1 },
        { question: "How long is one orbit?", options, answer: "95 minutes", why: "", source: 1, page: 1 },
        { question: "Which is unknown?", options, answer: "7 weeks", why: "", source: 1, page: 1 },
        { question: "How long is a pass?", options: ["A) 95 minutes", "B) 12 minutes"], answer: "B", why: "", source: 9, page: 1 }
    ] }) });
    const { quiz } = await (await post("/quiz", { numQuestions: 5 })).json();
    assert.equal(quiz.length, 2);
    assert.equal(quiz[0].options[quiz[0].correct], "95 minutes");
    assert.deepEqual([...quiz[0].options].sort(), [...options].sort());
    assert.deepEqual([quiz[0].source, quiz[0].page], [1, 1]);
    assert.equal(quiz[1].options[quiz[1].correct], "12 minutes");
    assert.equal(quiz[1].source, undefined);
    assert.equal((await post("/quiz", { numQuestions: 40 })).status, 422);
});

test("problems at the AI service are explained", async () => {
    replies.push({ status: 404 });
    const missing = await post("/chat", { message: "Anything?" });
    assert.equal(missing.status, 502);
    assert.match((await missing.json()).error, /does not offer openai\/gpt-oss-20b.*GROQ_MODEL/);
    replies.push({ status: 401 });
    assert.match((await (await post("/briefing")).json()).error, /GROQ_API_KEY/);
    replies.push({ content: "not json" });
    assert.match((await (await post("/quiz")).json()).error, /unreadable/);
});

test("one source can be opened page by page, but only from its own notebook", async () => {
    const { sources } = await (await fetch(api + "/sources", { headers: { "X-Notebook-ID": notebook } })).json();
    assert.equal(sources[0].pages, 2);
    const open = id => fetch(api + "/sources/" + sources[0].id, { headers: { "X-Notebook-ID": id } });
    assert.deepEqual((await (await open(notebook)).json()).pages, ["A satellite at 500 km circles Earth in 95 minutes", "A pass lasts up to twelve minutes"]);
    assert.equal((await open("someone-else")).status, 410);
});
