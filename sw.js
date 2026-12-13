const key = "impulse-" + self.registration.scope + "-v5";
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((c) =>
        c.addAll([
          "./",
          "index.html",
          "app.js",
          "scales.js",
          "Comfortaa.ttf",
          "OFL-Comfortaa.txt",
          "icons.js",
          "brain.js",
          "model.js",
          "LICENSE-brain.txt",
          "data.js",
          "style.css",
          "manifest.webmanifest",
          "180.png",
          "192.png",
          "512.png",
        ]),
      )
      .then(() => self.skipWaiting()),
  );
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((a) =>
        Promise.all(
          a
            .filter(
              (x) =>
                x.startsWith("impulse-" + self.registration.scope + "-v") &&
                x !== key,
            )
            .map((x) => caches.delete(x)),
        ),
      )
      .then(() => self.clients.claim()),
  );
self.onfetch = (e) => {
  if (
    e.request.method === "GET" &&
    e.request.url.startsWith(self.registration.scope)
  )
    e.respondWith(
      caches
        .open(key)
        .then(
          async (c) =>
            (await c.match(e.request, { ignoreSearch: true })) ||
            fetch(e.request),
        ),
    );
};
