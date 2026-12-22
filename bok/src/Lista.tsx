import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Archive, ExternalLink, Hourglass, Inbox, LoaderCircle, PackageX, Search, Sparkles, TriangleAlert, UserRound, X } from "lucide-react";
import { api, dataCzas, godzinOd, ileTemu, nazwaKanalu, NAZWY_KOLEJEK, type Lista as ListaDane, type RozmowaSkrot, type Uzytkownik, type Widok } from "./api";
import { Kanal, useInterval, useToast } from "./wspolne";

const OPISY: Record<Widok, [string, string]> = {
  do_odpisania: ["Do odpisania", "Wszystkie rozmowy, w których klient czeka na odpowiedź. Kolor czasu: jaśniejszy po 8 h, czerwony po 24 h."],
  moje: ["Moje rozmowy", "Otwarte sprawy przypisane do Ciebie."],
  w_trakcie: ["W trakcie", "Odpowiedzieliśmy. Gdy klient odpisze, rozmowa wróci do „Do odpisania”."],
  zamknieta: ["Zamknięte", "Archiwum. Nowa wiadomość klienta otworzy rozmowę z powrotem."],
  amazon_reklamacje: ["Amazon reklamacje", "Otwarte reklamacje z Amazona. Te same rozmowy są też w „Do odpisania” albo „W trakcie”."],
};
const PUSTE: Record<Widok, [ReactNode, string, string]> = {
  do_odpisania: [<Inbox key="i" />, "Wszystko odpisane", "Nowe wiadomości z n8n pojawią się tu same."],
  moje: [<UserRound key="i" />, "Nic przypisanego", "Przypisz rozmowę do siebie przyciskiem „Biorę” w rozmowie."],
  w_trakcie: [<Hourglass key="i" />, "Brak rozmów w trakcie", "Tu trafiają rozmowy po wysłaniu odpowiedzi."],
  zamknieta: [<Archive key="i" />, "Brak zamkniętych rozmów", ""],
  amazon_reklamacje: [<PackageX key="i" />, "Brak otwartych reklamacji z Amazona", "Pojawią się tu same, gdy n8n rozpozna reklamację z Amazona."],
};

// Domyślnie: w „Do odpisania" najstarsze na górze (najdłużej czekający klient), gdzie indziej najnowsze.
const domyslnySort = (w: Widok): "asc" | "desc" => (w === "do_odpisania" ? "asc" : "desc");

