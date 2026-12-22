import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { STATUS_ZAMOWIENIA, api, dataKrotka, n } from "../api";
import type { Zamowienie } from "../types";
import { Chipy, Pusto, Sekcja } from "../ui";
import type { Ctx } from "../ui";

type Przyjecie = { z: Zamowienie; nr: number; kiedy: string; kto: string; pozycje: { sku: string; ilosc: number }[] };
type Sort = "data" | "dostawca";
type Okres = "dzis" | "7" | "30" | "zakres";
const OKRESY: { id: Okres; nazwa: string }[] = [{ id: "dzis", nazwa: "Dziś" }, { id: "7", nazwa: "7 dni" }, { id: "30", nazwa: "30 dni" }, { id: "zakres", nazwa: "Od – do" }];
const dzien = (przesuniecie = 0) => {
  const t = new Date(Date.now() - przesuniecie * 86_400_000);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};
/** Zakres dat [od, do] (RRRR-MM-DD, puste = bez granicy). */
function zakres(okres: Okres | "", od: string, doDnia: string): [string, string] {
  if (okres === "dzis") return [dzien(), dzien()];
  if (okres === "7") return [dzien(6), ""];
  if (okres === "30") return [dzien(29), ""];
  if (okres === "zakres") return [od, doDnia];
  return ["", ""];
}

/** osoba od zakupów: lista przyjęć na magazynie (sortowanie po dacie lub dostawcy). Kliknięcie otwiera szczegóły. */
export default function Przyjete({ dane, info, blad, odswiez }: Ctx) {
  const [sort, setSort] = useState<Sort>("data");
  const [rosnaco, setRosnaco] = useState(false);
  const [dostawca, setDostawca] = useState("");
  const [okres, setOkres] = useState<Okres | "">("");
  const [od, setOd] = useState("");
  const [doDnia, setDoDnia] = useState("");
  const [otwarte, setOtwarte] = useState<Przyjecie | null>(null);

  const lista = useMemo(() => {
    const wszystkie: Przyjecie[] = dane.zamowienia.flatMap((z) => z.przyjecia.map((p, i) => ({ z, nr: i + 1, ...p })));
    const [min, max] = zakres(okres, od, doDnia);
    const filtr = wszystkie.filter((p) => (!dostawca || p.z.dostawca === dostawca) && (!min || p.kiedy.slice(0, 10) >= min) && (!max || p.kiedy.slice(0, 10) <= max));
    const kier = rosnaco ? 1 : -1;
    return filtr.sort((a, b) => (sort === "dostawca" ? a.z.dostawca.localeCompare(b.z.dostawca, "pl") * (rosnaco ? -1 : 1) || b.kiedy.localeCompare(a.kiedy) : a.kiedy.localeCompare(b.kiedy) * kier));
  }, [dane.zamowienia, sort, rosnaco, dostawca, okres, od, doDnia]);
  const dostawcyLista = [...new Set(dane.zamowienia.filter((z) => z.przyjecia.length).map((z) => z.dostawca))];

  const naglowek = (pole: Sort, tekst: string) => (
    <button className={sort === pole ? "sort active" : "sort"} onClick={() => (sort === pole ? setRosnaco(!rosnaco) : (setSort(pole), setRosnaco(false)))}>
      {tekst}{sort === pole && (pole === "data" ? (rosnaco ? " ↑" : " ↓") : rosnaco ? " ↓" : " ↑")}
    </button>
  );

  return (
    <Sekcja tytul="Przyjęte przez magazyn" opis="Każde przyjęcie dostawy na hali (ostatnie 45 dni). Kliknij w wiersz, żeby zobaczyć szczegóły.">
      <div className="filters">
        <Chipy wartosci={OKRESY} wybrana={okres} onChange={setOkres} wszystkie="Cały okres" />
        {okres === "zakres" && (
          <span className="inline-dates">
            <input type="date" value={od} onChange={(e) => setOd(e.target.value)} aria-label="Od" /> –
            <input type="date" value={doDnia} onChange={(e) => setDoDnia(e.target.value)} aria-label="Do" />
          </span>
        )}
      </div>
      {dostawcyLista.length > 0 && (
        <div className="filters"><Chipy wartosci={dostawcyLista.map((d) => ({ id: d, nazwa: d }))} wybrana={dostawca} onChange={setDostawca} wszystkie="Wszyscy dostawcy" /></div>
      )}
      {lista.length === 0 ? <Pusto>Brak przyjęć w wybranym okresie.</Pusto> : (
        <div className="rows">
          <div className="row head rcp-row">
            <span>{naglowek("data", "Data przyjęcia")}</span><span>{naglowek("dostawca", "Dostawca")}</span>
            <span>Zamówienie</span><span>Przyjął(a)</span><span>Sztuk</span><span>Wynik</span>
          </div>
          {lista.map((p) => {
            const sztuk = p.pozycje.reduce((s, x) => s + x.ilosc, 0);
            const mniej = p.z.pozycje.some((x) => x.przyjeto < x.zamowiono);
            return (
              <button className="row rcp-row clickable-row" key={`${p.z.id}-${p.nr}`} onClick={() => setOtwarte(p)}>
                <span data-l="Data przyjęcia"><b>{dataKrotka(p.kiedy)}</b></span>
                <span data-l="Dostawca">{p.z.dostawca}</span>
                <span data-l="Zamówienie">{p.z.id}{p.z.przyjecia.length > 1 ? ` | część ${p.nr}` : ""}</span>
                <span data-l="Przyjął(a)">{p.kto}</span>
                <span data-l="Sztuk">{n(sztuk)} <small className="muted">({p.pozycje.length} poz.)</small></span>
                <span data-l="Wynik"><span className={`badge st-${mniej ? p.z.status : "przyjete"}`}>{mniej ? STATUS_ZAMOWIENIA[p.z.status] : "W całości"}</span></span>
              </button>
            );
          })}
        </div>
      )}
      {otwarte && <Szczegoly p={otwarte} opis={(sku) => dane.produkty.find((x) => x.sku === sku)?.opis ?? ""} onClose={() => setOtwarte(null)}
        otworz={otwarte.z.status === "zamkniete" && (dane.user.rola === "admin" || dane.user.dostepy.includes("droga")) ? async () => {
          try {
            await api("zamowienie", { id: otwarte.z.id, akcja: "otworz" });
            info("Zamówienie otwarte ponownie — czekamy na resztę.", () => api("zamowienie", { id: otwarte.z.id, akcja: "zamknij" }));
            setOtwarte(null);
            await odswiez();
          } catch (e) {
            blad(e);
          }
        } : undefined} />}
    </Sekcja>
  );
}

