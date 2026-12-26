import { useState } from "react";
import { SoundIcon, SoundOffIcon } from "./icons";
import { PopIcon } from "./PopIcon";
import { Card } from "./Section";
import { chooseSound, soundIsOn } from "./sound";

const CHOICES = [
  { on: true, label: "On", icon: SoundIcon },
  { on: false, label: "Off", icon: SoundOffIcon },
];

export function SoundSection() {
  const [current, setCurrent] = useState(soundIsOn);
  return (
    <Card>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Sound">
        {CHOICES.map(({ on, label, icon }) => (
          <button
            key={label}
            type="button"
            aria-pressed={current === on}
            onClick={() => {
              chooseSound(on);
              setCurrent(on);
            }}
            className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-well text-sm font-semibold aria-pressed:bg-collar aria-pressed:text-collar-ink"
          >
            <PopIcon icon={icon} size={20} pop={current === on} /> {label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-soft">
        Soft sounds while the app opens. Some phones, like iPhones, keep them
        silent.
      </p>
    </Card>
  );
}
