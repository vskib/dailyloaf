import type { AppData } from "../core/types";

/** Whether Loaf should ask to be put on the Home Screen. An iPhone keeps the records of Safari and of the installed app apart, so it is
 *  best done before there are any. */
const KEY = "yuki-install-seen";

export const isBrowserOnIphone = (
  userAgent: string,
  installed: boolean,
): boolean => /iPhone/.test(userAgent) && !installed;

export const canInstall = (): boolean =>
  isBrowserOnIphone(
    navigator.userAgent,
    (navigator as { standalone?: boolean }).standalone === true ||
      matchMedia("(display-mode: standalone)").matches,
  );

/** Something that would be missed in an app that starts empty. */
export const hasRecords = (data: AppData): boolean =>
  data.plan !== null ||
  [data.incomes, data.expenses, data.transfers].some((list) => list.length > 0);

export function installSeen(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function markInstallSeen() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // Storage is blocked, so the guide may show again next time.
  }
}
