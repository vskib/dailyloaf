import type { ReactNode } from "react";

/** An arc going round, as large as the text and in its color. Only for the eye: words beside it say what is happening, and with
 *  reduced motion it stands still. */
export const Spinner = ({ className = "size-[1.15em]" }) => (
  <svg
    data-spinner
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={3.5}
    strokeLinecap="round"
    className={`shrink-0 animate-spin ${className}`}
  >
    <circle cx={12} cy={12} r={9.5} opacity={0.25} />
    <path d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5" />
  </svg>
);

/** What a button says while it works. */
export const Working = ({ children }: { children: ReactNode }) => (
  <span className="flex items-center justify-center gap-2">
    <Spinner />
    {children}
  </span>
);
