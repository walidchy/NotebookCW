const assert = require("node:assert/strict");
const { test } = require("node:test");
const { tidyCitations } = require("../citations");

test("citations are read in the forms that models write them", () => {
    const documents = [{ pages: Array(6).fill("x") }, { pages: ["x"] }];
    assert.equal(tidyCitations("Short [1:4-5].", documents), "Short [1:4] [1:5].");
    assert.equal(tidyCitations("Short 【2:1†lines】, long (1:3; 2:1).", documents), "Short [2:1], long [1:3] [2:1].");
    assert.equal(tidyCitations("At 12:30 [see 1:4] and [9:9].", documents), "At 12:30 [see 1:4] and.");
});
