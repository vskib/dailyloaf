import { motion } from "motion/react";
import { useContext, useId, useMemo, useRef } from "react";
import type { Badge, Outfit } from "../core/badges";
import { badgeArt } from "./badgeArt";
import { useCat } from "./cat";
import { BadgeIcon } from "./icons";
import { OutfitContext } from "./outfit";
import { ShareStreak } from "./ShareStreak";

const plural = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

/** The drawing is a fixed string from badgeArt.ts and never contains anything the user typed. */
function BadgeArt({
  badge,
  className = "",
}: {
  badge: Badge;
  className?: string;
}) {
  const id = useId().replace(/\W/g, "");
  const { cat } = useCat();
  const html = useMemo(
    () => ({ __html: badgeArt(badge, `badge${id}`, cat) }),
    [badge, id, cat],
  );
  return (
    <span
      aria-hidden
      className={`block font-display [&_svg]:block [&_svg]:w-full ${className}`}
      dangerouslySetInnerHTML={html}
    />
  );
}

interface Props {
  badges: Badge[];
  best: number;
  /** The streak right now. */
  current: number;
  onWear: (outfit: Outfit) => void;
}

/** Every badge, in Settings. Tapping an earned one puts its outfit on. */
export function StreakBadges({ badges, best, current, onWear }: Props) {
  const wearing = useContext(OutfitContext);
  const { name } = useCat();
  const earned = badges.filter((b) => b.earnedOn).length;
  const next = badges.find((b) => !b.earnedOn);
  return (
    <section
      aria-label="Streak badges"
      className="rounded-[20px] bg-card shadow-card p-5"
    >
      <p className="text-soft">
        {earned} of {badges.length} earned
      </p>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {badges.map((badge) => (
          <li key={badge.days}>
            {badge.earnedOn ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.93 }}
                aria-pressed={wearing === badge.outfit}
                aria-label={`${badge.days}-day badge: wear the ${badge.name} outfit`}
                onClick={() => onWear(badge.outfit)}
                className="block w-full rounded-2xl border-3 border-transparent p-1 text-center text-sm font-semibold aria-pressed:border-fill"
              >
                <BadgeArt badge={badge} />
                <span className="mt-0.5 block">{badge.name}</span>
              </motion.button>
            ) : (
              <div className="border-3 border-transparent p-1 text-center text-sm text-soft">
                <BadgeArt badge={badge} />
                <span className="sr-only">{badge.days}-day badge: </span>
                <span className="mt-0.5 block">Locked</span>
              </div>
            )}
          </li>
        ))}
      </ul>
      {next && (
        <div aria-hidden className="mt-4 h-2 rounded-full bg-well">
          <div
            className="h-2 rounded-full bg-fill"
            style={{ width: `${(current * 100) / next.days}%` }}
          />
        </div>
      )}
      <p className="mt-2 font-semibold">
        {next
          ? `${current ? `${next.days - current} more day${next.days - current === 1 ? "" : "s"}` : plural(next.days)} in a row for the next badge.`
          : "You earned every badge!"}
      </p>
      <p className="text-sm text-soft">
        Best streak: {plural(best)}.
        {earned > 0 && ` Tap a badge you've earned to change ${name}'s outfit.`}
      </p>
      <p className="text-sm text-soft">Everyday outfits are in Mascot.</p>
      {current > 1 && (
        <div className="mt-3">
          <ShareStreak days={current} />
        </div>
      )}
    </section>
  );
}

/** On Today, only on the day a badge is first earned. */
export function NewBadge({
  badge,
  streak,
  onSee,
  onWear,
}: {
  badge: Badge;
  streak: number;
  onSee: () => void;
  onWear: (outfit: Outfit) => void;
}) {
  const see = useRef<HTMLButtonElement>(null);
  const wearing = useContext(OutfitContext) === badge.outfit;
  return (
    <motion.section
      aria-label="New badge"
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 20 }}
      className="rounded-[20px] bg-card shadow-card p-4"
    >
      <div className="flex items-center gap-3">
        <BadgeArt badge={badge} className="w-24 shrink-0" />
        <div className="min-w-0">
          <h2 className="text-lg leading-tight font-bold">
            {badge.days} days in a row!
          </h2>
          <p role="status" className="mt-1 text-soft">
            You earned the rare {badge.name} outfit.
            {wearing && " I'm wearing it now."}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {!wearing && (
          <button
            type="button"
            onClick={() => {
              onWear(badge.outfit);
              // This button goes away, and a keyboard would lose its place.
              see.current?.focus();
            }}
            className="press h-11 rounded-full bg-fill px-4 font-display font-bold whitespace-nowrap text-on-fill"
          >
            Wear it
          </button>
        )}
        <button
          ref={see}
          type="button"
          onClick={onSee}
          className="press flex h-11 items-center gap-2 rounded-full bg-tint px-4 font-display font-bold whitespace-nowrap text-accent"
        >
          <BadgeIcon size={18} /> See badges
        </button>
        {streak > 1 && <ShareStreak days={streak} />}
      </div>
    </motion.section>
  );
}
