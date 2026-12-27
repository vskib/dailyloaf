/** New positions for the cats. A limb is a thick line with a thinner one on top, like the tail, so a position is mostly where the joints are.
 *  The head, faces, hats, collars and sneakers are the ones the sitting cat has. */
import type { Outfit } from "../core/badges";
import type { Cat } from "../core/cats";
import { COAT as C, BODY, INK as K, f, fl, l, at } from "./draw";
import { COATS, paint, type Coat } from "./coats";
import { WEAR } from "./outfits";
import { capeOf, POSE_WEAR, type PoseWear } from "./poseWear";
import type { Wear as Clothes } from "./cloth";
import {
  g,
  head,
  PAW,
  shoeR,
  half,
  wide,
  SMILING,
  CLOSED,
  COOL,
  SMILE,
  GRIN,
  HEARTS,
  POSES,
  turn,
  type Mood,
} from "./catArt";

export type Pose =
  "stand" | "wave" | "cheer" | "walk" | "stretch" | "lie" | "sleep";
const TOES = "{toes}";
/** The clothes, and how they fit here. */
type Wear = Clothes & {
  fit: PoseWear;
  capes: (how: "hanging" | "stretching" | "lying") => string;
};
type Spot = [x: number, y: number, angle?: number];

const topOf = (w: Wear) => w.top ?? BODY,
  chestOf = (w: Wear) => w.vest ?? w.top ?? BODY,
  legsOf = (w: Wear) => w.legs ?? BODY;
const tube = (d: string, color: string, w = 62) => ({
  ink: l(d, w + 22),
  fill: l(d, w, color),
});
const tail = (w: Wear, d: string, x: number, y: number) => {
  const t = tube(d, w.tail ?? C, 57);
  return turn(
    "p-tail",
    x,
    y,
    t.ink + t.fill + (w.fit.spikes ? spikes(d, w.fit.spikes) : ""),
  );
};
/** Spikes along the outside of a tail, from its path: a start, then curves. */
function spikes(d: string, color: string): string {
  const n = d.match(/-?\d+/g)!.map(Number),
    dots: [number, number, number][] = [];
  for (let i = 0; i + 7 < n.length; i += 6)
    for (let t = 0; t < 1; t += 0.02) {
      const on = (k: number) =>
        (1 - t) ** 3 * n[i + k]! +
        3 * t * (1 - t) ** 2 * n[i + k + 2]! +
        3 * t * t * (1 - t) * n[i + k + 4]! +
        t ** 3 * n[i + k + 6]!;
      const go = (k: number) =>
        (1 - t) ** 2 * (n[i + k + 2]! - n[i + k]!) +
        2 * t * (1 - t) * (n[i + k + 4]! - n[i + k + 2]!) +
        t * t * (n[i + k + 6]! - n[i + k + 4]!);
      dots.push([on(0), on(1), Math.atan2(go(1), go(0))]);
    }
  let far = 0,
    next = 78,
    out = "";
  dots.slice(1).forEach(([x, y, a], i) => {
    far += Math.hypot(x - dots[i]![0], y - dots[i]![1]);
    if (far < next) return;
    next += 66;
    out += at(
      Math.round(x + 34 * Math.sin(a)),
      Math.round(y - 34 * Math.cos(a)),
      Math.round((a * 180) / Math.PI),
      1,
      fl("M-27 6L0-38L27 6Z", color, 9),
    );
  });
  return out;
}

/** An arm from the shoulder to the paw, as an outline and a filling, so nothing shows where it meets the body or the paw. */
const arm = (
  name: string,
  w: Wear,
  d: string,
  [sx, sy]: Spot,
  [x, y, a = 0]: Spot,
) => {
  const t = tube(d, topOf(w)),
    move = (content: string) => turn(name, sx, sy, content);
  const ink = t.ink + at(x, y, a, 1, l(PAW, 22)),
    fill =
      (w.top ? t.fill : "") +
      at(x, y, a, 1, f(PAW, BODY)) +
      (w.top ? "" : t.fill) +
      at(
        x,
        y,
        a,
        1,
        (w.top ? "" : l("M0-24V4", 58, BODY)) +
          l("M-15 35L-13 61M12 35L14 61", 9, TOES) +
          (w.cuff
            ? l("M-30-22H30", 32) + l("M-30-22H30", 14, w.cuff)
            : w.top
              ? l("M-36-14H36", 11)
              : ""),
      );
  return { ink: move(ink), fill: move(fill), all: move(ink + fill) };
};
/** Opens the outline where a shoulder meets the body. */
const open = (d: string, color: string, w = 46) => l(d, w, color);
/** The sneaker, by where the ankle is. */
const shoe = (name: string, w: Wear, [x, y, a = 0]: Spot) =>
  turn(
    name,
    x,
    y,
    `<g transform="translate(${x} ${y}) rotate(${a}) translate(-588 -716)">${shoeR(w).replace("yk-foot", "p-shoe")}</g>`,
  );
