import type { Analysis } from './analyze';

export type AiProvider = 'gemini' | 'openrouter';

export type AiSettings = { provider: AiProvider; key: string };

const STORAGE_KEY = 'bronwijzer-ai-sleutel';

const MODELS: Record<AiProvider, string> = {
  gemini: 'gemini-2.5-flash',
  openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
};

export function loadAi(): AiSettings | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    if (
      (parsed.provider === 'gemini' || parsed.provider === 'openrouter') &&
      typeof parsed.key === 'string' &&
      parsed.key.trim().length > 0
    ) {
      return { provider: parsed.provider, key: parsed.key.trim() };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAi(settings: AiSettings) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ provider: settings.provider, key: settings.key.trim() }),
    );
  } catch {
    // Opslag kan geblokkeerd zijn; de analyse blijft dan gewoon werken.
  }
}

export function clearAi() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Niets aan de hand.
  }
}

export function providerLabel(provider: AiProvider): string {
  return provider === 'gemini' ? 'Google Gemini' : 'OpenRouter';
}

/* --------------------------- Slimme analyse ---------------------------- */

export type Insight = {
  title: string;
  body: string;
  items?: string[];
  example?: string;
};

function wordCount(value: string): number {
  return (value.match(/[\p{L}\p{N}’'-]+/gu) ?? []).length;
}

/** Analyse en schrijftips die altijd werken, zonder sleutel en zonder internet. */
export function localInsights(analysis: Analysis, text: string): Insight[] {
  if (!text.trim()) return [];

  const sentences = analysis.paragraphs.flatMap((paragraph) => paragraph.sentences);
  const total = analysis.stats.sentences;
  const complete = analysis.stats.ok;
  const missing = analysis.stats.flagged;
  const action = analysis.advices.filter((advice) => advice.group === 'action').length;
  const recommend = analysis.advices.length - action;
  const quoteProblems = analysis.advices.filter((advice) => advice.kind === 'quote').length;

  const insights: Insight[] = [
    {
      title: 'Wat de analyse ziet',
      body: `${total} zinnen, ${missing} zonder volledige bron en ${complete} met een complete verwijzing.`,
      items: [
        `${action} punten waar je iets moet doen, zoals een ontbrekende pagina of een losse URL.`,
        `${recommend} zinnen die waarschijnlijk een bron nodig hebben.`,
        quoteProblems > 0
          ? `${quoteProblems} letterlijke citaten missen nog een bron of paginanummer.`
          : 'Geen losse citaten gevonden zonder bron.',
      ],
    },
  ];

  const lengths = sentences.map((sentence) => wordCount(sentence.text));
  const average = Math.round(lengths.reduce((sum, value) => sum + value, 0) / (lengths.length || 1));
  const longest = lengths.length > 0 ? Math.max(...lengths) : 0;
  const longSentences = sentences.filter((sentence) => wordCount(sentence.text) >= 28);

  insights.push({
    title: 'Zinslengte',
    body: `Gemiddeld ${average} woorden per zin. De langste zin heeft ${longest} woorden. ${
      longSentences.length > 0
        ? `${longSentences.length} ${
            longSentences.length === 1 ? 'zin is' : 'zinnen zijn'
          } langer dan 28 woorden. Knip die in tweeën.`
        : 'Geen zin is langer dan 28 woorden. Dat leest prettig.'
    }`,
    items: longSentences
      .slice(0, 2)
      .map((sentence) => `“${sentence.text.slice(0, 95)}${sentence.text.length > 95 ? '…' : ''}”`),
  });

  const passive = sentences.filter((sentence) =>
    /\b(wordt|worden|werd|werden)\s+\w+(t|d)\b/i.test(sentence.text),
  );
  insights.push({
    title: 'Actief of passief',
    body:
      passive.length === 0
        ? 'Geen zinnen met “wordt/werden + voltooid deelwoord” gevonden. Je schrijft vooral actief.'
        : `${passive.length} ${
            passive.length === 1 ? 'zin staat' : 'zinnen staan'
          } in de lijdende vorm. Actief schrijven maakt de zin korter en duidelijker.`,
    items: passive
      .slice(0, 2)
      .map((sentence) => `“${sentence.text.slice(0, 95)}${sentence.text.length > 95 ? '…' : ''}”`),
  });

  const vague = sentences.filter((sentence) =>
    /\b(dingen|iets|eigenlijk|best wel|nogal|een hoop|wat betreft|op het gebied van)\b/i.test(
      sentence.text,
    ),
  );
  if (vague.length > 0) {
    insights.push({
      title: 'Vage woorden',
      body: `${vague.length} ${
        vague.length === 1 ? 'zin gebruikt' : 'zinnen gebruiken'
      } een vaag woord. Noem het concrete voorbeeld in plaats van “iets” of “dingen”.`,
      items: vague
        .slice(0, 2)
        .map((sentence) => `“${sentence.text.slice(0, 95)}${sentence.text.length > 95 ? '…' : ''}”`),
    });
  }

  const starts = new Map<string, number>();
  for (const sentence of sentences) {
    const key = sentence.text
      .toLowerCase()
      .split(/\s+/)
      .slice(0, 2)
      .join(' ')
      .replace(/[^\p{L}\s]/gu, '');
    if (key.trim().length === 0) continue;
    starts.set(key, (starts.get(key) ?? 0) + 1);
  }
  const repeated = [...starts.entries()].filter(([, count]) => count >= 3);
  if (repeated.length > 0) {
    insights.push({
      title: 'Herhaalde zinsstart',
      body: 'Deze zinnen beginnen steeds met dezelfde woorden. Varieer de start, of voeg een verbindend woord toe.',
      items: repeated.slice(0, 3).map(([start, count]) => `“${start}…” komt ${count} keer voor.`),
    });
  }

  const example =
    [...analysis.advices]
      .map((advice) => sentences.find((sentence) => sentence.id === advice.sentenceId)?.text ?? '')
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)[0] ?? sentences[0]?.text ?? '';

  insights.push({
    title: 'In eigen woorden schrijven in vier stappen',
    body: 'Zo maak je van andermans tekst je eigen zin, met de bron erbij.',
    items: [
      'Lees de bron, leg de tekst weg en schrijf de kern in je eigen woorden op.',
      'Noem de auteur in de lopende zin: "Volgens [auteur] ([jaar]) …".',
      'Geen aanhalingstekens als je het in eigen woorden zegt. Gebruik ze alleen bij een letterlijk citaat.',
      'Controleer of de betekenis klopt en of de lezer de bron kan terugvinden.',
    ],
    example: example
      ? `“${example.slice(0, 110)}${example.length > 110 ? '…' : ''}” → “Volgens [auteur] ([jaar]) …”`
      : undefined,
  });

  insights.push({
    title: 'Letterlijk overnemen of in eigen woorden?',
    body: 'Een citaat neemt de woorden letterlijk over. In eigen woorden zeg je de inhoud opnieuw.',
    items: [
      'Letterlijk overnemen (citaat): aanhalingstekens, auteur, jaar en paginanummer (of tijdstempel).',
      'In eigen woorden (parafrase): geen aanhalingstekens, wel auteur en jaar.',
      'Twijfel je? Schrijf het in je eigen woorden en noem de bron. Dat is bijna altijd goed.',
    ],
  });

  return insights;
}

/* ------------------------------- AI-call -------------------------------- */

function sentenceText(analysis: Analysis, id: number): string {
  for (const paragraph of analysis.paragraphs) {
    const match = paragraph.sentences.find((sentence) => sentence.id === id);
    if (match) return match.text;
  }
  return '';
}

function buildPrompt(analysis: Analysis, text: string): string {
  const points = analysis.advices
    .slice(0, 8)
    .map((advice) => `- ${sentenceText(analysis, advice.sentenceId)}`)
    .join('\n');

  return `Je bent een schrijfcoach voor Nederlandse studenten. Je helpt met APA 7-bronvermelding en helder schrijven.

Geef maximaal 7 korte verbeterpunten voor de tekst hieronder.
Noem per punt kort de zin en wat de schrijver kan doen.
Verzin nooit bronnen, auteurs of jaartallen. Verander de tekst niet, geef alleen advies.
Antwoord in het Nederlands, per punt op een nieuwe regel, zonder markdown of opsommingstekens.

Zinnen waar mogelijk een bron ontbreekt:
${points || '(geen)'}

Tekst:
${text.slice(0, 6000)}`;
}

async function readFailure(response: Response): Promise<string> {
  if (response.status === 400) {
    return 'De AI-dienst wees het verzoek af. Controleer je sleutel en probeer het opnieuw.';
  }
  if (response.status === 401 || response.status === 403) {
    return 'De sleutel werkt niet of heeft geen toegang. Controleer de sleutel bij je AI-provider.';
  }
  if (response.status === 429) {
    return 'De AI-dienst gaf te veel verzoeken. Wacht even en probeer opnieuw.';
  }
  if (response.status === 404) {
    return 'Het gekozen AI-model is niet beschikbaar. Kies de andere provider.';
  }
  return `De AI-dienst gaf een fout (${response.status}). Probeer het later opnieuw.`;
}

export async function askAi(settings: AiSettings, analysis: Analysis): Promise<string> {
  const text = analysis.paragraphs
    .flatMap((paragraph) => paragraph.sentences.map((sentence) => sentence.text))
    .join(' ');
  const prompt = buildPrompt(analysis, text);

  if (settings.provider === 'gemini') {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODELS.gemini}:generateContent?key=${encodeURIComponent(
        settings.key,
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 900 },
        }),
      },
    );
    if (!response.ok) throw new Error(await readFailure(response));
    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const reply = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim();
    if (!reply) throw new Error('De AI gaf geen antwoord. Probeer het opnieuw.');
    return reply;
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${settings.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODELS.openrouter,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 900,
      temperature: 0.4,
    }),
  });
  if (!response.ok) throw new Error(await readFailure(response));
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('De AI gaf geen antwoord. Probeer het opnieuw.');
  return reply;
}
