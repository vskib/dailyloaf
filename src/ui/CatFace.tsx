import { useContext, useId, useMemo } from "react";
import { useCat } from "./cat";
import { catHead } from "./catArt";
import { OutfitContext } from "./outfit";

/** The head of the chosen cat, in the outfit being worn. A fixed string from catArt.ts, never anything the user typed. */
export function CatFace({
  className = "",
  close = false,
}: {
  className?: string;
  /** Fills a square with the face. The tips of a large hat are cut off. */
  close?: boolean;
}) {
  const outfit = useContext(OutfitContext);
  const { cat } = useCat();
  const id = useId().replace(/\W/g, "");
  const html = useMemo(
    () => ({
      __html: `<svg class="yk yk-still" viewBox="${close ? "100 100 490 490" : "40 60 620 560"}" xmlns="http://www.w3.org/2000/svg">${catHead(outfit, `face${id}`, cat)}</svg>`,
    }),
    [outfit, id, cat, close],
  );
  return (
    <span
      aria-hidden
      className={`block [&_svg]:block [&_svg]:w-full ${className}`}
      dangerouslySetInnerHTML={html}
    />
  );
}
