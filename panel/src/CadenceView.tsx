import { useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CalendarCheck, Check, ExternalLink, FileUp, Info, Pencil, Plus, Trash2, X } from "lucide-react";
import { DataScopeContext, isoDate, loadBlob, newId, saveBlob, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
import { KauflandUpload } from "./KauflandDashboard";
export type Cadence = "dzien" | "tydzien" | "miesiac";
export type CadenceItem = {
    id: string;
    cadence: Cadence;
    title: string;
    check?: string;
    look?: string;
    about?: string;
    links?: {
        label: string;
        url: string;
    }[];
    number?: string;
    onWeekday?: number;
    onMonthDay?: number;
    since?: string;
};
const shownOn = (item: CadenceItem, date: string) => (!item.onWeekday || parse(date).getDay() === item.onWeekday) && (!item.onMonthDay || date === `${date.slice(0, 7)}-${pad(item.onMonthDay)}`);
type Checks = Record<string, string[]>;
type Values = Record<string, string>;
import { HealthSlot, healthKey, type HealthSnapshot } from "./AccountHealth";
import { downloadedOf, filesFor, importOrders, importTransactions, tooEarly, useAllOrders, useTransactions, type ImportIndex } from "./amazonOrders";
import { businessBlobKey, businessIndexKey, hasReport, parseBusinessReport, parseSalesDashboard, returnsKey, salesKey, type BusinessIndex, type Returns, type SalesReport } from "./amazonReports";
type Reports = Record<string, SalesReport>;
const euro = (value: number) => value.toLocaleString("pl-PL", { style: "currency", currency: "EUR" });
const num = (value: number) => value.toLocaleString("pl-PL", { maximumFractionDigits: 2 });
const numberOf = (item: CadenceItem) => item.number ?? (/ilość zamówień/i.test(item.title) ? "zamówień" : undefined);
const pad = (value: number) => String(value).padStart(2, "0");
const parse = (date: string) => new Date(`${date}T12:00:00`);
const shift = (date: string, days: number) => { const value = parse(date); value.setDate(value.getDate() + days); return isoDate(value); };
const isWeekend = (date: string) => [0, 6].includes(parse(date).getDay());
const monday = (date: string) => shift(date, -((parse(date).getDay() + 6) % 7));
const firstWorkday = (month: string) => { let day = `${month}-01`; while (isWeekend(day))
    day = shift(day, 1); return day; };
const nthWorkday = (month: string, n: number) => { let day = firstWorkday(month); for (let count = 1; count < n; count += 1) {
    day = shift(day, 1);
    while (isWeekend(day))
        day = shift(day, 1);
} return day; };
const short = (date: string) => parse(date).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
const weekday = (date: string) => parse(date).toLocaleDateString("pl-PL", { weekday: "short" });
const monthName = (month: string) => parse(`${month}-15`).toLocaleDateString("pl-PL", { month: "long", year: "numeric" });
function periods(cadence: Cadence, today: string, amazon = false): {
    key: string;
    label: string;
    due: string;
}[] {
    if (cadence === "dzien") {
        const list: string[] = [];
        let day = today;
        while (list.length < 40) {
            if (!isWeekend(day))
                list.push(day);
            day = shift(day, -1);
        }
        return list.map((date) => ({ key: date, label: `${weekday(date)} ${short(date)}`, due: date }));
    }
    if (cadence === "tydzien")
        return Array.from({ length: 16 }, (_, index) => { const start = shift(monday(today), -7 * index); return { key: start, label: `${short(start)}–${short(shift(start, 6))}`, due: amazon ? shift(start, 2) : start }; });
    return Array.from({ length: 12 }, (_, index) => { const date = parse(today); date.setDate(1); date.setMonth(date.getMonth() - index); const month = `${date.getFullYear()}-${pad(date.getMonth() + 1)}`; return { key: month, label: monthName(month), due: amazon ? nthWorkday(month, 3) : firstWorkday(month) }; });
}
const prevMonth = (month: string) => { const date = parse(`${month}-15`); date.setMonth(date.getMonth() - 1); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`; };
export const dataPeriodOf = (cadence: Cadence, periodKey: string) => (cadence === "tydzien" ? shift(periodKey, -7) : cadence === "miesiac" ? prevMonth(periodKey) : periodKey);
export const dataLabelOf = (cadence: Cadence, periodKey: string) => { const data = dataPeriodOf(cadence, periodKey); return cadence === "miesiac" ? monthName(data) : cadence === "tydzien" ? `${short(data)}–${short(shift(data, 6))}` : short(data); };
export function periodDays(cadence: Cadence, periodKey: string): string[] {
    if (cadence === "dzien")
        return [periodKey];
    if (cadence === "tydzien")
        return Array.from({ length: 7 }, (_, index) => shift(periodKey, index));
    const days: string[] = [];
    let day = `${periodKey}-01`;
    while (day.slice(0, 7) === periodKey) {
        days.push(day);
        day = shift(day, 1);
    }
    return days;
}
const amazonTitles: Partial<Record<Cadence, string>> = { tydzien: "Co tydzień (środa)", miesiac: "Co miesiąc (3.–5. dzień roboczy)" };
const cadenceInfo: Record<Cadence, {
    title: string;
    hint: string;
    when: (due: string, today: string) => string;
}> = {
    dzien: { title: "Codziennie", hint: "Szybki obchód rzeczy z terminami — liczy się czas reakcji (24 h / wysyłka na czas), bo wpływają na Account Health.", when: (due, today) => (due === today ? `dziś · ${weekday(due)} ${short(due)}` : `${weekday(due)} ${short(due)}`) },
    tydzien: { title: "Co tydzień (poniedziałek)", hint: "Przegląd kondycji konta i wyników — nic nie pali się z dnia na dzień, ale warto łapać trendy.", when: (due) => `tydzień od ${weekday(due)} ${short(due)}` },
    miesiac: { title: "Co miesiąc (1. dzień roboczy)", hint: "Rzeczy jakościowe i strategiczne — trendy reputacji, produktów, kosztów i zapasów.", when: (due, today) => (due > today ? `termin ${weekday(due)} ${short(due)}` : `od ${weekday(due)} ${short(due)}`) },
};
export function CadenceView({ storageKey, seeds, onNavigate }: {
    storageKey: string;
    seeds: ImportBatch<CadenceItem>[];
    onNavigate?: (view: string) => void;
}) {
    const [items, setItems, ready] = useStoredState<CadenceItem[]>(`${storageKey}:punkty`, []);
    useImports(`${storageKey}:punkty`, seeds, items, setItems, ready);
    const [checks, setChecks] = useStoredState<Checks>(`${storageKey}:odhaczone`, {});
    const [values, setValues] = useStoredState<Values>(`${storageKey}:wartosci`, {});
    const [reports, setReports, reportsReady] = useStoredState<Reports>(salesKey(storageKey), {});
    const [business, setBusiness, businessReady] = useStoredState<BusinessIndex>(businessIndexKey(storageKey), {});
    const [cleaned, setCleaned, cleanedReady] = useStoredState<boolean>(`${storageKey}:raporty-wyczyszczone-2026-10-19`, false);
    const [, setReturns] = useStoredState<Returns>(returnsKey(storageKey), {});
    const blobPrefix = useContext(DataScopeContext) === "demo" ? "demo:" : "";
    useEffect(() => {
        if (!reportsReady || !businessReady || !cleanedReady || cleaned)
            return;
        Object.keys(business).forEach((slot) => { void saveBlob(`${blobPrefix}${businessBlobKey(storageKey, slot)}`, null).catch(() => undefined); });
        setReports({});
        setBusiness({});
        setCleaned(true);
    }, [reportsReady, businessReady, cleanedReady, cleaned, business, blobPrefix, storageKey, setReports, setBusiness, setCleaned]);
    const blobKey = useCallback((period: string) => `${blobPrefix}${businessBlobKey(storageKey, period)}`, [blobPrefix, storageKey]);
    const [ownFiles, setOwnFiles, ownFilesReady] = useStoredState<{
        id: string;
    }[]>("amazon:raport:pliki", []);
    const [health, setHealth, healthReady] = useStoredState<HealthSnapshot[]>(healthKey(storageKey), []);
    const [reset, setReset, resetReady] = useStoredState<boolean>(`${storageKey}:raporty-wyczyszczone-2026-10-26-2`, false);
    useEffect(() => {
        if (storageKey !== "amazon:regularne" || !reportsReady || !businessReady || !healthReady || !resetReady || !ownFilesReady || reset || !cleaned)
            return;
        Object.keys(business).forEach((slot) => { void saveBlob(`${blobPrefix}${businessBlobKey(storageKey, slot)}`, null).catch(() => undefined); });
        ownFiles.forEach((file) => { void saveBlob(`${blobPrefix}amazon:raport:plik:${file.id}`, null).catch(() => undefined); });
        setReports({});
        setBusiness({});
        if (health.length)
            setHealth([]);
        if (ownFiles.length)
            setOwnFiles([]);
        setReset(true);
    }, [storageKey, reportsReady, businessReady, healthReady, resetReady, reset, cleaned, business, health, ownFiles, ownFilesReady, blobPrefix, setReports, setBusiness, setHealth, setOwnFiles, setReset]);
    const [shifted, setShifted, shiftedReady] = useStoredState<boolean>(`${storageKey}:okresy-danych-2026-10-26`, false);
    const shifting = useRef(false);
    useEffect(() => {
        if (storageKey !== "amazon:regularne" || !reportsReady || !businessReady || !shiftedReady || shifted || !reset || shifting.current)
            return;
        shifting.current = true;
        const move = (slot: string) => { const [cadence, period, ...rest] = slot.split(":"); return cadence === "tydzien" || cadence === "miesiac" ? [cadence, dataPeriodOf(cadence, period), ...rest].join(":") : slot; };
        const remap = <T,>(current: Record<string, T>) => Object.fromEntries(Object.entries(current).map(([slot, value]) => [move(slot), value]));
        void (async () => {
            for (const slot of Object.keys(business).sort()) {
                const to = move(slot);
                if (to === slot)
                    continue;
                const text = await loadBlob(blobKey(slot)).catch(() => null);
                if (text)
                    await saveBlob(blobKey(to), text).catch(() => undefined);
                await saveBlob(blobKey(slot), null).catch(() => undefined);
            }
            setBusiness(remap);
            setReports(remap);
            setReturns(remap);
            setShifted(true);
        })();
    }, [storageKey, reportsReady, businessReady, shiftedReady, shifted, reset, business, blobKey, setBusiness, setReports, setReturns, setShifted]);
    const [editing, setEditing] = useState<Partial<CadenceItem> | null>(null);
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const text = (name: string) => String(form.get(name) ?? "").trim() || undefined;
        const title = text("title");
        if (!title)
            return;
        const links = String(form.get("links") ?? "").split("\n").map((line) => line.trim()).filter(Boolean).map((line) => { const [label, ...rest] = line.split(" | "); return rest.length ? { label: label.trim(), url: rest.join(" | ").trim() } : { label: title, url: line }; });
        const item: CadenceItem = { id: editing?.id ?? newId(), cadence: (text("cadence") as Cadence) ?? "dzien", title, check: text("check"), look: text("look"), about: text("about"), links: links.length ? links : undefined, number: text("number"), onWeekday: editing?.onWeekday, onMonthDay: editing?.onMonthDay, since: editing?.id ? editing.since : isoDate() };
        setItems((list) => (list.some((entry) => entry.id === item.id) ? list.map((entry) => (entry.id === item.id ? item : entry)) : [...list, item]));
        setEditing(null);
    };
    return <div className="cadence">
    {(["dzien", "tydzien", "miesiac"] as const).map((cadence) => <CadenceCard key={cadence} cadence={cadence} items={items.filter((item) => item.cadence === cadence)} checks={checks} setChecks={setChecks} values={values} setValues={setValues} reports={reports} setReports={setReports} business={business} setBusiness={setBusiness} blobKey={blobKey} storageKey={storageKey} onEdit={setEditing} onNavigate={onNavigate}/>)}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{editing.id ? "Edytuj punkt" : "Nowy punkt"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <div className="form-row"><label>Nazwa<input name="title" autoFocus defaultValue={editing.title} required/></label><label>Jak często<select name="cadence" defaultValue={editing.cadence ?? "dzien"}><option value="dzien">Codziennie</option><option value="tydzien">Co tydzień</option><option value="miesiac">Co miesiąc</option></select></label></div>
      <label>Krótko do odhaczenia<input name="check" defaultValue={editing.check} placeholder="Np. Unshipped / Ship by today"/></label>
      <label>Na co patrzeć<textarea name="look" rows={2} defaultValue={editing.look}/></label>
      <label>Czego dotyczy<textarea name="about" rows={2} defaultValue={editing.about}/></label>
      <label>Pole na liczbę obok punktu (jednostka, np. „zamówień”; puste = bez pola)<input name="number" defaultValue={editing.number ?? (editing.title ? numberOf(editing as CadenceItem) : undefined)} placeholder="Np. zamówień"/></label>
      <label>Linki (każdy w linii; z nazwą: „Nazwa | https://…”)<textarea name="links" rows={3} defaultValue={editing.links?.map((link) => `${link.label} | ${link.url}`).join("\n")}/></label>
      <div className="form-actions">{editing.id && <button type="button" className="secondary-button danger" onClick={() => { if (window.confirm(`Usunąć „${editing.title}”?`)) {
            setItems((list) => list.filter((item) => item.id !== editing.id));
            setEditing(null);
        } }}><Trash2 size={14}/>Usuń</button>}<button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </div>;
}
function CadenceCard({ cadence, items: allItems, checks, setChecks, values, setValues, reports, setReports, business, setBusiness, blobKey, storageKey, onEdit, onNavigate }: {
    storageKey: string;
    cadence: Cadence;
    items: CadenceItem[];
    checks: Checks;
    setChecks: (next: (current: Checks) => Checks) => void;
    values: Values;
    setValues: (next: (current: Values) => Values) => void;
    reports: Reports;
    setReports: (next: (current: Reports) => Reports) => void;
    business: BusinessIndex;
    setBusiness: (next: (current: BusinessIndex) => BusinessIndex) => void;
    onNavigate?: (view: string) => void;
    blobKey: (period: string) => string;
    onEdit: (item: Partial<CadenceItem>) => void;
}) {
    const today = isoDate();
    const amazon = storageKey === "amazon:regularne";
    const list = useMemo(() => periods(cadence, today, amazon), [cadence, today, amazon]);
    const [selected, setSelected] = useState(list[0].key);
    const [open, setOpen] = useState<string | null>(null);
    const period = list.find((item) => item.key === selected) ?? list[0];
    const key = (periodKey: string) => `${cadence}:${periodKey}`;
    const dkey = (periodKey: string) => key(dataPeriodOf(cadence, periodKey));
    const itemsOf = (periodKey: string) => { const last = periodDays(cadence, periodKey).at(-1) ?? periodKey; return allItems.filter((item) => (cadence === "dzien" ? shownOn(item, periodKey) : !item.since || item.since <= last)); };
    const dailyOrders = (day: string) => { const raw = values[`dzien:${day}:rg-ilosc-dzien`]; return raw === undefined || raw === "" ? undefined : Number(raw); };
    const ordersInTab = storageKey === "amazon:regularne" && !!onNavigate;
    const isOrders = (item: CadenceItem) => ordersInTab && (item.id === "rg-ilosc-dzien" || item.id === "rg-ahr" || /ilość zamówień/i.test(item.title));
    const tabOf = (item: CadenceItem) => (item.id === "rg-ahr" ? { view: "health-rating", label: "wpisz w Health →" } : { view: "ilosc-zamowien", label: "wpisz w Zamówieniach →" });
    const [kauflandReports] = useStoredState<{
        from?: string;
        to?: string;
        kind?: string;
    }[]>("kaufland:sprzedaz:raporty", []);
    const autoOf = (periodKey: string, item: CadenceItem) => {
        if (item.id === "rg-raport-kaufland") {
            const days = periodDays(cadence, dataPeriodOf(cadence, periodKey));
            const first = days[0];
            const last = days.at(-1) ?? first;
            return kauflandReports.some((report) => (report.kind ?? "tydzien") === "tydzien" && (report.from ?? "") <= last && (report.to ?? "") >= first) ? "wgrany" : undefined;
        }
        if (cadence === "dzien" && item.id === "rg-ilosc-dzien") {
            const value = dailyOrders(shift(periodKey, -1));
            return value === undefined ? undefined : String(value);
        }
        if (cadence === "dzien" || isOrders(item) || !/ilość zamówień/i.test(item.title))
            return undefined;
        const got = periodDays(cadence, dataPeriodOf(cadence, periodKey)).map(dailyOrders).filter((value): value is number => value !== undefined);
        return got.length ? String(got.reduce((sum, value) => sum + value, 0)) : undefined;
    };
    const tickedIn = (periodKey: string) => { const own = checks[key(periodKey)] ?? []; return [...own, ...itemsOf(periodKey).filter((item) => !own.includes(item.id) && autoOf(periodKey, item) !== undefined).map((item) => item.id)]; };
    const items = itemsOf(period.key);
    const done = (periodKey: string) => tickedIn(periodKey).filter((id) => itemsOf(periodKey).some((item) => item.id === id)).length;
    const ticked = tickedIn(period.key);
    const full = items.length > 0 && done(period.key) >= items.length;
    const isCurrent = period.key === list[0].key;
    const late = isCurrent && !full && period.due < today && cadence !== "dzien";
    const numbered = items.filter((item) => numberOf(item) && !isOrders(item));
    const reported = items.filter(hasReport);
    const [summary, setSummary] = useState<string | null>(null);
    const [reportFor, setReportFor] = useState<{
        id: string;
        kind: "sales" | "business";
    } | null>(null);
    const pick = (id: string, kind: "sales" | "business") => { setReportFor({ id, kind }); document.getElementById(`cadence-file-${cadence}`)?.click(); };
    const reportOf = (periodKey: string, id: string) => reports[`${dkey(periodKey)}:${id}`];
    const loadReport = async (file?: File) => {
        if (!file || !reportFor)
            return;
        const { id, kind } = reportFor;
        try {
            const text = await file.text();
            if (kind === "sales") {
                const report = parseSalesDashboard(text, file.name);
                setReports((current) => ({ ...current, [`${dkey(period.key)}:${id}`]: report }));
            }
            else {
                const report = parseBusinessReport(text, file.name);
                const slot = report.kind === "date" ? `${dkey(period.key)}:daty` : dkey(period.key);
                await saveBlob(blobKey(slot), JSON.stringify(report));
                const rows = report.kind === "date" ? report.days : report.rows;
                setBusiness((current) => ({ ...current, [slot]: { file: report.file, loaded: report.loaded, kind: report.kind, downloaded: downloadedOf(file.name, file.lastModified), ...(report.kind === "date" && report.days.length ? { days: report.days.length, from: report.days[0].date, to: report.days.at(-1)?.date } : {}), units: rows.reduce((sum, row) => sum + row.units, 0), sales: rows.reduce((sum, row) => sum + row.sales, 0), sessions: rows.reduce((sum, row) => sum + row.sessions, 0), orders: rows.reduce((sum, row) => sum + row.orders, 0), refunds: report.hasRefunds ? rows.reduce((sum, row) => sum + (row.refunds ?? 0), 0) : undefined, ...(["shipped", "shippedUnits", "shippedSales"] as const).reduce((all, field) => (rows.some((row) => row[field] !== undefined) ? { ...all, [field]: rows.reduce((sum, row) => sum + (row[field] ?? 0), 0) } : all), {}) } }));
            }
            setChecks((current) => { const now = current[key(period.key)] ?? []; return now.includes(id) ? current : { ...current, [key(period.key)]: [...now, id] }; });
        }
        catch (problem) {
            window.alert(problem instanceof Error ? problem.message : "Nie udało się wczytać pliku.");
        }
    };
    const orders = useAllOrders(storageKey);
    const transactions = useTransactions(storageKey);
    const [importing, setImporting] = useState("");
    const [imported, setImported] = useState("");
    const dm = (date?: string) => (date ? date.split("-").reverse().slice(0, 2).join(".") : "");
    const readFiles = (files: File[]) => Promise.all(files.map(async (file) => ({ name: file.name, text: await file.text(), lastModified: file.lastModified })));
    const tickReports = () => { const id = reported[0]?.id; if (id)
        setChecks((current) => { const now = current[key(period.key)] ?? []; return now.includes(id) ? current : { ...current, [key(period.key)]: [...now, id] }; }); };
    const loadOrders = async (files: File[]) => {
        if (!files.length)
            return;
        setImporting("All Orders");
        try {
            const next = await importOrders(orders.prefix, storageKey, await readFiles(files), orders.index);
            orders.setIndex(next);
            tickReports();
            setImported(`All Orders wczytany: ${files.map((file) => { const own = next.files.find((item) => item.name === file.name); return own ? `${own.rows} pozycji, ${dm(own.from)}–${dm(own.to)}` : file.name; }).join(" · ")}`);
        }
        catch (problem) {
            window.alert(problem instanceof Error ? problem.message : "Nie udało się wczytać All Orders.");
        }
        finally {
            setImporting("");
        }
    };
    const loadTransactions = async (files: File[]) => {
        if (!files.length)
            return;
        setImporting("raport transakcji");
        try {
            const next = await importTransactions(transactions.prefix, storageKey, await readFiles(files), transactions.index);
            transactions.setIndex(next);
            setImported(`Raport transakcji wczytany: ${files.map((file) => { const own = next.files.find((item) => item.name === file.name); return own ? `${own.rows} wierszy, ${dm(own.from)}–${dm(own.to)}` : file.name; }).join(" · ")}`);
        }
        catch (problem) {
            window.alert(problem instanceof Error ? problem.message : "Nie udało się wczytać raportu transakcji.");
        }
        finally {
            setImporting("");
        }
    };
    const valueOf = (periodKey: string, id: string) => { const item = allItems.find((entry) => entry.id === id); return (item && autoOf(periodKey, item)) ?? values[`${key(periodKey)}:${id}`] ?? ""; };
    const setValue = (id: string, value: string) => {
        setValues((current) => { const next = { ...current }; if (value === "")
            delete next[`${key(period.key)}:${id}`];
        else
            next[`${key(period.key)}:${id}`] = value; return next; });
        if (value !== "")
            setChecks((current) => { const now = current[key(period.key)] ?? []; return now.includes(id) ? current : { ...current, [key(period.key)]: [...now, id] }; });
    };
    const toggle = (id: string) => setChecks((current) => { const now = current[key(period.key)] ?? []; return { ...current, [key(period.key)]: now.includes(id) ? now.filter((value) => value !== id) : [...now, id] }; });
    const info = { ...cadenceInfo[cadence], title: (amazon && amazonTitles[cadence]) || cadenceInfo[cadence].title };
    return <section className={`workspace-card cadence-card ${full ? "is-full" : late ? "is-late" : ""}`}>
    <div className="cadence-main">
      <header><div><h3><CalendarCheck size={16}/>{info.title}</h3><p>{info.hint}</p></div>
        <span className="cadence-period">{isCurrent ? info.when(period.due, today) : period.label}{!isCurrent && <button className="mini-link" onClick={() => setSelected(list[0].key)}>wróć do bieżącego</button>}</span></header>
      <div className="cadence-progress"><b style={{ width: `${items.length ? (done(period.key) / items.length) * 100 : 0}%` }}/><small>{done(period.key)}/{items.length}{full ? " · zrobione ✓" : ""}</small></div>
      
      {cadence === "dzien" && items.length > 0 && <label className="cadence-all"><input type="checkbox" checked={full} onChange={() => setChecks((current) => ({ ...current, [key(period.key)]: full ? [] : [...new Set([...(current[key(period.key)] ?? []), ...items.map((item) => item.id)])] }))}/><span>{full ? "Odznacz wszystko" : "Zaznacz wszystko"}</span></label>}
      <ul className="cadence-list">{[...items].sort((a, b) => Number(hasReport(a) || isHealth(a)) - Number(hasReport(b) || isHealth(b))).map((item) => {
            const on = ticked.includes(item.id);
            const links = item.links ?? [];
            return <li key={item.id} className={on ? "is-done" : ""}>
        <label><input type="checkbox" checked={on} onChange={() => toggle(item.id)}/>
          
          <span className="cadence-links">{links.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noreferrer" title={`${link.label} — ${link.url}`} aria-label={link.label} onClick={(event) => event.stopPropagation()}><ExternalLink size={13}/></a>)}</span><span><strong>{item.title}</strong>{item.check && <em> — {item.check}</em>}</span></label>
        {numberOf(item) && !isOrders(item) && (() => { const auto = autoOf(period.key, item); return <span className="cadence-number" title={auto !== undefined ? `Suma codziennych wpisów „Ilość zamówień (dzień)” za ${dataLabelOf(cadence, period.key)} — zmienia się sama` : undefined}><input type="number" min={0} inputMode="numeric" value={valueOf(period.key, item.id)} readOnly={auto !== undefined} onChange={(event) => setValue(item.id, event.target.value)} placeholder="0" aria-label={`${item.title} — liczba`}/><small>{numberOf(item)}{auto !== undefined ? ` · za ${dataLabelOf(cadence, period.key)}` : ""}</small></span>; })()}
        <span className="cadence-actions">
          {isOrders(item) && <button type="button" className="mini-link strong" onClick={() => onNavigate?.(tabOf(item).view)}>{tabOf(item).label}</button>}
          {(item.look || item.about) && <button className={`icon-button ${open === item.id ? "is-on" : ""}`} onClick={() => setOpen(open === item.id ? null : item.id)} aria-label="Szczegóły"><Info size={13}/></button>}
          <button className="icon-button" onClick={() => onEdit(item)} aria-label="Edytuj"><Pencil size={12}/></button>
        </span>
        {open === item.id && <div className="cadence-details">{item.look && <p><b>Na co patrzeć:</b> {item.look}</p>}{item.about && <p><b>Czego dotyczy:</b> {item.about}</p>}</div>}
      </li>;
        })}</ul>
      {!items.length && <p className="tiny-note">Brak punktów — dodaj pierwszy.</p>}
      <button className="mini-link" onClick={() => onEdit({ cadence })}><Plus size={12}/>dodaj punkt</button>
      
      {storageKey === "kaufland:regularne" && cadence !== "dzien" && (() => { const days = periodDays(cadence, dataPeriodOf(cadence, period.key)); return <KauflandUpload storageKey="kaufland:sprzedaz" kind={cadence === "tydzien" ? "tydzien" : "miesiac"} from={days[0]} to={days.at(-1) ?? days[0]}/>; })()}
      
      {(reported.length > 0 || (amazon && cadence !== "dzien") || (cadence === "tydzien" && items.some(isHealth))) && <div className="cadence-imports"><small className="cadence-imports-title">Pliki do wgrania · dane za {dataLabelOf(cadence, period.key)} <span>({cadence === "miesiac" ? "poprzedni miesiąc" : "poprzedni tydzień, pon–niedz"})</span></small>
        {(reported.length > 0 || (amazon && cadence !== "dzien")) && (() => {
                const days = periodDays(cadence, dataPeriodOf(cadence, period.key));
                const from = days[0];
                const to = days.at(-1) ?? from;
                const kind = cadence === "miesiac" ? "miesiac" as const : "tydzien" as const;
                const reportId = reported[0]?.id ?? (cadence === "miesiac" ? "rg-raport-miesiac" : "rg-raporty");
                const dates = (value: string) => value.split("-").reverse().slice(0, 2).join(".");
                const early = (downloaded?: string) => tooEarly(downloaded, to, kind);
                const fileState = (index: ImportIndex) => {
                    const own = filesFor(index, from, to);
                    if (!own.length)
                        return null;
                    const covered = own.some((file) => file.from <= from) && own.some((file) => file.to >= to);
                    const lastTo = own.map((file) => file.to).sort().at(-1) ?? to;
                    const firstFrom = own.map((file) => file.from).sort()[0] ?? from;
                    const gaps = [firstFrom > from ? `${dates(from)}${shift(firstFrom, -1) > from ? `–${dates(shift(firstFrom, -1))}` : ""}` : "", lastTo < to ? `${dates(shift(lastTo, 1))}${shift(lastTo, 1) < to ? `–${dates(to)}` : ""}` : ""].filter(Boolean).join(", ");
                    const latest = own.map((file) => file.downloaded ?? "").sort().at(-1) || undefined;
                    return { covered, gaps, early: early(latest), title: own.map((file) => `${file.name} (${dates(file.from)}–${dates(file.to)}${file.downloaded ? `, pobrany ${dates(file.downloaded)}` : ""})`).join(" · ") };
                };
                const chip = (key: string, label: string, state: {
                    covered: boolean;
                    early: boolean;
                    title: string;
                } | null, onClick: () => void, link: string, hint: string) => <span key={key} className="cadence-chip-wrap"><button type="button" className={`cadence-chip ${state ? (state.early || !state.covered ? "is-warn" : "is-loaded") : ""}`} onClick={onClick} title={`${hint}${state ? ` · wgrany: ${state.title}` : ""}`}>{state ? <Check size={11}/> : <FileUp size={11}/>}{label}{state?.early && <em> · pobrany za wcześnie</em>}{state && !state.covered && <em> · brak {"gaps" in state && state.gaps ? String(state.gaps) : "części okresu"}</em>}</button>
              <a className="cadence-chip-link" href={link} target="_blank" rel="noreferrer" title={`Otwórz w Seller Central: ${hint}`}><ExternalLink size={11}/></a></span>;
                const bizState = (slot: string) => {
                    const biz = business[slot];
                    if (!biz)
                        return null;
                    const downloaded = biz.downloaded ?? downloadedOf(biz.file);
                    return { covered: biz.kind !== "date" || !biz.days || biz.days >= days.length, early: early(downloaded), title: `${biz.file}${downloaded ? `, pobrany ${dates(downloaded)}` : ""}${biz.days ? `, ${biz.days} z ${days.length} dni` : ""}` };
                };
                return <>
            <small className="cadence-imports-hint">Zakres zawsze: <b>{dataLabelOf(cadence, period.key)}</b>{cadence === "tydzien" ? " (poprzedni poniedziałek – niedziela), pobieraj w środę" : ", pobieraj 3.–5. dnia roboczego"} — wcześniej raport nie ma ostatnich dni i późnych anulacji. Ikonka obok pliku otwiera właściwy raport.</small>
            <div className="cadence-import-row"><span>Business Reports</span><div>
              {chip("bd", "Po dniach — By Date", bizState(`${dkey(period.key)}:daty`), () => pick(reportId, "business"), `${sc}/business-reports#/report?id=102%3ADetailSalesTrafficByTime`, "Business Reports → Detail Page Sales and Traffic (By Date)")}
              {chip("ba", "Po produktach — By ASIN", bizState(dkey(period.key)), () => pick(reportId, "business"), `${sc}/business-reports#/report?id=102%3ADetailSalesTrafficByChildItem`, "Business Reports → Detail Page Sales and Traffic by Child Item")}
            </div></div>
            {amazon && <div className="cadence-import-row"><span>Zamówienia i pieniądze</span><div>
              {chip("ao", cadence === "miesiac" ? "All Orders (.txt, 1–2 pliki)" : "All Orders (.txt)", fileState(orders.index), () => document.getElementById(`cadence-orders-${cadence}`)?.click(), `${sc}/order-reports-and-feeds/reports/allOrders`, "Order Reports → All orders → Type: Order date → Exact dates (daty w formularzu MM/DD/RRRR; maks. 30 dni na plik)")}
              {chip("tx", "Transakcje (.csv)", fileState(transactions.index), () => document.getElementById(`cadence-tx-${cadence}`)?.click(), `${sc}/payments/reports-repository`, "Payments → Reports Repository → Standard orders → Transaction → Custom Date Range")}
            </div></div>}
            {amazon && importing && <small className="cadence-imports-hint">Wczytuję {importing}…</small>}
            {amazon && !importing && imported && <small className="cadence-imports-ok"><Check size={11}/>{imported}</small>}
            
            {amazon && (orders.index.files.length > 0 || transactions.index.files.length > 0) && <small className="cadence-imports-hint">W panelu: {[["All Orders", orders.index] as const, ["Transakcje", transactions.index] as const].filter(([, index]) => index.files.length).map(([label, index]) => `${label}: ${filesFor(index, "0000-01-01", "9999-12-31").sort((a, b) => a.from.localeCompare(b.from)).map((file) => `${dm(file.from)}–${dm(file.to)}`).join(", ")}`).join(" · ")}. Zielony = plik obejmuje cały okres {dataLabelOf(cadence, period.key)}.</small>}
          </>;
            })()}
        {cadence === "tydzien" && items.some(isHealth) && <HealthSlot storageKey={storageKey} periodKey={period.key} onDone={() => setChecks((current) => { const now = current[key(period.key)] ?? []; const id = items.find(isHealth)?.id ?? "rg-account-health"; return now.includes(id) ? current : { ...current, [key(period.key)]: [...now, id] }; })}/>}
      </div>}
      {amazon && <input id={`cadence-orders-${cadence}`} type="file" accept=".txt,text/plain,.tsv" multiple hidden onChange={(event) => { void loadOrders([...(event.target.files ?? [])]); event.target.value = ""; }}/>}
      {amazon && <input id={`cadence-tx-${cadence}`} type="file" accept=".csv,text/csv" multiple hidden onChange={(event) => { void loadTransactions([...(event.target.files ?? [])]); event.target.value = ""; }}/>}
      <input id={`cadence-file-${cadence}`} type="file" accept=".csv,text/csv" hidden onChange={(event) => { void loadReport(event.target.files?.[0]); event.target.value = ""; }}/>
      {summary && (() => {
            const label = `${list.find((item) => item.key === summary)?.label ?? summary}${cadence === "dzien" ? "" : ` · dane za ${dataLabelOf(cadence, summary)}`}`;
            const numbers = numbered.map((entry) => ({ entry, value: valueOf(summary, entry.id) })).filter(({ value }) => value !== "");
            const sales = reported.map((entry) => ({ entry, report: reportOf(summary, entry.id) })).filter((row): row is {
                entry: CadenceItem;
                report: SalesReport;
            } => !!row.report);
            return <div className="cadence-summary">
          <header><strong>{label}</strong><button className="icon-button" onClick={() => setSummary(null)} aria-label="Zamknij"><X size={12}/></button></header>
          <p className="tiny-note">{done(summary)}/{itemsOf(summary).length} odhaczone — ten okres jest teraz otwarty na liście powyżej: odhaczaj, wpisuj liczby i wgrywaj pliki, żeby go poprawić.</p>
          {numbers.map(({ entry, value }) => <p key={entry.id}><b>{value}</b> {numberOf(entry)} <small>· {entry.title}</small></p>)}
          {sales.map(({ entry, report }) => <div key={entry.id} className="cadence-summary-report">
            <small>Sales Dashboard · {report.file} <button type="button" className="mini-link danger-link" onClick={() => { if (window.confirm(`Usunąć wgrany plik ${report.file}?`))
                    setReports((current) => { const next = { ...current }; delete next[`${dkey(summary)}:${entry.id}`]; return next; }); }}>usuń</button></small>
            <dl><dt>Pozycje zamówień</dt><dd>{num(report.orderItems)}</dd><dt>Sztuki</dt><dd>{num(report.units)}</dd><dt>Sprzedaż</dt><dd>{euro(report.sales)}</dd><dt>Śr. szt./zam.</dt><dd>{num(report.avgUnits)}</dd><dt>Śr. sprzedaż/zam.</dt><dd>{euro(report.avgSales)}</dd></dl>
            {report.days.length > 0 && <table><tbody>{report.days.map((day) => <tr key={day.date}><td>{short(day.date)}</td><td>{num(day.units)} szt.</td><td>{euro(day.sales)}</td></tr>)}</tbody></table>}
          </div>)}
          {[`${dkey(summary)}:daty`, dkey(summary)].filter((slot) => business[slot]).map((slot) => {
                    const biz = business[slot];
                    return <div key={slot} className="cadence-summary-report"><small>Business Report · {biz.file} · {biz.kind === "date" ? "By Date (po dniach)" : "by child item (po produktach)"}
            <button type="button" className="mini-link danger-link" onClick={() => { if (!window.confirm(`Usunąć wgrany plik ${biz.file}?`))
                        return; void saveBlob(blobKey(slot), null).catch(() => undefined); setBusiness((current) => { const next = { ...current }; delete next[slot]; return next; }); }}>usuń</button></small>
            <dl><dt>Sesje</dt><dd>{num(biz.sessions)}</dd><dt>Sztuki</dt><dd>{num(biz.units)}</dd><dt>Sprzedaż</dt><dd>{euro(biz.sales)}</dd><dt>Pozycje zamówień</dt><dd>{num(biz.orders)}</dd>{biz.shipped !== undefined && <><dt>Zamówienia shipped</dt><dd>{num(biz.shipped)}</dd></>}<dt>Konwersja</dt><dd>{biz.sessions ? `${num((biz.units / biz.sessions) * 100)}%` : "—"}</dd>{biz.refunds !== undefined && <><dt>Zwroty (opak.)</dt><dd>{num(biz.refunds)}</dd></>}</dl></div>;
                })}
          {!numbers.length && !sales.length && !periodDays(cadence, dataPeriodOf(cadence, summary)).some((day) => dailyOrders(day) !== undefined) && !business[dkey(summary)] && !business[`${dkey(summary)}:daty`] && <p className="tiny-note">Brak wczytanych danych dla tego okresu.</p>}
        </div>;
        })()}
    </div>
    <aside className="cadence-history"><small>Zrobione · {list.filter((item, index) => index > 0 && itemsOf(item.key).length > 0 && done(item.key) >= itemsOf(item.key).length).length}</small>
      <ul>{list.map((item, index) => {
            const count = done(item.key);
            const total = itemsOf(item.key).length;
            const complete = total > 0 && count >= total;
            const current = item.key === list[0].key;
            const hasData = numbered.some((entry) => valueOf(item.key, entry.id) !== "") || reported.some((entry) => reportOf(item.key, entry.id)) || !!business[dkey(item.key)] || !!business[`${dkey(item.key)}:daty`];
            const kauflandBack = storageKey === "kaufland:regularne" && cadence !== "dzien" && item.key >= (cadence === "miesiac" ? "2026-11" : "2026-10-19");
            if (!current && !complete && !count && !hasData && !kauflandBack && !(cadence === "dzien" && index < 5))
                return null;
            return <li key={item.key}><button className={`${complete ? "is-full" : count ? "is-part" : ""} ${item.key === period.key ? "is-on" : ""}`} onClick={() => { setSelected(item.key); setSummary((value) => (value === item.key ? null : item.key)); }} title={`${item.label}: ${count}/${total}`}>
          <i>{complete ? <Check size={10}/> : null}</i><span>{cadence === "miesiac" ? item.label.split(" ")[0] : item.label}</span><em>{complete ? "✓" : `${count}/${total}`}</em></button></li>;
        })}</ul>

    </aside>
  </section>;
}
const isHealth = (item: CadenceItem) => item.id === "rg-account-health";
const sc = "https://sellercentral.amazon.de";
export const amazonCadence: ImportBatch<CadenceItem>[] = [];
export const kauflandCadence: ImportBatch<CadenceItem>[] = [];
export const ebayCadence: ImportBatch<CadenceItem>[] = [];
