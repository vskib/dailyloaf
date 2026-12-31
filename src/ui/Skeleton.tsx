import { useEffect, useState } from "react";

/** Most phones have the records sooner, and a flash of grey would only disturb. */
const WAIT_MS = 200;

/** The shape of Today with a light passing over it, for a phone that needs a while to read the records. */
export function Skeleton() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!late) return null;
  return (
    <div data-skeleton aria-busy>
      <p role="status" className="sr-only">
        Loading your records
      </p>
      <div aria-hidden className="animate-fade-in">
        <div className="bg-hero [--c-glint:rgb(255_255_255/0.2)] pt-[calc(env(safe-area-inset-top)+20px)] pb-9">
          <div className="mx-auto max-w-md px-5 wide:max-w-[1016px]">
            <div className="h-6 w-40 shimmer rounded-full bg-white/15" />
            <div className="mt-8 h-14 w-56 shimmer rounded-2xl bg-white/15" />
            <div className="mt-4 h-4 w-32 shimmer rounded-full bg-white/15" />
            <div className="mt-8 h-20 w-3/5 shimmer rounded-[22px] bg-white/15" />
          </div>
        </div>
        <div className="mx-auto max-w-md space-y-4 px-4 pt-5 wide:max-w-[1016px]">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 rounded-[20px] bg-card p-4 shadow-card"
            >
              <span className="size-10 shrink-0 shimmer rounded-xl bg-well" />
              <span className="flex-1 space-y-2">
                <span className="block h-4 w-2/3 shimmer rounded-full bg-well" />
                <span className="block h-3 w-2/5 shimmer rounded-full bg-well" />
              </span>
              <span className="h-5 w-16 shimmer rounded-full bg-well" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
