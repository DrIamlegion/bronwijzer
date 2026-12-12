const RULES = [
  {
    title: 'Wanneer heb je een bron nodig?',
    body: 'Alles wat geen algemene kennis is: cijfers, onderzoeken, definities en de ideeën van iemand anders. Twijfel je? Noem de bron. Dat is bijna nooit fout.',
  },
  {
    title: 'Hoe voorkom je plagiaat?',
    body: 'Neem je woorden letterlijk over? Zet ze tussen “aanhalingstekens” en noem het paginanummer. Schrijf je het in je eigen woorden? Dan noem je nog steeds de auteur en het jaar.',
  },
  {
    title: 'Twee plekken, één bron.',
    body: 'In je tekst staat een korte verwijzing: (Auteur, jaar). Diezelfde bron staat volledig in je literatuurlijst onderaan. Eén keer in de tekst, één keer in de lijst.',
  },
];

/** Korte uitleg voor wie net met APA begint. Bovenaan de pagina, uitklapbaar. */
export function ApaCheatSheet() {
  return (
    <details className="cheatsheet">
      <summary className="cheatsheet-summary">
        <span className="cheatsheet-badge" aria-hidden="true">
          3
        </span>
        <span className="cheatsheet-head">
          <span className="cheatsheet-title">Nieuw met APA? Lees deze 3 gouden regels</span>
          <span className="cheatsheet-sub">
            Klik om te openen. Je weet daarna in één minuut waar een bron hoort.
          </span>
        </span>
      </summary>
      <ol className="cheatsheet-rules">
        {RULES.map((rule) => (
          <li key={rule.title}>
            <strong>{rule.title}</strong>
            <p>{rule.body}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}
