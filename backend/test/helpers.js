// A small PDF with one line of text on each page.
function textPdf(...pages) {
    const first = 4;
    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [" + pages.map((_, i) => first + i * 2 + " 0 R").join(" ") + "] /Count " + pages.length + " >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        ...pages.flatMap((text, i) => {
            const stream = "BT /F1 12 Tf 72 650 Td (" + text + ") Tj ET";
            return [
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents " + (first + i * 2 + 1) + " 0 R >>",
                "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream"
            ];
        })
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = ["0000000000 65535 f \n"];
    objects.forEach((object, index) => {
        offsets.push(String(Buffer.byteLength(pdf)).padStart(10, "0") + " 00000 n \n");
        pdf += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
    });
    const startxref = Buffer.byteLength(pdf);
    pdf += "xref\n0 " + offsets.length + "\n" + offsets.join("");
    pdf += "trailer\n<< /Root 1 0 R /Size " + offsets.length + " >>\nstartxref\n" + startxref + "\n%%EOF\n";
    return new Blob([pdf], { type: "application/pdf" });
}

module.exports = { textPdf };
