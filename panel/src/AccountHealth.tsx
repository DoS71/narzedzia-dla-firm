import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Activity, ArrowRight, Check, ChevronDown, Crown, FileUp, Gauge, Pencil, ShieldCheck, Trash2, X, Zap } from "lucide-react";
import { isoDate, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
import { csvRows, num } from "./amazonReports";
import { readXlsx } from "./xlsx";
import { RatingCard } from "./AccountRating";
export type MetricId = "ldr10" | "ldr30" | "cancel" | "vtr" | "otdr" | "bhdr" | "odr" | "idr" | "sfpOtdr" | "sfpVtr" | "sfpCancel" | "sfpD1" | "sfpD2" | "sfpD4" | "psOtdr" | "psVtr" | "psCancel";
type Group = "wysylka" | "obsluga" | "prime" | "premium";
type Metric = {
    id: MetricId;
    group: Group;
    label: string;
    short: string;
    window: string;
    dir: "under" | "over";
    limit: number;
    part: string;
    whole: string;
    eq?: boolean;
};
export const metrics: Metric[] = [
    { id: "ldr10", group: "wysylka", label: "Late Dispatch Rate", short: "Spóźnione wysyłki", window: "10 dni", dir: "under", limit: 4, part: "wysłane po terminie", whole: "zamówienia" },
    { id: "ldr30", group: "wysylka", label: "Late Dispatch Rate", short: "Spóźnione wysyłki", window: "30 dni", dir: "under", limit: 4, part: "wysłane po terminie", whole: "zamówienia" },
    { id: "cancel", group: "wysylka", label: "Pre-fulfilment Cancel Rate", short: "Anulowane przez nas", window: "7 dni", dir: "under", limit: 2.5, part: "anulowane przez sprzedawcę", whole: "zamówienia" },
    { id: "vtr", group: "wysylka", label: "Valid Tracking Rate", short: "Poprawny tracking", window: "30 dni", dir: "over", limit: 95, part: "z poprawnym trackingiem", whole: "przesyłki" },
    { id: "otdr", group: "wysylka", label: "On-Time Delivery Rate", short: "Doręczone na czas", window: "14 dni", dir: "over", limit: 90, part: "na czas", whole: "sztuki" },
    { id: "bhdr", group: "wysylka", label: "Business Hour Delivery Rate", short: "Doręczone w godz. pracy (Business)", window: "14 dni", dir: "over", limit: 90, part: "w godzinach pracy", whole: "przesyłki" },
    { id: "odr", group: "obsluga", label: "Order Defect Rate", short: "Zamówienia z defektem", window: "60 dni", dir: "under", limit: 1, part: "z defektem", whole: "zamówienia" },
    { id: "idr", group: "obsluga", label: "Invoice Defect Rate", short: "Brak faktury (Business)", window: "7 dni", dir: "under", limit: 5, part: "bez faktury na czas", whole: "zamówienia" },
    { id: "sfpOtdr", group: "prime", label: "SFP On-Time Delivery Rate", short: "Prime: doręczone na czas", window: "7 dni", dir: "over", limit: 92, eq: true, part: "na czas", whole: "przesyłki" },
    { id: "sfpVtr", group: "prime", label: "SFP Valid Tracking Rate", short: "Prime: poprawny tracking", window: "7 dni", dir: "over", limit: 99, eq: true, part: "z trackingiem", whole: "przesyłki" },
    { id: "sfpCancel", group: "prime", label: "SFP Cancellation Rate", short: "Prime: anulowane", window: "7 dni", dir: "under", limit: 0.5, eq: true, part: "anulowane", whole: "zamówienia" },
    { id: "sfpD1", group: "prime", label: "SFP Delivery speed ≤ 1 day", short: "Prime: doręczone w 1 dzień", window: "7 dni", dir: "over", limit: 15, eq: true, part: "w 1 dzień", whole: "przesyłki" },
    { id: "sfpD2", group: "prime", label: "SFP Delivery speed ≤ 2 days", short: "Prime: doręczone w 2 dni", window: "7 dni", dir: "over", limit: 50, eq: true, part: "w 2 dni", whole: "przesyłki" },
    { id: "sfpD4", group: "prime", label: "SFP Delivery speed ≤ 4 days", short: "Prime: doręczone w 4 dni", window: "7 dni", dir: "over", limit: 80, eq: true, part: "w 4 dni", whole: "przesyłki" },
    { id: "psOtdr", group: "premium", label: "Premium On-Time Delivery Rate", short: "Premium: doręczone na czas", window: "7 dni", dir: "over", limit: 92, part: "na czas", whole: "przesyłki" },
    { id: "psVtr", group: "premium", label: "Premium Valid Tracking Rate", short: "Premium: poprawny tracking", window: "7 dni", dir: "over", limit: 100, eq: true, part: "z trackingiem", whole: "przesyłki" },
    { id: "psCancel", group: "premium", label: "Premium Cancellation Rate", short: "Premium: anulowane", window: "7 dni", dir: "under", limit: 0.5, part: "anulowane", whole: "zamówienia" },
];
const groups: {
    id: Group;
    title: string;
    sub: string;
    legend: string;
}[] = [
    { id: "wysylka", title: "Wysyłka", sub: "Shipping Performance", legend: "Shipping Performance (wysyłka)" },
    { id: "obsluga", title: "Obsługa klienta", sub: "Customer Service Performance", legend: "Customer Service Performance (obsługa klienta)" },
    { id: "prime", title: "Seller Fulfilled Prime", sub: "Standard Size · puste = N/A", legend: "Seller Fulfilled Prime — Standard Size (puste = N/A)" },
    { id: "premium", title: "Premium Shipping", sub: "Premium Shipping Options", legend: "Premium Shipping Options" },
];
const goalText = (metric: Metric) => `${metric.dir === "under" ? (metric.eq ? "≤" : "<") : metric.eq ? "≥" : ">"} ${num(metric.limit)}%`;
export type Issue = {
    order: string;
    sku?: string;
    date?: string;
    info: string;
};
export type HealthValue = {
    part?: number;
    whole?: number;
    rate?: number;
};
export type HealthSnapshot = {
    id: string;
    date: string;
    values: Partial<Record<MetricId, HealthValue>>;
    issues?: Partial<Record<MetricId, Issue[]>>;
    files?: string[];
};
export const healthKey = (storageKey: string) => `${storageKey}:wskazniki`;
const seeds: ImportBatch<HealthSnapshot>[] = [];
export function useHealth(storageKey: string) {
    const [snapshots, setSnapshots, ready] = useStoredState<HealthSnapshot[]>(healthKey(storageKey), []);
    useImports(healthKey(storageKey), storageKey === "amazon:regularne" ? seeds : [], snapshots, setSnapshots, ready);
    return [snapshots, setSnapshots] as const;
}
export const rateOf = (value?: HealthValue) => (value?.rate !== undefined ? value.rate : value && value.part !== undefined && value.whole ? (value.part / value.whole) * 100 : undefined);
export const levelOf = (metric: Metric, rate?: number) => {
    if (rate === undefined)
        return "none";
    if (metric.dir === "under")
        return (metric.eq ? rate > metric.limit : rate >= metric.limit) ? "bad" : rate > metric.limit / 2 ? "warn" : "ok";
    return (metric.eq ? rate < metric.limit : rate <= metric.limit) ? "bad" : rate < metric.limit + (100 - metric.limit) / 2 ? "warn" : "ok";
};
const pct = (rate?: number) => (rate === undefined ? "—" : `${num(Math.round(rate * 100) / 100)}%`);
const plDay = (date: string) => date.split("-").reverse().slice(0, 2).join(".");
const clean = (value = "") => value.trim().replace(/^="?|"$/g, "").replace(/^"|"$/g, "");
const isoOf = (value = "") => { const match = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (match)
    return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`; return value.slice(0, 10); };
const pl = (value: string) => plDay(isoOf(value));
async function parseHealthFile(file: File): Promise<{
    id: MetricId;
    issues: Issue[];
}> {
    if (/\.xlsx$/i.test(file.name)) {
        const book = await readXlsx(file);
        const sheet = book.sheets.find((item) => item.rows[0]?.some((cell) => String(cell ?? "").toLowerCase() === "business hour delivery"));
        if (!sheet)
            throw new Error(`${file.name}: nie widzę arkusza „Order Details” z raportu BHDR.`);
        const head = sheet.rows[0].map((cell) => String(cell ?? "").toLowerCase());
        const col = (name: string) => head.indexOf(name);
        return { id: "bhdr", issues: sheet.rows.slice(1).filter((row) => String(row[col("business hour delivery")] ?? "").toLowerCase() === "no").map((row) => ({ order: String(row[col("order id")] ?? ""), date: isoOf(String(row[col("promised delivery date")] ?? "")), info: `poza godzinami pracy: ${String(row[col("failure reason")] ?? "") || "—"}` })) };
    }
    const rows = csvRows((await file.text()).replace(/^\uFEFF/, "")).filter((row) => row.some((cell) => cell.trim()));
    const head = (rows[0] ?? []).map((cell) => cell.trim().toLowerCase());
    const col = (start: string) => head.findIndex((cell) => cell.startsWith(start));
    const body = rows.slice(1);
    if (col("expected ship date") >= 0)
        return { id: "ldr30", issues: body.map((row) => ({ order: row[col("order id")], date: isoOf(row[col("order date")]), info: `termin wysyłki ${pl(row[col("expected ship date")])}, potwierdzona ${pl(row[col("ship confirm date")])}` })) };
    if (col("valid tracking?") >= 0) {
        const names = ["przewoźnik spoza listy Amazon", "brak numeru śledzenia", "potwierdzenie po doręczeniu", "brak skanu od przewoźnika"];
        return { id: "vtr", issues: body.filter((row) => row[col("valid tracking?")]?.trim() === "No").map((row) => ({ order: row[col("order id")], date: isoOf(row[col("promised delivery date")]), info: `${names.filter((_, index) => row[col(`vtr criteria ${index + 1}`)]?.trim() === "No").join(", ")} (${row[col("carrier name")]} ${clean(row[col("tracking id")])})` })) };
    }
    if (col("delivered after the promised delivery date without") >= 0) {
        const late = col("delivered after the promised delivery date without");
        return { id: "otdr", issues: body.filter((row) => row[late]?.trim() === "X").map((row) => ({ order: row[col("order id")], sku: clean(row[col("sku")]), date: isoOf(row[col("promised delivery date without")]), info: `${row[col("unit count")]} szt. · obiecane ${pl(row[col("promised delivery date without")])}, doręczone ${pl(row[col("actual delivery date")])}` })) };
    }
    if (col("order id") >= 0 && col("impacts account health") >= 0 && head.length <= 4)
        return { id: "cancel", issues: body.map((row) => ({ order: row[col("order id")], date: isoOf(row[col("order date")]), info: "anulowane przez sprzedawcę" })) };
    throw new Error(`${file.name}: nie rozpoznaję tego raportu. Pasują: Late Dispatch, Pre-fulfilment Cancel, Valid Tracking, On-Time Delivery (CSV) i Business Hour Delivery (XLSX).`);
}
const weekOf = (date: string) => { const value = new Date(`${date}T12:00:00`); value.setDate(value.getDate() - ((value.getDay() + 6) % 7)); return isoDate(value); };
const parsePct = (raw: string) => { const value = Number(raw.replace("%", "").replace(",", ".").trim()); return raw.trim() !== "" && Number.isFinite(value) ? value : undefined; };
function HealthForm({ snapshots, setSnapshots, periodKey, onClose, onSaved }: {
    snapshots: HealthSnapshot[];
    setSnapshots: (next: (list: HealthSnapshot[]) => HealthSnapshot[]) => void;
    periodKey: string;
    onClose: () => void;
    onSaved?: () => void;
}) {
    const current = snapshots.find((item) => item.id === periodKey);
    const previous = [...snapshots].filter((item) => item.id < periodKey).sort((a, b) => b.id.localeCompare(a.id))[0];
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const values: HealthSnapshot["values"] = {};
        metrics.forEach((metric) => { const rate = parsePct(String(form.get(metric.id) ?? "")); if (rate !== undefined)
            values[metric.id] = { rate }; });
        const date = String(form.get("date") || isoDate());
        setSnapshots((list) => (list.some((item) => item.id === periodKey) ? list.map((item) => (item.id === periodKey ? { ...item, date, values } : item)) : [...list, { id: periodKey, date, values }]));
        onClose();
        if (Object.keys(values).length)
            onSaved?.();
    };
    const shown = (id: MetricId) => { const rate = rateOf(current?.values[id]); return rate === undefined ? "" : String(Math.round(rate * 100) / 100).replace(".", ","); };
    return createPortal(<div className="modal-layer" onMouseDown={onClose}><form className="form-modal is-wide ah-form" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3><Gauge size={16}/> Wskaźniki Account Health</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    <p className="tiny-note">Seller Central → Performance → Account Health. Przepisz same procenty: „Shipping Performance” (Late Dispatch, Pre-fulfilment Cancel, Valid Tracking, On-Time Delivery, Business Hour Delivery) i „Customer Service Performance” (Order Defect, Invoice Defect). Puste pole = brak danych. Listy zamówień z problemem dają pliki „Download Report”.{previous ? ` Poprzedni odczyt: ${plDay(previous.date)}.` : ""}</p>
    <label>Dzień odczytu<input name="date" type="date" defaultValue={current?.date ?? isoDate()}/></label>
    {groups.map((group) => <fieldset key={group.id} className="ah-fieldset"><legend>{group.legend}</legend>
      {metrics.filter((metric) => metric.group === group.id).map((metric) => <div key={metric.id} className="ah-row is-pct"><span><b>{metric.label}</b><small>{metric.window} · cel: {goalText(metric)}</small></span>
        <label className="ah-pct"><input name={metric.id} type="text" inputMode="decimal" placeholder={metric.dir === "under" ? "np. 0,11" : "np. 99,75"} defaultValue={shown(metric.id)}/><em>%</em></label></div>)}
    </fieldset>)}
    <div className="form-actions"><button type="button" className="secondary-button" onClick={onClose}>Anuluj</button><button type="submit" className="primary-button">Zapisz</button></div>
  </form></div>, document.body);
}
export function HealthSlot({ storageKey, periodKey, onDone }: {
    storageKey: string;
    periodKey: string;
    onDone: () => void;
}) {
    const [snapshots, setSnapshots] = useHealth(storageKey);
    const [editing, setEditing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [filesOpen, setFilesOpen] = useState(false);
    const current = snapshots.find((item) => item.id === periodKey);
    const upload = async (files: FileList | null, target: MetricId) => {
        if (!files?.length)
            return;
        setBusy(true);
        const found: {
            id: MetricId;
            issues: Issue[];
            file: string;
        }[] = [];
        const errors: string[] = [];
        for (const file of Array.from(files)) {
            try {
                const parsed = await parseHealthFile(file);
                found.push({ id: target, issues: parsed.issues, file: file.name });
            }
            catch (problem) {
                if (target === "odr" || target === "idr" || target === "psOtdr")
                    found.push({ id: target, issues: [], file: file.name });
                else
                    errors.push(problem instanceof Error ? problem.message : file.name);
            }
        }
        if (found.length)
            setSnapshots((list) => {
                const base = list.find((item) => item.id === periodKey) ?? { id: periodKey, date: isoDate(), values: {} };
                const next = { ...base, issues: { ...(base.issues ?? {}), ...Object.fromEntries(found.map((item) => [item.id, item.issues])) }, files: [...new Set([...(base.files ?? []), ...found.map((item) => item.file)])] };
                return list.some((item) => item.id === periodKey) ? list.map((item) => (item.id === periodKey ? next : item)) : [...list, next];
            });
        setBusy(false);
        if (errors.length)
            window.alert(errors.join("\n"));
    };
    const chip = (target: MetricId, label: string) => {
        const has = current?.issues?.[target] !== undefined;
        return <label key={target} className={`cadence-chip ${has ? "is-loaded" : ""} ${busy ? "is-busy" : ""}`} title={`${label} → żółty przycisk „Download Report”`}>{has ? <Check size={11}/> : <FileUp size={11}/>}{label}
      <input type="file" accept=".csv,.xlsx" hidden onChange={(event) => { void upload(event.target.files, target); event.target.value = ""; }}/></label>;
    };
    return <>
    
    <div className="cadence-import-row"><span>Account Health</span><div>{groups.map((group) => {
            const list = metrics.filter((metric) => metric.group === group.id);
            const has = list.filter((metric) => rateOf(current?.values[metric.id]) !== undefined).length;
            const off = list.filter((metric) => levelOf(metric, rateOf(current?.values[metric.id])) === "bad").length;
            return <button key={group.id} type="button" className={`cadence-chip ${has ? "is-loaded" : ""}`} title={`${group.legend} — wpisz %`} onClick={() => setEditing(true)}>{has ? <Check size={11}/> : <Pencil size={11}/>}{group.title} {has}/{list.length}{off ? ` · ${off} poza normą` : ""}</button>;
        })}</div></div>
    
    <div className="cadence-import-row"><span /><div><button type="button" className="mini-link" onClick={() => setFilesOpen(!filesOpen)}><ChevronDown size={12} className={filesOpen ? "is-open" : ""}/>pliki z listą zamówień (opcjonalnie){current?.files?.length ? ` · wgrane: ${current.files.length}` : ""}</button></div></div>
    {filesOpen && <>
      <div className="cadence-import-row"><span>Wysyłka</span><div>{chip("ldr30", "Late Dispatch")}{chip("cancel", "Pre-fulfilment Cancel")}{chip("vtr", "Valid Tracking")}{chip("otdr", "On-Time Delivery")}{chip("bhdr", "Business Hour Delivery")}</div></div>
      <div className="cadence-import-row"><span>Obsługa klienta</span><div>{chip("odr", "Order Defect")}{chip("idr", "Invoice Defect")}</div></div>
      <div className="cadence-import-row"><span>Premium Shipping</span><div>{chip("psOtdr", "Defect report")}</div></div>
    </>}
    {editing && <HealthForm snapshots={snapshots} setSnapshots={setSnapshots} periodKey={periodKey} onClose={() => setEditing(false)} onSaved={onDone}/>}
  </>;
}
export function HealthPanel({ storageKey, onNavigate }: {
    storageKey: string;
    onNavigate: (view: string) => void;
}) {
    const [snapshots, setSnapshots] = useHealth(storageKey);
    const sorted = [...snapshots].filter((item) => Object.keys(item.values).length || item.files?.length).sort((a, b) => b.id.localeCompare(a.id));
    const [picked, setPicked] = useState<string | null>(null);
    const [editing, setEditing] = useState(false);
    const thisWeek = weekOf(isoDate());
    const [showIssues, setShowIssues] = useState(false);
    const now = sorted.find((item) => item.id === picked) ?? sorted[0];
    const before = now ? sorted[sorted.indexOf(now) + 1] : undefined;
    const issueCount = now ? Object.values(now.issues ?? {}).reduce((sum, list) => sum + (list?.length ?? 0), 0) : 0;
    const group = (id: Group) => {
        const info = groups.find((item) => item.id === id)!;
        const Icon = { wysylka: Activity, obsluga: ShieldCheck, prime: Crown, premium: Zap }[id];
        return <section className="workspace-card ah-box">
    <header><h3><Icon size={16}/>{info.title}</h3><small>{info.sub}</small></header>
    <div className="ah-tiles">{metrics.filter((metric) => metric.group === id).map((metric) => {
                const value = now?.values[metric.id];
                const rate = rateOf(value);
                const old = rateOf(before?.values[metric.id]);
                const level = levelOf(metric, rate);
                const change = rate !== undefined && old !== undefined ? rate - old : undefined;
                const better = change !== undefined && (metric.dir === "under" ? change < 0 : change > 0);
                return <div key={metric.id} className={`ah-tile is-${level}`}>
        <small>{metric.label} · {metric.window}</small>
        <b>{pct(rate)}{change !== undefined && Math.abs(change) >= 0.005 && <em className={better ? "is-up" : "is-down"}>{change > 0 ? "▲" : "▼"} {num(Math.round(Math.abs(change) * 100) / 100)} pp</em>}</b>
        <span>{metric.short}</span>
        <i>{value?.part !== undefined && value.whole !== undefined ? `${num(value.part)} ${metric.part} / ${num(value.whole)} ${metric.whole}` : value ? "z Seller Central" : "brak danych"} · cel {goalText(metric)}</i>
        {(() => { const list = now?.issues?.[metric.id === "ldr10" ? "ldr30" : metric.id]; return list && metric.id !== "ldr10" ? <i className="ah-file">{list.length ? `plik: ${list.length} ${list.length === 1 ? "zamówienie" : "zamówień"} z problemem` : "plik: brak zamówień z problemem"}</i> : null; })()}
      </div>;
            })}</div>
  </section>;
    };
    return <div className="ah">
    <RatingCard storageKey={storageKey} onNavigate={onNavigate}/>
    <div className="ah-head"><h3><Gauge size={16}/>Kondycja konta <small>Account Health</small></h3>
      {now ? <span>{sorted.length > 1 ? <select value={now.id} onChange={(event) => setPicked(event.target.value)}>{sorted.map((item) => <option key={item.id} value={item.id}>odczyt {plDay(item.date)}</option>)}</select> : <small>odczyt {plDay(now.date)}</small>}
        {before && <small> · zmiana od {plDay(before.date)}</small>}</span> : <small>brak odczytu</small>}
      <span className="ah-head-actions"><button className="secondary-button compact-button" onClick={() => setEditing(true)}><Pencil size={13}/>Wpisz % za ten tydzień</button>
        <button className="mini-link" onClick={() => onNavigate("regularne")}>pliki w Regularnych<ArrowRight size={12}/></button></span></div>
    {editing && <HealthForm snapshots={snapshots} setSnapshots={setSnapshots} periodKey={thisWeek} onClose={() => setEditing(false)}/>}
    <div className="ah-pair">{group("wysylka")}{group("obsluga")}</div>
    <div className="ah-pair is-prime">{group("prime")}{group("premium")}</div>
    {now && issueCount > 0 && <div className="workspace-card ah-issues">
      <button className="ah-issues-toggle" onClick={() => setShowIssues(!showIssues)}><ChevronDown size={14} className={showIssues ? "is-open" : ""}/>Zamówienia z problemem z wgranych plików: <b>{issueCount}</b></button>
      {showIssues && metrics.filter((metric) => now.issues?.[metric.id]?.length).map((metric) => <div key={metric.id} className="ah-issue-group"><strong>{metric.label} · {metric.window} <small>({now.issues![metric.id]!.length})</small></strong>
        <ul>{now.issues![metric.id]!.map((issue, index) => <li key={`${issue.order}-${index}`}><code>{issue.order}</code>{issue.sku && <b>{issue.sku}</b>}<span>{issue.info}</span></li>)}</ul></div>)}
      {showIssues && <button className="mini-link danger-link" onClick={() => { if (window.confirm("Usunąć listy zamówień z plików dla tego odczytu (liczby zostają)?"))
            setSnapshots((list) => list.map((item) => (item.id === now.id ? { ...item, issues: undefined, files: undefined } : item))); }}><Trash2 size={12}/>usuń listy z plików</button>}
    </div>}
  </div>;
}
