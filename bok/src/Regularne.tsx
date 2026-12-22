import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { ArrowLeftRight, CalendarCheck, Check, GripVertical, LoaderCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { api } from "./api";

// BOK → Regularne: stałe czynności z kartki — układ 1:1 jak Amazon → Regularne w DOS OS:
// karta z paskiem postępu i listą, po prawej „Zrobione” z dziś i dwoma dniami wstecz / bieżącym i poprzednim tygodniem (kliknięcie otwiera ten okres).
// Czynność przenosisz między kartami przeciągnięciem albo przyciskiem ⇄. Zapis na serwerze (akcja „regularne_zapisz”).
type Cykl = "dzien" | "tydzien";
type Punkt = { id: string; tytul: string; opis?: string; cykl: Cykl; grupa?: string };
type Dane = { punkty: Punkt[]; odhaczone: Record<string, string[]> };

const DOSTAWCY = "Zamówienia u dostawców";
const START: Punkt[] = ([
  ["obsluga-klienta", "Obsługa klienta", "Skrzynka BOK i wiadomości z marketplace’ów"],
  ["zwroty-marketplace", "Obsługa zwrotów", "Allegro, Amazon i inne marketplace’y"],
  ["opinie", "Prośby o opinie", ""],
  ["faktury", "Faktury do wysłania", ""],
].map(([id, tytul, opis]) => ({ id, tytul, opis: opis || undefined, cykl: "dzien" as Cykl })).concat([
  ["zam-dostawca-a", "Kartony", "Dostawca A"],
  ["zam-dostawca-b", "Taśma i folia", "Dostawca B"],
].map(([id, tytul, opis]) => ({ id, tytul, opis, cykl: "dzien" as Cykl, grupa: DOSTAWCY }))).concat([
  { id: "faktury-ksiegowosc", tytul: "Faktury do księgowości", opis: undefined, cykl: "tydzien" as Cykl },
]) as Punkt[]);

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const przesun = (dzien: string, dni: number) => { const d = new Date(`${dzien}T12:00:00`); d.setDate(d.getDate() + dni); return iso(d); };
const poniedzialek = (dzien: string) => przesun(dzien, -((new Date(`${dzien}T12:00:00`).getDay() + 6) % 7));
const dzienTyg = (dzien: string) => new Date(`${dzien}T12:00:00`).toLocaleDateString("pl-PL", { weekday: "short" });
const krotko = (dzien: string) => new Date(`${dzien}T12:00:00`).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
const noweId = () => `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const INFO: Record<Cykl, { tytul: string; opis: string }> = {
  dzien: { tytul: "Codziennie", opis: "Codzienny obchód — klienci, zwroty, faktury i zamówienia u dostawców." },
  tydzien: { tytul: "Co tydzień (poniedziałek)", opis: "Raz w tygodniu — rzeczy, które nie palą się z dnia na dzień." },
};

export function Regularne() {
  const [dane, setDane] = useState<Dane | null>(null);
  const [blad, setBlad] = useState("");
  const [stan, setStan] = useState<"" | "zapisuje" | "zapisano">("");
  const [edycja, setEdycja] = useState<Punkt | null>(null);
  const [ciagnie, setCiagnie] = useState<string | null>(null);
  const zapis = useRef<number | null>(null);

  useEffect(() => { api<{ dane: Dane | null }>("regularne").then((r) => setDane(r.dane ?? { punkty: START, odhaczone: {} }), (e: Error) => setBlad(e.message)); }, []);
  const zmien = (fn: (d: Dane) => Dane) => setDane((obecne) => {
    if (!obecne) return obecne; const nowe = fn(obecne);
    if (zapis.current) window.clearTimeout(zapis.current);
    setStan("zapisuje");
    zapis.current = window.setTimeout(() => { api("regularne_zapisz", { body: { dane: nowe } }).then(() => setStan("zapisano"), (e: Error) => { setBlad(e.message); setStan(""); }); }, 600);
    return nowe;
  });

  if (blad && !dane) return <div className="page"><div className="alert error"><span>{blad}</span></div></div>;
  if (!dane) return <div className="page"><LoaderCircle className="spin" /></div>;

  const przenies = (id: string, cykl: Cykl) => zmien((d) => ({ ...d, punkty: d.punkty.map((p) => (p.id === id ? { ...p, cykl } : p)) }));
  const usun = (p: Punkt) => { if (window.confirm(`Usunąć „${p.tytul}”?`)) { zmien((d) => ({ ...d, punkty: d.punkty.filter((x) => x.id !== p.id) })); setEdycja(null); } };
  const zapiszPunkt = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (!edycja) return; const f = new FormData(e.currentTarget); const tytul = String(f.get("tytul") ?? "").trim(); if (!tytul) return;
    const p: Punkt = { ...edycja, id: edycja.id || noweId(), tytul, opis: String(f.get("opis") ?? "").trim() || undefined, cykl: f.get("cykl") === "tydzien" ? "tydzien" : "dzien", grupa: String(f.get("grupa") ?? "").trim() || undefined };
    zmien((d) => ({ ...d, punkty: d.punkty.some((x) => x.id === p.id) ? d.punkty.map((x) => (x.id === p.id ? p : x)) : [...d.punkty, p] })); setEdycja(null);
  };

  return <div className="page reg-page">
    <div className="page-head"><div><h2>Regularne</h2><p>Stałe czynności — codziennie i raz w tygodniu. Przeciągnij czynność na drugą kartę albo kliknij ⇄, żeby zmienić, jak często się ją robi.</p></div>
      <span className="reg-saved">{stan === "zapisuje" ? "zapisuję…" : stan === "zapisano" ? "zapisano" : ""}</span></div>
    {blad && <div className="alert error"><span>{blad}</span></div>}
    <div className="cad">
      {(["dzien", "tydzien"] as const).map((cykl) => <Karta key={cykl} cykl={cykl} dane={dane} zmien={zmien} ciagnie={ciagnie} setCiagnie={setCiagnie} przenies={przenies} onEdytuj={setEdycja} />)}
    </div>
    {edycja && <div className="modal-bg" onMouseDown={() => setEdycja(null)}><form className="modal card card-pad reg-modal" onSubmit={zapiszPunkt} onMouseDown={(e) => e.stopPropagation()}>
      <div className="reg-modal-head"><h3>{edycja.id ? "Czynność" : "Nowa czynność"}</h3><button type="button" className="btn ghost icon" onClick={() => setEdycja(null)} aria-label="Zamknij"><X size={16} /></button></div>
      <label className="field"><span>Co</span><input className="input" name="tytul" defaultValue={edycja.tytul} autoFocus required /></label>
      <label className="field"><span>Dopisek (szary, po kresce)</span><input className="input" name="opis" defaultValue={edycja.opis} placeholder="np. skrzynka BOK, Dostawca A" /></label>
      <label className="field"><span>Jak często</span><select className="select" name="cykl" defaultValue={edycja.cykl}><option value="dzien">Codziennie</option><option value="tydzien">Co tydzień</option></select></label>
      <label className="field"><span>Grupa (opcjonalnie)</span><input className="input" name="grupa" defaultValue={edycja.grupa} placeholder={DOSTAWCY} /></label>
      <div className="modal-foot">{edycja.id && <button type="button" className="btn danger" onClick={() => usun(edycja)}><Trash2 size={14} />Usuń</button>}<button type="button" className="btn" onClick={() => setEdycja(null)}>Anuluj</button><button type="submit" className="btn primary"><Check size={15} />Zapisz</button></div>
    </form></div>}
  </div>;
}

function Karta({ cykl, dane, zmien, ciagnie, setCiagnie, przenies, onEdytuj }: { cykl: Cykl; dane: Dane; zmien: (fn: (d: Dane) => Dane) => void; ciagnie: string | null; setCiagnie: (id: string | null) => void; przenies: (id: string, cykl: Cykl) => void; onEdytuj: (p: Punkt) => void }) {
  const dzis = new Date(); const dzisIso = iso(dzis);
  const biezacy = cykl === "dzien" ? dzisIso : poniedzialek(dzisIso);
  // Okresy do kolumny „Zrobione”: dni — dziś i dwa wstecz, tygodnie — bieżący
  // i poprzedni. Dłuższa lista była zbędna (Dawid 20.11).
  const okresy = Array.from({ length: cykl === "dzien" ? 3 : 2 }, (_, i) => przesun(biezacy, -(cykl === "dzien" ? i : i * 7)));
  const [wybrany, setWybrany] = useState(biezacy);
  const [nad, setNad] = useState(false);
  const klucz = (okres: string) => `${cykl}:${okres}`;
  const punkty = dane.punkty.filter((p) => p.cykl === cykl);
  const zrobione = (okres: string) => (dane.odhaczone[klucz(okres)] ?? []).filter((id) => punkty.some((p) => p.id === id)).length;
  const teraz = dane.odhaczone[klucz(wybrany)] ?? [];
  const ile = zrobione(wybrany); const pelny = punkty.length > 0 && ile >= punkty.length;
  const przelacz = (id: string) => zmien((d) => { const k = klucz(wybrany); const t = d.odhaczone[k] ?? []; return { ...d, odhaczone: { ...d.odhaczone, [k]: t.includes(id) ? t.filter((x) => x !== id) : [...t, id] } }; });
  const etykieta = (okres: string) => (cykl === "dzien" ? `${dzienTyg(okres)} ${krotko(okres)}` : `${krotko(okres)}–${krotko(przesun(okres, 6))}`);
  const grupy = [...new Set(punkty.map((p) => p.grupa ?? ""))].sort((a, b) => Number(a !== "") - Number(b !== ""));
  const upusc = (e: DragEvent) => { e.preventDefault(); if (ciagnie) przenies(ciagnie, cykl); setCiagnie(null); setNad(false); };
  const ilePelnych = okresy.filter((o) => o !== biezacy && punkty.length > 0 && zrobione(o) >= punkty.length).length;

  return <section className={`card cad-card${pelny ? " is-full" : ""}${nad ? " is-drop" : ""}`} onDragOver={(e) => { if (ciagnie) { e.preventDefault(); setNad(true); } }} onDragLeave={() => setNad(false)} onDrop={upusc}>
    <div className="cad-main">
      <header><div><h3><CalendarCheck size={16} />{INFO[cykl].tytul}</h3><p>{INFO[cykl].opis}</p></div>
        <span className="cad-period">{wybrany === biezacy ? (cykl === "dzien" ? `dziś · ${etykieta(wybrany)}` : `tydzień od ${dzienTyg(wybrany)} ${krotko(wybrany)}`) : etykieta(wybrany)}
          {wybrany !== biezacy && <button className="cad-link" onClick={() => setWybrany(biezacy)}>wróć do bieżącego</button>}</span></header>
      <div className="cad-progress"><b style={{ width: `${punkty.length ? (ile / punkty.length) * 100 : 0}%` }} /><small>{ile}/{punkty.length}{pelny ? " · zrobione ✓" : ""}</small></div>
      {grupy.map((grupa) => <div key={grupa || "-"}>{grupa && <div className="cad-group">{grupa}</div>}
        <ul className="cad-list">{punkty.filter((p) => (p.grupa ?? "") === grupa).map((p) => { const on = teraz.includes(p.id);
          return <li key={p.id} className={`${on ? "is-done" : ""}${ciagnie === p.id ? " is-dragging" : ""}`} draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setCiagnie(p.id); }} onDragEnd={() => { setCiagnie(null); setNad(false); }}>
            <label><GripVertical size={13} className="cad-grip" /><input type="checkbox" checked={on} onChange={() => przelacz(p.id)} /><span><strong>{p.tytul}</strong>{p.opis && <em> — {p.opis}</em>}</span></label>
            <span className="cad-actions">
              <button className="cad-icon cad-move" onClick={() => przenies(p.id, cykl === "dzien" ? "tydzien" : "dzien")} title={cykl === "dzien" ? "Przenieś do cotygodniowych" : "Przenieś do codziennych"}><ArrowLeftRight size={12} /><span>{cykl === "dzien" ? "co tydzień" : "codziennie"}</span></button>
              <button className="cad-icon" onClick={() => onEdytuj(p)} aria-label="Edytuj"><Pencil size={12} /></button>
            </span>
          </li>; })}</ul></div>)}
      {!punkty.length && <p className="cad-empty">Brak punktów — przeciągnij tu czynność z drugiej karty albo dodaj nową.</p>}
      <button className="cad-link cad-add" onClick={() => onEdytuj({ id: "", tytul: "", cykl })}><Plus size={12} />dodaj punkt</button>
    </div>
    <aside className="cad-history"><small>Zrobione · {ilePelnych}</small>
      <ul>{okresy.map((o) => { const n = zrobione(o); const pel = punkty.length > 0 && n >= punkty.length;
        return <li key={o}><button className={`${pel ? "is-full" : n ? "is-part" : ""}${o === wybrany ? " is-on" : ""}`} onClick={() => setWybrany(o)} title={`${etykieta(o)}: ${n}/${punkty.length}`}>
          <i>{pel ? <Check size={10} /> : null}</i><span>{etykieta(o)}</span><em>{pel ? "✓" : `${n}/${punkty.length}`}</em></button></li>; })}</ul>
    </aside>
  </section>;
}
