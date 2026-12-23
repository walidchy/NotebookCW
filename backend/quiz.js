const { createHash } = require("node:crypto");

const tidy = value => String(value ?? "").trim().toLowerCase().replace(/[.\s]+$/, "");
const withoutLetter = value => tidy(value).replace(/^\(?[a-z][).:]\s+/, "");
const clean = value => String(value ?? "").trim().replace(/^\(?[a-d][).:]\s+/i, "");

// The answer should repeat an option, but it can also arrive as "B" or "B) Paris".
function correctOption({ options, answer }) {
    const exact = options.findIndex(option => tidy(option) === tidy(answer));
    if (exact >= 0) return exact;
    const bare = options.findIndex(option => withoutLetter(option) === withoutLetter(answer));
    if (bare >= 0) return bare;
    const letter = /^\(?([a-z])[).:]?$/.exec(tidy(answer))?.[1];
    const index = letter ? letter.charCodeAt(0) - 97 : -1;
    return index < options.length ? index : -1;
}

// Models like to put the right answer first. A hash gives every quiz the same fair order each time.
const shuffle = (options, question) => [...options].sort((a, b) =>
    createHash("sha1").update(question + a).digest("hex").localeCompare(createHash("sha1").update(question + b).digest("hex")));

// Returns only the questions that can be marked: a real choice, and an answer among the options.
function readQuiz(reply, documents) {
    const list = Array.isArray(reply) ? reply : reply?.questions ?? reply?.quiz;
    if (!Array.isArray(list)) return [];
    const asked = new Set();
    return list.flatMap(item => {
        const question = String(item?.question ?? "").trim();
        const given = Array.isArray(item?.options) ? item.options : Object.values(item?.options ?? {});
        const right = given[correctOption({ options: given.map(String), answer: item?.answer })];
        const options = shuffle(new Set(given.map(clean).filter(Boolean)), question);
        const correct = right === undefined ? -1 : options.indexOf(clean(right));
        if (!question || asked.has(tidy(question)) || options.length < 2 || correct < 0) return [];
        asked.add(tidy(question));
        const { source, page } = item;
        const known = page >= 1 && page <= (documents[source - 1]?.pages.length ?? 0);
        return [{ question, options, correct, why: String(item.why ?? "").trim(), ...(known && { source, page }) }];
    });
}

module.exports = { readQuiz, correctOption };
