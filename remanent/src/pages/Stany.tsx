import { useMemo, useState } from "react";
import { STATUS, api, dostawcy, n } from "../api";
import type { Produkt, Status } from "../types";
import { Chipy, Ilosc, Pusto, ProcentBar, Sekcja, StatusBadge } from "../ui";
import type { Ctx } from "../ui";

const KOLEJNOSC: Status[] = ["zamowic", "pomyslec", "dobrac", "dobrze", "brak", "niepoliczone", "nie"];

/** Stany wszystkich produktów. Hala 1 (i admin) może tu zgłosić stratę. */
export default function Stany({ dane, odswiez, info, blad, straty }: Ctx & { straty: boolean }) {
  const [szukaj, setSzukaj] = useState("");
  const [dostawca, setDostawca] = useState("");
  const [status, setStatus] = useState<Status | "">("");
  const [strata, setStrata] = useState<{ sku: string; ilosc: string; powod: string } | null>(null);

  const lista = useMemo(() => {
    const q = szukaj.trim().toLowerCase();
    return dane.produkty
      .filter((p) => (!dostawca || p.dostawca === dostawca) && (!status || p.status === status) && (!q || `${p.sku} ${p.opis}`.toLowerCase().includes(q)))
      .sort((a, b) => KOLEJNOSC.indexOf(a.status) - KOLEJNOSC.indexOf(b.status) || (a.procent ?? 99) - (b.procent ?? 99));
  }, [dane.produkty, szukaj, dostawca, status]);

  async function zapiszStrate(p: Produkt) {
    if (!strata || !Number(strata.ilosc)) return blad(new Error("Wpisz ilość."));
    try {
      const r = await api<{ klucz: string }>("strata", { sku: p.sku, ilosc: Number(strata.ilosc), powod: strata.powod });
      info(`Zapisano stratę: ${p.sku} −${strata.ilosc} szt.`, () => api("ruch_cofnij", { klucz: r.klucz }));
      setStrata(null);
      await odswiez();
    } catch (e) {
      blad(e);
    }
  }

  const naDostawce = dane.produkty.filter((p) => !dostawca || p.dostawca === dostawca);
  return (
    <div className="stack">
      <Sekcja tytul="Stany magazynu" opis={`Stan = remanent + dostawy + zwroty − sprzedaż − straty (od ${dane.ustawienia.dataStartu.slice(0, 10) || "startu"}). Procent liczy też towar w drodze.`}>
        <div className="filters">
          <input className="search" placeholder="Szukaj SKU lub nazwy…" value={szukaj} onChange={(e) => setSzukaj(e.target.value)} />
          <Chipy wartosci={dostawcy(dane.produkty).map((d) => ({ id: d, nazwa: d }))} wybrana={dostawca} onChange={setDostawca} wszystkie="Wszyscy dostawcy" />
          <Chipy wartosci={KOLEJNOSC.map((s) => ({ id: s, nazwa: STATUS[s].nazwa, licznik: naDostawce.filter((p) => p.status === s).length }))}
            wybrana={status} onChange={setStatus} wszystkie="Każdy status" />
        </div>
        {lista.length === 0 ? <Pusto>Nic nie pasuje do filtrów.</Pusto> : (
          <div className="rows">
            <div className={straty ? "row head stock-row with-action" : "row head stock-row"}><span>Produkt</span><span>Dostawca</span><span>Stan</span><span>W drodze</span><span>Sprzedaż/tydz.</span><span>100%</span><span>Poziom</span><span>Do 100%</span>{straty && <span />}</div>
            {lista.map((p) => (
              <div key={p.sku}>
                <div className={straty ? "row stock-row with-action" : "row stock-row"}>
                  <span className="prod"><b>{p.sku}</b><small>{p.opis}</small><StatusBadge status={p.status} /></span>
                  <span data-l="Dostawca">{p.dostawca}</span>
                  <span data-l="Stan" className={p.stan < 0 ? "warn" : ""}><b>{n(p.stan)}</b></span>
                  <span data-l="W drodze">{p.wDrodze ? n(p.wDrodze) : "—"}</span>
                  <span data-l="Sprzedaż/tydz.">{n(p.tydz)}</span>
                  <span data-l="100%">{p.sto ? n(p.sto) : "—"}</span>
                  <span data-l="Poziom"><ProcentBar procent={p.procent} status={p.status} /></span>
                  <span data-l="Do 100%">{p.doStu ? n(p.doStu) : "—"}</span>
                  {straty && <span><button className="btn small ghost" onClick={() => setStrata(strata?.sku === p.sku ? null : { sku: p.sku, ilosc: "", powod: "" })}>Strata</button></span>}
                </div>
                {strata?.sku === p.sku && (
                  <div className="inline-form">
                    <span>Strata {p.sku}:</span>
                    <Ilosc value={strata.ilosc} onChange={(v) => setStrata({ ...strata, ilosc: v })} placeholder="szt." autoFocus />
                    <input placeholder="Powód (zniszczone, uszkodzone…)" value={strata.powod} onChange={(e) => setStrata({ ...strata, powod: e.target.value })} />
                    <button className="btn primary small" onClick={() => zapiszStrate(p)}>Zapisz stratę</button>
                    <button className="btn small ghost" onClick={() => setStrata(null)}>Anuluj</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Sekcja>
    </div>
  );
}
