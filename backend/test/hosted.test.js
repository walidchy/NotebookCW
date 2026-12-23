const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { once } = require("node:events");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const express = require("express");
const { answerNotFound, installHostedApp } = require("../hosted");

test("the built UI and API require credentials and same-origin writes", async context => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "notebook-build-"));
    const index = path.join(directory, "index.html");
    context.after(async () => {
        await fs.rm(directory, { recursive: true });
    });
    await fs.writeFile(index, "<h1>Notebook fixture</h1>");
    await fs.writeFile(path.join(directory, "404.html"), "<h1>Not in the notebook</h1>");
    await fs.mkdir(path.join(directory, "assets"));
    await fs.writeFile(path.join(directory, "assets", "app-1a2b.js"), "");
    const password = randomBytes(24).toString("hex");
    const configuredOrigin = "https://notebook.example.test";
    process.env.NOTEBOOK_ORIGIN = configuredOrigin;
    process.env.NOTEBOOK_ACCESS_PASSWORD = password;

    const app = express();
    installHostedApp(app, directory);
    app.post("/upload", (_req, res) => res.sendStatus(204));
    answerNotFound(app, directory);
    const server = app.listen(0, "127.0.0.1");
    context.after(() => new Promise(resolve => server.close(resolve)));
    await once(server, "listening");
    const url = "http://127.0.0.1:" + server.address().port;
    const Authorization = "Basic " + Buffer.from("notebook:" + password).toString("base64");

    const denied = await fetch(url);
    assert.equal(denied.status, 401);
    assert.match(denied.headers.get("WWW-Authenticate"), /^Basic /);
    assert.equal((await fetch(url + "/upload", { method: "POST" })).status, 401);
    assert.equal((await fetch(url + "/health")).status, 200);
    const page = await fetch(url, { headers: { Authorization } });
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Notebook fixture/);
    assert.equal(page.headers.get("Cache-Control"), "private, no-cache");
    assert.match((await fetch(url + "/assets/app-1a2b.js", { headers: { Authorization } })).headers.get("Cache-Control"), /immutable/);

    const missing = await fetch(url + "/old-page", { headers: { Authorization, Accept: "text/html,*/*" } });
    assert.equal(missing.status, 404);
    assert.match(await missing.text(), /Not in the notebook/);
    assert.deepEqual(await (await fetch(url + "/old-page", { headers: { Authorization, Accept: "application/json" } })).json(), { error: "There is nothing at this address." });

    for (const Origin of [undefined, "https://other.example.test", configuredOrigin]) {
        const headers = Origin ? { Authorization, Origin } : { Authorization };
        const response = await fetch(url + "/upload", { method: "POST", headers });
        assert.equal(response.status, Origin === configuredOrigin ? 204 : 403);
    }
});
