import { motion } from "motion/react";
import {
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { Cat } from "../core/cats";
import { useCat } from "./cat";
import { catArt, type Mood } from "./catArt";
import { OutfitContext } from "./outfit";
import { poseArt, type Pose } from "./poses";

/** How far the pupils can move, in the drawing's units. */
const REACH = 4;
const LOOK_AWAY_MS = 1600;
const PET_MS = 1500;

/** The chosen cat, in the outfit being worn. It sits, or takes another position. Each mood and position has its own performance, and arriving
 *  in it is one too (see index.css and poses.css). The eyes follow a finger or mouse, and a tap is a pet. Purely decorative, so it is hidden from screen readers.
 *  The drawing is a fixed string from catArt.ts and never contains anything the user typed. */
export function Mascot({
  mood,
  pose,
  cat,
  talking = false,
  typing = false,
  className = "",
}: {
  /** One cat in particular, instead of the chosen one. */
  cat?: Cat;
  talking?: boolean;
  /** Reads along with what is being typed below, instead of listening. */
  typing?: boolean;
  className?: string;
} & (
  | { mood: Mood; pose?: undefined }
  /** Not sitting. A mood gives it that face instead of the position's own. */
  | { mood?: Mood; pose: Pose }
)) {
  const outfit = useContext(OutfitContext);
  const chosen = useCat().cat;
  const shown = cat ?? chosen;
  const id = useId().replace(/\W/g, "");
  const html = useMemo(
    () => ({
      __html: pose
        ? poseArt(pose, outfit, `yk${id}`, shown, mood)
        : catArt(mood, outfit, `yk${id}`, shown),
    }),
    [mood, pose, outfit, id, shown],
  );
  const box = useRef<HTMLDivElement>(null);
  // Counts pets, so petting again restarts the hearts.
  const [pets, setPets] = useState(0);
  const [petted, setPetted] = useState(false);

  useEffect(() => {
    if (pose === "sleep") return;
    let timer: ReturnType<typeof setTimeout>;
    const look = (x: number, y: number) => {
      box.current?.style.setProperty("--look-x", x.toFixed(2));
      box.current?.style.setProperty("--look-y", y.toFixed(2));
    };
    const follow = (event: PointerEvent) => {
      const at = box.current?.getBoundingClientRect();
      if (!at?.width) return;
      const x = event.clientX - (at.left + at.width / 2);
      const y = event.clientY - (at.top + at.height * 0.4);
      const far = Math.hypot(x, y) || 1;
      const pull = Math.min(1, far / 120) * REACH;
      look((x / far) * pull, (y / far) * pull);
      clearTimeout(timer);
      timer = setTimeout(() => look(0, 0), LOOK_AWAY_MS);
    };
    window.addEventListener("pointermove", follow, { passive: true });
    window.addEventListener("pointerdown", follow, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerdown", follow);
    };
  }, [mood, pose]);

  useEffect(() => {
    if (pets === 0) return;
    const timer = setTimeout(() => setPetted(false), PET_MS);
    return () => clearTimeout(timer);
  }, [pets]);

  return (
    <motion.div
      key={`${pose} ${mood}`}
      ref={box}
      aria-hidden
      // Otherwise Motion lets a keyboard stop here, because it can be tapped.
      tabIndex={-1}
      className={`yk-in ${className} ${petted ? "yk-petted" : ""} ${talking ? "yk-talking" : ""} ${typing ? "yk-typing" : ""}`}
      style={
        { originY: 1, WebkitTapHighlightColor: "transparent" } as CSSProperties
      }
      whileTap={{ scaleY: 0.95, scaleX: 1.03 }}
      transition={{ type: "spring", stiffness: 380, damping: 14 }}
      onTap={() => {
        setPetted(true);
        setPets((n) => n + 1);
      }}
      dangerouslySetInnerHTML={html}
    />
  );
}
