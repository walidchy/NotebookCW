const assert = require("node:assert/strict");
const { test } = require("node:test");
const { correctOption } = require("../quiz");

test("quiz answers are matched by text, letter or both, and never guessed", () => {
    const options = ["Paris", "Rabat", "Madrid"];
    assert.equal(correctOption({ options, answer: " rabat. " }), 1);
    assert.equal(correctOption({ options, answer: "C" }), 2);
    assert.equal(correctOption({ options, answer: "B) Rabat" }), 1);
    assert.equal(correctOption({ options, answer: "Tangier" }), -1);
    assert.equal(correctOption({ options, answer: undefined }), -1);
});
