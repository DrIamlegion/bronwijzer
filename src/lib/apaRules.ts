import type { Advice } from './analyze';
import { pageLabel } from './apa';

export type RuleContext = {
  /** Naam zoals in de lopende tekst, bijvoorbeeld "Jansen" of "Jansen et al.". */
  name: string;
  year: string;
  /** Paginanummer van de gekozen bron, mag leeg zijn. */
  page: string;
};

export type ApaRule = {
  rule: string;
  wrong: string;
  right: string;
};

/**
 * Eén korte APA-regel met een fout en een goed voorbeeld.
 * De voorbeelden gebruiken de bron die op de kaart is gekozen.
 */
export function apaRule(kind: Advice['kind'], context: RuleContext): ApaRule {
  const name = context.name || 'Jansen';
  const year = context.year || '2024';
  const page = context.page ? pageLabel(context.page) : 'p. 14';

  switch (kind) {
    case 'quote':
      return {
        rule: 'Bij een letterlijk citaat noem je de auteur, het jaar en de pagina. Zo kan de docent de woorden terugvinden.',
        wrong: `Volgens ${name} blijkt dit.`,
        right: `Volgens ${name} (${year}, ${page}) blijkt dit.`,
      };
    case 'incomplete':
      return {
        rule: 'Een verwijzing is pas compleet met de auteur en het jaar. Een losse naam of een los jaartal is niet genoeg.',
        wrong: `Volgens ${name} blijkt dit.`,
        right: `Volgens ${name} (${year}) blijkt dit.`,
      };
    case 'url':
      return {
        rule: 'Een link hoort in je literatuurlijst. In de tekst noem je de auteur en het jaar.',
        wrong: 'Zie https://www.example.nl/onderzoek.',
        right: `Volgens ${name} (${year}) blijkt dit.`,
      };
    case 'period':
      return {
        rule: 'De punt hoort na de bronvermelding. Anders lijkt de verwijzing een losse zin.',
        wrong: `De school is verantwoordelijk voor de begeleiding. (${name}, ${year})`,
        right: `De school is verantwoordelijk voor de begeleiding (${name}, ${year}).`,
      };
    case 'ampersand':
      return {
        rule: 'In de lopende tekst schrijf je “en”. Gebruik “&” alleen tussen haakjes bij de bron.',
        wrong: `${name} & De Vries (${year}) schrijven dit.`,
        right: `${name} en De Vries (${year}) schrijven dit.`,
      };
    case 'enInside':
      return {
        rule: 'Tussen haakjes zet je “&” tussen twee auteurs. “en” hoort in de lopende tekst.',
        wrong: '(Jansen en De Vries, 2021)',
        right: '(Jansen & De Vries, 2021)',
      };
    case 'firstnames':
      return {
        rule: 'In de tekst noem je alleen de achternaam. Voornamen horen niet in de verwijzing.',
        wrong: `(Jan Pieter van Oudenhoven, ${year})`,
        right: `(Van Oudenhoven, ${year})`,
      };
    case 'year':
      return {
        rule: 'Een verwijzing heeft altijd een jaar. Weet je het jaar niet? Gebruik dan z.d. (zonder datum).',
        wrong: '(Van Oudenhoven & Van der Zee)',
        right: '(Van Oudenhoven & Van der Zee, 2019) of (Van Oudenhoven & Van der Zee, z.d.)',
      };
    case 'claim':
      return {
        rule: 'Een feit of cijfer van iemand anders krijgt altijd een bron. Zo kan de lezer het controleren.',
        wrong: '62% van de studenten voelt zich gestrest.',
        right: `62% van de studenten voelt zich gestrest (${name}, ${year}).`,
      };
    case 'paraphrase':
    default:
      return {
        rule: 'Ook in je eigen woorden noem je de bron. Aanhalingstekens zijn dan niet nodig.',
        wrong: 'Steeds meer studenten voelen zich gestrest.',
        right: `Steeds meer studenten voelen zich gestrest (${name}, ${year}).`,
      };
  }
}