function Szczegoly({ p, opis, onClose, otworz }: { p: Przyjecie; opis: (sku: string) => string; onClose: () => void; otworz?: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <h2>{p.z.dostawca} | {p.z.id}{p.z.przyjecia.length > 1 ? ` (część ${p.nr})` : ""}</h2>
            <p className="muted">Przyjęte {dataKrotka(p.kiedy)} przez {p.kto} | zamówione {dataKrotka(p.z.utworzono)} przez {p.z.kto}</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Zamknij"><X size={18} /></button>
        </header>
        <p><span className={`badge st-${p.z.status}`}>{STATUS_ZAMOWIENIA[p.z.status]}</span>{p.z.uwagi && <span className="muted"> | Uwagi: {p.z.uwagi}</span>}</p>
        <div className="rows compact">
          <div className="row head det-row"><span>Produkt</span><span>Zamówiono</span><span>W tym przyjęciu</span><span>Razem przyszło</span><span>Brakuje</span></div>
          {p.z.pozycje.map((poz) => {
            const teraz = p.pozycje.find((x) => x.sku === poz.sku)?.ilosc ?? 0;
            const brak = poz.zamowiono - poz.przyjeto;
            return (
              <div className="row det-row" key={poz.sku}>
                <span className="prod"><b>{poz.sku}</b><small>{opis(poz.sku)}</small></span>
                <span data-l="Zamówiono">{n(poz.zamowiono)}</span>
                <span data-l="W tym przyjęciu"><b>{teraz ? n(teraz) : "—"}</b></span>
                <span data-l="Razem przyszło">{n(poz.przyjeto)}</span>
                <span data-l="Brakuje" className={brak > 0 ? "warn" : "good"}>{brak > 0 ? n(brak) : "—"}</span>
              </div>
            );
          })}
        </div>
        {p.z.przyjecia.length > 1 && (
          <p className="muted">Wszystkie przyjęcia tego zamówienia: {p.z.przyjecia.map((x, i) => `${i + 1}) ${dataKrotka(x.kiedy)} – ${x.kto}`).join(" | ")}</p>
        )}
        {otworz && <div className="order-foot"><button className="btn" onClick={otworz}>↩ Otwórz ponownie (reszta jednak dojedzie)</button></div>}
      </div>
    </div>
  );
}
