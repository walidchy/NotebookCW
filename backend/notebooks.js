const { randomBytes } = require("node:crypto");

const notebooks = new Map();
const idleTimeout = 60 * 60 * 1000;
const maximumNotebooks = 64;

function pruneExpired() {
    const now = Date.now();
    for (const [id, notebook] of notebooks) {
        if (notebook.expiresAt <= now) notebooks.delete(id);
    }
}

setInterval(pruneExpired, 60_000).unref();

function getNotebook(id) {
    const notebook = notebooks.get(id);
    if (!notebook) return undefined;

    if (notebook.expiresAt <= Date.now()) {
        notebooks.delete(id);
        return undefined;
    }

    notebook.expiresAt = Date.now() + idleTimeout;
    return notebook;
}

function createNotebook() {
    pruneExpired();
    if (notebooks.size >= maximumNotebooks) return undefined;

    const id = randomBytes(32).toString("base64url");
    const notebook = { id, documents: [], expiresAt: Date.now() + idleTimeout };
    notebooks.set(id, notebook);
    return notebook;
}

module.exports = { createNotebook, getNotebook };
