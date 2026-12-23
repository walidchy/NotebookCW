const assert = require("node:assert/strict");
const { test } = require("node:test");
const { choosePages } = require("../context");

const filler = (topic, length = 900) => (topic + " ").repeat(length).slice(0, 1_000);
const book = (fileName, topics) => ({ fileName, pages: topics.map(topic => filler(topic)) });

test("a long notebook sends the pages that match the question", () => {
    const documents = [
        book("orbits.pdf", ["launch", "fuel", "drag lowers the orbit", "weather", "budget", "history"]),
        book("station.pdf", ["antenna", "doppler shift", "licence", "power", "cables", "storage"])
    ];
    const chosen = choosePages(documents, "What does the Doppler shift change?", 3_000);
    assert.ok(chosen.some(({ source, page }) => source === 2 && page === 2));
    assert.ok(chosen.reduce((sum, { text }) => sum + text.length, 0) <= 3_000);
    assert.deepEqual(chosen, [...chosen].sort((a, b) => a.source - b.source || a.page - b.page));
});

test("a briefing hears from every source, not only from the first", () => {
    const documents = [book("long.pdf", Array(40).fill("first")), book("short.pdf", ["second"]), book("last.pdf", Array(20).fill("third"))];
    const chosen = choosePages(documents, "", 9_000);
    const pages = source => chosen.filter(page => page.source === source).map(({ page }) => page);
    assert.deepEqual(pages(2), [1]);
    assert.ok(pages(1).length >= 4 && pages(3).length >= 4);
    assert.equal(pages(1).at(-1), 40);
});

test("a short notebook is read in full and empty pages are skipped", () => {
    assert.deepEqual(choosePages([{ fileName: "a.pdf", pages: ["one", "", "three"] }]).map(({ page }) => page), [1, 3]);
});
