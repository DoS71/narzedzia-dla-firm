import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, CalendarDays, CarFront, Check, ChevronLeft, ChevronRight, Droplets, Fuel, Gauge, History, ListChecks, Pencil, Plus, ShieldCheck, Trash2, Wrench, X, type LucideIcon } from "lucide-react";
import { Empty, Header } from "./WorkspacePages";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
type CarEntry = {
    id: string;
    date: string;
    type: "Paliwo" | "Naprawa" | "Wymiana oleju" | "Sprawdzenie oleju" | "Serwis" | "Ubezpieczenie" | "Przegląd" | "Inne";
    description: string;
    mileage: number;
    amount: number;
    note?: string;
    parts?: string[];
    oil?: string;
    nextKm?: number;
    nextDate?: string;
    ml?: number;
    insured?: string;
    validFrom?: string;
    validTo?: string;
    lpg?: number;
    pb?: number;
    estimate?: boolean;
    fromBudget?: boolean;
    purchase?: boolean;
};
const carBlocks: {
    id: string;
    title: string;
    types: CarEntry["type"][];
    addType: CarEntry["type"];
    icon: LucideIcon;
    color: string;
    empty: string;
}[] = [
    { id: "naprawy", title: "Naprawy", types: ["Naprawa", "Serwis"], addType: "Naprawa", icon: Wrench, color: "#e57578", empty: "Brak napraw w historii." },
    { id: "wymiana", title: "Wymiana oleju", types: ["Wymiana oleju"], addType: "Wymiana oleju", icon: Droplets, color: "#f59e3b", empty: "Wpisz ostatnią wymianę z przebiegiem." },
    { id: "sprawdzanie", title: "Sprawdzanie oleju", types: ["Sprawdzenie oleju"], addType: "Sprawdzenie oleju", icon: Gauge, color: "#5ec8d8", empty: "Zapisuj, kiedy sprawdzasz poziom oleju." },
    { id: "tankowanie", title: "Tankowanie", types: ["Paliwo"], addType: "Paliwo", icon: Fuel, color: "#c8b4ff", empty: "Brak tankowań." },
];
type CarRepair = {
    id: string;
    title: string;
    note?: string;
    cost?: number;
    status: "Do zrobienia" | "W trakcie" | "Zrobione";
    date?: string;
};
const repairColumns: CarRepair["status"][] = ["Do zrobienia", "W trakcie", "Zrobione"];
const carImports: ImportBatch<CarEntry>[] = [];
const repairImports: ImportBatch<CarRepair>[] = [];
const oilParts = ["Filtr oleju", "Filtr kabinowy", "Filtr powietrza", "Filtr paliwa", "Płyn chłodzący", "Płyn hamulcowy"];
const procedure = {
    buy: ["Olej 10W-40 (5 l) — Mannol może być", "Korek spustowy miski olejowej + taśma teflonowa", "Filtr oleju FILTRON OP 526/1", "Filtr kabinowy FILTRON K 1111", "Filtr powietrza FILTRON AK 370/4", "2 zużyte bańki 5-litrowe (np. po spryskiwaczu)", "Tektura pod auto"],
    steps: ["Sprawdzić, czy da się odkręcić rękami filtr oleju", "Poluzować śruby koła przedniego prawego", "Podnieść auto, dać pod auto oponę i deski (bezpieczeństwo)", "Odkręcić koło przednie pasażera", "Wsadzić pod auto rozciętą bańkę po spryskiwaczu", "Wziąć klucz 19/20", "Odkręcić korek spustowy", "Spuścić olej", "Zakręcić korek spustowy", "Odkręcić filtr", "Założyć nowy filtr", "Założyć koło", "Spuścić auto", "Dolać olej", "Sprawdzić, czy kapie"],
};
type View = "pulpit" | "naprawy" | "olej" | "paliwo" | "dokumenty" | "procedura" | "historia";
const views: {
    id: View;
    label: string;
    icon: LucideIcon;
}[] = [
    { id: "pulpit", label: "Pulpit", icon: Gauge }, { id: "naprawy", label: "Naprawy", icon: Wrench }, { id: "olej", label: "Olej", icon: Droplets }, { id: "paliwo", label: "Paliwo", icon: Fuel },
    { id: "dokumenty", label: "OC i przeglądy", icon: ShieldCheck }, { id: "procedura", label: "Procedura", icon: ListChecks }, { id: "historia", label: "Cała historia", icon: History },
];
const money = (value: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(value);
const km = (value: number) => `${value.toLocaleString("pl-PL")} km`;
const plDate = (date?: string) => (date ? date.split("-").reverse().join(".") : "—");
const count = (value: number, forms: [
    string,
    string,
    string
]) => `${value} ${value === 1 ? forms[0] : value % 10 >= 2 && value % 10 <= 4 && (value % 100 < 10 || value % 100 >= 20) ? forms[1] : forms[2]}`;
const monthNames = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
const fuelFromBudget = "2026-09-01";
type BudgetFuelRow = {
    id: string;
    date: string;
    description: string;
    amount: number | null;
    pool?: string;
};
const isRepair = (entry: CarEntry) => entry.type === "Naprawa" || entry.type === "Serwis";
export function CarPage() {
    const [items, setItems, itemsReady] = useStoredState<CarEntry[]>("car", []);
    useImports("car", carImports, items, setItems, itemsReady);
    const [repairs, setRepairs, repairsReady] = useStoredState<CarRepair[]>("car:repairs", []);
    useImports("car:repairs", repairImports, repairs, setRepairs, repairsReady);
    const [checked, setChecked] = useStoredState<string[]>("car:procedura", []);
    const [budget] = useStoredState<BudgetFuelRow[]>("budget:2026-09-import-2", []);
    const [view, setView] = useState<View>("pulpit");
    const [editing, setEditing] = useState<CarEntry | CarEntry["type"] | null>(null);
    const [repairForm, setRepairForm] = useState<CarRepair["status"] | null>(null);
    const [dragged, setDragged] = useState<string | null>(null);
    const [filter, setFilter] = useState("wszystkie");
    const [now] = useState(() => Date.now());
    const today = isoDate();
    const daysTo = (date: string) => Math.round((new Date(`${date}T12:00:00`).getTime() - now) / 86400000);
    const budgetFuel: CarEntry[] = budget.filter((row) => row.pool === "tankowanie" && row.date >= fuelFromBudget && row.amount).map((row) => ({ id: `budget-${row.id}`, date: row.date, type: "Paliwo", description: row.description, mileage: 0, amount: row.amount ?? 0, fromBudget: true }));
    const allItems = [...items.filter((entry) => !(entry.type === "Paliwo" && entry.date >= fuelFromBudget)), ...budgetFuel];
    const sorted = [...allItems].sort((a, b) => b.date.localeCompare(a.date));
    const blockOf = (entry: CarEntry) => carBlocks.find((block) => block.types.includes(entry.type));
    const mileage = Math.max(0, ...allItems.map((item) => item.mileage));
    const oilChanges = sorted.filter((entry) => entry.type === "Wymiana oleju" && entry.parts);
    const lastChange = oilChanges[0];
    const checks = sorted.filter((entry) => entry.type === "Sprawdzenie oleju");
    const sinceChange = lastChange ? checks.filter((entry) => entry.date > lastChange.date) : [];
    const topUp = sinceChange.reduce((sum, entry) => sum + (entry.ml ?? 0), 0);
    const kmSince = lastChange && mileage > lastChange.mileage ? mileage - lastChange.mileage : 0;
    const policies = sorted.filter((entry) => entry.type === "Ubezpieczenie");
    const policy = [...policies].sort((a, b) => (b.validTo ?? "").localeCompare(a.validTo ?? ""))[0];
    const inspections = sorted.filter((entry) => entry.type === "Przegląd");
    const inspection = inspections[0];
    const repairItems = sorted.filter(isRepair);
    const otherItems = sorted.filter((entry) => !entry.purchase && (entry.type === "Inne" || entry.type === "Przegląd" || entry.type === "Ubezpieczenie"));
    const purchase = items.find((entry) => entry.purchase);
    const totalCost = sorted.reduce((sum, entry) => sum + entry.amount, 0);
    const years = [...new Set(repairItems.map((entry) => entry.date.slice(0, 4)))];
    const fuel = sorted.filter((entry) => entry.type === "Paliwo");
    const fuelYears = [...new Set(fuel.map((entry) => entry.date.slice(0, 4)))];
    const [fuelYear, setFuelYear] = useState<string | null>(null);
    const oilReadings = [...allItems]
        .filter((entry) => (entry.type === "Sprawdzenie oleju" || entry.type === "Wymiana oleju") && entry.mileage > 0)
        .sort((a, b) => a.date.localeCompare(b.date));
    const [oilFrom, setOilFrom] = useState("");
    const [oilTo, setOilTo] = useState("");
    const rangeFrom = oilFrom || lastChange?.date || oilReadings[0]?.date || "";
    const rangeTo = oilTo || isoDate();
    const burn = (() => {
        const inRange = oilReadings.filter((entry) => entry.date >= rangeFrom && entry.date <= rangeTo);
        if (inRange.length < 2)
            return null;
        const first = inRange[0], last = inRange[inRange.length - 1];
        const kmDone = last.mileage - first.mileage;
        if (kmDone <= 0)
            return null;
        const added = inRange.slice(1).reduce((sum, entry) => sum + (entry.ml ?? 0), 0);
        return { kmDone, added, perThousand: added / kmDone, from: first, to: last, topUps: inRange.slice(1).filter((entry) => (entry.ml ?? 0) > 0).length };
    })();
    const setRange = (from: string, to: string) => { setOilFrom(from); setOilTo(to); };
    const shownFuelYear = fuelYear ?? fuelYears[0];
    type Alert = {
        id: string;
        title: string;
        value: string;
        detail: string;
        tone: "ok" | "warn" | "bad";
        icon: LucideIcon;
        to: View;
    };
    const alerts: Alert[] = [];
    if (policy?.validTo) {
        const left = daysTo(policy.validTo);
        alerts.push({ id: "oc", title: "OC", icon: ShieldCheck, to: "dokumenty", tone: left < 0 ? "bad" : left < 30 ? "warn" : "ok", value: left < 0 ? "Wygasło" : `${count(left, ["dzień", "dni", "dni"])}`, detail: left < 0 ? `${policy.description} do ${plDate(policy.validTo)} — dopisz nową polisę` : `${policy.description} do ${plDate(policy.validTo)}` });
    }
    if (inspection?.nextDate) {
        const left = daysTo(inspection.nextDate);
        alerts.push({ id: "przeglad", title: "Przegląd", icon: CalendarCheck, to: "dokumenty", tone: left < 0 ? "bad" : left < 30 ? "warn" : "ok", value: left < 0 ? "Po terminie" : `za ${count(left, ["dzień", "dni", "dni"])}`, detail: `Następny: ${plDate(inspection.nextDate)}` });
    }
    if (lastChange?.nextKm) {
        const left = lastChange.nextKm - mileage;
        const dateLeft = lastChange.nextDate ? daysTo(lastChange.nextDate) : Infinity;
        alerts.push({ id: "olej", title: "Wymiana oleju", icon: Droplets, to: "olej", tone: left < 0 || dateLeft < 0 ? "bad" : left < 1500 || dateLeft < 30 ? "warn" : "ok", value: left < 0 ? `${km(-left)} po` : `za ${km(left)}`, detail: `Przy ${km(lastChange.nextKm)} albo do ${plDate(lastChange.nextDate)}` });
    }
    if (checks[0]) {
        const ago = -daysTo(checks[0].date);
        alerts.push({ id: "poziom", title: "Poziom oleju", icon: Gauge, to: "olej", tone: ago > 30 ? "warn" : "ok", value: `${count(ago, ["dzień", "dni", "dni"])} temu`, detail: `${plDate(checks[0].date)}${checks[0].ml ? ` · dolane ${checks[0].ml} ml` : ""}` });
    }
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const f = new FormData(event.currentTarget);
        const text = (name: string) => String(f.get(name) ?? "").trim() || undefined;
        const num = (name: string) => Number(String(f.get(name) || "0").replace(",", "."));
        const type = String(f.get("type")) as CarEntry["type"];
        const previous = editing && typeof editing !== "string" ? editing : null;
        const entry: CarEntry = { id: previous?.id ?? newId(), date: String(f.get("date")), type, description: text("description") ?? type, mileage: num("mileage"), amount: num("amount"), note: text("note"),
            ...(type === "Wymiana oleju" ? { parts: oilParts.filter((part) => f.get(`part-${part}`) === "on"), oil: text("oil"), nextKm: num("nextKm") || undefined, nextDate: text("nextDate") } : {}),
            ...(type === "Sprawdzenie oleju" ? { ml: num("ml") } : {}),
            ...(type === "Przegląd" ? { nextDate: text("nextDate") } : {}),
            ...(type === "Ubezpieczenie" ? { insured: text("insured"), validFrom: text("validFrom"), validTo: text("validTo") } : {}) };
        setItems((current) => (previous ? current.map((item) => (item.id === entry.id ? entry : item)) : [entry, ...current]));
        setEditing(null);
    };
    const remove = (entry: CarEntry) => { if (window.confirm(`Usunąć „${entry.description}” (${plDate(entry.date)})?`))
        setItems((current) => current.filter((item) => item.id !== entry.id)); };
    const addRepair = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const f = new FormData(event.currentTarget);
        const title = String(f.get("title") ?? "").trim();
        if (!title || !repairForm)
            return;
        const cost = Number(String(f.get("cost") || "").replace(",", "."));
        setRepairs((current) => [...current, { id: newId(), title, note: String(f.get("note") ?? "").trim() || undefined, cost: cost > 0 ? cost : undefined, status: repairForm, date: repairForm === "Zrobione" ? today : undefined }]);
        setRepairForm(null);
    };
    const move = (id: string, status: CarRepair["status"]) => setRepairs((current) => current.map((repair) => (repair.id === id ? { ...repair, status, date: status === "Zrobione" ? repair.date ?? today : repair.date } : repair)));
    const toggleStep = (key: string) => setChecked((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
    const current = editing && typeof editing !== "string" ? editing : null;
    const formType = current?.type ?? (typeof editing === "string" ? editing : "Naprawa");
    const [typeInForm, setTypeInForm] = useState<CarEntry["type"]>("Naprawa");
    const openForm = (value: CarEntry | CarEntry["type"]) => { setTypeInForm(typeof value === "string" ? value : value.type); setEditing(value); };
    const rowActions = (entry: CarEntry) => entry.fromBudget ? <Link className="mini-link" to="/budzet">w Budżecie</Link> : <span className="row-actions"><button className="icon-button" onClick={() => openForm(entry)} aria-label="Edytuj wpis"><Pencil size={13}/></button><button className="icon-button" onClick={() => remove(entry)} aria-label="Usuń wpis"><Trash2 size={13}/></button></span>;
    const doneRepairs = repairs.filter((repair) => repair.status === "Zrobione").sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    const columnItems = (status: CarRepair["status"]) => (status === "Zrobione" ? doneRepairs : repairs.filter((repair) => repair.status === status));
    return <div className="page workspace-page car-page">
    <Header icon={CarFront} title="Škoda Octavia II" subtitle="Terminy, naprawy, olej, OC i przeglądy — cała historia auta w jednym miejscu." action={<button className="primary-button" onClick={() => openForm("Naprawa")}><Plus size={15}/>Dodaj wpis</button>}/>
    <div className="stats-strip car-stats">
      <div><span>Przebieg</span><strong>{mileage ? km(mileage) : "—"}</strong><small>{purchase ? `kupione ${plDate(purchase.date).slice(3)} za ${money(purchase.amount)}` : "ostatni wpis z licznikiem"}</small></div>
      <div><span>Naprawy i części</span><strong>{money(repairItems.reduce((sum, item) => sum + item.amount, 0))}</strong><small>{count(repairItems.length, ["pozycja", "pozycje", "pozycji"])}</small></div>
      <div><span>Poza naprawami</span><strong>{money(otherItems.reduce((sum, item) => sum + item.amount, 0))}</strong><small>OC, przeglądy, mandaty, inne</small></div>
      <div><span>Do zrobienia</span><strong>{repairs.filter((repair) => repair.status !== "Zrobione").length}</strong><small>na tablicy napraw</small></div>
    </div>
    <div className="view-switch car-tabs">{views.map((item) => { const Icon = item.icon; return <button key={item.id} className={view === item.id ? "selected" : ""} onClick={() => setView(item.id)}><Icon size={13}/>{item.label}</button>; })}</div>

    {view === "pulpit" && <>
      <div className="car-alerts">{alerts.map((alert) => {
                const Icon = alert.icon;
                return <button key={alert.id} className={`car-alert tone-${alert.tone}`} onClick={() => setView(alert.to)}>
        <span className="car-alert-icon"><Icon size={17}/></span><div><small>{alert.title}</small><strong>{alert.value}</strong><span>{alert.detail}</span></div></button>;
            })}</div>
      <div className="car-blocks">{carBlocks.map((block) => {
                const list = sorted.filter((entry) => block.types.includes(entry.type));
                const last = block.id === "wymiana" ? oilChanges[0] ?? list[0] : list[0];
                const Icon = block.icon;
                return <section className="car-block" key={block.id} style={{ "--tag": block.color } as React.CSSProperties}>
          <div className="car-block-head"><span><Icon size={17}/></span><h3>{block.title}</h3><button className="icon-button" onClick={() => openForm(block.addType)} aria-label={`Dodaj: ${block.title}`}><Plus size={15}/></button></div>
          {last ? <><p className="car-block-last"><b>{plDate(last.date)}</b> · {count(-daysTo(last.date), ["dzień", "dni", "dni"])} temu{last.mileage ? ` · ${km(last.mileage)}` : ""}</p><p className="car-block-desc">{last.description}{last.ml ? ` — ${last.ml} ml` : ""}</p></> : <p className="car-block-desc">{block.empty}</p>}
          <div className="car-block-foot"><span>{count(list.length, ["wpis", "wpisy", "wpisów"])}</span>{list.some((entry) => entry.amount > 0) && <strong>{money(list.reduce((sum, entry) => sum + entry.amount, 0))}</strong>}</div>
        </section>;
            })}</div>
      <section className="workspace-card repair-board-card"><div className="workspace-toolbar"><h3>Naprawy — tablica</h3><span className="tiny-note">Przeciągnij kartę do innej kolumny albo użyj strzałek</span></div>
        <div className="repair-board">{repairColumns.map((status, index) => <div key={status} className={`repair-column ${dragged ? "droppable" : ""}`} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (dragged)
                move(dragged, status); setDragged(null); }}>
          <div className="repair-column-head"><strong>{status === "W trakcie" ? "Mam części / w trakcie" : status === "Zrobione" ? "Zrobione i działa" : status}</strong><span>{columnItems(status).length}</span><button className="icon-button" onClick={() => setRepairForm(status)} aria-label={`Dodaj naprawę: ${status}`}><Plus size={14}/></button></div>
          <div className="repair-column-list">{columnItems(status).map((repair) => <article key={repair.id} className={`repair-card ${status === "Zrobione" ? "is-done" : ""}`} draggable onDragStart={() => setDragged(repair.id)} onDragEnd={() => setDragged(null)}>
            <strong>{repair.title}</strong>{repair.note && <p>{repair.note}</p>}{(repair.date || repair.cost) && <small>{[repair.date && plDate(repair.date), repair.cost && money(repair.cost)].filter(Boolean).join(" · ")}</small>}
            <div className="repair-actions">{index > 0 && <button className="icon-button" onClick={() => move(repair.id, repairColumns[index - 1])} aria-label="Przenieś w lewo"><ChevronLeft size={14}/></button>}{index < repairColumns.length - 1 && <button className="icon-button" onClick={() => move(repair.id, repairColumns[index + 1])} aria-label="Przenieś w prawo"><ChevronRight size={14}/></button>}<button className="icon-button" onClick={() => { if (window.confirm(`Usunąć „${repair.title}”?`))
                    setRepairs((list) => list.filter((item) => item.id !== repair.id)); }} aria-label={`Usuń ${repair.title}`}><Trash2 size={13}/></button></div>
          </article>)}
          {columnItems(status).length === 0 && <p className="repair-empty">Pusto</p>}</div>
        </div>)}</div>
      </section>
    </>}

    {view === "naprawy" && <>
      {years.map((year) => {
                const list = repairItems.filter((entry) => entry.date.startsWith(year));
                return <section key={year} className="workspace-card car-year">
        <div className="workspace-toolbar"><h3>Naprawy i części — {year}</h3><strong className="car-year-sum">{money(list.reduce((sum, entry) => sum + entry.amount, 0))}</strong></div>
        <div className="workspace-table-wrap"><table className="workspace-table car-table"><thead><tr><th>Data</th><th>Co zostało zrobione</th><th>Koszt</th><th /></tr></thead>
          <tbody>{list.map((entry) => <tr key={entry.id}><td>{plDate(entry.date)}</td><td><strong>{entry.description}</strong>{entry.note && <small className="cell-note">{entry.note}</small>}</td><td>{money(entry.amount)}</td><td>{rowActions(entry)}</td></tr>)}</tbody></table></div>
      </section>;
            })}
      <section className="workspace-card car-year">
        <div className="workspace-toolbar"><h3>Poza naprawami <span className="tiny-note">nie wliczone do napraw</span></h3><strong className="car-year-sum">{money(otherItems.reduce((sum, entry) => sum + entry.amount, 0))}</strong></div>
        <div className="workspace-table-wrap"><table className="workspace-table car-table"><thead><tr><th>Data</th><th>Pozycja</th><th>Koszt</th><th /></tr></thead>
          <tbody>{otherItems.map((entry) => <tr key={entry.id}><td>{plDate(entry.date)}</td><td><strong>{entry.type === "Ubezpieczenie" ? `OC — ${entry.description}` : entry.description}</strong><small className="cell-note">{entry.type}</small></td><td>{money(entry.amount)}</td><td>{rowActions(entry)}</td></tr>)}</tbody></table></div>
      </section>
      <section className="workspace-card car-total"><div><small>Auto kosztowało łącznie</small><strong>{money(totalCost)}</strong></div>
        <ul>{purchase && <li><span>Zakup auta ({plDate(purchase.date).slice(3)})</span><b>{money(purchase.amount)}</b></li>}<li><span>Naprawy i części</span><b>{money(repairItems.reduce((sum, item) => sum + item.amount, 0))}</b></li><li><span>Olej (wymiany i zakupy)</span><b>{money(sorted.filter((entry) => entry.type === "Wymiana oleju").reduce((sum, item) => sum + item.amount, 0))}</b></li><li><span>Poza naprawami (OC, przeglądy, mandat, inne)</span><b>{money(otherItems.reduce((sum, item) => sum + item.amount, 0))}</b></li><li><span>Paliwo (z szacunkiem za I–VI 2025)</span><b>{money(sorted.filter((entry) => entry.type === "Paliwo").reduce((sum, item) => sum + item.amount, 0))}</b></li></ul></section>
      <button className="primary-button" onClick={() => openForm("Naprawa")}><Plus size={15}/>Dodaj naprawę</button>
    </>}

    {view === "olej" && <>
      <div className="car-oil-summary">
        <div className="workspace-card"><small>Ostatnia wymiana</small><strong>{lastChange ? plDate(lastChange.date) : "—"}</strong><span>{lastChange ? `${km(lastChange.mileage)} · ${lastChange.oil ?? ""}` : "Dodaj wymianę"}</span></div>
        <div className="workspace-card"><small>Następna wymiana</small><strong>{lastChange?.nextKm ? km(lastChange.nextKm) : "—"}</strong><span>{lastChange?.nextDate ? `albo do ${plDate(lastChange.nextDate)}` : ""}{lastChange?.nextKm && mileage ? ` · zostało ${km(Math.max(0, lastChange.nextKm - mileage))}` : ""}</span></div>
        <div className="workspace-card"><small>Dolane od wymiany</small><strong>{(topUp / 1000).toFixed(2).replace(".", ",")} l</strong><span>{kmSince ? `na ${km(kmSince)} · ok. ${((topUp / kmSince) * 1000 / 1000).toFixed(2).replace(".", ",")} l / 1000 km` : "—"}</span></div>
      </div>
      <section className="workspace-card car-burn">
        <div className="workspace-toolbar"><h3>Średnie spalanie oleju</h3>
          <span className="pill-row">
            <button className={!oilFrom && !oilTo ? "selected" : ""} onClick={() => setRange("", "")}>Od ostatniej wymiany</button>
            <button className={oilFrom === `${isoDate().slice(0, 4)}-01-01` ? "selected" : ""} onClick={() => setRange(`${isoDate().slice(0, 4)}-01-01`, isoDate())}>Ten rok</button>
            <button className={oilFrom === (oilReadings[0]?.date ?? "") && Boolean(oilFrom) ? "selected" : ""} onClick={() => setRange(oilReadings[0]?.date ?? "", isoDate())}>Wszystko</button>
          </span>
        </div>
        <div className="car-burn-body">
          <div className="car-burn-dates">
            <label>Od<input type="date" value={rangeFrom} max={rangeTo} onChange={(event) => setOilFrom(event.target.value)}/></label>
            <label>Do<input type="date" value={rangeTo} min={rangeFrom} onChange={(event) => setOilTo(event.target.value)}/></label>
          </div>
          {burn ? <>
            <div className="car-burn-result"><strong>{burn.perThousand.toFixed(2).replace(".", ",")} l</strong><span>na 1000 km</span></div>
            <dl className="car-burn-facts">
              <div><dt>Dolane</dt><dd>{(burn.added / 1000).toFixed(2).replace(".", ",")} l<small>{count(burn.topUps, ["dolewka", "dolewki", "dolewek"])}</small></dd></div>
              <div><dt>Przejechane</dt><dd>{km(burn.kmDone)}<small>{plDate(burn.from.date)} → {plDate(burn.to.date)}</small></dd></div>
              <div><dt>Na litr</dt><dd>{burn.added ? km(Math.round(burn.kmDone / (burn.added / 1000))) : "—"}<small>tyle jedzie na 1 l</small></dd></div>
            </dl>
          </> : <p className="tiny-note">W tym okresie są mniej niż dwa pomiary z przebiegiem — nie ma z czego policzyć.</p>}
        </div>
        <p className="car-burn-note">Liczone od pierwszego do ostatniego pomiaru w okresie: dolewki po pierwszym pomiarze ÷ przejechane między nimi kilometry. Dolewka, która tylko uzupełnia za mało wlane przy wymianie (jak 2.10), zawyża wynik — wtedy zacznij okres po niej.</p>
      </section>
      <div className="workspace-toolbar car-section-head"><h3>Wymiany oleju</h3><span className="row-actions"><button className="secondary-button compact-button" onClick={() => setView("procedura")}><ListChecks size={13}/>Procedura</button><button className="primary-button compact-button" onClick={() => openForm("Wymiana oleju")}><Plus size={13}/>Wymiana</button></span></div>
      <div className="car-oil-grid">{oilChanges.map((entry, index) => <article key={entry.id} className="workspace-card car-oil-card">
        <header><span className="soft-tag">[{oilChanges.length - index}]</span><strong>{entry.description}</strong>{rowActions(entry)}</header>
        <dl><dt>Data</dt><dd>{plDate(entry.date)}</dd><dt>Przebieg</dt><dd>{entry.mileage ? km(entry.mileage) : "—"}</dd><dt>Olej</dt><dd>{entry.oil ?? "—"}</dd><dt>Następna</dt><dd>{entry.nextKm ? km(entry.nextKm) : "—"}{entry.nextDate ? ` · do ${plDate(entry.nextDate)}` : ""}</dd>{entry.amount > 0 && <><dt>Koszt</dt><dd>{money(entry.amount)}</dd></>}</dl>
        <ul className="car-parts">{oilParts.map((part) => <li key={part} className={entry.parts?.includes(part) ? "on" : ""}><Check size={12}/>{part}</li>)}</ul>
        {entry.note && <p className="car-note">{entry.note}</p>}
      </article>)}</div>
      <section className="workspace-card"><div className="workspace-toolbar"><h3>Dolewanie i sprawdzanie oleju</h3><button className="primary-button compact-button" onClick={() => openForm("Sprawdzenie oleju")}><Plus size={13}/>Sprawdzenie</button></div>
        <div className="workspace-table-wrap"><table className="workspace-table car-table"><thead><tr><th>Data</th><th>Co</th><th>Wlane</th><th>Przebieg</th><th>Komentarz</th><th /></tr></thead>
          <tbody>{checks.map((entry) => <tr key={entry.id}><td>{plDate(entry.date)}</td><td><strong>{entry.description}</strong></td><td>{entry.ml ? `${entry.ml} ml` : "—"}</td><td>{entry.mileage ? km(entry.mileage) : "—"}</td><td className="car-comment">{entry.note ?? ""}</td><td>{rowActions(entry)}</td></tr>)}</tbody></table></div>
      </section>
    </>}

    {view === "paliwo" && <>
      <div className="workspace-toolbar car-section-head"><div className="pill-row">{fuelYears.map((year) => <button key={year} className={shownFuelYear === year ? "selected" : ""} onClick={() => setFuelYear(year)}>{year}</button>)}</div><Link className="primary-button compact-button" to="/budzet"><Plus size={13}/>Tankowanie w Budżecie</Link></div>
      <p className="module-help"><Fuel size={14}/>Od września 2026 tankowania dopisujesz w Budżecie (pula „Tankowanie”) — tutaj pojawiają się same. Wcześniejsze miesiące są z Notion.</p>
      {shownFuelYear && (() => {
                const yearList = fuel.filter((entry) => entry.date.startsWith(shownFuelYear));
                const months = [...new Set(yearList.map((entry) => entry.date.slice(0, 7)))].sort();
                const total = yearList.reduce((sum, entry) => sum + entry.amount, 0);
                const estimated = yearList.filter((entry) => entry.estimate).reduce((sum, entry) => sum + entry.amount, 0);
                const max = Math.max(1, ...months.map((month) => yearList.filter((entry) => entry.date.startsWith(month)).reduce((sum, entry) => sum + entry.amount, 0)));
                return <>
          <div className="car-oil-summary">
            <div className="workspace-card"><small>Paliwo w {shownFuelYear}</small><strong>{money(total)}</strong><span>{estimated ? `w tym szacunek ${money(estimated)}` : count(yearList.length, ["tankowanie", "tankowania", "tankowań"])}</span></div>
            <div className="workspace-card"><small>Średnio na miesiąc</small><strong>{money(months.length ? total / months.length : 0)}</strong><span>{count(months.length, ["miesiąc", "miesiące", "miesięcy"])}</span></div>
            <div className="workspace-card"><small>Tankowania (bez szacunku)</small><strong>{yearList.filter((entry) => !entry.estimate).length}</strong><span>{(() => { const lpg = yearList.reduce((sum, entry) => sum + (entry.lpg ?? 0), 0), pb = yearList.reduce((sum, entry) => sum + (entry.pb ?? 0), 0); return lpg + pb > 0 ? `${money(lpg)} LPG · ${money(pb)} Pb95` : "LPG i Pb95 razem"; })()}</span></div>
          </div>
          <section className="workspace-card car-fuel">{months.map((month) => {
                        const list = yearList.filter((entry) => entry.date.startsWith(month));
                        const sum = list.reduce((total, entry) => total + entry.amount, 0);
                        const guess = list.every((entry) => entry.estimate);
                        return <details key={month} className="car-fuel-month"><summary><span>{monthNames[Number(month.slice(5)) - 1]}</span><i><b style={{ width: `${(sum / max) * 100}%` }} className={guess ? "is-estimate" : ""}/></i><strong>{money(sum)}</strong><small>{guess ? "szacunek" : count(list.length, ["tankowanie", "tankowania", "tankowań"])}</small></summary>
              <ul>{list.map((entry) => <li key={entry.id}><span>{plDate(entry.date)}</span><em>{entry.description}</em><b>{money(entry.amount)}</b>{rowActions(entry)}</li>)}</ul></details>;
                    })}</section>
        </>;
            })()}
    </>}

    {view === "dokumenty" && <div className="car-docs">
      <section><div className="workspace-toolbar car-section-head"><h3>Historia ubezpieczeń (OC)</h3><button className="primary-button compact-button" onClick={() => openForm("Ubezpieczenie")}><Plus size={13}/>Polisa</button></div>
        {policy?.validTo && policy.validTo < today && <p className="car-warning">Ostatnia polisa w panelu wygasła {plDate(policy.validTo)}. Jeśli auto ma już nowe OC, dopisz je tutaj.</p>}
        {[...policies].sort((a, b) => (b.validTo ?? "").localeCompare(a.validTo ?? "")).map((entry, index, list) => {
                const active = entry.validTo ? entry.validTo >= today && (!entry.validFrom || entry.validFrom <= today) : false;
                return <article key={entry.id} className={`workspace-card car-doc ${active ? "is-active" : ""}`}>
          <header><span className="soft-tag">[{list.length - index}]</span><strong>Ubezpieczalnia: {entry.description}</strong>{active && <span className="car-badge">aktywne</span>}{rowActions(entry)}</header>
          <ul><li>Ubezpieczony: {entry.insured ?? "—"}</li><li>Cena: {money(entry.amount)}</li><li>Okres ochrony: {plDate(entry.validFrom)} → {plDate(entry.validTo)}</li></ul>{entry.note && <p className="car-note">{entry.note}</p>}
        </article>;
            })}
      </section>
      <section><div className="workspace-toolbar car-section-head"><h3>Historia przeglądów</h3><button className="primary-button compact-button" onClick={() => openForm("Przegląd")}><Plus size={13}/>Przegląd</button></div>
        {inspections.map((entry, index) => <article key={entry.id} className={`workspace-card car-doc ${index === 0 ? "is-active" : ""}`}>
          <header><span className="soft-tag">[{inspections.length - index}]</span><strong>{entry.description}</strong>{rowActions(entry)}</header>
          <ul><li>Data: {plDate(entry.date)}</li><li>Następny przegląd: {plDate(entry.nextDate)}{index === 0 && entry.nextDate ? ` (${daysTo(entry.nextDate) < 0 ? "po terminie" : `za ${count(daysTo(entry.nextDate), ["dzień", "dni", "dni"])}`})` : ""}</li>{entry.amount > 0 && <li>Koszt: {money(entry.amount)}</li>}</ul>
        </article>)}
      </section>
    </div>}

    {view === "procedura" && <div className="car-procedure">
      <p className="module-help"><ListChecks size={14}/>Odhaczaj w trakcie wymiany. Po skończeniu zapisz wymianę (z przebiegiem i tym, co wymieniłeś) i wyczyść listę.</p>
      {([["buy", "Co kupić / przygotować", procedure.buy], ["steps", "Co robić krok po kroku", procedure.steps]] as const).map(([key, title, list]) => <section key={key} className="workspace-card car-checklist">
        <h3>{title}<small>{list.filter((item) => checked.includes(`${key}:${item}`)).length}/{list.length}</small></h3>
        <ul>{list.map((item, index) => { const id = `${key}:${item}`; return <li key={id}><label className={checked.includes(id) ? "done" : ""}><input type="checkbox" checked={checked.includes(id)} onChange={() => toggleStep(id)}/>{key === "steps" && <b>{index + 1}.</b>}{item}</label></li>; })}</ul>
      </section>)}
      <div className="car-procedure-actions"><button className="secondary-button" disabled={!checked.length} onClick={() => setChecked([])}>Wyczyść listę</button><button className="primary-button" onClick={() => openForm("Wymiana oleju")}><Droplets size={15}/>Zapisz wymianę oleju</button></div>
    </div>}

    {view === "historia" && <section className="workspace-card"><div className="workspace-toolbar"><div className="pill-row"><button className={filter === "wszystkie" ? "selected" : ""} onClick={() => setFilter("wszystkie")}>Wszystko</button>{carBlocks.map((block) => <button key={block.id} className={filter === block.id ? "selected" : ""} onClick={() => setFilter(block.id)}>{block.title}</button>)}<button className={filter === "inne" ? "selected" : ""} onClick={() => setFilter("inne")}>Inne</button></div><Link className="secondary-button compact-button" to="/kalendarz"><CalendarDays size={14}/>Termin w kalendarzu</Link></div>
      <div className="workspace-table-wrap"><table className="workspace-table car-table"><thead><tr><th>Data</th><th>Opis</th><th>Rodzaj</th><th>Przebieg / koszt</th><th /></tr></thead><tbody>{sorted.filter((entry) => filter === "wszystkie" || (filter === "inne" ? !blockOf(entry) : blockOf(entry)?.id === filter)).map((item) => <tr key={item.id}><td>{plDate(item.date)}</td><td><strong>{item.description}</strong>{item.note && <small className="cell-note">{item.note}</small>}</td><td><span className="soft-tag color-tag" style={{ "--tag": blockOf(item)?.color ?? "#9aa3b8" } as React.CSSProperties}>{item.type}</span></td><td>{item.mileage ? `${km(item.mileage)} · ` : ""}{money(item.amount)}</td><td>{rowActions(item)}</td></tr>)}</tbody></table>{items.length === 0 && <Empty title="Brak wpisów">Dodaj pierwszy wpis.</Empty>}</div></section>}

    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? formType} className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? "Edycja wpisu" : `Nowy wpis — ${typeInForm}`}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <div className="form-row"><label>Data<input name="date" type="date" defaultValue={current?.date ?? today} required/></label><label>Rodzaj<select name="type" value={typeInForm} onChange={(event) => setTypeInForm(event.target.value as CarEntry["type"])}>{(["Naprawa", "Wymiana oleju", "Sprawdzenie oleju", "Paliwo", "Przegląd", "Ubezpieczenie", "Serwis", "Inne"] as const).map((type) => <option key={type}>{type}</option>)}</select></label></div>
      <label>{typeInForm === "Ubezpieczenie" ? "Ubezpieczalnia" : "Opis"}<input name="description" autoFocus defaultValue={current?.description} placeholder={typeInForm === "Sprawdzenie oleju" ? "Np. Sprawdzenie i dolanie" : typeInForm === "Wymiana oleju" ? "Np. Wymiana oleju (ja sam)" : typeInForm === "Paliwo" ? "Np. RGD — LPG 40 l × 2,79 zł/l" : typeInForm === "Ubezpieczenie" ? "Np. COMPENSA" : "Np. wymiana klocków"} required/></label>
      <div className="form-row"><label>Przebieg (km)<input name="mileage" type="number" min="0" defaultValue={current?.mileage || ""}/></label><label>Koszt (zł)<input name="amount" type="number" step="0.01" min="0" defaultValue={current?.amount ?? 0}/></label></div>
      {typeInForm === "Wymiana oleju" && <>
        <label>Olej<input name="oil" defaultValue={current?.oil} placeholder="Np. 10W-40 Mannol"/></label>
        <fieldset className="car-parts-field"><legend>Co wymieniono?</legend>{oilParts.map((part) => <label key={part}><input type="checkbox" name={`part-${part}`} defaultChecked={current ? current.parts?.includes(part) : part === "Filtr oleju"}/>{part}</label>)}</fieldset>
        <div className="form-row"><label>Następna przy (km)<input name="nextKm" type="number" min="0" defaultValue={current?.nextKm ?? ""} placeholder="np. przebieg + 10 000"/></label><label>Nie później niż<input name="nextDate" type="date" defaultValue={current?.nextDate}/></label></div>
      </>}
      {typeInForm === "Sprawdzenie oleju" && <label>Wlane (ml)<input name="ml" type="number" min="0" step="25" defaultValue={current?.ml ?? 0}/></label>}
      {typeInForm === "Przegląd" && <label>Następny przegląd<input name="nextDate" type="date" defaultValue={current?.nextDate}/></label>}
      {typeInForm === "Ubezpieczenie" && <><label>Ubezpieczony<input name="insured" defaultValue={current?.insured} placeholder="Imię i nazwisko"/></label><div className="form-row"><label>Ochrona od<input name="validFrom" type="date" defaultValue={current?.validFrom}/></label><label>Ochrona do<input name="validTo" type="date" defaultValue={current?.validTo}/></label></div></>}
      <label>{typeInForm === "Sprawdzenie oleju" ? "Komentarz (stan na bagnecie)" : "Uwagi"}<textarea name="note" rows={2} defaultValue={current?.note} placeholder="Opcjonalnie"/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
    {repairForm && <div className="modal-layer" onMouseDown={() => setRepairForm(null)}><form className="form-modal compact-modal" onSubmit={addRepair} onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>Naprawa — {repairForm}</h3><button type="button" onClick={() => setRepairForm(null)} aria-label="Zamknij"><X size={18}/></button></div><label>Co trzeba zrobić?<input name="title" autoFocus placeholder="Np. stuki w zawieszeniu" required/></label><label>Szczegóły<textarea name="note" rows={2} placeholder="Opcjonalnie"/></label><label>Szacowany koszt (zł)<input name="cost" type="number" step="0.01" min="0"/></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => setRepairForm(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Dodaj</button></div></form></div>}
  </div>;
}
