import type { Run } from './types';

/**
 * Maakt een echt Word-bestand van de literatuurlijst. Alles gebeurt in de
 * browser: de lijst gaat niet naar een server.
 *
 * APA 7: Times New Roman 12 pt, regelafstand 1,5, een kop “Literatuurlijst”
 * en een hanging indent van 1,27 cm (0,5 inch) per regel.
 */

const FONT = 'Times New Roman';
/** docx werkt met halve punten: 12 pt is 24. */
const SIZE = 24;
/** 0,5 inch = 720 twips. */
const HANGING = 720;

export async function buildDocx(entries: Array<{ runs: Run[] }>): Promise<Blob> {
  // Het Word-pakket laden we pas bij de klik. Zo blijft de app snel starten.
  const { AlignmentType, Document, LineRuleType, Packer, Paragraph, TextRun } = await import(
    'docx'
  );

  const title = new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { line: 360, lineRule: LineRuleType.AUTO, after: 240 },
    children: [
      new TextRun({ text: 'Literatuurlijst', bold: true, font: FONT, size: SIZE }),
    ],
  });

  const lines = entries.map(
    (entry) =>
      new Paragraph({
        spacing: { line: 360, lineRule: LineRuleType.AUTO, after: 120 },
        indent: { left: HANGING, hanging: HANGING },
        children: entry.runs.map(
          (part) =>
            new TextRun({
              text: part.text,
              italics: Boolean(part.italic),
              font: FONT,
              size: SIZE,
            }),
        ),
      }),
  );

  const document = new Document({
    creator: 'BronWijzer',
    title: 'Literatuurlijst',
    description: 'Literatuurlijst volgens de APA 7-richtlijnen.',
    styles: {
      default: {
        document: {
          run: { font: FONT, size: SIZE },
          paragraph: { spacing: { line: 360, lineRule: LineRuleType.AUTO } },
        },
      },
    },
    sections: [{ properties: {}, children: [title, ...lines] }],
  });

  return Packer.toBlob(document);
}

/** Start de download in de browser. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
