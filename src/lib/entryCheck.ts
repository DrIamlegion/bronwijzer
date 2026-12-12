import { citeFromPlain } from './apa';
import type { ListEntry } from './types';

/**
 * Controle per regel van de literatuurlijst. De app kijkt of de verplichte
 * APA-onderdelen er staan: auteur, jaar, titel en de bron die bij het type
 * hoort. Bij twijfel zwijgt de controle liever dan dat zij een valse melding
 * geeft.
 */

export type EntryCheck = {
  /** Waar of onwaar: staan alle onderdelen er? */
  ok: boolean;
  /** Korte, vriendelijke meldingen over wat er nog ontbreekt. */
  problems: string[];
};

type Kind = 'web' | 'journal' | 'book' | 'chapter' | 'report' | 'media' | 'slides';

const URL = /https?:\/\/[^\s]+/i;
const DOI = /10\.\d{4,}\/\S+/;

function hasLink(plain: string): boolean {
  return URL.test(plain) || /doi\.org\//i.test(plain);
}

/** Een adres zonder https://, zoals www.example.nl of voorbeeld.nl/artikel. */
const LINK_LIKE =
  /(?:^|[\s(])(?:www\.[^\s)]+|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:nl|com|org|be|eu|io|net|de|uk|edu)(?:\/\S*)?)/i;

