/**
 * "Show me how it works."
 *
 * Native <details>, so it is keyboard operable, searchable by the browser's
 * find-in-page, works with no JavaScript at all, and costs no React state.
 * Everything technical on this site lives inside one of these: a visitor who
 * only wants to dunk a biscuit never has to read the word "primitive".
 */
export function Disclosure({
  summary,
  hint,
  preview,
  children,
  open = false,
  className = "",
}: {
  summary: string;
  hint?: string;
  /**
   * A glimpse of what is inside, shown only while it is shut.
   *
   * A closed disclosure is a promise, and "See how it went" with a plus
   * sign on the far right of an otherwise empty bar is a promise with no
   * evidence behind it -- the widest, emptiest thing on the page. Showing a
   * few of the actual contents is the difference between a door and a door
   * with a window in it. Hidden once open, where the real thing is better.
   */
  preview?: React.ReactNode;
  children: React.ReactNode;
  open?: boolean;
  className?: string;
}) {
  return (
    <details open={open} className={`group panel-surface ${className}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 transition-colors hover:bg-tea/5 focus-visible:bg-tea/5">
        <span className="min-w-0">
          <span className="block text-base text-ink">{summary}</span>
          {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
          {preview ? (
            <span className="mt-4 block group-open:hidden">{preview}</span>
          ) : null}
        </span>
        <span
          aria-hidden="true"
          className="shrink-0 text-tea transition-transform duration-300 group-open:rotate-45"
        >
          +
        </span>
      </summary>
      <div className="border-t border-line p-5">{children}</div>
    </details>
  );
}
