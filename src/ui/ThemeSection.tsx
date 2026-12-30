import { useState } from "react";
import { DarkIcon, LightIcon, PhoneIcon, type Icon } from "./icons";
import { PopIcon } from "./PopIcon";
import { Card } from "./Section";
import { chooseTheme, themeChoice, type ThemeChoice } from "./theme";

const CHOICES: { id: ThemeChoice; label: string; icon: Icon }[] = [
  { id: "light", label: "Light", icon: LightIcon },
  { id: "dark", label: "Dark", icon: DarkIcon },
  { id: "system", label: "System", icon: PhoneIcon },
];

export const THEME_NAMES = Object.fromEntries(
  CHOICES.map(({ id, label }) => [id, label]),
) as Record<ThemeChoice, string>;

export function ThemeSection() {
  const [choice, setChoice] = useState(themeChoice);
  return (
    <Card>
      <div
        className="relative grid grid-cols-3 rounded-2xl bg-well"
        role="group"
        aria-label="Appearance"
      >
        {/* Slides to the choice. */}
        <span
          aria-hidden
          style={{
            translate: `${CHOICES.findIndex(({ id }) => id === choice) * 100}%`,
          }}
          className="absolute inset-y-0 left-0 w-1/3 rounded-2xl bg-fill transition-[translate] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
        />
        {CHOICES.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={choice === id}
            onClick={(e) => {
              // The middle of the button, as a key press has no place of its own.
              const box = e.currentTarget.getBoundingClientRect();
              chooseTheme(id, {
                x: box.left + box.width / 2,
                y: box.top + box.height / 2,
              });
              setChoice(id);
            }}
            className="relative flex h-16 flex-col items-center justify-center gap-1 rounded-2xl text-sm font-semibold transition-colors aria-pressed:text-on-fill"
          >
            <PopIcon icon={icon} size={20} pop={choice === id} /> {label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-soft">
        System matches your phone's own light or dark setting.
      </p>
    </Card>
  );
}
