const Groq = require("groq-sdk");

const key = process.env.GROQ_API_KEY?.trim();
const model = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";
// The client waits and tries again after a rate limit or a dropped connection.
const client = key ? new Groq({ apiKey: key, maxRetries: 3, timeout: 60_000 }) : null;
const reasons = model.startsWith("openai/gpt-oss");

const explain = {
    401: "Groq refused the key. Check GROQ_API_KEY in backend/.env.",
    404: `Groq does not offer ${model}. Set GROQ_MODEL in backend/.env to a current model.`,
    413: "These sources are too long for the model. Remove one and try again.",
    429: "The Groq limit for this key is reached. Wait a minute and try again."
};

class AIError extends Error {
    constructor(message, status = 502) {
        super(message);
        this.status = status;
    }
}

async function complete(system, user, format) {
    try {
        const completion = await client.chat.completions.create({
            model,
            messages: [{ role: "system", content: system }, { role: "user", content: user }],
            temperature: 0.2,
            ...(reasons && { reasoning_effort: "low", include_reasoning: false }),
            ...(format && { response_format: format })
        });
        const text = completion.choices[0]?.message?.content?.trim();
        if (!text) throw new AIError("The model sent an empty reply. Try again.");
        return text;
    } catch (error) {
        if (error instanceof AIError) throw error;
        console.error("Groq request failed:", error.status ?? error.name);
        throw new AIError(explain[error.status] ?? "The AI service did not answer. Try again.", error.status === 429 ? 429 : 502);
    }
}

const ask = (system, user) => complete(system, user);

// GPT-OSS follows a schema exactly. Other models get the schema as text and answer in JSON.
async function askFor(name, schema, system, user) {
    const reply = reasons
        ? await complete(system, user, { type: "json_schema", json_schema: { name, strict: true, schema } })
        : await complete(`${system}\n\nReply with JSON that follows this schema:\n${JSON.stringify(schema)}`, user, { type: "json_object" });
    try {
        return JSON.parse(reply.replace(/^```(?:json)?|```$/g, ""));
    } catch {
        throw new AIError("The model sent an unreadable reply. Try again.");
    }
}

module.exports = { ask, askFor, available: Boolean(client), model };
