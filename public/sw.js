// Push-only service worker: shows deal alerts and opens the matching page on click.
// Deliberately no fetch handler / caching (an old caching SW once served stale pages).
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data && event.data.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "VrebajPopust", {
      body: data.body || "",
      icon: "/apple-touch-icon.png",
      badge: "/favicon-32x32.png",
      data: { url: data.url || "/" },
      tag: "vrebaj-deals", // a newer alert replaces an unread older one
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const same = wins.find((w) => w.url === url);
      return same ? same.focus() : self.clients.openWindow(url);
    })
  );
});
