import { useCallback, useEffect, useState, type ReactNode } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Archive, Hourglass, Inbox, LoaderCircle, LogOut, Menu, PackageX, Repeat, Settings } from "lucide-react";
import { api, ileTemu, godzinOd, type Liczniki, type Uzytkownik } from "./api";
import { inicjal, useInterval, useToast } from "./wspolne";
import { Logowanie } from "./Logowanie";
import { Instalacja } from "./Instalacja";
import { Lista } from "./Lista";
import { RozmowaWidok } from "./RozmowaWidok";
import { Ustawienia } from "./Ustawienia";
import { Regularne } from "./Regularne";

type Start = { configured: boolean; stage: "install" | "login" | "totp" | "ok"; user: Uzytkownik | null };

export default function App() {
  const [start, setStart] = useState<Start | null>(null);
  const [blad, setBlad] = useState("");
  useEffect(() => { api<Start>("status").then(setStart, (e: Error) => setBlad(e.message)); }, []);

  if (blad) return <div className="auth"><div className="card auth-card"><div className="alert error"><span>{blad}</span></div></div></div>;
  if (!start) return <div className="auth"><LoaderCircle className="spin" /></div>;
  if (start.stage === "install") return <Instalacja />;
  if (start.stage !== "ok" || !start.user) return <Logowanie start={start.stage === "totp" ? "totp" : "login"} onZalogowany={(user) => setStart({ ...start, stage: "ok", user })} />;
  return <Panel user={start.user} onWyloguj={() => setStart({ ...start, stage: "login", user: null })} />;
}

const TYTULY: Record<string, [string, string]> = {
  do_odpisania: ["Do odpisania", "Klient czeka na odpowiedź"],
  moje: ["Moje", "Przypisane do Ciebie"],
  w_trakcie: ["W trakcie", "Odpowiedzieliśmy — czekamy na klienta"],
  zamknieta: ["Zamknięte", "Archiwum rozmów"],
  amazon_reklamacje: ["Amazon reklamacje", "Otwarte reklamacje z Amazona"],
  rozmowa: ["Rozmowa", "Szczegóły sprawy"],
  ustawienia: ["Ustawienia", "Konta i połączenie z n8n"],
  regularne: ["Regularne", "Stałe czynności — codzienne i cotygodniowe"],
};

function Panel({ user, onWyloguj }: { user: Uzytkownik; onWyloguj: () => void }) {
  const toast = useToast();
  const [liczniki, setLiczniki] = useState<Liczniki | null>(null);
  const [ingest, setIngest] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  const odswiez = useCallback(() => {
    api<{ liczniki: Liczniki; ostatni_ingest: string | null }>("liczniki").then((r) => { setLiczniki(r.liczniki); setIngest(r.ostatni_ingest); }, () => {});
  }, []);
  useEffect(odswiez, [odswiez, loc.pathname]);
  useInterval(odswiez, 30000);
  useEffect(() => { setMenu(false); }, [loc.pathname]);
  useEffect(() => {
    const n = liczniki?.do_odpisania ?? 0;
    document.title = n ? `(${n}) BOK · Twoja Firma` : "BOK · Twoja Firma";
  }, [liczniki]);

  const wyloguj = async () => {
    try { await api("logout", { body: {} }); onWyloguj(); } catch (e) { toast("error", (e as Error).message); }
  };
  const klucz = loc.pathname.startsWith("/rozmowa") ? "rozmowa" : loc.pathname.startsWith("/ustawienia") ? "ustawienia" : (loc.pathname.split("/")[1] || "do_odpisania");
  const [tytul, podtytul] = TYTULY[klucz] ?? TYTULY.do_odpisania;
  // n8n wysyła wiadomość, gdy przyjdzie mail. Brak przez kilka godzin w dzień roboczy bywa normalny,
  // więc to tylko podpowiedź, nie alarm.
  const h = godzinOd(ingest);
  const stanN8n = !ingest ? "off" : h > 24 ? "warn" : "";

  const link = (to: string, ikona: ReactNode, nazwa: string, n?: number, goraco = false) => (
    <NavLink to={to} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
      {ikona}<span>{nazwa}</span>{n !== undefined && n > 0 && <span className={`nav-count${goraco ? " hot" : ""}`}>{n}</span>}
    </NavLink>
  );

  return (
    <div className="app-shell">
      <aside className={`sidebar${menu ? " open" : ""}`}>
        <div className="brand"><img className="brand-mark" src="/favicon.svg?v=3" alt="" /><div><strong>BOK · Twoja Firma</strong><small>obsługa klienta</small></div></div>
        <nav className="sidebar-nav">
          <div className="nav-group">
            <div className="nav-label">BOK</div>
            {link("/do_odpisania", <Inbox size={17} />, "Do odpisania", liczniki?.do_odpisania, true)}
            {link("/w_trakcie", <Hourglass size={17} />, "W trakcie", liczniki?.w_trakcie)}
            {link("/zamknieta", <Archive size={17} />, "Zamknięte")}
            {link("/amazon_reklamacje", <PackageX size={17} />, "Amazon reklamacje", liczniki?.amazon_reklamacje)}
          </div>
          <div className="nav-group">
            <div className="nav-label">Panel</div>
            {link("/regularne", <Repeat size={17} />, "Regularne")}
            {link("/ustawienia", <Settings size={17} />, "Ustawienia")}
          </div>
        </nav>
        <div className="sidebar-foot">
          <span className="avatar accent">{inicjal(user.nazwa)}</span>
          <div className="sidebar-user"><strong>{user.nazwa}</strong><small>{user.rola === "admin" ? "administrator" : "BOK"}</small></div>
          <button className="btn ghost icon" onClick={wyloguj} title="Wyloguj" aria-label="Wyloguj"><LogOut size={16} /></button>
        </div>
      </aside>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <div className="main-shell">
        <header className="topbar">
          <button className="btn ghost icon mobile-menu" onClick={() => setMenu(true)} aria-label="Menu"><Menu size={18} /></button>
          <div><h1>{tytul}</h1><span className="sub">{podtytul}</span></div>
          <div className="topbar-actions">
            <div className="sync" title={ingest ? `Ostatnia wiadomość z n8n: ${new Date(ingest).toLocaleString("pl-PL")}` : "n8n jeszcze nic nie przysłał"}>
              <i className={`dot ${stanN8n}`} /><span>{ingest ? `n8n: ostatnia wiadomość ${ileTemu(ingest)} temu` : "n8n: brak wiadomości"}</span>
            </div>
          </div>
        </header>
        <Routes>
          <Route path="/" element={<Navigate to="/do_odpisania" replace />} />
          {(["do_odpisania", "w_trakcie", "zamknieta", "amazon_reklamacje"] as const).map((w) => (
            <Route key={w} path={`/${w}`} element={<Lista widok={w} user={user} />} />
          ))}
          <Route path="/rozmowa/:id" element={<RozmowaWidok user={user} onZmiana={odswiez} />} />
          <Route path="/ustawienia" element={<Ustawienia user={user} />} />
          <Route path="/regularne" element={<Regularne />} />
          <Route path="*" element={<Navigate to="/do_odpisania" replace />} />
        </Routes>
      </div>
    </div>
  );
}
