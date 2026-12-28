import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import {
  AGREEMENT,
  CONTACT_EMAIL,
  PRIVACY,
  type LegalText,
} from "../core/legal";
import { AgreementIcon, CloseIcon, ShieldIcon } from "./icons";
import { Card } from "./Section";
import { SettingsRow } from "./SettingsRow";

/** Opens one of the texts over the page, which stays as it was. */
function Legal({
  text: { title, updated, short, sections },
  children,
}: {
  text: LegalText;
  /** The button that opens it. */
  children: ReactNode;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-40 overflow-y-auto bg-page outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        >
          <div className="wide:mx-auto wide:w-full wide:max-w-2xl mx-auto max-w-md space-y-4 px-4 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
            <div className="flex items-center justify-between">
              <Dialog.Title className="px-1 text-[28px] font-bold">
                {title}
              </Dialog.Title>
              <Dialog.Close
                aria-label="Close"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-card shadow-soft"
              >
                <CloseIcon size={20} />
              </Dialog.Close>
            </div>
            <div className="px-1">
              <p className="font-semibold">{short}</p>
              <p className="mt-1 text-sm text-soft">Updated {updated}</p>
            </div>
            {sections.map(({ title, lines }) => (
              <Card key={title}>
                <h2 className="mb-2 text-lg font-bold">{title}</h2>
                <div className="space-y-2 text-soft">
                  {lines.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              </Card>
            ))}
            <Card>
              <h2 className="mb-2 text-lg font-bold">Questions</h2>
              <p className="text-soft">
                "We" and "us" here mean the maker of Loaf. For questions, email{" "}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="font-semibold text-accent underline"
                >
                  Loaf's Developer
                </a>
                . Leave out your records, your PIN and other private things.
              </p>
            </Card>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Rows in Settings. */
export function LegalRows() {
  return (
    <>
      <Legal text={PRIVACY}>
        <SettingsRow icon={ShieldIcon} title={PRIVACY.title} />
      </Legal>
      <Legal text={AGREEMENT}>
        <SettingsRow icon={AgreementIcon} title={AGREEMENT.title} />
      </Legal>
    </>
  );
}

// Taller than its words, so it is easy to tap, without moving the lines apart.
const link =
  "relative font-semibold text-accent underline after:absolute after:-inset-x-1 after:-inset-y-2.5";

/** For the first screen of someone new. */
export function LegalLine() {
  return (
    <p className="mb-3 text-center text-sm text-balance text-soft">
      By continuing, you agree to the{" "}
      <Legal text={AGREEMENT}>
        <button type="button" className={link}>
          {AGREEMENT.title}
        </button>
      </Legal>
      . See also the{" "}
      <Legal text={PRIVACY}>
        <button type="button" className={link}>
          {PRIVACY.title}
        </button>
      </Legal>
      .
    </p>
  );
}
