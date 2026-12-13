const { createHash, timingSafeEqual } = require("node:crypto");
const { existsSync } = require("node:fs");
const path = require("node:path");
const express = require("express");

function hash(value) {
    return createHash("sha256").update(value).digest();
}

function installHostedApp(app, buildDirectory = path.resolve(__dirname, "../frontend/build")) {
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
    app.use(express.static(buildDirectory, {
        setHeaders: res => res.setHeader("Cache-Control", "private, no-cache"),
    }));
    if (localHttp) return origin.hostname === "[::1]" ? "::1" : "127.0.0.1";
}

module.exports = { installHostedApp };
