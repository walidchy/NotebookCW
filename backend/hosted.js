const { createHash, timingSafeEqual } = require("node:crypto");
const { existsSync } = require("node:fs");
const path = require("node:path");
const express = require("express");

const defaultBuild = path.resolve(__dirname, "../frontend/dist");

function hash(value) {
    return createHash("sha256").update(value).digest();
}

function installHostedApp(app, buildDirectory = defaultBuild) {
    const password = process.env.NOTEBOOK_ACCESS_PASSWORD;
    const configuredOrigin = process.env.NOTEBOOK_ORIGIN ?? "";
    let origin;
    try {
        origin = new URL(configuredOrigin);
    } catch {
        throw new Error("Set NOTEBOOK_ORIGIN to the HTTPS address serving NotebookCW.");
    }
    const localHttp = origin.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
    if ((origin.protocol !== "https:" && !localHttp) || ![origin.origin, origin.origin + "/"].includes(configuredOrigin)) {
        throw new Error("Use an HTTPS origin without a path, or a loopback HTTP origin for local checks.");
    }
    if (!password?.trim()) throw new Error("Set NOTEBOOK_ACCESS_PASSWORD before serving the built app.");
    if (!existsSync(path.join(buildDirectory, "index.html"))) {
        throw new Error("Build the NotebookCW frontend with npm run build before starting.");
    }

    const expected = hash("notebook:" + password);
    app.get("/health", (_req, res) => res.json({ status: "ok" }));
    app.use((req, res, next) => {
        const credentials = req.get("Authorization")?.match(/^Basic ([A-Za-z0-9+/]+=*)$/i);
        if (!credentials || !timingSafeEqual(hash(Buffer.from(credentials[1], "base64")), expected)) {
            res.set("WWW-Authenticate", 'Basic realm="NotebookCW", charset="UTF-8"');
            return res.status(401).json({ error: "Sign in to NotebookCW." });
        }
        if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("Origin") !== origin.origin) {
            return res.status(403).json({ error: "Send this request from NotebookCW." });
        }
        next();
    });
    // Vite puts a hash in the name of every file under assets, so a browser can keep them.
    const assets = path.join(buildDirectory, "assets") + path.sep;
    app.use(express.static(buildDirectory, {
        setHeaders: (res, file) => res.setHeader("Cache-Control", file.startsWith(assets) ? "private, max-age=31536000, immutable" : "private, no-cache"),
    }));
    if (localHttp) return origin.hostname === "[::1]" ? "::1" : "127.0.0.1";
}

// Comes after all routes. A browser gets the page, everything else gets JSON.
function answerNotFound(app, buildDirectory = defaultBuild) {
    const page = path.join(buildDirectory, "404.html");
    app.use((req, res) => {
        res.status(404);
        if (req.accepts(["json", "html"]) === "html" && existsSync(page)) return res.sendFile(page);
        res.json({ error: "There is nothing at this address." });
    });
}

module.exports = { installHostedApp, answerNotFound };
