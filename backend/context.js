// Chooses which pages a model gets to read when a notebook is longer than its budget.
const budget = 24_000;

const wordsIn = text => text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) ?? [];

const listPages = documents => documents.flatMap((document, index) =>
    document.pages.map((text, page) => ({ source: index + 1, page: page + 1, text })).filter(({ text }) => text));

const inOrder = pages => [...pages].sort((a, b) => a.source - b.source || a.page - b.page);
const lengthOf = pages => pages.reduce((sum, { text }) => sum + text.length, 0);

// BM25: a page ranks higher when it repeats the rarer words of the question.
function rankPages(pages, question) {
    const asked = [...new Set(wordsIn(question))].filter(word => word.length > 2);
    const counted = pages.map(page => {
        const words = wordsIn(page.text);
        const counts = new Map();
        for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
        return { page, counts, length: words.length };
    });
    const average = counted.reduce((sum, { length }) => sum + length, 0) / (counted.length || 1) || 1;
    const weights = new Map(asked.map(word => {
        const holding = counted.filter(({ counts }) => counts.has(word)).length;
        return [word, Math.log(1 + (counted.length - holding + 0.5) / (holding + 0.5))];
    }));
    return counted
        .map(({ page, counts, length }) => ({
            page,
            score: asked.reduce((sum, word) => {
                const count = counts.get(word) ?? 0;
                return sum + weights.get(word) * count * 2.2 / (count + 1.2 * (0.25 + 0.75 * length / average));
            }, 0)
        }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score)
        .map(({ page }) => page);
}

// Evenly spaced pages that fit the room. The first page always comes along.
function spread(pages, room) {
    for (let count = pages.length; count > 1; count--) {
        const chosen = Array.from({ length: count }, (_, i) => pages[Math.round(i * (pages.length - 1) / (count - 1))]);
        if (lengthOf(chosen) <= room) return chosen;
    }
    return pages.length ? [{ ...pages[0], text: pages[0].text.slice(0, room) }] : [];
}

// Every source gets a share. What a short source leaves over goes to the longer ones.
function coverEvenly(documents, room) {
    const groups = documents.map((_, index) => listPages(documents).filter(({ source }) => source === index + 1))
        .filter(pages => pages.length)
        .sort((a, b) => lengthOf(a) - lengthOf(b));
    return groups.flatMap((pages, index) => {
        const chosen = spread(pages, Math.floor(room / (groups.length - index)));
        room -= lengthOf(chosen);
        return chosen;
    });
}

function choosePages(documents, question = "", room = budget) {
    const pages = listPages(documents);
    if (lengthOf(pages) <= room) return pages;

    const chosen = [];
    let left = Math.floor(room * 0.8);
    for (const page of rankPages(pages, question)) {
        if (page.text.length > left) continue;
        chosen.push(page);
        left -= page.text.length;
    }
    const rest = coverEvenly(documents, chosen.length ? room - lengthOf(chosen) : room);
    for (const page of rest) {
        if (!chosen.some(({ source, page: number }) => source === page.source && number === page.page)) chosen.push(page);
    }
    return inOrder(chosen);
}

function describePages(documents, pages) {
    return documents.map(({ fileName }, index) => {
        const own = pages.filter(({ source }) => source === index + 1);
        if (!own.length) return "";
        const body = own.map(({ page, text }) => `<page number="${page}">\n${text}\n</page>`).join("\n");
        return `<source number="${index + 1}" file="${fileName.replace(/["<>]/g, "")}">\n${body}\n</source>`;
    }).filter(Boolean).join("\n\n");
}

module.exports = { choosePages, describePages };