export function Lista({ widok, user }: { widok: Widok; user: Uzytkownik }) {
  const [dane, setDane] = useState<ListaDane | null>(null);
  const [rozmowy, setRozmowy] = useState<RozmowaSkrot[]>([]);
  const [strona, setStrona] = useState(0);
  const [q, setQ] = useState("");
  const [szukane, setSzukane] = useState("");
  const [kanal, setKanal] = useState("");
  const [blad, setBlad] = useState("");
  const [laduje, setLaduje] = useState(true);
  const [teraz, setTeraz] = useState(Date.now());
  const [sort, setSort] = useState<"asc" | "desc">(domyslnySort(widok));
  const [zaznaczone, setZaznaczone] = useState<Set<number>>(new Set());
  const [zamyka, setZamyka] = useState(false);
  const toast = useToast();
  useEffect(() => { setSort(domyslnySort(widok)); setZaznaczone(new Set()); }, [widok]);

  useEffect(() => { const t = window.setTimeout(() => setSzukane(q.trim()), 300); return () => window.clearTimeout(t); }, [q]);
  const pobierz = useCallback(async (nr = 0) => {
    try {
      const r = await api<ListaDane>("rozmowy", { query: { status: widok, q: szukane, kanal, sort, strona: nr } });
      setDane(r);
      setRozmowy((stare) => (nr === 0 ? r.rozmowy : [...stare, ...r.rozmowy]));
      setStrona(nr);
      setBlad("");
      setTeraz(Date.now());
    } catch (e) { setBlad((e as Error).message); }
    finally { setLaduje(false); }
  }, [widok, szukane, kanal, sort]);
  useEffect(() => { setLaduje(true); setRozmowy([]); pobierz(0); }, [pobierz]);
  // Odświeżanie w tle tylko pierwszej strony — doczytane dalsze strony zostają.
  useInterval(() => { if (strona === 0) pobierz(0); }, 30000);

  const przelacz = (id: number) => setZaznaczone((z) => { const n = new Set(z); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const otwarte = rozmowy.filter((r) => r.status !== "zamknieta");
  const wszystkieZaznaczone = otwarte.length > 0 && otwarte.every((r) => zaznaczone.has(r.id));
  const zaznaczWszystkie = () => setZaznaczone(wszystkieZaznaczone ? new Set() : new Set(otwarte.map((r) => r.id)));
  const zamknijZaznaczone = async () => {
    const ids = [...zaznaczone];
    if (!ids.length || !window.confirm(`Zamknąć ${ids.length} ${ids.length === 1 ? "rozmowę" : "rozmów"}? Nic nie zostanie wysłane do klienta.`)) return;
    setZamyka(true);
    try {
      const r = await api<{ zamkniete: number }>("zamknij_wiele", { body: { ids } });
      toast("ok", `Zamknięto: ${r.zamkniete}`);
      setZaznaczone(new Set());
      await pobierz(0);
    } catch (e) { toast("error", (e as Error).message); }
    finally { setZamyka(false); }
  };

  const [naglowek, opis] = OPISY[widok];
  const [ikona, pustyTytul, pustyOpis] = PUSTE[widok];
  return (
    <main className="page">
      <div className="page-head">
        <div><h2>{naglowek}</h2><p>{opis}</p></div>
      </div>
      <div className="tools">
        <label className="search"><Search /><input className="input" placeholder="Szukaj: klient, temat, numer zamówienia, treść…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <select className="select" value={kanal} onChange={(e) => setKanal(e.target.value)} aria-label="Kanał">
          <option value="">Wszystkie kanały</option>
          {(dane?.kanaly ?? []).map((k) => <option key={k} value={k}>{nazwaKanalu(k)}</option>)}
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value as "asc" | "desc")} aria-label="Kolejność">
          <option value="desc">Najnowsze na górze</option>
          <option value="asc">Najstarsze na górze</option>
        </select>
      </div>
      {widok !== "zamknieta" && otwarte.length > 0 && (
        <div className="bulk">
          <label className="check"><input type="checkbox" checked={wszystkieZaznaczone} onChange={zaznaczWszystkie} /> Zaznacz wszystkie widoczne ({otwarte.length})</label>
          {zaznaczone.size > 0 && <>
            <span className="muted">Zaznaczono: {zaznaczone.size}</span>
            <button className="btn" onClick={zamknijZaznaczone} disabled={zamyka}>{zamyka ? <LoaderCircle className="spin" size={15} /> : <Archive size={15} />} Zamknij zaznaczone</button>
            <button className="btn ghost" onClick={() => setZaznaczone(new Set())}><X size={15} /> Odznacz</button>
          </>}
        </div>
      )}
      {blad && <div className="alert error" style={{ marginBottom: 14 }}><TriangleAlert size={16} /><span>{blad}</span></div>}
      <div className="card list">
        {laduje && !rozmowy.length ? <div className="empty"><LoaderCircle className="spin" /></div>
          : !rozmowy.length ? <div className="empty">{ikona}<strong>{szukane || kanal ? "Nic nie pasuje do wyszukiwania" : pustyTytul}</strong>{!(szukane || kanal) && pustyOpis}</div>
          : rozmowy.map((r) => <Wiersz key={r.id} r={r} widok={widok} teraz={teraz} mojeId={user.id}
              zaznaczona={zaznaczone.has(r.id)} onZaznacz={widok !== "zamknieta" && r.status !== "zamknieta" ? () => przelacz(r.id) : undefined} />)}
        {dane?.jest_wiecej && rozmowy.length > 0 && (
          <div className="more"><button className="btn" onClick={() => pobierz(strona + 1)}>Pokaż więcej</button></div>
        )}
      </div>
    </main>
  );
}

