import { useContext, useId, useMemo } from "react";
import { useCat } from "./cat";
import { catHead } from "./catArt";
import { OutfitContext } from "./outfit";

/** The head of the chosen cat, in the outfit being worn. A fixed string from catArt.ts, never anything the user typed. */
export function CatFace({ className = "" }: { className?: string }) {
  const outfit = useContext(OutfitContext);
  const { cat } = useCat();
  const id = useId().replace(/\W/g, "");
  const html = useMemo(
    () => ({
      __html: `<svg class="yk yk-still" viewBox="40 60 620 560" xmlns="http://www.w3.org/2000/svg">${catHead(outfit, `face${id}`, cat)}</svg>`,
    }),
    [outfit, id, cat],
  );
  return (
    <span
      aria-hidden
      className={`block [&_svg]:block [&_svg]:w-full ${className}`}
      dangerouslySetInnerHTML={html}
    />
  );
}
