import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  Boxes, ClipboardCheck, LayoutDashboard, Link2, ClipboardList, Container, Factory, KeyRound, Layers, LogOut, Menu, Moon, PackageCheck, PackagePlus, ScrollText, Settings, ShoppingCart, Sun, Truck, UserCog, Users, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api } from "./api";
import type { Dane, Rola, Uzytkownik } from "./types";
import type { Ctx } from "./ui";
import { kolorGrupy, zmienne } from "./kolory";
import Tablica from "./pages/Tablica";
import WDrodze from "./pages/WDrodze";
import Przyjete from "./pages/Przyjete";
import Dostepy from "./pages/Dostepy";
import WBudowie from "./pages/WBudowie";
import Pulpit from "./pages/Pulpit";
import Powiazania from "./pages/Powiazania";
import Stany from "./pages/Stany";
import Przyjecie from "./pages/Przyjecie";
import Remanent from "./pages/Remanent";
import Dziennik from "./pages/Dziennik";
import Produkty from "./pages/Produkty";
import Konta from "./pages/Konta";
import UstawieniaPage from "./pages/Ustawienia";
import MojeKonto from "./pages/MojeKonto";

interface Zakladka {
  id: string; // = funkcja z FUNKCJE (dostępy) albo zakładka tylko dla admina
  grupa: string;
  nazwa: string;
  tylkoAdmin?: boolean;
  szeroka?: boolean; // strona na całą szerokość (Kanban)
  dlaWszystkich?: boolean;
  ikona: LucideIcon;
  widok: (ctx: Ctx) => React.ReactNode;
  licznik?: (d: Dane) => number;
}

