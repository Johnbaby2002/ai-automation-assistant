import type { JobMatch } from "./types";

function pdfEscape(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, "\"")
    .replace(/[‘’]/g, "'")
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "")
    .replace(/[\\()]/g, "\\$&");
}

function filename(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n{2,}/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      if ((line + " " + word).trim().length > maxChars) {
        if (line) lines.push(line);
        line = word;
      } else {
        line = (line + " " + word).trim();
      }
    }
    if (line) lines.push(line);
    lines.push("");
  }
  return lines;
}

export function downloadMotivationLetterPdf(match: JobMatch, text: string, language: string): void {
  const title = `Motivation Letter - ${match.job.title}`;
  const subtitle = `${match.job.company} | ${match.job.location || "Location not listed"} | ${language}`;
  const lines = [title, subtitle, "", ...wrapText(text, 88)];
  const pages: string[][] = [];
  for (let index = 0; index < lines.length; index += 46) {
    pages.push(lines.slice(index, index + 46));
  }

  const objects: string[] = [];
  const pageObjectIds: number[] = [];
  const addObject = (content: string) => {
    objects.push(content);
    return objects.length;
  };

  const fontId = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

  for (const pageLines of pages) {
    const content = [
      "BT",
      "/F1 11 Tf",
      "56 790 Td",
      "14 TL",
      ...pageLines.map((line, index) => {
        const escaped = pdfEscape(line);
        const prefix = index === 0 ? "" : "T* ";
        return `${prefix}(${escaped}) Tj`;
      }),
      "ET"
    ].join("\n");
    const streamId = addObject(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    pageObjectIds.push(
      addObject(`<< /Type /Page /Parent 0 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${streamId} 0 R >>`)
    );
  }

  const pagesId = objects.length + 1;
  const pageRefs = pageObjectIds.map((id) => `${id} 0 R`).join(" ");
  for (const id of pageObjectIds) {
    objects[id - 1] = objects[id - 1].replace("/Parent 0 0 R", `/Parent ${pagesId} 0 R`);
  }
  addObject(`<< /Type /Pages /Kids [${pageRefs}] /Count ${pageObjectIds.length} >>`);
  const catalogId = addObject(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${offset.toString().padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;

  const blob = new Blob([pdf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename(`${match.job.company}-${match.job.title}-${language}`) || "motivation-letter"}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}
