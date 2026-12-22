// ===========================================================================
//  swUpdate.js – neue App-Version erkennen und laden
//  Der Service Worker liefert zuerst die gespeicherte Version aus und lädt
//  eine neue im Hintergrund. Sobald sie übernommen hat, lädt die App neu:
//  direkt, wenn sie gerade geöffnet wurde (bzw. im Hintergrund ist) und kein
//  Formular offen ist – sonst erscheint ein Hinweis mit „Neu laden".
// ===========================================================================
const sw = () => (typeof navigator !== "undefined" && "serviceWorker" in navigator ? navigator.serviceWorker : null);

export function checkForUpdate() {
  const s = sw();
  if (!s) return Promise.resolve();
  return s.getRegistrations()
    .then((rs) => Promise.all(rs.map((r) => r.update().catch(() => {}))))
    .catch(() => {});
}

export function watchForUpdates(onReady) {
  const s = sw();
  if (!s) return () => {};
  const hadController = !!s.controller; // beim allerersten Start nichts tun
  let shownAt = Date.now(), done = false;
  const onChange = () => {
    if (!hadController || done) return;
    const fresh = Date.now() - shownAt < 15000;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement && document.activeElement.tagName) || "");
    const busy = typing || !!document.querySelector('[role="dialog"], [role="alertdialog"]');
    if (!busy && (fresh || document.visibilityState === "hidden")) {
      done = true;
      window.location.reload();
    } else onReady();
  };
  const onVis = () => {
    if (document.visibilityState !== "visible") return;
    shownAt = Date.now();
    checkForUpdate();
  };
  s.addEventListener("controllerchange", onChange);
  document.addEventListener("visibilitychange", onVis);
  const iv = setInterval(checkForUpdate, 30 * 60 * 1000);
  return () => {
    s.removeEventListener("controllerchange", onChange);
    document.removeEventListener("visibilitychange", onVis);
    clearInterval(iv);
  };
}

// „App neu laden": nach neuer Version suchen, auf sie warten (max. ms), dann laden
export async function updateAndReload(ms = 10000) {
  const s = sw();
  if (s) {
    try {
      const hadController = !!s.controller;
      const changed = new Promise((res) => s.addEventListener("controllerchange", res, { once: true }));
      const rs = await s.getRegistrations();
      await Promise.all(rs.map((r) => r.update().catch(() => {})));
      if (hadController && rs.some((r) => r.installing || r.waiting)) {
        await Promise.race([changed, new Promise((res) => setTimeout(res, ms))]);
      }
    } catch { /* egal – trotzdem neu laden */ }
  }
  window.location.reload();
}
