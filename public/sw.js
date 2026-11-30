// Service worker de KÓSMOS: permite instalar la app y abrirla sin conexión.
const CACHE = "kosmos-v2";
const PAGES = ["/", "/login", "/materias", "/calendario", "/tareas", "/recursos", "/finanzas", "/logros-y-metas"];
const OFFLINE_URLS = [...PAGES, "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png", "/brand/kosmos-mark.webp"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(OFFLINE_URLS)));
  self.skipWaiting();
});

// Conserva páginas y scripts guardados del caché anterior (salvo íconos, que cambian con el tema).
async function migrateCache(key) {
  const [previous, current] = await Promise.all([caches.open(key), caches.open(CACHE)]);
  for (const request of await previous.keys()) {
    if (new URL(request.url).pathname.startsWith("/icons/") || new URL(request.url).pathname.startsWith("/brand/") || (await current.match(request))) continue;
    const response = await previous.match(request);
    if (response) await current.put(request, response);
  }
  await caches.delete(key);
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map(migrateCache)))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Archivos estáticos con hash: primero caché.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/brand/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
    return;
  }

  // Páginas: primero red, y si no hay conexión, la última versión guardada.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request, { ignoreSearch: true });
          if (cached) return cached;
          // /materias/[id] sin copia: se abre la lista de materias en lugar del inicio.
          const section = PAGES.find((page) => page !== "/" && url.pathname.startsWith(`${page}/`));
          return (await caches.match(section ?? "/")) || Response.error();
        }),
    );
  }
});

// Recordatorios: muestra el aviso que manda el servidor y, al tocarlo, abre la sección indicada.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "KÓSMOS", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      tag: "kosmos-recordatorio",
      renotify: true,
      data: { url: data.url || "/calendario" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      const client = clients.find((item) => new URL(item.url).origin === self.location.origin);
      if (!client) return self.clients.openWindow(url);
      await client.focus();
      if ("navigate" in client) await client.navigate(url).catch(() => {});
    }),
  );
});