function Wiersz({ r, widok, teraz, mojeId, zaznaczona, onZaznacz }: { r: RozmowaSkrot; widok: Widok; teraz: number; mojeId: number; zaznaczona: boolean; onZaznacz?: () => void }) {
  const h = godzinOd(r.ostatnia_wiadomosc, teraz);
  const czeka = r.status === "do_odpisania";
  const klasa = czeka ? (h >= 24 ? "late" : h >= 8 ? "soon" : "") : "";
  const klient = r.klient.replace(/^[a-z]+:/i, "") || r.do_kogo;
  // Pole wyboru leży obok linku, nie w nim — kliknięcie w nie nie otwiera rozmowy.
  return (
    <div className={`item-row${zaznaczona ? " is-selected" : ""}`}>
    {onZaznacz ? <label className="item-check" title="Zaznacz do zamknięcia"><input type="checkbox" checked={zaznaczona} onChange={onZaznacz} aria-label="Zaznacz rozmowę" /></label> : <span className="item-check" />}
    <Link to={`/rozmowa/${r.id}`} className="item">
      <div className="item-side">
        <Kanal kanal={r.kanal} />
        {r.order_id && <span className="mono muted">#{r.order_id}</span>}
      </div>
      <div className="item-main">
        <div className="item-top"><span className="only-mobile"><Kanal kanal={r.kanal} /></span><strong>{r.temat || "(bez tematu)"}</strong></div>
        <div className="item-who">{klient}{r.konto_platformy ? ` · ${r.konto_platformy}` : ""}</div>
        {r.podglad && <div className="item-preview">{r.ostatnia_od === "my" ? "Ty: " : ""}{r.podglad}</div>}
        <div className="item-chips">
          {r.test && <span className="chip red">TEST — import</span>}
          {r.status !== "zamknieta" && r.kolejka === "wysylka" && r.ma_szkic && <span className="chip accent"><Sparkles /> Szkic AI gotowy</span>}
          {r.status !== "zamknieta" && r.kolejka === "sprawdzenie" && <span className="chip yellow">Do sprawdzenia</span>}
          {r.rodzaj && <span className="chip red">{r.rodzaj === "reklamacja" ? "Reklamacja" : "Zwrot"}</span>}
          {!r.rodzaj && r.kolejka === "zwroty" && <span className="chip red">{NAZWY_KOLEJEK.zwroty}</span>}
          {r.kanal_odpowiedzi === "panel" && <span className="chip blue"><ExternalLink /> Odpowiedź w panelu platformy</span>}
          {r.przypisana_do && <span className={`chip${r.przypisana_do === mojeId ? " green" : ""}`}><UserRound /> {r.przypisana_do === mojeId ? "Moja" : "Przypisana"}</span>}
          {(r.liczba_wiadomosci ?? 0) > 1 && <span className="chip">{r.liczba_wiadomosci} wiad.</span>}
        </div>
      </div>
      <div className="item-meta">
        {czeka || widok === "moje" ? (
          <div className={`wait ${klasa}`}>{ileTemu(r.ostatnia_wiadomosc, teraz)}<small>{czeka ? "czeka" : "od ostatniej"}</small></div>
        ) : (
          <div className="wait">{dataCzas(r.status === "zamknieta" ? r.zamknieta : r.ostatnia_wiadomosc)}<small>{r.status === "zamknieta" ? "zamknięta" : "ostatnia wiadomość"}</small></div>
        )}
      </div>
    </Link>
    </div>
  );
}
