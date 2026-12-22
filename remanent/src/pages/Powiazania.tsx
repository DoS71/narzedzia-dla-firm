import { useCallback, useEffect, useMemo, useState } from "react";
import { api, dataKrotka, n } from "../api";
import { Chipy, Pusto, Sekcja } from "../ui";
import type { Ctx } from "../ui";

interface Oferta {
  id: string;
  klucz: string;
  kanal: string;
  konto: string;
  oferta: string;
  tytul: string;
  symbol: string;
  ean: string;
  sku: string;
  il: number;
  jak: string;
  zamowien: number;
  sztuk: number;
  waluta: string;
  ostatnie: string;
  przyklad: number;
  cena: number;
  typowa: number;
  iloraz: number | null;
  zTytulu: number[];
  flagi: ("brak" | "nieznany" | "cena" | "tytul" | "idoferty" | "ean")[];
  propozycja: { sku: string; il: number; skad: string } | null;
  sprawdzone: { kto: string; kiedy: string } | null;
  sellasist?: { symbol: string; ean: string; poziom: "wariant" | "produkt" | "nieznany"; nazwa: string; konto: string; integracja: string };
}
type Filtr = "problemy" | "brak" | "nieznany" | "idoferty" | "ean" | "cena" | "tytul" | "ok" | "sprawdzone";

const FLAGA: Record<Oferta["flagi"][number], { nazwa: string; klasa: string }> = {
  brak: { nazwa: "Brak powiązania", klasa: "s-red" },
  nieznany: { nazwa: "Nieznany kod", klasa: "s-red" },
  cena: { nazwa: "Cena odstaje", klasa: "s-orange" },
  tytul: { nazwa: "Tytuł mówi inaczej", klasa: "s-orange" },
  idoferty: { nazwa: "Id oferty (SKU/EAN) wskazuje inną paczkę", klasa: "s-red" },
  ean: { nazwa: "EAN: Sellasist ≠ Input", klasa: "s-orange" },
};

