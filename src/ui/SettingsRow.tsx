import type { ComponentProps, ReactNode } from "react";
import { OpenIcon, type Icon } from "./icons";
import { PopIcon } from "./PopIcon";

export function SettingsGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <h2 className="mb-1.5 px-4 font-sans text-sm font-semibold text-soft">
        {title}
      </h2>
      <div className="overflow-hidden rounded-[20px] bg-card shadow-card">
        {children}
      </div>
    </section>
  );
}

/** Takes a button's other props too, so a dialog can use it as its trigger. */
export function SettingsRow({
  icon,
  title,
  value,
  ...button
}: {
  icon: Icon;
  title: string;
  /** How it stands now. */
  value?: string;
} & Omit<ComponentProps<"button">, "value">) {
  return (
    <button
      type="button"
      {...button}
      className="flex min-h-14 w-full items-center gap-3 border-line px-4 py-2 text-left not-first:border-t active:bg-well"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-tile text-white">
        <PopIcon icon={icon} size={18} />
      </span>
      <span className="shrink-0 font-semibold">{title}</span>
      <span className="min-w-0 flex-1 truncate text-right text-soft">
        {value}
      </span>
      <OpenIcon size={18} className="shrink-0 text-soft" />
    </button>
  );
}
