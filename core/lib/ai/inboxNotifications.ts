export type InboxNotificationPermission =
  | NotificationPermission
  | "unsupported";

export interface InboxDeltaInput {
  currentCount: number;
  lastSeenCount: number | null;
  alertsEnabled: boolean;
  permission: InboxNotificationPermission;
}

export interface InboxDeltaResult {
  shouldNotify: boolean;
  delta: number;
  nextSeenCount: number;
}

/**
 * Pure transition deciding whether a browser alert should fire for new Requests Inbox items.
 * Never notifies on initial baseline initialization (`lastSeenCount === null`) or when count drops/matches.
 */
export function computeInboxNotificationDelta(
  input: InboxDeltaInput
): InboxDeltaResult {
  const safeCurrent = Math.max(0, Math.floor(Number(input.currentCount) || 0));
  if (input.lastSeenCount === null) {
    return {
      shouldNotify: false,
      delta: 0,
      nextSeenCount: safeCurrent,
    };
  }
  const safeLast = Math.max(0, Math.floor(Number(input.lastSeenCount) || 0));
  const delta = Math.max(0, safeCurrent - safeLast);
  const canAlert =
    delta > 0 && input.alertsEnabled && input.permission === "granted";

  return {
    shouldNotify: canAlert,
    delta,
    nextSeenCount: safeCurrent,
  };
}

function enabledStorageKey(domainName: string): string {
  return `bt:inbox:alerts:${domainName.trim().toLowerCase()}`;
}

function seenStorageKey(domainName: string): string {
  return `bt:inbox:seen:${domainName.trim().toLowerCase()}`;
}

export function isBrowserNotificationSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof Notification !== "undefined" &&
    typeof Notification.requestPermission === "function"
  );
}

export function getBrowserNotificationPermission(): InboxNotificationPermission {
  if (!isBrowserNotificationSupported()) return "unsupported";
  return Notification.permission;
}

export function getInboxAlertsEnabled(domainName: string): boolean {
  if (typeof window === "undefined" || !domainName) return false;
  try {
    const stored = window.localStorage.getItem(enabledStorageKey(domainName));
    if (stored === "false") return false;
    if (stored === "true") return true;
    // Default ON once browser permission is granted unless explicitly disabled
    return getBrowserNotificationPermission() === "granted";
  } catch {
    return false;
  }
}

export function setInboxAlertsEnabled(
  domainName: string,
  enabled: boolean
): void {
  if (typeof window === "undefined" || !domainName) return;
  try {
    window.localStorage.setItem(
      enabledStorageKey(domainName),
      enabled ? "true" : "false"
    );
  } catch {
    // ignore storage errors
  }
}

export function getLastSeenInboxCount(domainName: string): number | null {
  if (typeof window === "undefined" || !domainName) return null;
  try {
    const raw = window.localStorage.getItem(seenStorageKey(domainName));
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
  } catch {
    return null;
  }
}

export function setLastSeenInboxCount(domainName: string, count: number): void {
  if (typeof window === "undefined" || !domainName) return;
  try {
    window.localStorage.setItem(
      seenStorageKey(domainName),
      String(Math.max(0, Math.floor(count)))
    );
  } catch {
    // ignore storage errors
  }
}

export function showInboxBrowserNotification(params: {
  domainName: string;
  title: string;
  body: string;
  onClick?: () => void;
}): boolean {
  if (getBrowserNotificationPermission() !== "granted") return false;
  try {
    const notification = new Notification(params.title, {
      body: params.body,
      tag: `basetree-inbox-${params.domainName.toLowerCase()}`,
    });
    notification.onclick = () => {
      try {
        window.focus();
      } catch {}
      params.onClick?.();
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}
