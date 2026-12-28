import { useEffect, useRef, type ReactNode } from "react";
import { Mascot } from "./Mascot";
import { colorTop, ORANGE } from "./theme";

export const primary =
  "h-14 w-full shrink-0 rounded-full bg-collar font-display text-lg font-bold text-collar-ink";
export const quiet = "h-11 w-full rounded-full font-semibold text-soft";

/** The question on the color of the app, with the cat looking over the edge of the page. */
export function Ask({
  question,
  note,
  moved,
  children,
}: {
  question: string;
  note: string;
  /** Not the first question, so a screen reader is taken to it. */
  moved: boolean;
  children: ReactNode;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (moved) title.current?.focus();
  }, [moved]);
  useEffect(() => {
    colorTop(ORANGE);
    return () => colorTop(null);
  }, []);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="flex items-end justify-between gap-2 bg-collar pt-[calc(env(safe-area-inset-top)+20px)] pr-3 pb-[30px] pl-5 text-collar-ink">
        <div className="min-w-0 pb-5">
          <h1
            ref={title}
            tabIndex={-1}
            className="text-[28px] leading-[1.1] font-bold outline-none [@media(max-height:640px)]:text-2xl"
          >
            {question}
          </h1>
          <p className="mt-1.5 text-[15px] leading-snug font-medium [@media(max-height:640px)]:hidden">
            {note}
          </p>
        </div>
        <Mascot
          mood="happy"
          className="-mb-11 w-32 [@media(max-height:640px)]:w-28 shrink-0 [&_svg]:block [&_svg]:overflow-visible"
        />
      </header>
      <div className="relative -mt-[30px] flex flex-1 flex-col rounded-t-[34px] bg-page px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+16px)]">
        {children}
      </div>
    </main>
  );
}
