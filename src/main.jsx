import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import App from "./App.jsx";
import Login from "./Login.jsx";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
import { createOfflineStore } from "./offline.js";
import { watchForUpdates } from "./swUpdate.js";

// Neue App-Version gleich beim Start beobachten (auch vor dem Login)
watchForUpdates(() => {
  window.__ctcUpdateReady = true;
  window.dispatchEvent(new Event("ctc:update-ready"));
});

// "Angemeldet bleiben": Bei aktiviertem Flag wird die Session in localStorage
// gespeichert (bleibt dauerhaft erhalten), sonst nur in sessionStorage (gilt bis
// der Browser/Tab geschlossen wird). Das Flag setzt der Login-Bildschirm.
export const REMEMBER_KEY = "ctc_remember";
const rememberStorage = {
  getItem(k) {
    try { return window.localStorage.getItem(k) ?? window.sessionStorage.getItem(k); }
    catch { return null; }
  },
  setItem(k, v) {
    let remember = true;
    try { remember = window.localStorage.getItem(REMEMBER_KEY) !== "0"; } catch {}
    try {
      if (remember) { window.localStorage.setItem(k, v); window.sessionStorage.removeItem(k); }
      else { window.sessionStorage.setItem(k, v); window.localStorage.removeItem(k); }
    } catch {}
  },
  removeItem(k) {
    try { window.localStorage.removeItem(k); } catch {}
    try { window.sessionStorage.removeItem(k); } catch {}
  },
};

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  // Implicit Flow: Reset-/Bestätigungslinks tragen die Sitzung im URL-Hash und
  // funktionieren so in JEDEM Browser (auch wenn die Mail-App einen anderen
  // Browser öffnet). PKCE würde denselben Browser wie beim Anfordern verlangen.
  auth: { storage: rememberStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" },
});

// ---------------------------------------------------------------------------
//  Speicher: Gerät (offline) + Cloud (Supabase). Jede Zeile gehört dem
//  angemeldeten Nutzer (user_id). Lesen kommt vom Gerät, Änderungen werden
//  in eine Warteschlange gelegt und gesendet, sobald Netz da ist. Über
//  Realtime werden Änderungen an alle Geräte desselben Kontos verteilt.
// ---------------------------------------------------------------------------
let currentUserId = null;
const offlineStore = createOfflineStore(supabase);
window.storage = offlineStore.storage;
window.kalSync = { status: offlineStore.status, now: () => offlineStore.reconnect(true) };

// Gespeicherte Anmeldung direkt lesen: Ohne Netz kann Supabase ein
// abgelaufenes Zugriffstoken nicht erneuern und meldet „keine Sitzung" –
// die App soll dann trotzdem mit den Gerätedaten starten.
const AUTH_KEY = `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`;
function storedSession() {
  try {
    const raw = rememberStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    const user = s && (s.user || (s.currentSession && s.currentSession.user));
    return user && user.id ? { ...s, user } : null;
  } catch { return null; }
}

// --- Realtime: Änderungen in der Cloud -> Gerät abgleichen -> App ---
let channel = null;
function subscribeRealtime(token) {
  unsubscribeRealtime();
  if (token) supabase.realtime.setAuth(token);
  channel = supabase
    .channel("kv-sync")
    .on("postgres_changes",
      { event: "*", schema: "public", table: "kv", filter: `user_id=eq.${currentUserId}` },
      () => offlineStore.remoteChanged())
    .subscribe();
}
function unsubscribeRealtime() {
  if (channel) { try { supabase.removeChannel(channel); } catch {} channel = null; }
}

// --- Auth-Gate ---
function Root() {
  const [session, setSession] = useState(undefined); // undefined = lädt
  const [recovery, setRecovery] = useState(false);   // Passwort-Zurücksetzen-Flow
  const [authNotice, setAuthNotice] = useState("");  // Fehler/Hinweis aus Reset-Link

  // WICHTIG: synchron im Render setzen. React führt die Effects von <App>
  // (Kind) VOR den Effects von Root (Eltern) aus – würde currentUserId erst
  // im Effect gesetzt, lädt App beim Öffnen mit user_id=null und die
  // Cloud-Daten erscheinen "weg". Hier ist die id garantiert vorher gesetzt.
  currentUserId = session?.user?.id || null;
  offlineStore.init(currentUserId);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === "PASSWORD_RECOVERY") setRecovery(true);
      if (s || e === "SIGNED_OUT") setSession(s || null);
      else setSession((cur) => cur || storedSession() || null); // offline: gespeicherte Anmeldung
    });
    // Ohne Netz versucht Supabase bis zu ~30 s, das Token zu erneuern –
    // so lange nicht warten, wenn eine Anmeldung gespeichert ist.
    const quick = setTimeout(() => setSession((cur) => (cur === undefined ? storedSession() || undefined : cur)), 2000);

    // Reset-Link auswerten: type=recovery, ?code=… (PKCE) und Fehler sichtbar machen
    (async () => {
      try {
        const h = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
        const hp = new URLSearchParams(h);
        const qp = new URLSearchParams(window.location.search);
        const errDesc = hp.get("error_description") || qp.get("error_description");
        if (errDesc) setAuthNotice(decodeURIComponent(errDesc.replace(/\+/g, " ")));
        if (hp.get("type") === "recovery" || qp.get("type") === "recovery") setRecovery(true);
        const code = qp.get("code");
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(window.location.href);
          if (error) setAuthNotice(error.message);
          else setRecovery(true);
        }
      } catch (e) {
        setAuthNotice(e?.message || String(e));
      } finally {
        const { data } = await supabase.auth.getSession();
        setSession(data.session || storedSession() || null);
      }
    })();

    return () => { clearTimeout(quick); sub.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (session) {
      subscribeRealtime(session.access_token);
      offlineStore.reconnect(true); // Warteschlange senden + abgleichen
    } else unsubscribeRealtime();
  }, [session]);

  if (session === undefined) {
    return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif', color: "rgba(15,27,48,.5)", background: "#EEF2F8" }}>Lädt …</div>;
  }
  if (recovery) return <Login supabase={supabase} recovery notice={authNotice} onDone={() => setRecovery(false)} />;
  if (!session) return <Login supabase={supabase} notice={authNotice} />;

  // key = userId -> bei Anmeldung lädt App frisch aus der Cloud
  return <App key={currentUserId} onSignOut={() => supabase.auth.signOut()} />;
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
