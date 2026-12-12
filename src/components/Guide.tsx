const COLORS = [
  {
    tone: 'action',
    title: 'Actie nodig (oranje)',
    body: 'Hier is nog iets nodig: een paginanummer bij een citaat, een auteur bij een jaartal, of een bron bij een losse link.',
  },
  {
    tone: 'recommend',
    title: 'Bron aanbevolen (blauw)',
    body: 'Deze zin noemt een cijfer, een onderzoek of een algemene bewering. De lezer moet kunnen controleren waar dat vandaan komt.',
  },
  {
    tone: 'complete',
    title: 'Compleet (groen)',
    body: 'Deze zin heeft al een verwijzing met auteur en jaar. Controleer zelf of die verwijzing ook in je literatuurlijst staat.',
  },
];

const STEPS = [
  {
    title: '1. Plak of upload je tekst',
    body: 'Kies een .txt-, .md-, .docx- of .pdf-bestand, of plak je tekst in het vak. De app leest alleen mee en bewaart je bestand niet.',
  },
  {
    title: '2. Bekijk het advies per zin',
    body: 'Elke gemarkeerde zin krijgt een uitleg, twee varianten voor in de tekst en een regel voor je literatuurlijst.',
  },
  {
    title: '3. Kopieer wat je nodig hebt',
    body: 'Zet bruikbare bronnen in je lijst en kopieer de hele lijst met opmaak naar Word of Google Docs.',
  },
];

export function Guide() {
  return (
    <div className="guide">
      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Uitleg</p>
            <h2>Zo werkt BronWijzer</h2>
          </div>
        </div>
        <p className="lede">
          BronWijzer helpt je zien waar in je tekst een bron hoort. De app verandert je document
          nooit. Je kopieert zelf wat je nodig hebt.
        </p>
        <ol className="guide-steps">
          {STEPS.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel">
        <h2>Wat de kleuren betekenen</h2>
        <ul className="guide-colors">
          {COLORS.map((color) => (
            <li key={color.tone}>
              <span className={`dot dot--${color.tone}`} aria-hidden="true" />
              <span>
                <strong>{color.title}</strong>
                <span className="guide-color-body">{color.body}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Letterlijk overnemen of in eigen woorden?</h2>
        <div className="guide-grid">
          <div>
            <h3>Letterlijk overnemen (citaat)</h3>
            <p>
              Je neemt een zin woord voor woord over. Zet het tussen aanhalingstekens en vermeld
              altijd het paginanummer: (De Vries, 2024, p. 18). Bij audio of video gebruik je een
              tijdstempel.
            </p>
          </div>
          <div>
            <h3>In eigen woorden (parafrase)</h3>
            <p>
              Je vertelt het idee van iemand anders in je eigen woorden. Geen aanhalingstekens
              nodig, wél een bron: (De Vries, 2024).
            </p>
          </div>
        </div>
        <p className="mini-hint">
          Elke verwijzing in de tekst hoort precies één keer in je literatuurlijst. En andersom. De
          knop ‘Controle’ bij je lijst zoekt de verschillen.
        </p>
      </section>

      <section className="panel">
        <h2>Moeilijke woorden, kort uitgelegd</h2>
        <ul className="rules">
          <li>
            <strong>DOI</strong> — de vaste digitale code van een artikel. Die begint meestal met
            10.xxxx en blijft altijd werken.
          </li>
          <li>
            <strong>Hanging indent</strong> — de tweede en elke volgende regel van een lijstregel
            springen in. Zo zie je snel waar een nieuwe bron begint.
          </li>
          <li>
            <strong>Bron via een andere bron</strong> — je leest een boek of artikel waarin iemand
            een andere bron aanhaalt. In je literatuurlijst zet je alleen de bron die je zelf hebt
            gelezen.
          </li>
        </ul>
      </section>

      <section className="panel">
        <h2>Wat de app niet doet</h2>
        <ul className="rules">
          <li>De app past je document niet aan. Je kopieert zelf wat je nodig hebt.</li>
          <li>
            De app verzint geen bronnen. De zoeker toont alleen wat OpenAlex, Crossref en Wikipedia
            echt hebben.
          </li>
          <li>
            De app is geen officiële APA-publicatie. Volg altijd de richtlijnen van je opleiding of
            instelling.
          </li>
        </ul>
      </section>

      <section className="panel" id="privacy">
        <h2>Je gegevens</h2>
        <ul className="rules">
          <li>Je tekst blijft in je browser. De app heeft geen account en geen database.</li>
          <li>
            De bronzoeker stuurt alleen je zoekterm naar OpenAlex, Crossref en Wikipedia. Een DOI of
            webadres gaat naar dezelfde diensten.
          </li>
          <li>
            De schrijfhulp werkt volledig in je browser en heeft geen sleutel nodig. Klik je op
            ‘Kopieer prompt voor je eigen AI-chat’, dan gaat er niets weg tot je de prompt zelf in
            ChatGPT, Copilot of Gemini plakt.
          </li>
          <li>
            Je literatuurlijst wordt in deze browser bewaard, zodat hij niet verdwijnt bij een
            herlaadactie. ‘Lijst leegmaken’ wist hem.
          </li>
        </ul>
        <p className="mini-hint">
          Klopt er iets niet, of werkt een knop niet? Meld het via{' '}
          <a
            className="guide-link"
            href="https://github.com/DrIamlegion/bronwijzer/issues"
            target="_blank"
            rel="noreferrer noopener"
          >
            de foutenlijst op GitHub
          </a>
          .
        </p>
      </section>
    </div>
  );
}
