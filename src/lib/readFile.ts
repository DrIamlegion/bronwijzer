import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export const ACCEPTED_TYPES = '.txt,.md,.docx,.pdf';

/** Leest een PDF en houdt de tekst per pagina apart, voor het zoeken naar een citaat. */
async function pdfPages(file: File): Promise<string[]> {
  // Pas laden als de bezoeker echt een .pdf-bestand opent.
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const document = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
    .promise;
  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    // Een lege pagina blijft staan, zodat pagina 14 ook echt pagina 14 is.
    pages.push(text);
  }
  await document.destroy();
  return pages;
}

/** Geeft de tekst per pagina terug. De pagina's blijven alleen in het geheugen. */
export async function readPdfPages(file: File): Promise<string[]> {
  return pdfPages(file);
}

export async function readDocument(file: File): Promise<string> {
  const extension = file.name.toLowerCase().split('.').pop() ?? '';

  if (extension === 'txt' || extension === 'md' || extension === 'markdown') {
    return file.text();
  }

  if (extension === 'docx') {
    // Pas laden als de bezoeker echt een .docx-bestand opent.
    const mammoth = await import('mammoth/mammoth.browser.js');
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value;
  }

  if (extension === 'pdf') {
    const pages = await pdfPages(file);
    return pages.filter(Boolean).join('\n\n');
  }

  if (extension === 'doc') {
    throw new Error(
      'Een oud .doc-bestand kunnen we niet lezen. Sla het op als .docx of kopieer de tekst en plak die hier.',
    );
  }

  throw new Error('Dit bestandstype wordt niet ondersteund. Gebruik .txt, .md, .docx of .pdf.');
}
