import { useMemo, useState } from "react";
import { api, dostawcy, n } from "../api";
import type { Produkt } from "../types";
import { Chipy, Pusto, Sekcja } from "../ui";
import type { Ctx } from "../ui";

type Edycja = { sku: string; dostawca: string; opis: string; paczka: string; stoReczne: string; liczyc: boolean; nowy?: boolean };
const doEdycji = (p: Produkt): Edycja => ({ sku: p.sku, dostawca: p.dostawca, opis: p.opis, paczka: String(p.paczka), stoReczne: p.stoReczne ? String(p.stoReczne) : "", liczyc: p.liczyc });

/** Admin: lista produktów — dostawca, opis, sztuk w paczce, ręczne 100%, czy liczyć. Plus kody z Sellasist bez przypisania. */
export default function Produkty({ dane, odswiez, info, blad }: Ctx) {
  const [dostawca, setDostawca] = useState("");
  const [szukaj, setSzukaj] = useState("");
  const [edycja, setEdycja] = useState<Edycja | null>(null);
  const [przypisz, setPrzypisz] = useState<{ klucz: string; sku: string; ilosc: string } | null>(null);

  async function zapiszPrzypisanie(nieLicz = false) {
    if (!przypisz) return;
    try {
      const r = await api<{ opis: string }>("mapowanie", { klucz: przypisz.klucz, sku: przypisz.sku.trim(), ilosc: nieLicz ? 0 : Number(przypisz.ilosc || 1) });
      const k = przypisz.klucz;
      info(nieLicz ? "Zapisane — tego kodu nie liczymy." : `Przypisane. Sprzedaż przeliczona wstecz (${r.opis}).`, () => api("mapowanie", { klucz: k, usun: true }));
      setPrzypisz(null);
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }

  const lista = useMemo(() => {
    const q = szukaj.trim().toLowerCase();
    return dane.produkty.filter((p) => (!dostawca || p.dostawca === dostawca) && (!q || `${p.sku} ${p.opis}`.toLowerCase().includes(q)));
  }, [dane.produkty, dostawca, szukaj]);

  async function wczytajCenniki() {
    try {
      const r = await api<{ nowe: number; uzupelnione: number; dostawcy: string[] }>("import_produktow", {});
      info(`Input wczytany: nowych produktów ${r.nowe}, uzupełnionych ${r.uzupelnione}${r.dostawcy.length ? `, nowi dostawcy: ${r.dostawcy.join(", ")}` : ""}. Warianty i EAN-y gotowe.`);
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }
  async function zapisz() {
    if (!edycja) return;
    try {
      await api("produkt", { ...edycja, paczka: Number(edycja.paczka || 1), stoReczne: Number(edycja.stoReczne || 0) });
      const byl = dane.produkty.find((p) => p.sku === edycja.sku);
      info(`Zapisano ${edycja.sku}.`, byl && !edycja.nowy
        ? () => api("produkt", { sku: byl.sku, dostawca: byl.dostawca, opis: byl.opis, paczka: byl.paczka, stoReczne: byl.stoReczne, liczyc: byl.liczyc })
        : undefined);
      setEdycja(null);
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }

  const formularz = edycja && (
    <div className="edit-box">
      <label>SKU<input value={edycja.sku} disabled={!edycja.nowy} onChange={(e) => setEdycja({ ...edycja, sku: e.target.value })} /></label>
      <label>Dostawca<input list="dostawcy" value={edycja.dostawca} onChange={(e) => setEdycja({ ...edycja, dostawca: e.target.value })} /></label>
      <label className="wide">Opis<input value={edycja.opis} onChange={(e) => setEdycja({ ...edycja, opis: e.target.value })} /></label>
      <label>Sztuk w paczce<input inputMode="numeric" value={edycja.paczka} onChange={(e) => setEdycja({ ...edycja, paczka: e.target.value.replace(/\D/g, "") })} /></label>
      <label>100% ręcznie (puste = z sprzedaży)<input inputMode="numeric" value={edycja.stoReczne} onChange={(e) => setEdycja({ ...edycja, stoReczne: e.target.value.replace(/\D/g, "") })} /></label>
      <label className="check"><input type="checkbox" checked={edycja.liczyc} onChange={(e) => setEdycja({ ...edycja, liczyc: e.target.checked })} /> Liczyć (pilnować stanu)</label>
      <div className="order-foot"><button className="btn ghost" onClick={() => setEdycja(null)}>Anuluj</button><button className="btn primary" onClick={zapisz}>Zapisz</button></div>
    </div>
  );

  return (
    <div className="stack">
      <datalist id="dostawcy">{dostawcy(dane.produkty).map((d) => <option key={d} value={d} />)}</datalist>
      <Sekcja tytul={`Produkty (${dane.produkty.length})`} opis="Nowe produkty z arkusza dopisują się same przy synchronizacji z n8n; tu zmieniasz ich ustawienia."
        akcje={<>
          {dane.user.rola === "admin" && <button className="btn small" onClick={wczytajCenniki}>Wczytaj produkty z Inputu</button>}
          <button className="btn small" onClick={() => setEdycja({ sku: "", dostawca: dostawca || "", opis: "", paczka: "1", stoReczne: "", liczyc: true, nowy: true })}>+ Nowy produkt</button>
        </>}>
        {edycja?.nowy && formularz}
        <div className="filters">
          <input className="search" placeholder="Szukaj SKU lub nazwy…" value={szukaj} onChange={(e) => setSzukaj(e.target.value)} />
          <Chipy wartosci={dostawcy(dane.produkty).map((d) => ({ id: d, nazwa: d }))} wybrana={dostawca} onChange={setDostawca} wszystkie="Wszyscy dostawcy" />
        </div>
        <div className="rows compact">
          <div className="row head prod-row"><span>Produkt</span><span>Dostawca</span><span>W paczce</span><span>100%</span><span>Liczyć</span><span /></div>
          {lista.map((p) => (
            <div key={p.sku}>
              <div className="row prod-row">
                <span className="prod"><b>{p.sku}</b><small>{p.opis}</small></span>
                <span data-l="Dostawca">{p.dostawca}</span>
                <span data-l="W paczce">{p.paczka > 1 ? n(p.paczka) : "—"}</span>
                <span data-l="100%">{p.stoReczne ? `${n(p.stoReczne)} (ręcznie)` : p.sto ? n(p.sto) : "—"}</span>
                <span data-l="Liczyć">{p.liczyc ? "tak" : "nie"}</span>
                <span><button className="btn small ghost" onClick={() => setEdycja(doEdycji(p))}>Zmień</button></span>
              </div>
              {edycja && !edycja.nowy && edycja.sku === p.sku && formularz}
            </div>
          ))}
        </div>
      </Sekcja>
      <Sekcja tytul="Kody z Sellasist bez przypisania" opis="Te pozycje z zamówień wyglądają na nasze, ale panel nie wie, który to produkt. Przypisz SKU i ile sztuk to jest (np. paczka 10 szt. → 10) — sprzedaż przeliczy się też wstecz.">
        <datalist id="skus-all">{dane.produkty.map((p) => <option key={p.sku} value={p.sku}>{p.opis}</option>)}</datalist>
        {!dane.nieprzypisane?.length ? <Pusto>Wszystko przypisane.</Pusto> : (
          <div className="rows compact">
            <div className="row head np-row"><span>Kod / nazwa</span><span>Sztuk</span><span>Zamówień</span><span>Ostatnie</span><span /></div>
            {dane.nieprzypisane.map((x, i) => {
              const klucz = x.klucz || (x.kod ? x.kod.toLowerCase() : `nazwa:${x.nazwa.toLowerCase()}`);
              return (
                <div key={i}>
                  <div className="row np-row">
                    <span className="prod"><b>{x.kod || "(bez kodu)"}</b><small>{x.nazwa}</small></span>
                    <span data-l="Sztuk">{n(x.ilosc)}</span><span data-l="Zamówień">{x.zamowien}</span><span data-l="Ostatnie">{x.ostatnie.slice(0, 10)}</span>
                    <span><button className="btn small" onClick={() => setPrzypisz(przypisz?.klucz === klucz ? null : { klucz, sku: "", ilosc: "1" })}>Przypisz</button></span>
                  </div>
                  {przypisz?.klucz === klucz && (
                    <div className="inline-form">
                      <input list="skus-all" placeholder="SKU produktu" value={przypisz.sku} onChange={(e) => setPrzypisz({ ...przypisz, sku: e.target.value })} autoFocus />
                      <span className="muted">1 szt. tej pozycji =</span>
                      <input className="qty" inputMode="numeric" value={przypisz.ilosc} onChange={(e) => setPrzypisz({ ...przypisz, ilosc: e.target.value.replace(/[^0-9.]/g, "") })} />
                      <span className="muted">szt. produktu</span>
                      <button className="btn small primary" disabled={!przypisz.sku.trim()} onClick={() => zapiszPrzypisanie()}>Zapisz</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Sekcja>
    </div>
  );
}
