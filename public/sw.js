// Service worker ساده برای نصب‌پذیری (PWA) و صفحه آفلاین
const OFFLINE = `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>فروشگاه عظیمی</title><body style="font-family:sans-serif;background:#0b1f4b;color:#f6d77a;display:grid;place-items:center;height:100vh;text-align:center"><div><h1>فروشگاه عظیمی</h1><p style="color:#fff">اتصال اینترنت برقرار نیست. لطفاً دوباره تلاش کنید.</p></div></body></html>`;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.mode !== "navigate") return;
  e.respondWith(fetch(req).catch(() => new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } })));
});
