const { extractText, getDocumentProxy } = require("unpdf");

const maximumPageLength = 8_000;
const maximumTextLength = 400_000;

// One string for each page, so that an answer can name the page it came from.
async function readPages(buffer) {
    const pdf = await getDocumentProxy(Uint8Array.from(buffer));
    try {
        const { text } = await extractText(pdf, { mergePages: false });
        let room = maximumTextLength;
        return text.map(page => {
            const kept = page.replace(/[^\S\n]+/g, " ").trim().slice(0, Math.min(maximumPageLength, room));
            room -= kept.length;
            return kept;
        });
    } finally {
        await pdf.loadingTask.destroy();
    }
}

module.exports = { readPages };
