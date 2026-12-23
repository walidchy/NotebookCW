const endpoint = process.env.PICTURE_API_URL?.trim() || "https://subnp.com/api/free/generate";

// Subnp streams server-sent events. The last one carries the address of the picture.
async function makePicture(prompt) {
    const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, model: "magic" }),
        signal: AbortSignal.timeout(120_000)
    });
    if (!response.ok) throw new Error(`Picture service answered ${response.status}`);

    const decoder = new TextDecoder();
    let buffer = "";
    for await (const chunk of response.body) {
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();
        for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            let event;
            try { event = JSON.parse(line.slice(5)); } catch { continue; }
            if (event.status === "complete" && /^https?:\/\//.test(event.imageUrl)) return event.imageUrl;
            if (event.status === "error") throw new Error("Picture service reported an error");
        }
    }
    throw new Error("Picture service sent no picture");
}

module.exports = { makePicture };
