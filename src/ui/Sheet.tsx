import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { CloseIcon, DeleteIcon } from "./icons";
import { useKeyboard } from "./useKeyboard";
import { useSwipeDown } from "./useSwipeDown";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Fills exactly the part of the screen above the keyboard while one is open. The content must fit itself to that. */
  aboveKeyboard?: boolean;
  children: ReactNode;
}

export function Sheet({
  open,
  onClose,
  aboveKeyboard = false,
  children,
}: SheetProps) {
  const area = useKeyboard(open && aboveKeyboard);
  const swipe = useSwipeDown(open, onClose);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          ref={swipe.shade}
          className="fixed inset-0 z-40 bg-black/55 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        />
        <Dialog.Content
          {...swipe.sheet}
          aria-describedby={undefined}
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            document
              .querySelector<HTMLElement>("#amount, #tell-yuki")
              ?.focus({ preventScroll: true });
          }}
          style={
            area
              ? {
                  top: area.top,
                  bottom: "auto",
                  height: area.height,
                  maxHeight: "none",
                  translate: "none",
                  paddingTop: 8,
                  paddingBottom: 8,
                }
              : undefined
          }
          className="sheet fixed inset-x-0 bottom-0 z-40 mx-auto max-h-[96dvh] max-w-md wide:top-1/2 wide:bottom-auto wide:-translate-y-1/2 wide:rounded-[32px] overflow-y-auto rounded-t-[32px] bg-card px-5 pt-4 pb-[calc(env(safe-area-inset-bottom)+16px)] outline-none data-[state=closed]:animate-sheet-out data-[state=open]:not-data-pulled:animate-sheet-in"
        >
          {/* In the space above the title, so it takes no room. */}
          <div
            data-grab
            aria-hidden
            className="absolute inset-x-0 top-0 flex h-4 touch-none justify-center pt-1.5"
          >
            <span className="h-1 w-9 rounded-full bg-line" />
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The title and the amount of a long form. They stay in sight while the rest scrolls, so what is typed can be seen. */
export function StickyTop({ children }: { children: ReactNode }) {
  return (
    <div className="sticky -top-4 z-10 -mx-5 -mt-4 bg-card px-5 pt-4 pb-1">
      {children}
    </div>
  );
}

/** The button that saves a long form. It stays in sight on a small phone, where the form is longer than the screen. On a phone on its
 *  side there would be no room left for the form. */
export function StickyBottom({ children }: { children: ReactNode }) {
  return (
    <div className="sticky -bottom-[calc(env(safe-area-inset-bottom)+16px)] z-10 -mx-5 -mb-[calc(env(safe-area-inset-bottom)+16px)] bg-card px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] low:static">
      {children}
    </div>
  );
}

export function SheetHeader({
  title,
  onDelete,
  deleteLabel,
}: {
  title: string;
  onDelete?: () => void;
  deleteLabel?: string;
}) {
  return (
    <div
      data-grab
      className="relative flex touch-none items-center justify-between"
    >
      <Dialog.Close
        aria-label="Close"
        className="press grid size-11 shrink-0 place-items-center rounded-full bg-well"
      >
        <CloseIcon size={20} />
      </Dialog.Close>
      <Dialog.Title className="min-w-0 px-2 text-center text-lg leading-tight font-bold">
        {title}
      </Dialog.Title>
      {onDelete ? (
        <button
          type="button"
          aria-label={deleteLabel}
          onClick={onDelete}
          className="press grid size-11 shrink-0 place-items-center rounded-full bg-bad-tint text-bad"
        >
          <DeleteIcon size={20} />
        </button>
      ) : (
        <span className="size-11 shrink-0" />
      )}
    </div>
  );
}