const ZAKLADKI: Zakladka[] = [
  { id: "pulpit", grupa: " ", nazwa: "Pulpit", dlaWszystkich: true, ikona: LayoutDashboard, widok: (c) => <Pulpit {...c} />,
    licznik: (d) => d.zamowienia.filter((z) => z.alert).length },
  { id: "zamow", grupa: "Zakupy", nazwa: "Zamówienia", szeroka: true, ikona: ShoppingCart, widok: (c) => <Tablica {...c} />,
    licznik: (d) => d.produkty.filter((p) => p.status === "zamowic").length },
  { id: "droga", grupa: "Zakupy", nazwa: "W drodze", ikona: Truck, widok: (c) => <WDrodze {...c} />,
    // do zrobienia: brak terminu dostawy albo „przyszło mniej”
    licznik: (d) => d.zamowienia.filter((z) => ["w_drodze", "czesciowo", "braki"].includes(z.status) && (!z.termin || z.alert)).length },
  { id: "przyjete", grupa: "Zakupy", nazwa: "Przyjęte przez magazyn", ikona: ClipboardCheck, widok: (c) => <Przyjete {...c} /> },
  { id: "stany", grupa: "Zakupy", nazwa: "Stany", ikona: Boxes, widok: (c) => <Stany {...c} straty={c.dane.user.dostepy.includes("strata")} /> },
  { id: "przyjecie", grupa: "Hala 1", nazwa: "Przyjęcie dostaw", szeroka: true, ikona: PackageCheck, widok: (c) => <Przyjecie {...c} />,
    licznik: (d) => d.zamowienia.filter((z) => ["w_drodze", "czesciowo", "braki"].includes(z.status)).length },
  // Produkcja (produkcja — kierownik produkcji, tektura) i Hala 2 (magazynier Hali 2): na razie plan zakładek, dokończymy.
  { id: "produkcja-plan", grupa: "Produkcja", nazwa: "Plan produkcji", ikona: Factory, widok: () => <WBudowie tytul="Plan produkcji" punkty={[
    "System sam wylicza, czego brakuje na Hali 2 (produkty z Produkcji) — nikt nie musi kierownikowi produkcji zgłaszać braków.",
    "Lista „do zrobienia” od najpilniejszego, z ilością do 100%.",
    "kierownik produkcji rozpisuje zadania na maszyny (walcówka, rotacja, sloter, sklejarka…).",
  ]} /> },
  { id: "produkcja-zrobione", grupa: "Produkcja", nazwa: "Zrobione i w transporcie", ikona: Truck, widok: () => <WBudowie tytul="Zrobione i w transporcie" punkty={[
    "Oznaczenie „zrobione” z ilością — produkt przybywa na Orkanie.",
    "„Wysłane na Halę 2” — towar jest w drodze, liczy się do procentu i nie wraca na listę braków.",
  ]} /> },
  { id: "produkcja-tektura", grupa: "Produkcja", nazwa: "Tektura", ikona: Layers, widok: () => <WBudowie tytul="Tektura" punkty={[
    "Stany tektury (osoba od tektury) — schodzą same przy produkcji, według zużycia na sztukę.",
    "Lista do zamówienia tektury i przyjęcie dostaw, jak w zakupach.",
  ]} /> },
  { id: "hala2-przyjecie", grupa: "Hala 2", nazwa: "Przyjęcie z produkcji", ikona: PackageCheck, widok: () => <WBudowie tytul="Przyjęcie z produkcji" punkty={[
    "magazynier Hali 2 widzi, co Produkcja wysłała, i wpisuje, ile naprawdę przyjechało (SKU, ilość, Enter).",
    "Stan Hali 2 rośnie, Produkcja dostaje potwierdzenie.",
  ]} /> },
  { id: "hala2-palety", grupa: "Hala 2", nazwa: "Kompletowanie palet", ikona: Container, widok: () => <WBudowie tytul="Kompletowanie palet" punkty={[
    "Lista palet do skompletowania (zamówienia paletowe) z pozycjami i ilościami.",
    "Odhaczanie pozycji — towar schodzi ze stanu Hali 2.",
  ]} /> },
  { id: "hala2-stany", grupa: "Hala 2", nazwa: "Stany Hali 2", ikona: Boxes, widok: () => <WBudowie tytul="Stany Hali 2" punkty={[
    "Stany produktów z Hali 2 (pizza, kartony na torty, produkcja własna) z kolorami jak w zakupach.",
    "Remanent i straty dla Hali 2.",
  ]} /> },
  { id: "remanent", grupa: "Admin", nazwa: "Remanent", ikona: ClipboardList, widok: (c) => <Remanent {...c} /> },
  { id: "dziennik", grupa: "Admin", nazwa: "Dziennik ruchów", ikona: ScrollText, widok: (c) => <Dziennik {...c} /> },
  { id: "powiazania", grupa: "Admin", nazwa: "Powiązania", szeroka: true, ikona: Link2, widok: (c) => <Powiazania {...c} /> },
  { id: "produkty", grupa: "Admin", nazwa: "Produkty", ikona: PackagePlus, widok: (c) => <Produkty {...c} /> },
  { id: "konta", grupa: "Admin", nazwa: "Konta", tylkoAdmin: true, ikona: Users, widok: (c) => <Konta {...c} /> },
  { id: "dostepy", grupa: "Admin", nazwa: "Dostępy", tylkoAdmin: true, ikona: KeyRound, widok: (c) => <Dostepy {...c} /> },
  { id: "ustawienia", grupa: "Admin", nazwa: "Ustawienia", tylkoAdmin: true, ikona: Settings, widok: (c) => <UstawieniaPage {...c} /> },
  { id: "konto", grupa: "", nazwa: "Moje konto", dlaWszystkich: true, ikona: UserCog, widok: (c) => <MojeKonto {...c} /> },
];


