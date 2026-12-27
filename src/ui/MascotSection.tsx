import { useContext, useId, useMemo } from "react";
import { EVERYDAY, type Everyday, type Outfit } from "../core/badges";
import { CATS } from "../core/cats";
import { chooseCat, useCat } from "./cat";
import { catArt } from "./catArt";
import { Mascot } from "./Mascot";
import { OutfitContext } from "./outfit";
import { Card } from "./Section";

const TILE =
  "flex min-w-0 flex-col items-stretch rounded-2xl border-3 border-transparent bg-well px-1 pt-3 pb-2 text-center font-semibold aria-pressed:border-collar";

/** The chosen cat in an outfit, standing still. The drawing is a fixed string from catArt.ts and never contains anything the user typed. */
function Worn({ outfit }: { outfit: Everyday }) {
  const id = useId().replace(/\W/g, "");
  const { cat } = useCat();
  const html = useMemo(
    () => ({ __html: catArt("cool", outfit, `worn${id}`, cat) }),
    [outfit, id, cat],
  );
  return (
    <span
      aria-hidden
      className="yk-still mb-1 block [&_svg]:block [&_svg]:w-full"
      dangerouslySetInnerHTML={html}
    />
  );
}

/** In Settings: the three cats side by side, and the everyday outfits. A tap changes the cat or its clothes in the whole app. */
export function MascotSection({
  onWear,
}: {
  onWear: (outfit: Outfit) => void;
}) {
  const { cat } = useCat();
  const wearing = useContext(OutfitContext);
  return (
    <div className="space-y-4">
      <Card>
        <div
          className="grid grid-cols-3 gap-2"
          role="group"
          aria-label="Mascot"
        >
          {CATS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-pressed={cat === id}
              onClick={() => chooseCat(id)}
              className={TILE}
            >
              <Mascot
                mood="cool"
                cat={id}
                className="yk-on-card mb-1 [&_svg]:block [&_svg]:w-full"
              />
              {name}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-soft">
          Your cat shows up all over the app.
        </p>
      </Card>
      <Card>
        <h3 className="text-lg font-bold">Outfits</h3>
        <div
          className="mt-3 grid grid-cols-3 gap-2"
          role="group"
          aria-label="Outfits"
        >
          {EVERYDAY.map(({ outfit, name }) => (
            <button
              key={outfit}
              type="button"
              aria-pressed={wearing === outfit}
              onClick={() => onWear(outfit)}
              className={`${TILE} text-sm`}
            >
              <Worn outfit={outfit} />
              {name}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-soft">
          Rare outfits come from streaks. Find them in Streak badges.
        </p>
      </Card>
    </div>
  );
}
