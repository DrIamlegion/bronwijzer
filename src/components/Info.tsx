/** Klein infotekentje met één zin uitleg bij een moeilijk woord. */
export function Info({ text }: { text: string }) {
  return (
    <span className="info">
      <span className="info-mark" aria-hidden="true">
        i
      </span>
      <span>{text}</span>
    </span>
  );
}
