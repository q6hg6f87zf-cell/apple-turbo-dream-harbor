// Tyrone's holler: shows "Brent's LIVE" when the site sends one, and opens the LIVE when it's tapped. Also says when Brent has answered a ticket.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data.json();
  } catch {
    d = { body: "Brent's LIVE, partner." };
  }
  e.waitUntil(self.registration.showNotification(d.title || "Moon Squad", { body: d.body, icon: "/icon-192.png", badge: "/icon-192.png", tag: d.tag || "live", renotify: true, data: { url: d.url || "/" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(e.notification.data.url));
});