/** Een link moet met https:// beginnen; een DOI moet met 10. en vier cijfers beginnen. */
function validLink(plain: string): boolean {
  const links = plain.match(/https?:\/\/[^\s]+/gi) ?? [];
  if (links.length === 0) return false;
  const last = links[links.length - 1].replace(/[.,;:]$/, '');
  if (/doi\.org\//i.test(last)) return DOI.test(last);
  return /^https?:\/\/[^\s/]+\.[^\s]+/i.test(last);
}

/** Het brontype uit de herkomst, of anders uit de regel zelf. */
function kindOf(entry: ListEntry): Kind {
  const origin = entry.origin.toLowerCase();
  if (/hoofdstuk/.test(origin)) return 'chapter';
  if (/tijdschrift/.test(origin)) return 'journal';
  if (/webpagina|website/.test(origin)) return 'web';
  if (/krant|youtube|podcast/.test(origin)) return 'media';
  if (/lesmateriaal|powerpoint/.test(origin)) return 'slides';
  if (/rapport|beleid/.test(origin)) return 'report';
  if (/boek|aangehaald/.test(origin)) return 'book';

  if (/\bIn\s+[^.]{3,}\(Red\.\)/.test(entry.plain)) return 'chapter';
  if (/\bIn\s+[^.]{3,},\s*\d/.test(entry.plain)) return 'journal';
  if (hasLink(entry.plain)) return 'web';
  return 'book';
}

/** Pakt de titel en de rest van de regel na het jaar. */
function splitAfterYear(plain: string): { afterYear: string; title: string; rest: string } {
  const year = /\((?:19|20)\d{2}[a-z]?(?:,[^()]*)?\)|\((?:z\.d\.|s\.d\.)\)/.exec(plain);
  const afterYear = year ? plain.slice(year.index + year[0].length) : plain;
  const text = afterYear.replace(/^[\s.]+/, '').trim();
  const dot = text.search(/\.\s/);
  if (dot === -1) return { afterYear: text, title: text.replace(/\.$/, ''), rest: '' };
  return {
    afterYear: text,
    title: text.slice(0, dot),
    rest: text.slice(dot + 2).trim(),
  };
}

export function checkEntry(entry: ListEntry): EntryCheck {
  const problems: string[] = [];
  const kind = kindOf(entry);
  const plain = entry.plain;
  const cite = citeFromPlain(plain);
  const { title, rest } = splitAfterYear(plain);
  // Alleen echte placeholders. [Video] en [Audio podcastaflevering] zijn
  // verplichte APA-onderdelen, geen ontbrekend gegeven.
  const placeholders = [...new Set(plain.match(/\[[^\]]+\]/g) ?? [])].filter((item) =>
    /^\[(?:auteur|titel[^\]]*|uitgever|url|paginanummer|redacteur|tijdstempel|naam van [^\]]+)\]$/i.test(
      item,
    ),
  );
  const has = (needle: string) =>
    placeholders.some((placeholder) => placeholder.toLowerCase().includes(needle));

  // Auteur of organisatie.
  if (has('auteur')) {
    problems.push('Auteur ontbreekt — zet de auteur of organisatie voor het jaar.');
  } else if (!cite.author.trim() && plain.trimStart().startsWith('(')) {
    problems.push('Auteur ontbreekt — zet de auteur of organisatie voor het jaar.');
  }

  // Jaar of z.d.
  if (!cite.year.trim()) {
    problems.push('Jaartal ontbreekt — zet het jaar tussen haakjes, of (z.d.) als er geen datum is.');
  }

  // Titel.
  if (has('titel')) {
    problems.push('Titel ontbreekt — voeg de titel van de bron toe.');
  } else if (!title.trim()) {
    problems.push('Titel ontbreekt — zet de titel direct na het jaar.');
  }

  // Placeholders die nog in de regel staan.
  if (has('uitgever')) {
    problems.push('Uitgever ontbreekt — voeg de naam van de uitgeverij toe.');
  }
  if (has('url')) {
    problems.push('URL ontbreekt — voeg het volledige webadres toe.');
  }
  const other = placeholders.filter(
    (placeholder) => !/auteur|titel|uitgever|url/i.test(placeholder),
  );
  if (other.length > 0) {
    problems.push(
      `De regel bevat nog een placeholder: ${other.join(', ')}. Vul hem aan of haal hem weg.`,
    );
  }

  // “Opgehaald van” komt uit APA 6. APA 7 gebruikt een raadpleegdatum of de URL zelf.
  if (/opgehaald\s+van/i.test(plain)) {
    problems.push(
      '“Opgehaald van” is APA 6. Gebruik in APA 7 “Geraadpleegd op [datum], van [URL]” of zet de URL direct neer.',
    );
  }

  // Bron die bij het type hoort.
  if (kind === 'web' || kind === 'media') {
    if (!has('url') && !hasLink(plain)) {
      problems.push(
        LINK_LIKE.test(plain)
          ? 'De URL lijkt niet volledig — laat hem met https:// beginnen.'
          : 'URL ontbreekt — voeg het volledige webadres toe.',
      );
    } else if (hasLink(plain) && !validLink(plain)) {
      problems.push('De URL lijkt niet volledig — laat hem met https:// beginnen.');
    }
    if (kind === 'web' && cite.year === 'z.d.' && !/geraadpleegd op/i.test(plain)) {
      problems.push('Raadpleegdatum ontbreekt — zet “Geraadpleegd op …” voor de URL.');
    }
  }

  if (kind === 'journal') {
    const journalName = /^[^,]+,/.test(rest);
    if (!journalName && !has('tijdschrift')) {
      problems.push('Tijdschriftnaam ontbreekt — zet de naam van het tijdschrift na de titel.');
    }
    if (hasLink(plain) && !validLink(plain)) {
      problems.push('De DOI of URL lijkt niet volledig — controleer de link.');
    }
  }

  if (kind === 'chapter') {
    if (!/\bIn\s+.+\(Red\.\)/.test(plain)) {
      problems.push('Redacteuren ontbreken — zet “In … (Red.),” voor de titel van de bundel.');
    }
    if (!/\)\.\s+\S/.test(plain)) {
      problems.push('Uitgever ontbreekt — voeg de naam van de uitgeverij toe.');
    }
  }

  if (kind === 'book' && !rest && !has('uitgever')) {
    // Zonder punt tussen titel en uitgever is de uitgever geen apart deel.
    // Dan is de punt de eerste fout, niet de uitgever.
    const lastWord = title.trim().split(/\s+/).pop() ?? '';
    if (/\s/.test(title.trim()) && /^[A-ZÀ-Ý]/.test(lastWord)) {
      problems.push('Punt na de titel ontbreekt — zet een punt tussen de titel en de uitgever.');
    } else {
      problems.push('Uitgever ontbreekt — voeg de naam van de uitgeverij toe.');
    }
  }

  if (kind === 'report') {
    if (!rest && !hasLink(plain)) {
      problems.push('Uitgever of URL ontbreekt — voeg een uitgever of een werkende link toe.');
    }
  }

  if (kind === 'slides') {
    const institution = rest.replace(/https?:\/\/\S+/gi, '').replace(/[.\s]+$/, '').trim();
    if (!institution) {
      problems.push('Opleiding of instelling ontbreekt — voeg de naam van je opleiding toe.');
    }
  }

  return { ok: problems.length === 0, problems };
}
