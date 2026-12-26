/** What is new, one short line each. */
export function NewsList({
  lines,
  most,
  className = "",
}: {
  lines: string[];
  /** How many to show before "and more". */
  most: number;
  className?: string;
}) {
  return (
    <ul className={`space-y-1.5 leading-snug font-semibold ${className}`}>
      {lines.slice(0, most).map((line) => (
        <li key={line} className="flex gap-2.5">
          <span
            aria-hidden
            className="mt-[0.45em] size-2 shrink-0 rounded-full bg-current"
          />
          <span className="min-w-0">{line}</span>
        </li>
      ))}
      {lines.length > most && <li className="pl-4.5">and more</li>}
    </ul>
  );
}