const ROLA_NAZWA: Record<Rola, string> = { admin: "Admin", zakupy: "Zakupy", hala1: "Hala 1", produkcja: "Produkcja", hala2: "Hala 2", pracownik: "Pracownik" };
const zHasha = () => window.location.hash.replace(/^#\/?/, "");

/** Logo: kafelki + nazwa. Podmień na swoje logo (plik w public/ i <img>). */
function Logo({ szer }: { jasne?: boolean; szer?: number }) {
  return <span className="logo-tekst" style={{ width: szer, display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700 }}><img src="/favicon.svg" alt="" style={{ width: 26, height: 26, flex: "none" }} />Remanent</span>;
}

/** Motyw jasny / ciemny — atrybut na <html>, zapamiętany w przeglądarce. */
function useMotyw() {
  const [ciemny, setCiemny] = useState(() => document.documentElement.getAttribute("data-theme") === "ciemny");
  const przelacz = useCallback(() => {
    setCiemny((c) => {
      const nowy = !c;
      if (nowy) document.documentElement.setAttribute("data-theme", "ciemny");
      else document.documentElement.removeAttribute("data-theme");
      try { localStorage.setItem("motyw", nowy ? "ciemny" : "jasny"); } catch { /* brak dostępu */ }
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", nowy ? "#1b1b1b" : "#ffffff");
      return nowy;
    });
  }, []);
  return { ciemny, przelacz };
}

export default function App() {
  const [stan, setStan] = useState<{ setup: boolean; user: Uzytkownik | null } | null>(null);
  const [blad, setBlad] = useState("");

  useEffect(() => {
    api<{ setup: boolean; user: Uzytkownik | null }>("status").then(setStan).catch((e: Error) => setBlad(e.message));
  }, []);

  if (blad) return <div className="center"><div className="card auth"><div className="brand-big"><Logo szer={150} /><h1>Remanent</h1></div><p className="err">{blad}</p></div></div>;
  if (!stan) return <div className="center muted">Ładowanie…</div>;
  if (!stan.user) return <Logowanie setup={stan.setup} onUser={(user) => setStan({ setup: false, user })} />;
  return <Panel user={stan.user} onLogout={() => setStan({ setup: false, user: null })} />;
}

function Logowanie({ setup, onUser }: { setup: boolean; onUser: (u: Uzytkownik) => void }) {
  const [login, setLogin] = useState("");
  const [imie, setImie] = useState("");
  const [haslo, setHaslo] = useState("");
  const [blad, setBlad] = useState("");
  const [czeka, setCzeka] = useState(false);

  async function wyslij(e: FormEvent) {
    e.preventDefault();
    setCzeka(true);
    setBlad("");
    try {
      const r = await api<{ user: Uzytkownik }>(setup ? "setup" : "login", setup ? { login, imie, haslo } : { login, haslo });
      onUser(r.user);
    } catch (err) {
      setBlad(err instanceof Error ? err.message : String(err));
    } finally {
      setCzeka(false);
    }
  }

  return (
    <div className="center">
      <form className="card auth" onSubmit={wyslij}>
        <div className="brand-big"><Logo szer={150} /><div><div className="eyebrow">Remanent | magazyn</div><h1>{setup ? "Pierwsze uruchomienie" : "Zaloguj się"}</h1></div></div>
        {setup && <p className="note">Pierwsze uruchomienie: załóż konto administratora (Twoje). Pozostałe konta dodasz potem w zakładce „Konta”.</p>}
        <label>Login<input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoCapitalize="none" required /></label>
        {setup && <label>Imię<input value={imie} onChange={(e) => setImie(e.target.value)} required /></label>}
        <label>Hasło<input type="password" value={haslo} onChange={(e) => setHaslo(e.target.value)} autoComplete={setup ? "new-password" : "current-password"} required minLength={setup ? 8 : undefined} /></label>
        {blad && <p className="err">{blad}</p>}
        <button className="btn primary" disabled={czeka}>{setup ? "Załóż konto" : "Zaloguj"}</button>
      </form>
    </div>
  );
}

function Panel({ user, onLogout }: { user: Uzytkownik; onLogout: () => void }) {
  const [dane, setDane] = useState<Dane | null>(null);
  const [trasa, setTrasa] = useState(zHasha);
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState<{ tekst: string; blad: boolean; cofnij?: () => unknown; id: number } | null>(null);

  const dostepy = dane?.user.dostepy ?? user.dostepy;
  const moje = useMemo(() => ZAKLADKI.filter((z) => user.rola === "admin" ? true : z.dlaWszystkich || (!z.tylkoAdmin && dostepy.includes(z.id))), [user.rola, dostepy]);
  const aktywna = moje.find((z) => z.id === trasa) ?? moje[0];
  // (pracownik bez żadnych dostępów widzi tylko „Moje konto”)

  // Dymek z komunikatem; gdy akcję da się cofnąć — z przyciskiem „Cofnij” (dłużej widoczny).
  const pokaz = useCallback((tekst: string, czyBlad = false, cofnij?: () => unknown) => {
    const id = Date.now() + Math.random();
    setToast({ tekst, blad: czyBlad, cofnij, id });
    window.setTimeout(() => setToast((t) => (t?.id === id ? null : t)), czyBlad ? 6000 : cofnij ? 9000 : 3500);
  }, []);
  const odswiez = useCallback(async () => {
    try {
      setDane(await api<Dane>("dane"));
    } catch (e) {
      if (e instanceof Error && e.message === "Zaloguj się.") onLogout();
      else pokaz(e instanceof Error ? e.message : String(e), true);
    }
  }, [onLogout, pokaz]);

  useEffect(() => {
    const start = window.setTimeout(odswiez, 0);
    const co = window.setInterval(() => { if (!document.hidden) void odswiez(); }, 60_000);
    const onHash = () => { setTrasa(zHasha()); setMenu(false); };
    window.addEventListener("hashchange", onHash);
    return () => { window.clearTimeout(start); window.clearInterval(co); window.removeEventListener("hashchange", onHash); };
  }, [odswiez]);

  async function wyloguj() {
    try { await api("logout", {}); } finally { onLogout(); }
  }

  const grupy = [...new Set(moje.map((z) => z.grupa))];
  const { ciemny, przelacz } = useMotyw();
  const AktywnaIkona = aktywna.ikona;
  const podtytul = aktywna.grupa.trim() ? `${aktywna.grupa} | Remanent` : "Remanent";
  const ctx: Ctx | null = dane ? { dane, odswiez, info: (t, cofnij) => pokaz(t, false, cofnij), blad: (e) => pokaz(e instanceof Error ? e.message : String(e), true) } : null;

  return (
    <div className="shell">
      <aside className={menu ? "sidebar open" : "sidebar"}>
        <div className="brand"><a className="brand-logo" href="#/pulpit"><Logo jasne /><span className="eyebrow">Remanent | magazyn</span></a>
          <button className="icon-btn only-mobile" onClick={() => setMenu(false)} aria-label="Zamknij menu"><X size={18} /></button></div>
        <nav>
          {grupy.map((g) => (
            <div className="nav-group" key={g || "inne"} style={zmienne(kolorGrupy(g), "g")}>
              {g.trim() && <div className="nav-label">{g}</div>}
              {moje.filter((z) => z.grupa === g).map((z) => {
                const Ikona = z.ikona;
                const licznik = dane && z.licznik ? z.licznik(dane) : 0;
                return (
                  <a key={z.id} href={`#/${z.id}`} className={z.id === aktywna.id ? "nav-link active" : "nav-link"}>
                    <Ikona size={18} /> <span>{z.nazwa}</span>{licznik > 0 && <b className="count">{licznik}</b>}
                  </a>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="kto"><b>{user.imie}</b><small>{ROLA_NAZWA[user.rola]}</small></div>
          <button className="icon-btn" onClick={wyloguj} title="Wyloguj"><LogOut size={18} /></button>
        </div>
      </aside>
      {menu && <div className="backdrop" onClick={() => setMenu(false)} />}
      <main className="main">
        <header className="topbar">
          <button className="icon-btn only-mobile" onClick={() => setMenu(true)} aria-label="Menu"><Menu size={20} /></button>
          <a className="topbar-logo" href="#/pulpit"><Logo /></a>
          <div className="topbar-title">
            <span className="kafel"><AktywnaIkona size={18} /></span>
            <div><h1>{aktywna.nazwa}</h1><small>{podtytul}</small></div>
          </div>
          <div className="topbar-actions">
            {user.rola === "admin" && aktywna.grupa.trim() && <span className="tag" style={zmienne(kolorGrupy(aktywna.grupa), "g")}>{aktywna.grupa}</span>}
            <button className="icon-btn" onClick={przelacz} title={ciemny ? "Motyw jasny" : "Motyw ciemny"} aria-label="Zmień motyw">{ciemny ? <Sun size={18} /> : <Moon size={18} />}</button>
          </div>
        </header>
        <div className={aktywna.szeroka ? "page wide" : "page"}>
          <div className="mobile-title"><span className="kafel maly"><AktywnaIkona size={16} /></span><h1>{aktywna.nazwa}</h1></div>
          {ctx ? aktywna.widok(ctx) : <p className="muted">Ładowanie danych…</p>}
        </div>
      </main>
      {toast && (
        <div className={toast.blad ? "toast err" : "toast"} onClick={() => setToast(null)}>
          <span>{toast.tekst}</span>
          {toast.cofnij && (
            <button className="btn small" onClick={async (e) => {
              e.stopPropagation();
              const cofnij = toast.cofnij!;
              setToast(null);
              try {
                await cofnij();
                await odswiez();
                pokaz("Cofnięte.");
              } catch (err) {
                pokaz(err instanceof Error ? err.message : String(err), true);
              }
            }}>↩ Cofnij</button>
          )}
        </div>
      )}
    </div>
  );
}
