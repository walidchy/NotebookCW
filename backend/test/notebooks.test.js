const assert = require("node:assert/strict");
const { once } = require("node:events");
const { test } = require("node:test");

process.env.GROQ_API_KEY = "";
const app = require("../server");

function textPdf(text) {
    const stream = "BT /F1 12 Tf 72 650 Td (" + text + ") Tj ET";
    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = ["0000000000 65535 f \n"];
    objects.forEach((object, index) => {
        offsets.push(String(Buffer.byteLength(pdf)).padStart(10, "0") + " 00000 n \n");
        pdf += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
    });
    const startxref = Buffer.byteLength(pdf);
    pdf += "xref\n0 " + offsets.length + "\n" + offsets.join("");
    pdf += "trailer\n<< /Root 1 0 R /Size " + offsets.length + " >>\nstartxref\n" + startxref + "\n%%EOF\n";
    return new Blob([pdf], { type: "application/pdf" });
}

test("uploaded sources belong to the notebook that received them", async (context) => {
    const server = app.listen(0, "127.0.0.1");
    context.after(() => new Promise(resolve => server.close(resolve)));
    await once(server, "listening");
    const origin = "http://127.0.0.1:" + server.address().port;
    const headers = id => id ? { "X-Notebook-ID": id } : {};

    async function upload(filename, text, id) {
        const form = new FormData();
        form.append("pdf", textPdf(text), filename);
        const response = await fetch(origin + "/upload", { method: "POST", body: form, headers: headers(id) });
        const body = await response.json();
        assert.equal(response.status, 200, body.error);
        return body;
    }

    const first = await upload("first.pdf", "First notebook");
    const second = await upload("second.pdf", "Second notebook");
    assert.ok(first.notebookId);
    assert.ok(second.notebookId);
    assert.notEqual(first.notebookId, second.notebookId);
    assert.deepEqual(first.allFiles, ["first.pdf"]);
    assert.deepEqual(second.allFiles, ["second.pdf"]);

    const updated = await upload("extra.pdf", "More context", first.notebookId);
    assert.equal(updated.notebookId, first.notebookId);
    assert.deepEqual(updated.allFiles, ["first.pdf", "extra.pdf"]);

    for (const [id, files] of [
        [first.notebookId, ["first.pdf", "extra.pdf"]],
        [second.notebookId, ["second.pdf"]],
        ["unknown", []],
        [undefined, []],
    ]) {
        const response = await fetch(origin + "/sources", { headers: headers(id) });
        assert.equal(response.headers.get("Cache-Control"), "no-store");
        const body = await response.json();
        assert.deepEqual(body.allFiles, files);
        assert.deepEqual(body.sources.map(source => source.fileName), files);
    }

    const unavailable = await fetch(origin + "/briefing", { method: "POST", headers: headers(first.notebookId) });
    assert.equal(unavailable.status, 503);
    assert.match((await unavailable.json()).error, /GROQ_API_KEY/);

    const expired = await fetch(origin + "/briefing", { method: "POST", headers: headers("unknown") });
    assert.equal(expired.status, 410);
});

test("a source keeps its name, shows its opening lines and can be removed", async (context) => {
    const server = app.listen(0, "127.0.0.1");
    context.after(() => new Promise(resolve => server.close(resolve)));
    await once(server, "listening");
    const origin = "http://127.0.0.1:" + server.address().port;

    async function upload(filename, text, id) {
        const form = new FormData();
        form.append("pdf", textPdf(text), filename);
        const response = await fetch(origin + "/upload", {
            method: "POST", body: form, headers: id ? { "X-Notebook-ID": id } : {}
        });
        return response.json();
    }

    const { notebookId } = await upload("Résumé.pdf", "Orbits take ninety minutes");
    const { sources } = await upload("درس.pdf", "A second lesson", notebookId);
    assert.deepEqual(sources.map(source => source.fileName), ["Résumé.pdf", "درس.pdf"]);
    assert.equal(sources[0].pages, 1);
    assert.equal(sources[0].opening, "Orbits take ninety minutes");

    const remove = (source, id) => fetch(origin + "/sources/" + source, {
        method: "DELETE", headers: { "X-Notebook-ID": id }
    });
    const other = await upload("other.pdf", "Another notebook");
    assert.equal((await remove(sources[0].id, other.notebookId)).status, 404);
    assert.equal((await remove(sources[0].id, "unknown")).status, 410);

    const left = await (await remove(sources[0].id, notebookId)).json();
    assert.deepEqual(left.allFiles, ["درس.pdf"]);
});