/** Kontrola powiązań Sellasist: każda sprzedana oferta (kanał + id oferty) — co podpiął Sellasist, co liczy panel i co wygląda na błąd. */
export default function Powiazania({ dane, info, blad, odswiez }: Ctx) {
  const [oferty, setOferty] = useState<Oferta[] | null>(null);
  const [meta, setMeta] = useState<{ kiedy: string; ile: number }>({ kiedy: "", ile: 0 });
  const [sprzedaz, setSprzedaz] = useState<"" | "tak" | "nie">("");
  const [filtr, setFiltr] = useState<Filtr | "">("problemy");
  const [kanal, setKanal] = useState("");
  const [szukaj, setSzukaj] = useState("");
  const [przypisz, setPrzypisz] = useState<{ id: string; klucz: string; sku: string; ilosc: string } | null>(null);

  const wczytaj = useCallback(() => {
    api<{ oferty: Oferta[]; powiazaniaKiedy: string; powiazan: number }>("powiazania")
      .then((r) => { setOferty(r.oferty); setMeta({ kiedy: r.powiazaniaKiedy, ile: r.powiazan }); }).catch(blad);
  }, [blad]);
  useEffect(() => { wczytaj(); }, [wczytaj]);

  const problem = (o: Oferta) => o.flagi.length > 0 && !o.sprawdzone;
  const lista = useMemo(() => {
    const q = szukaj.trim().toLowerCase();
    return (oferty ?? []).filter((o) => (!kanal || o.kanal === kanal) && (!sprzedaz || (sprzedaz === "tak" ? o.zamowien > 0 : o.zamowien === 0))
      && (!q || `${o.tytul} ${o.symbol} ${o.sku} ${o.oferta} ${o.ean}`.toLowerCase().includes(q))
      && (filtr === "" || (filtr === "problemy" ? problem(o) : filtr === "ok" ? o.flagi.length === 0 : filtr === "sprawdzone" ? !!o.sprawdzone : o.flagi.includes(filtr) && !o.sprawdzone)));
  }, [oferty, filtr, kanal, szukaj, sprzedaz]);
  const kanaly = [...new Set((oferty ?? []).map((o) => o.kanal))].filter(Boolean).sort();
  const wKanale = (oferty ?? []).filter((o) => (!kanal || o.kanal === kanal) && (!sprzedaz || (sprzedaz === "tak" ? o.zamowien > 0 : o.zamowien === 0)));
  const licz = (f: Filtr) => wKanale.filter((o) => (f === "problemy" ? problem(o) : f === "ok" ? o.flagi.length === 0 : f === "sprawdzone" ? !!o.sprawdzone : o.flagi.includes(f) && !o.sprawdzone)).length;

  async function sprawdzone(o: Oferta, cofnij = false) {
    try {
      await api("oferta_sprawdzona", { klucz: o.id, cofnij });
      info(cofnij ? "Wróciło na listę do sprawdzenia." : "Oznaczone jako sprawdzone.", cofnij ? undefined : () => api("oferta_sprawdzona", { klucz: o.id, cofnij: true }).then(wczytaj));
      wczytaj();
    } catch (e) {
      blad(e);
    }
  }
  async function zapiszPrzypisanie() {
    if (!przypisz) return;
    try {
      await api("mapowanie", { klucz: przypisz.klucz, sku: przypisz.sku.trim(), ilosc: Number(przypisz.ilosc || 1) });
      const k = przypisz.klucz;
      info("Przypisane w panelu — ta oferta liczy się tak niezależnie od Sellasist (także wstecz).", () => api("mapowanie", { klucz: k, usun: true }).then(wczytaj));
      setPrzypisz(null);
      wczytaj();
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }
  /** Scenariusz po ludzku (do Excela): OK / złe powiązanie / produktu nie ma w Inpucie / brak powiązania. */
  const scenariusz = (o: Oferta) => o.flagi.includes("brak") ? "Brak powiązania"
    : o.flagi.includes("idoferty") ? "Złe powiązanie — przepiąć na propozycję"
    : o.flagi.includes("ean") ? "Konflikt EAN — w Sellasist i w Inpucie ten EAN jest przy innych produktach (sprawdzić, kto ma rację)"
    : o.flagi.includes("nieznany") ? "Powiązane z produktem, którego nie ma w Inpucie (albo brak produktu)"
    : o.flagi.includes("cena") || o.flagi.includes("tytul") ? "Złe powiązanie (prawdopodobnie)" : "OK";
  function csv() {
    const naglowek = ["Scenariusz", "Kanał", "Konto", "Id oferty", "Tytuł", "Symbol w Sellasist", "Poziom (wariant/produkt)", "EAN", "Panel liczy SKU", "Sztuk w pozycji", "Propozycja SKU", "Propozycja szt.", "Zamówień", "Cena/szt.", "Typowa cena/szt.", "Waluta", "Ilość z tytułu", "Problemy", "Przykładowe zamówienie"];
    const wiersze = lista.map((o) => [scenariusz(o), o.kanal, o.konto, o.oferta, o.tytul, o.sellasist?.symbol ?? o.symbol, o.sellasist?.poziom ?? "", o.ean, o.sku, o.il, o.propozycja?.sku ?? "", o.propozycja?.il ?? "", o.zamowien, o.cena, o.typowa, o.waluta, o.zTytulu.join(" "), o.flagi.map((f) => FLAGA[f].nazwa).join(", "), o.przyklad || ""]);
    const tekst = [naglowek, ...wiersze].map((w) => w.map((x) => `"${String(x ?? "").replaceAll('"', '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + tekst], { type: "text/csv;charset=utf-8" }));
    a.download = `powiazania-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  /** Wszystkie produkty i warianty z Sellasist — do sprawdzenia, czego brakuje (np. przy ofertach z Amazona). */
  async function produktyCsv() {
    try {
      const r = await api<{ produkty: { id: number; poziom: string; symbol: string; ean: string; eany: string; nazwa: string; produkt: number; zestaw: string; sklad: string }[] }>("sa_produkty");
      const naglowek = ["Id", "Poziom", "Symbol", "EAN", "Dodatkowe EAN", "Nazwa", "Id produktu głównego", "Zestaw", "Skład zestawu"];
      const tekst = [naglowek, ...r.produkty.map((p) => [p.id, p.poziom, p.symbol, p.ean, p.eany, p.nazwa, p.produkt, p.zestaw, p.sklad])]
        .map((w) => w.map((x) => `"${String(x ?? "").replaceAll('"', '""')}"`).join(";")).join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["\ufeff" + tekst], { type: "text/csv;charset=utf-8" }));
      a.download = `produkty-sellasist-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
    } catch (e) {
      blad(e);
    }
  }

  if (!oferty) return <p className="muted">Ładowanie ofert z zamówień…</p>;
  return (
    <Sekcja tytul="Powiązania Sellasist" opis="Każda oferta, która sprzedała się w pobranych zamówieniach (osobno dla kanału). Panel sprawdza: czy jest powiązanie, czy kod jest w Inpucie, czy cena za sztukę nie odstaje (zła paczka) i czy liczba z tytułu zgadza się z paczką. Popraw w Sellasist i kliknij „Sprawdzone”, albo przypisz w panelu."
      akcje={<><button className="btn small" onClick={wczytaj}>Odśwież</button><button className="btn small" onClick={csv}>Pobierz CSV ({lista.length})</button><button className="btn small ghost" onClick={produktyCsv}>Produkty Sellasist (CSV)</button></>}>
      {oferty.length === 0 ? <Pusto>Brak pobranych zamówień — uruchom w n8n przepływ „Remanent — sprzedaż z Sellasist” („Pobierz teraz”).</Pusto> : (
        <>
          <p className="muted">Powiązania z Sellasist: {meta.ile ? <b>{meta.ile} ofert (pobrane {dataKrotka(meta.kiedy)})</b> : "jeszcze nie pobrane — uruchom w n8n „Remanent — powiązania z Sellasist”"} | oferty ze sprzedaży: {(oferty ?? []).filter((o) => o.zamowien > 0).length}</p>
          <div className="filters">
            <Chipy wartosci={[{ id: "tak" as const, nazwa: "Sprzedawane" }, { id: "nie" as const, nazwa: "Bez sprzedaży" }]} wybrana={sprzedaz} onChange={setSprzedaz} wszystkie="Sprzedawane i nie" />
          </div>
          <div className="filters">
            <input className="search" placeholder="Szukaj: tytuł, SKU, symbol, EAN, id oferty…" value={szukaj} onChange={(e) => setSzukaj(e.target.value)} />
            <Chipy wartosci={kanaly.map((k) => ({ id: k, nazwa: k, licznik: (oferty ?? []).filter((o) => o.kanal === k).length }))} wybrana={kanal} onChange={setKanal} wszystkie="Wszystkie kanały" />
          </div>
          <div className="filters">
            <Chipy wartosci={([["problemy", "Do sprawdzenia"], ["brak", "Brak powiązania"], ["nieznany", "Nieznany kod"], ["idoferty", "Id oferty ≠ powiązanie"], ["ean", "Konflikt EAN"], ["cena", "Cena odstaje"], ["tytul", "Tytuł mówi inaczej"], ["ok", "Bez uwag"], ["sprawdzone", "Sprawdzone"]] as [Filtr, string][])
              .map(([id, nazwa]) => ({ id, nazwa, licznik: licz(id) }))} wybrana={filtr} onChange={setFiltr} wszystkie={`Wszystkie (${wKanale.length})`} />
          </div>
          <datalist id="skus-pow">{dane.produkty.map((p) => <option key={p.sku} value={p.sku}>{p.opis}</option>)}</datalist>
          {lista.length === 0 ? <Pusto>Nic tu nie ma — {filtr === "problemy" ? "wszystkie oferty sprawdzone" : "zmień filtr."}</Pusto> : (
            <div className="rows compact">
              <div className="row head link-row"><span>Oferta (kanał)</span><span>Sellasist podpiął</span><span>Panel liczy</span><span>Zamówień</span><span>Cena/szt.</span><span>Uwagi</span><span /></div>
              {lista.slice(0, 400).map((o) => (
                <div key={o.id}>
                  <div className={problem(o) ? "row link-row bad" : "row link-row"}>
                    <span className="prod"><b>{o.kanal || "?"}{o.konto ? ` | ${o.konto}` : ""}</b><small title={o.tytul}>{o.zamowien === 0 && o.tytul ? `(nazwa w Sellasist) ${o.tytul}` : o.tytul}</small>{o.oferta && <small className="muted">oferta {o.oferta}</small>}</span>
                    <span data-l="Sellasist podpiął">{o.sellasist ? <>{o.sellasist.symbol || <b className="warn">— bez symbolu —</b>}<small className="muted block">{o.sellasist.poziom === "wariant" ? "wariant" : o.sellasist.poziom === "produkt" ? "produkt główny" : "brak w Sellasist"}{o.sellasist.konto ? ` | ${o.sellasist.konto}` : ""}</small></>
                      : <>{o.symbol || <b className="warn">— brak —</b>}{o.ean && <small className="muted block">EAN {o.ean}</small>}</>}</span>
                    <span data-l="Panel liczy">{o.sku ? <><b>{o.sku}</b> × {n(o.il)}<small className="muted block">wg: {o.jak}</small></> : <span className="warn">nie liczy</span>}</span>
                    <span data-l="Zamówień">{o.zamowien}<small className="muted block">{dataKrotka(o.ostatnie)}</small></span>
                    <span data-l="Cena/szt.">{o.cena ? `${n(o.cena)} ${o.waluta}` : "—"}{o.iloraz !== null && <small className={o.flagi.includes("cena") ? "warn block" : "muted block"}>typowo {n(o.typowa)} ({Math.round(o.iloraz * 100)}%)</small>}</span>
                    <span data-l="Uwagi" className="flags">
                      {o.flagi.map((f) => <span key={f} className={`badge ${FLAGA[f].klasa}`}>{FLAGA[f].nazwa}{f === "tytul" ? `: ${o.zTytulu.join("/")}` : ""}</span>)}
                      {o.propozycja && <small className="block">{o.flagi.includes("ean") ? "→ w Inpucie: " : "→ powinno być: "}<b>{o.propozycja.sku} × {n(o.propozycja.il)}</b> <span className="muted">({o.propozycja.skad})</span></small>}
                      {o.flagi.length === 0 && <span className="badge s-green">OK</span>}
                      {o.sprawdzone && <small className="muted block">✓ {o.sprawdzone.kto}, {dataKrotka(o.sprawdzone.kiedy)}</small>}
                    </span>
                    <span className="btns col">
                      {o.sprawdzone ? <button className="btn small ghost" onClick={() => sprawdzone(o, true)}>↩ Cofnij</button>
                        : <button className="btn small" onClick={() => sprawdzone(o)}>Sprawdzone ✓</button>}
                      <button className="btn small ghost" onClick={() => setPrzypisz(przypisz?.id === o.id ? null : { id: o.id, klucz: o.klucz, sku: o.sku, ilosc: String(o.il || o.zTytulu[0] || 1) })}>Przypisz</button>
                    </span>
                  </div>
                  {przypisz?.id === o.id && (
                    <div className="inline-form">
                      <span className="muted">Ta oferta to:</span>
                      <input list="skus-pow" placeholder="SKU produktu" value={przypisz.sku} onChange={(e) => setPrzypisz({ ...przypisz, sku: e.target.value })} autoFocus />
                      <span className="muted">×</span>
                      <input className="qty" inputMode="numeric" value={przypisz.ilosc} onChange={(e) => setPrzypisz({ ...przypisz, ilosc: e.target.value.replace(/[^0-9.]/g, "") })} />
                      <span className="muted">szt. w 1 pozycji</span>
                      <button className="btn small primary" disabled={!przypisz.sku.trim()} onClick={zapiszPrzypisanie}>Zapisz</button>
                    </div>
                  )}
                </div>
              ))}
              {lista.length > 400 && <p className="muted" style={{ padding: 12 }}>Pokazuję 400 z {lista.length} — zawęź filtrem albo pobierz CSV.</p>}
            </div>
          )}
        </>
      )}
    </Sekcja>
  );
}
