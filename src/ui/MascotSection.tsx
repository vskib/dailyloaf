import { CATS } from "../core/cats";
import { chooseCat, useCat } from "./cat";
import { Mascot } from "./Mascot";
import { Card } from "./Section";

/** The three cats side by side, in Settings. A tap changes the cat in the whole app. */
export function MascotSection() {
  const { cat } = useCat();
  return (
    <Card>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Mascot">
        {CATS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={cat === id}
            onClick={() => chooseCat(id)}
            className="min-w-0 rounded-2xl border-3 border-transparent bg-well px-1 pt-3 pb-2 text-center font-semibold aria-pressed:border-collar"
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
        Your cat shows up all over the app, and wears the outfits you earn.
      </p>
    </Card>
  );
}