const patch = (c: Coat, w: Wear, d: string) =>
  c.patch && !w.top && !w.vest ? f(d, c.patch) : "";
const chin = f(
  "M326 541C348 552 372 548 392 530L430 524C420 556 398 574 372 574C350 572 334 558 326 541Z",
  K,
);

/** A leg from the hip to the ankle, bare at the end if the clothes stop above it. */
const leg = (w: Wear, d: string, width: number) => {
  const t = tube(d, legsOf(w), width);
  if (!w.fit.short) return t;
  const n = d.match(/-?\d+/g)!.map(Number);
  const [x0, y0, x, y] = [n[0]!, n[1]!, n.at(-2)!, n.at(-1)!];
  const angle = (Math.atan2(y - y0, x - x0) * 180) / Math.PI - 90;
  const side = width / 2;
  const end =
    f(`M${-side} 0H${side}V34H${-side}Z`, BODY) +
    l(`M${-side}-13H${side}`, 7, w.fit.short) +
    l(`M${-side} 0H${side}`, 9);
  return { ink: t.ink, fill: t.fill + at(x, y - 26, angle, 1, end) };
};

/* Upright: the neck is where the sitting cat's is, so whatever it wears there fits. */
const TORSO =
  "M306 520C270 566 252 636 250 706C250 768 292 804 360 804C430 804 474 768 474 706C474 636 458 566 428 520Z";
const upright = (
  w: Wear,
  c: Coat,
  id: string,
  p: {
    near: string;
    far: string;
    nearAt: Spot;
    farAt: Spot;
    hips?: [number, number];
  },
) => {
  const [hipL, hipR] = p.hips ?? [318, 410];
  const near = leg(w, p.near, 78),
    far = leg(w, p.far, 78);
  const R = (s: string) => turn("p-leg-r", hipR, 760, s),
    L = (s: string) => turn("p-leg-l", hipL, 760, s);
  return (
    R(far.ink) +
    L(near.ink) +
    l(TORSO, 22) +
    R(far.fill + shoe("p-ankle-r", w, p.farAt)) +
    L(near.ink) +
    f(TORSO, legsOf(w)) +
    L(near.fill) +
    `<clipPath id="${id}t"><path d="${TORSO}"/></clipPath><g clip-path="url(#${id}t)">${f("M200 736C290 764 430 764 520 736V840H200Z", legsOf(w))}${patch(c, w, "M412 548C462 560 480 620 482 700C444 712 408 676 406 626C404 596 402 570 412 548Z")}${chestOf(w) !== legsOf(w) ? f("M200 500H520V736C430 764 290 764 200 736Z", chestOf(w)) : ""}${w.fit.chest ?? w.chest ?? ""}${chestOf(w) !== legsOf(w) ? l("M200 736C290 764 430 764 520 736", 9) : ""}</g>` +
    (w.fit.skirt ?? "") +
    L(shoe("p-ankle-l", w, p.nearAt)) +
    chin
  );
};
/** `low` is for a cat near the ground: only the collar shows there, not what hangs from it. */
const placed = (
  dx: number,
  dy: number,
  tilt: number,
  w: Wear,
  content: string,
  low = "",
  cut = 590,
) =>
  `<g transform="translate(${dx} ${dy})">${low && w.neck ? `<clipPath id="${low}n"><path d="M150 400H600V${cut}H150Z"/></clipPath><g clip-path="url(#${low}n)">${w.neck}</g>` : (w.neck ?? "")}<g transform="rotate(${tilt} 350 520)">${content}</g></g>`;
const zs = (dx: number, dy: number) =>
  `<g transform="translate(${dx} ${dy})">${(
    [
      [600, 250, 0.8, 1],
      [650, 190, 1.15, 2],
      [712, 116, 1.5, 3],
    ] as const
  )
    .map(([x, y, s, n]) =>
      turn(
        `yk-z yk-n${n}`,
        x,
        y,
        at(x, y, 8, s, l("M-20-22H20L-20 22H20", 13)),
      ),
    )
    .join("")}</g>`;

