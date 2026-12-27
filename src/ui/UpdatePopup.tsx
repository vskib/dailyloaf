import { AlertDialog } from "radix-ui";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import logo from "../../scripts/logo.svg?raw";
import { useCat } from "./cat";
import { loadNews } from "./news";
import { NewsList } from "./NewsList";
import { opened } from "./opening";
import { openingArt } from "./openingArt";
import { useToast } from "./Toast";
import { isPutAway, readLater, saveLater, UpdateContext } from "./update";
import { useBack } from "./useBack";
import { useToday } from "./useToday";

const HOUR_MS = 3_600_000;
/** If the new version has not taken over by then, reloading offers it again. */
const STUCK_MS = 10_000;

/** The cat and the paws from the logo. The message itself is the wallet. */
const PEEK = {
  __html: openingArt(logo, { id: "peek", edge: 331, view: "62 20 410 340" }),
};

/** Finds new versions and offers them on top of whatever is open, the lock screen included. It looks like the logo: the cat peeks over a
 *  wallet, and its strap is the button (see .update-wallet in index.css). "Later" puts it away until the next day or an even newer
 *  version; meanwhile the app shows a button that brings it back. It says what is new, which only the app's site knows: this is still the old version. */
export function UpdatePopup({ children }: { children: ReactNode }) {
  const toast = useToast();
  const { cat } = useCat();
  const registration = useRef<ServiceWorkerRegistration>(undefined);
  const today = useToday();
  const [later, setLater] = useState(readLater);
  /** Counts the versions found while the app is open. */
  const [found, setFound] = useState(0);
  const [asked, setAsked] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [appShows, setAppShows] = useState(false);
  // Null until the list has loaded or failed. The message waits for that, so it does not change size on the screen.
  const [news, setNews] = useState<string[] | null>(null);
  const {
    needRefresh: [ready, setReady],
    updateServiceWorker,
  } = useRegisterSW({
    // It shows only briefly, so not while the opening animation covers it.
    onOfflineReady: () => void opened.then(() => toast("Ready to use offline")),
    onRegisteredSW: (_, registered) => {
      registration.current = registered;
      // `ready` is already true when an even newer version replaces the one that waits.
      registered?.addEventListener("updatefound", () => {
        const worker = registered.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed") setFound((n) => n + 1);
        });
      });
    },
  });

  useEffect(() => {
    void opened.then(() => setAppShows(true));
  }, []);

  // Browsers only look when an app starts, but one on the home screen stays open in the background for days.
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === "hidden") return;
      if (registration.current?.waiting) setReady(true);
      registration.current?.update().catch(() => {}); // offline, so the next look will do
    };
    const timer = setInterval(look, HOUR_MS);
    document.addEventListener("visibilitychange", look);
    window.addEventListener("pageshow", look);
    window.addEventListener("online", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("pageshow", look);
      window.removeEventListener("online", look);
    };
  }, [setReady]);

  // Looks again each time the message is offered, because an even newer version may have come out since.
  useEffect(() => {
    if (!ready) return;
    let gone = false;
    void loadNews().then((lines) => {
      if (!gone) setNews((before) => lines ?? before ?? []);
    });
    return () => {
      gone = true;
    };
  }, [ready, found, asked, today]);

  const update = () => {
    if (updating) return;
    setUpdating(true);
    saveLater(null);
    setTimeout(() => location.reload(), STUCK_MS);
    const waiting = registration.current?.waiting;
    if (!waiting) return location.reload(); // already switched on from another tab
    // On the first visit the page is not yet controlled, so nothing else would reload it.
    waiting.addEventListener("statechange", () => {
      if (waiting.state === "activated") location.reload();
    });
    void updateServiceWorker();
  };

  const putAway = () => {
    if (updating) return;
    setAsked(false);
    const putOff = { day: today, lines: news ?? [] };
    setLater(putOff);
    saveLater(putOff);
  };
  const offer = useMemo(
    () => ({ waiting: ready, offer: () => setAsked(true) }),
    [ready],
  );

  const offered =
    ready &&
    news !== null &&
    appShows &&
    (asked || !isPutAway(later, today, news));
  useBack(offered, putAway);

  return (
    <UpdateContext value={offer}>
      {children}
      <AlertDialog.Root
        open={offered}
        onOpenChange={(open) => {
          if (!open) putAway();
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-[70] bg-black/55 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
          <AlertDialog.Content
            // Focus goes to the message, not to a button, so nothing looks chosen already.
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              (event.currentTarget as HTMLElement).focus();
            }}
            className="update-wallet fixed inset-x-3.5 bottom-[calc(env(safe-area-inset-bottom)+22px)] z-[70] mx-auto max-w-[420px] outline-none"
          >
            <div className="update-wallet-body">
              <AlertDialog.Title className="pr-5 text-[22px] leading-tight font-bold">
                A new version is ready
              </AlertDialog.Title>
              <AlertDialog.Description asChild>
                <div className="mt-1 pr-5 leading-snug">
                  {!!news?.length && (
                    <NewsList lines={news} most={3} className="mt-2.5 mb-3" />
                  )}
                  <p className="font-semibold text-balance">
                    It takes a few seconds. Your records stay as they are.
                  </p>
                </div>
              </AlertDialog.Description>
              <div className="mt-4.5 flex items-center justify-between">
                <AlertDialog.Cancel
                  className={`-ml-4.5 h-13 px-4.5 text-[17px] font-bold ${updating ? "invisible" : ""}`}
                >
                  Later
                </AlertDialog.Cancel>
                <button
                  type="button"
                  aria-disabled={updating}
                  onClick={update}
                  className="update-strap"
                >
                  <span aria-hidden />
                  {updating ? "Updating…" : "Update"}
                </button>
              </div>
            </div>
            <div
              aria-hidden
              className="update-peek"
              data-cat={cat}
              dangerouslySetInnerHTML={PEEK}
            />
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </UpdateContext>
  );
}
