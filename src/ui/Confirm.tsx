import { AlertDialog } from "radix-ui";
import { useRef, type ReactNode } from "react";
import { HoldButton } from "./HoldButton";

interface Props {
  open: boolean;
  title: string;
  children: ReactNode;
  action: string;
  cancel?: string;
  /** Nothing is lost by it, so it is not red. */
  calm?: boolean;
  /** Nobody can bring it back, so the button must be held down. */
  hold?: boolean;
  onConfirm: () => void;
  /** Puts the question away. Also runs after `onConfirm`. */
  onCancel: () => void;
  /** Only when the answer was no, or the question was closed without one. */
  onNo?: () => void;
}

export function Confirm({
  open,
  title,
  children,
  action,
  cancel = "Cancel",
  calm = false,
  hold = false,
  onConfirm,
  onCancel,
  onNo,
}: Props) {
  const agreed = useRef(false);
  const close = () => {
    if (!agreed.current) onNo?.();
    agreed.current = false;
    onCancel();
  };
  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => !next && close()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/55 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <AlertDialog.Content className="fixed inset-x-5 top-1/2 z-50 mx-auto max-w-sm -translate-y-1/2 rounded-[28px] bg-card p-6 data-[state=closed]:animate-fade-out data-[state=open]:animate-pop-in">
          <AlertDialog.Title className="text-xl font-bold">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div className="mt-2 text-soft">{children}</div>
          </AlertDialog.Description>
          {/* What a hold button says needs the whole width on a small phone. */}
          <div className={`mt-6 grid gap-3 ${hold ? "" : "grid-cols-2"}`}>
            <AlertDialog.Cancel className="h-12 rounded-full bg-well font-bold">
              {cancel}
            </AlertDialog.Cancel>
            {hold ? (
              <HoldButton action={action} active={open} onDone={onConfirm} />
            ) : (
              <AlertDialog.Action
                onClick={() => {
                  agreed.current = true; // it closes right after this
                  onConfirm();
                }}
                className={`h-12 rounded-full font-bold ${calm ? "bg-fill text-on-fill" : "bg-[#bf2237] text-white"}`}
              >
                {action}
              </AlertDialog.Action>
            )}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