const TAIL_UP = "M286 764C220 800 128 780 104 704C88 648 118 604 156 612";
const LEGS = {
  near: "M314 790L300 868",
  far: "M414 790L430 858",
  nearAt: [298, 880] as Spot,
  farAt: [434, 868] as Spot,
};
const armDown = (w: Wear) =>
  arm(
    "p-arm-l",
    w,
    "M298 590C262 622 248 656 250 690",
    [298, 590],
    [250, 704, 5],
  ).all + open("M302 592L336 580", topOf(w));
const armUp = (w: Wear) =>
  arm(
    "p-arm-up",
    w,
    "M432 592C520 654 624 622 652 524",
    [436, 592],
    [658, 504, 194],
  );

const wings = (w: Wear) =>
  w.wings
    ? w.wings[0] + `<g transform="translate(-46 0)">${w.wings[1]}</g>`
    : "";
/** Both on the back of a cat on all fours, one behind the other. */
const wingsAt = (w: Wear, dx: number, dy: number) =>
  w.wings
    ? `<g transform="translate(${dx + 84} ${dy - 6})">${w.wings[0]}</g><g transform="translate(${dx} ${dy})">${w.wings[0]}</g>`
    : "";
const behind = (w: Wear) => w.capes("hanging") + wings(w);
interface Drawn {
  body: string;
  extras?: string;
  hearts?: [number, number];
  long?: boolean;
}
type Face = [eyes: string, mouth: string];
const draw: Record<Pose, (w: Wear, c: Coat, id: string, face?: Face) => Drawn> =
  {
    stand: (w, c, id, face) => ({
      body:
        behind(w) +
        tail(w, TAIL_UP, 286, 764) +
        arm(
          "p-arm-r",
          w,
          "M434 590C474 622 488 656 484 690",
          [434, 590],
          [484, 704, -5],
        ).all +
        upright(w, c, id, LEGS) +
        armDown(w) +
        placed(0, 0, 0, w, head(w, c, ...(face ?? ([half(id), COOL] as Face)))),
    }),
    wave: (w, c, id, face) => {
      const up = armUp(w);
      return {
        body:
          behind(w) +
          tail(w, TAIL_UP, 286, 764) +
          up.ink +
          upright(w, c, id, LEGS) +
          up.fill +
          armDown(w) +
          placed(
            0,
            0,
            -4,
            w,
            head(w, c, ...(face ?? ([SMILING, GRIN] as Face))),
          ),
      };
    },
    cheer: (w, c, id, face) => {
      const up = armUp(w),
        other = arm(
          "p-arm-l",
          w,
          "M302 592C220 656 112 626 80 544",
          [302, 592],
          [74, 524, 166],
        );
      return {
        body:
          behind(w) +
          tail(
            w,
            "M286 764C200 800 128 764 124 700C122 652 96 640 66 660",
            286,
            764,
          ) +
          up.ink +
          other.ink +
          upright(w, c, id, {
            near: "M314 780C292 804 274 826 264 846",
            far: "M414 780C436 800 458 818 472 834",
            nearAt: [260, 866, 12],
            farAt: [482, 848, -16],
          }) +
          up.fill +
          other.fill +
          placed(
            0,
            0,
            -5,
            w,
            head(w, c, ...(face ?? ([SMILING, GRIN] as Face))),
          ),
      };
    },
    walk: (w, c, id, face) => ({
      body:
        behind(w) +
        tail(w, TAIL_UP, 286, 764) +
        arm(
          "p-arm-r",
          w,
          "M424 590C446 626 456 656 456 690",
          [424, 590],
          [456, 704, -4],
        ).all +
        upright(w, c, id, {
          near: "M350 780L350 868",
          far: "M374 780L374 868",
          nearAt: [350, 880],
          farAt: [374, 880],
          hips: [350, 374],
        }) +
        arm(
          "p-arm-l",
          w,
          "M306 592C292 626 288 656 290 690",
          [306, 592],
          [290, 704, 4],
        ).all +
        open("M308 590L340 580", topOf(w)) +
        placed(
          0,
          0,
          0,
          w,
          head(w, c, ...(face ?? ([wide(id, 0.95), SMILE] as Face))),
        ),
    }),
    stretch: (w, c, id, face) => {
      const back = tube("M166 742C270 736 396 812 480 916", chestOf(w), 184),
        hind = leg(w, "M140 770L128 868", 90),
        far = leg(w, "M236 760L240 868", 84);
      const near = arm(
        "p-arm-l",
        w,
        "M480 936C550 980 600 1004 664 1012",
        [480, 936],
        [676, 1013, -86],
      );
      return {
        body:
          wingsAt(w, 40, 150) +
          tail(
            w,
            "M112 700C50 650 26 570 62 500C78 468 112 466 124 494",
            112,
            700,
          ) +
          turn(
            "p-leg-r",
            236,
            760,
            far.ink + far.fill + shoe("p-ankle-r", w, [240, 868]),
          ) +
          arm(
            "p-arm-r",
            w,
            "M500 916C590 950 660 976 728 987",
            [500, 916],
            [740, 989, -84],
          ).all +
          turn(
            "p-back",
            140,
            880,
            back.ink +
              hind.ink +
              near.ink +
              back.fill +
              patch(
                c,
                w,
                "M250 670C320 690 380 730 410 780C350 800 270 770 250 670Z",
              ) +
              w.capes("stretching") +
              hind.fill +
              near.fill,
          ) +
          shoe("p-ankle-l", w, [128, 880]) +
          placed(
            176,
            370,
            -6,
            w,
            head(w, c, ...(face ?? ([CLOSED, GRIN] as Face))),
            id,
          ),
        hearts: [120, 170],
        long: true,
      };
    },
    lie: (w, c, id, face) => ({
      ...lying(w, c, id, ...(face ?? ([half(id), COOL] as Face)), 0),
      hearts: [60, 330],
    }),
    sleep: (w, c, id, face) => ({
      ...lying(w, c, id, ...(face ?? ([CLOSED, COOL] as Face)), 6),
      extras: zs(-24, 180),
      hearts: [60, 330],
    }),
  };
