/* OG Shoeswear: shows new-order notifications on the owner's phone or computer. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("push", e => {
  let msg = { title: "OG Shoeswear", body: "", url: "/admin/orders" };
  try { msg = { ...msg, ...e.data.json() }; } catch { /* plain text or empty */ }
  e.waitUntil(self.registration.showNotification(msg.title, {
    body: msg.body,
    icon: "/assets/icon-192.png",
    badge: "/assets/icon-192.png",
    tag: msg.tag,
    renotify: Boolean(msg.tag),
    data: { url: msg.url }
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/admin/orders", self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) {
      if (new URL(w.url).origin === self.location.origin && "focus" in w) {
        await w.focus();
        return w.navigate(url);
      }
    }
    return self.clients.openWindow(url);
  })());
});
