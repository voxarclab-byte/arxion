export async function haptic(enabled: boolean): Promise<void> {
  if (!enabled || typeof window === "undefined") return;
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
      await Haptics.impact({ style: ImpactStyle.Light });
      return;
    }
  } catch {
    // Web fallback below.
  }
  navigator.vibrate?.(10);
}

export async function shareLink(data: { title: string; url: string; text?: string }): Promise<"shared" | "copied" | "failed"> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title: data.title, text: data.text, url: data.url, dialogTitle: "Share this paper" });
      return "shared";
    }
  } catch {
    // Fall through to the browser share sheet or clipboard.
  }
  try {
    if (navigator.share) {
      await navigator.share(data);
      return "shared";
    }
    await navigator.clipboard.writeText(data.url);
    return "copied";
  } catch {
    return "failed";
  }
}

export async function scheduleDigest(hour: number): Promise<"scheduled" | "browser" | "denied" | "unsupported"> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== "granted") return "denied";
      await LocalNotifications.cancel({ notifications: [{ id: 4101 }] });
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 4101,
            title: "Arxion",
            body: "Today’s research digest is ready.",
            schedule: { on: { hour, minute: 0 }, repeats: true, allowWhileIdle: true },
            extra: { path: "/digest" },
          },
        ],
      });
      return "scheduled";
    }
  } catch {
    // Continue with the browser path.
  }
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  try {
    const registration = await navigator.serviceWorker?.ready;
    const periodic = registration as (ServiceWorkerRegistration & {
      periodicSync?: { register: (tag: string, options: { minInterval: number }) => Promise<void> };
    }) | undefined;
    if (periodic?.periodicSync) {
      await periodic.periodicSync.register("arxion-digest", { minInterval: 12 * 60 * 60 * 1000 });
    }
  } catch {
    // Periodic sync is optional. The in-app reminder still works while Arxion is open.
  }
  return "browser";
}

export async function cancelDigest(): Promise<void> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      await LocalNotifications.cancel({ notifications: [{ id: 4101 }] });
    }
  } catch {
    // Nothing scheduled.
  }
}

export function notifyDigest(body: string): void {
  if (typeof window === "undefined" || Notification.permission !== "granted") return;
  const notification = new Notification("Arxion", { body, icon: "/icons/icon-192.png" });
  notification.onclick = () => {
    window.focus();
    window.location.assign(new URL("/digest", window.location.origin).href);
  };
}