function lying(
  w: Wear,
  c: Coat,
  id: string,
  eyes: string,
  mouth: string,
  tilt: number,
): Drawn {
  const BACK =
    "M560 1038L110 1042C32 1040-14 990-8 916C2 822 90 766 196 768C330 770 450 812 560 912Z";
  const THIGH = "M70 1030C40 956 84 876 168 878C240 880 276 930 274 1006";
  const near = arm(
    "p-arm-l",
    w,
    "M480 988C540 1006 590 1013 644 1014",
    [480, 988],
    [656, 1014, -90],
  );
  return {
    long: true,
    body:
      wingsAt(w, 60, 195) +
      tail(w, "M52 950C-14 916-44 840-20 780C-2 738 42 734 62 764", 52, 950) +
      arm(
        "p-arm-r",
        w,
        "M540 960C610 984 670 991 724 991",
        [540, 960],
        [736, 991, -88],
      ).all +
      turn(
        "p-belly",
        260,
        1042,
        l(BACK, 22) +
          near.ink +
          f(BACK, chestOf(w)) +
          patch(
            c,
            w,
            "M230 772C330 778 420 806 480 850C420 890 300 880 230 772Z",
          ) +
          w.capes("lying") +
          near.fill,
      ) +
      f(THIGH + "L240 1040L110 1034Z", legsOf(w)) +
      l(THIGH) +
      shoe("p-ankle-l", w, [218, 882]) +
      placed(192, 446, tilt, w, head(w, c, eyes, mouth), id, 580),
  };
}

export const poseArt = (
  pose: Pose,
  outfit: Outfit,
  id: string,
  cat: Cat = "yuki",
  face?: Mood,
) => {
  const w: Wear = {
      ...WEAR[outfit],
      fit: POSE_WEAR[outfit],
      capes: (how) => capeOf(outfit, how),
    },
    c = COATS[cat],
    worn = face && POSES[face](id, w),
    {
      body,
      extras = "",
      hearts = [0, 0],
      long,
    } = draw[pose](w, c, id, worn && [worn.eyes, worn.mouth || COOL]);
  return paint(
    `<svg class="yk pose p-${pose}" viewBox="-10 84 780 850" xmlns="http://www.w3.org/2000/svg">` +
      g(
        "yk-shadow",
        `<ellipse cx="370" cy="918" rx="${long ? 350 : 215}" ry="15" fill="${K}" opacity=".2"/>`,
      ) +
      g("yk-body", at(66, 34, 0, 0.84, body)) +
      g("yk-extras", extras) +
      g(
        "yk-hearts",
        `<g transform="translate(${hearts[0]} ${hearts[1]})">${HEARTS}</g>`,
      ) +
      `</svg>`,
    c,
  );
};

/** How the cat stands with a mood, for `Mascot`: it waves with its whole arm. */
export const onFeet = (mood: Mood): { pose: Pose; mood?: Mood } =>
  mood === "wave" ? { pose: "wave" } : { pose: "stand", mood };
