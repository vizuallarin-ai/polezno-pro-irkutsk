/** Only call from an authenticated private owner app. Product installation remains a separate gate. */
export type BadgeNavigator = { setAppBadge?: (count?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
export async function publishOwnerBadge(nav: BadgeNavigator, count: number | null, privateStandalone: boolean): Promise<boolean> {
  if (!privateStandalone || typeof nav.clearAppBadge !== "function" || typeof nav.setAppBadge !== "function") return false;
  try {
    if (count === null || !Number.isSafeInteger(count) || count <= 0) await nav.clearAppBadge();
    else await nav.setAppBadge(count);
    return true;
  } catch { return false; }
}
