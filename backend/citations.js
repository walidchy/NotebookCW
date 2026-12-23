// Models write citations as [1:4], [1:4, 2:3], [1:4-5] or 【1:4】. The app reads one form only: [source:page].
const group = /\s*[[【(]\s*(\d{1,2}\s*:\s*\d{1,4}(?:\s*[-–]\s*\d{1,4})?(?:\s*[,;]\s*\d{1,2}\s*:\s*\d{1,4}(?:\s*[-–]\s*\d{1,4})?)*)\s*(?:†[^\]】]*)?[\]】)]/g;

// Keeps the citations that name a page of this notebook and drops the invented ones.
function tidyCitations(text, documents) {
    const exists = (source, page) => page >= 1 && page <= (documents[source - 1]?.pages.length ?? 0);
    return String(text ?? "").replace(group, (_match, list) => {
        const kept = new Set();
        for (const item of list.split(/[,;]/)) {
            const [, source, first, last] = /(\d+)\s*:\s*(\d+)(?:\s*[-–]\s*(\d+))?/.exec(item).map(Number);
            for (let page = first; page <= Math.min(last || first, first + 3); page++) {
                if (exists(source, page)) kept.add(`[${source}:${page}]`);
            }
        }
        return kept.size ? " " + [...kept].join(" ") : "";
    }).trim();
}

module.exports = { tidyCitations };
