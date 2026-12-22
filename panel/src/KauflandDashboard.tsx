import { useContext, useEffect, useMemo, useState } from "react";
import { CalendarRange, FileUp, Trash2 } from "lucide-react";
import { DataScopeContext, isoDate, loadBlob, newId, saveBlob, useStoredState } from "./store";
import { csvRows, euro, num } from "./amazonReports";
import { ColumnChart, Delta, type Point } from "./AmazonDashboard";
type Unit = [
    date: string,
    order: string,
    unit: string,
    title: string,
    price: number,
    shipping: number,
    cancelled: 0 | 1,
    returned: 0 | 1,
    country: string
];
type Kind = "tydzien" | "miesiac";
type ReportInfo = {
    id: string;
    file: string;
    loaded: string;
    country: string;
    from?: string;
    to?: string;
    units: number;
    kind?: Kind;
};
type Scope = "all" | string;
const countries: Record<string, {
    name: string;
    color: string;
    flag: React.ReactNode;
}> = {
    DE: { name: "Niemcy", color: "#f5c518", flag: <svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="6.67" fill="#111"/><rect y="6.67" width="30" height="6.67" fill="#dd0000"/><rect y="13.33" width="30" height="6.67" fill="#ffce00"/></svg> },
    FR: { name: "Francja", color: "#4f8bff", flag: <svg viewBox="0 0 30 20" aria-hidden="true"><rect width="10" height="20" fill="#0055a4"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ef4135"/></svg> },
    AT: { name: "Austria", color: "#ff5a6a", flag: <svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#ed2939"/><rect y="6.67" width="30" height="6.67" fill="#fff"/></svg> },
};
const soon: Record<string, {
    name: string;
    flag: React.ReactNode;
}> = {
    ES: { name: "Hiszpania", flag: <svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#c60b1e"/><rect y="5" width="30" height="10" fill="#ffc400"/></svg> },
    IT: { name: "Włochy", flag: <svg viewBox="0 0 30 20" aria-hidden="true"><rect width="10" height="20" fill="#009246"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce2b37"/></svg> },
};
const ALL_COLOR = "#a78bfa";
const infoOf = (code: string) => countries[code] ?? { name: code, color: "#8fb4ff", flag: <b>{code}</b> };
const parse = (date: string) => new Date(`${date}T12:00:00`);
const shift = (date: string, days: number) => { const value = parse(date); value.setDate(value.getDate() + days); return isoDate(value); };
const monday = (date: string) => shift(date, -((parse(date).getDay() + 6) % 7));
const short = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}`;
const monthName = (month: string) => parse(`${month}-15`).toLocaleDateString("pl-PL", { month: "long", year: "numeric" });
const productName = (title: string) => title.replace(/^FIRMA\s+/i, "").replace(/\s+/g, " ").trim();
const kindOf = (report: ReportInfo): Kind => report.kind ?? (report.from && report.to && (parse(report.to).getTime() - parse(report.from).getTime()) / 86400000 > 7 ? "miesiac" : "tydzien");
const monthEnd = (month: string) => { const value = parse(`${month}-01`); value.setMonth(value.getMonth() + 1); value.setDate(0); return isoDate(value); };
function coverage(report: ReportInfo): [
    string,
    string
] {
    const kind = kindOf(report);
    const loaded = report.loaded.slice(0, 10);
    if (kind === "tydzien") {
        const start = monday(report.from ?? shift(loaded, -7));
        return [start, shift(monday(report.to ?? shift(loaded, -7)), 6)];
    }
    const first = (report.from ?? shift(`${loaded.slice(0, 7)}-01`, -1)).slice(0, 7);
    const last = (report.to ?? shift(`${loaded.slice(0, 7)}-01`, -1)).slice(0, 7);
    return [`${first}-01`, monthEnd(last)];
}
function parseKauflandSales(text: string, file: string): {
    country: string;
    units: Unit[];
} {
    const rows = csvRows(text.replace(/^\uFEFF/, ""), ";").filter((row) => row.some((cell) => cell.trim()));
    const head = (rows[0] ?? []).map((cell) => cell.trim().toLowerCase());
    const col = (name: string) => head.indexOf(name);
    if (col("order_number") < 0 || col("price") < 0)
        throw new Error(`${file}: to nie wygląda na raport sprzedaży Kaufland (brak kolumn order_number i price).`);
    const units: Unit[] = rows.slice(1).map((row) => [row[col("date_inserted")]?.trim() ?? "", row[col("order_number")]?.trim() ?? "", row[col("id_order_unit")]?.trim() ?? newId(), row[col("title_item")]?.trim() ?? "",
        Number(row[col("price")]) || 0, Number(row[col("shipping_charges")]) || 0, row[col("cancel_status")]?.trim() === "cancelled" ? 1 : 0, (row[col("return_status")]?.trim() ?? "not_returned") !== "not_returned" ? 1 : 0,
        (row[col("storefront")]?.trim() || file.match(/gmu_([a-z]{2})/i)?.[1] || "DE").toUpperCase()]);
    const country = units[0]?.[8] ?? (file.match(/gmu_([a-z]{2})/i)?.[1] ?? "DE").toUpperCase();
    return { country, units };
}
type Totals = {
    sales: number;
    goods: number;
    shipping: number;
    orders: number;
    units: number;
    cancelled: number;
    returned: number;
};
function totals(list: Unit[]): Totals {
    const live = list.filter((unit) => !unit.at(6));
    const goods = live.reduce((sum, unit) => sum + unit[4], 0) / 100;
    const shipping = live.reduce((sum, unit) => sum + unit[5], 0) / 100;
    return { sales: goods + shipping, goods, shipping, orders: new Set(live.map((unit) => unit[1])).size, units: live.length, cancelled: list.length - live.length, returned: list.filter((unit) => unit[7]).length };
}
function MultiChart({ days, series, format }: {
    days: string[];
    series: {
        code: string;
        color: string;
        label: string;
        values: (number | null)[];
    }[];
    format: (value: number) => string;
}) {
    const [hover, setHover] = useState<number | null>(null);
    const max = Math.max(1, ...series.flatMap((line) => line.values.filter((value): value is number => value !== null)));
    const runs = (values: (number | null)[]) => { const out: string[][] = []; let run: string[] = []; values.forEach((value, index) => { if (value === null) {
        if (run.length)
            out.push(run);
        run = [];
    }
    else
        run.push(`${x(index)},${y(value)}`); }); if (run.length)
        out.push(run); return out; };
    const x = (index: number) => ((index + 0.5) / days.length) * 100;
    const y = (value: number) => 96 - (value / max) * 88;
    return <><div className="dash-chart kd-multi" onMouseLeave={() => setHover(null)}>
    <div className="dash-grid"><span>{format(max)}</span><span>{format(max / 2)}</span><span>0</span></div>
    <div className="dash-plot"><div className="dash-plot-area">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="100" y1="52" y2="52" className="dash-gridline" vectorEffect="non-scaling-stroke"/>
        {series.flatMap((line) => runs(line.values).map((run) => <polyline key={`${line.code}-${run[0]}`} points={run.join(" ")} className="dash-line" style={{ stroke: line.color, strokeWidth: line.code === "all" ? 2.4 : 1.6 }} vectorEffect="non-scaling-stroke"/>))}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2="96" className="dash-cross" vectorEffect="non-scaling-stroke"/>}</svg>
      <div className="dash-hits">{days.map((day, index) => <span key={day} onMouseEnter={() => setHover(index)}/>)}</div></div>
      <div className="dash-labels">{days.map((day, index) => <small key={day}>{days.length > 14 ? (index % 3 === 0 ? Number(day.slice(8)) : "") : parse(day).toLocaleDateString("pl-PL", { weekday: "short" })}</small>)}</div></div>
    {hover !== null && <div className={`dash-tooltip ${(hover + 0.5) / days.length > 0.75 ? "is-left" : (hover + 0.5) / days.length < 0.2 ? "is-right" : ""}`} style={{ left: `calc(${((hover + 0.5) / days.length) * 100}% + 40px)` }}>
      <strong>{parse(days[hover]).toLocaleDateString("pl-PL", { weekday: "short", day: "numeric", month: "short" })}</strong>{series.map((line) => <span key={line.code} style={{ color: line.color }}>{line.label}: {line.values[hover] === null ? "brak danych" : format(line.values[hover] as number)}</span>)}</div>}
  </div>
  <div className="kd-legend">{series.map((line) => <span key={line.code}><i style={{ background: line.color }}/>{line.label}</span>)}</div></>;
}
type Metric = "sprzedaz" | "zamowienia" | "sztuki" | "produkty";
function Group({ cadence, units, scope, present, ranges }: {
    cadence: Kind;
    units: Unit[];
    scope: Scope;
    present: string[];
    ranges: [
        string,
        string
    ][];
}) {
    const keyOf = (date: string) => (cadence === "tydzien" ? monday(date.slice(0, 10)) : date.slice(0, 7));
    const periods = useMemo(() => [...new Set([...units.map((unit) => keyOf(unit[0])), ...ranges.map(([from]) => keyOf(from))])].sort().reverse(), [units, ranges]);
    const [chosen, setChosen] = useState<string | null>(null);
    const [metric, setMetric] = useState<Metric>("sprzedaz");
    const period = periods.includes(chosen ?? "") ? chosen! : periods[0];
    const previous = periods[periods.indexOf(period) + 1];
    const title = cadence === "tydzien" ? "Tydzień" : "Miesiąc";
    if (!period)
        return <section className="workspace-card dash-group"><header><h3><CalendarRange size={16}/>{title}</h3></header><p className="dash-empty">Brak danych — wgraj {cadence === "tydzien" ? "raport tygodniowy" : "raport miesięczny"} z Kaufland Seller Portal (przycisk u góry).</p></section>;
    const inPeriod = (key: string) => units.filter((unit) => keyOf(unit[0]) === key);
    const now = totals(inPeriod(period));
    const before = previous ? totals(inPeriod(previous)) : undefined;
    const frame = cadence === "tydzien" ? Array.from({ length: 7 }, (_, index) => shift(period, index)) : (() => { const list: string[] = []; let day = `${period}-01`; while (day.slice(0, 7) === period) {
        list.push(day);
        day = shift(day, 1);
    } return list; })();
    const valueOf = (list: Unit[]) => { const sum = totals(list); return metric === "zamowienia" ? sum.orders : metric === "sztuki" ? sum.units : sum.sales; };
    const covered = (day: string) => ranges.some(([from, to]) => day >= from && day <= to);
    const byDay = (filter: (unit: Unit) => boolean) => frame.map((day) => (covered(day) ? valueOf(units.filter((unit) => unit[0].startsWith(day) && filter(unit))) : null));
    const format = metric === "sprzedaz" ? euro : (value: number) => `${num(value)} ${metric === "zamowienia" ? "zam." : "szt."}`;
    const color = scope === "all" ? ALL_COLOR : infoOf(scope).color;
    const points: Point[] = frame.map((day, index) => ({ key: day, label: cadence === "tydzien" ? parse(day).toLocaleDateString("pl-PL", { weekday: "short" }) : String(Number(day.slice(8))), sub: parse(day).toLocaleDateString("pl-PL", { weekday: "short", day: "numeric", month: "short" }), value: byDay(() => true)[index] }));
    const products = (() => { const map = new Map<string, {
        name: string;
        units: number;
        sales: number;
    }>(); inPeriod(period).filter((unit) => !unit[6]).forEach((unit) => { const name = productName(unit[3]); const entry = map.get(name) ?? { name, units: 0, sales: 0 }; entry.units += 1; entry.sales += (unit[4] + unit[5]) / 100; map.set(name, entry); }); return [...map.values()].sort((a, b) => b.units - a.units || b.sales - a.sales); })();
    const tiles = [
        { label: "Sprzedaż (brutto)", value: euro(now.sales), raw: now.sales, prev: before?.sales, sub: `produkty ${euro(now.goods)} · wysyłka ${euro(now.shipping)}` },
        { label: "Zamówienia", value: num(now.orders), raw: now.orders, prev: before?.orders },
        { label: "Sztuki (oferty)", value: num(now.units), raw: now.units, prev: before?.units },
        { label: "Śr. wartość zamówienia", value: now.orders ? euro(now.sales / now.orders) : "—", raw: now.orders ? now.sales / now.orders : 0, prev: before?.orders ? before.sales / before.orders : undefined },
        { label: "Anulowane", value: num(now.cancelled), raw: now.cancelled, prev: undefined },
        { label: "Zwroty", value: num(now.returned), raw: now.returned, prev: undefined },
    ];
    const maxUnits = Math.max(1, ...products.map((item) => item.units));
    return <section className="workspace-card dash-group" style={{ "--chart": color } as React.CSSProperties}>
    <header><h3><CalendarRange size={16}/>{title}</h3>
      <select value={period} onChange={(event) => setChosen(event.target.value)} aria-label={`Wybierz ${title.toLowerCase()}`}>{periods.map((key) => <option key={key} value={key}>{cadence === "tydzien" ? `${short(key)}–${short(shift(key, 6))}` : monthName(key)}</option>)}</select>
      {previous && <small>porównanie z: {cadence === "tydzien" ? `${short(previous)}–${short(shift(previous, 6))}` : monthName(previous)}</small>}</header>
    <div className="dash-tiles">{tiles.map((tile) => <div key={tile.label} className="dash-tile" title={tile.sub}><span>{tile.label}</span><b>{tile.value}</b><Delta now={tile.raw} before={tile.prev}/></div>)}</div>
    <div className="pill-row dash-filters">{(["sprzedaz", "zamowienia", "sztuki", "produkty"] as Metric[]).map((item) => <button key={item} className={metric === item ? "selected" : ""} onClick={() => setMetric(item)}>{{ sprzedaz: "Sprzedaż €", zamowienia: "Zamówienia", sztuki: "Sztuki", produkty: "Produkty" }[item]}</button>)}</div>
    {metric !== "produkty" && (scope === "all" && present.length > 1
            ? <MultiChart days={frame} format={format} series={[{ code: "all", color: ALL_COLOR, label: "Razem", values: byDay(() => true) }, ...present.map((code) => ({ code, color: infoOf(code).color, label: infoOf(code).name, values: byDay((unit) => unit[8] === code) }))]}/>
            : <ColumnChart points={points} format={format} color={color} empty="Brak sprzedaży w tym okresie."/>)}
    {metric === "produkty" && (products.length ? <div className="dash-products">{products.slice(0, 10).map((item) => <div key={item.name} className="dash-product" title={item.name}><span>{item.name}</span><div><i style={{ width: `${(item.units / maxUnits) * 100}%`, background: color }}/></div><b>{num(item.units)} szt.</b><small>{euro(item.sales)}</small></div>)}
      {products.length > 10 && <p className="tiny-note">+ {products.length - 10} innych produktów</p>}</div> : <p className="dash-empty">Brak sprzedanych produktów w tym okresie.</p>)}
  </section>;
}
function useKauflandReports(storageKey: string) {
    const [reports, setReports, ready] = useStoredState<ReportInfo[]>(`${storageKey}:raporty`, []);
    const prefix = useContext(DataScopeContext) === "demo" ? "demo:" : "";
    const blob = (id: string) => `${prefix}${storageKey}:raport:${id}`;
    const [busy, setBusy] = useState(false);
    const upload = async (files: FileList | null, kind: Kind) => {
        if (!files?.length)
            return;
        setBusy(true);
        const errors: string[] = [];
        for (const file of Array.from(files)) {
            try {
                const parsed = parseKauflandSales(await file.text(), file.name);
                const id = newId();
                const dates = parsed.units.map((unit) => unit[0].slice(0, 10)).sort();
                await saveBlob(blob(id), JSON.stringify(parsed.units));
                setReports((list) => [...list, { id, file: file.name, loaded: new Date().toISOString(), country: parsed.country, from: dates[0], to: dates.at(-1), units: parsed.units.length, kind }]);
            }
            catch (problem) {
                errors.push(problem instanceof Error ? problem.message : file.name);
            }
        }
        setBusy(false);
        if (errors.length)
            window.alert(errors.join("\n"));
    };
    const remove = (report: ReportInfo) => { if (!window.confirm(`Usunąć wgrany plik ${report.file}?`))
        return; void saveBlob(blob(report.id), null).catch(() => undefined); setReports((list) => list.filter((item) => item.id !== report.id)); };
    return { reports, setReports, ready, blob, busy, upload, remove };
}
export function KauflandUpload({ storageKey, kind, from, to }: {
    storageKey: string;
    kind: Kind;
    from: string;
    to: string;
}) {
    const { reports, busy, upload, remove } = useKauflandReports(storageKey);
    const here = reports.filter((report) => kindOf(report) === kind && (report.from ?? "") <= to && (report.to ?? "") >= from);
    return <div className="cadence-imports kd-cadence-upload"><small className="cadence-imports-title">Raport sprzedaży Kaufland · {from.split("-").reverse().slice(0, 2).join(".")}–{to.split("-").reverse().slice(0, 2).join(".")}</small>
    <small className="cadence-imports-hint">Kaufland Seller Portal → Raporty → Sprzedaż, CSV dla każdego kraju (DE, FR, AT) — można zaznaczyć kilka naraz. Dane pokażą się też na Pulpicie.</small>
    <div className="cadence-import-row"><label className={`primary-button compact-button amazon-upload ${busy ? "is-busy" : ""}`}><FileUp size={13}/>{busy ? "Wczytuję…" : here.length ? "Dodaj plik" : "Wgraj raport"}<input type="file" accept=".csv,text/csv" multiple hidden onChange={(event) => { void upload(event.target.files, kind); event.target.value = ""; }}/></label>
      {here.map((report) => <span key={report.id} className="kd-cadence-file"><span className="kd-flag">{infoOf(report.country).flag}</span>{report.country} · {report.file.length > 40 ? `${report.file.slice(0, 26)}…csv` : report.file} <small>{report.units} szt.</small><button type="button" className="mini-link danger-link" onClick={() => remove(report)}>usuń</button></span>)}
      {!here.length && <small className="tiny-note">Brak pliku za ten okres.</small>}</div>
  </div>;
}
export function KauflandDashboard({ storageKey }: {
    storageKey: string;
}) {
    const { reports, setReports, ready, blob, busy, upload, remove } = useKauflandReports(storageKey);
    const [data, setData] = useState<Record<string, Unit[]>>({});
    const [scope, setScope] = useState<Scope>("all");
    const [showFiles, setShowFiles] = useState(false);
    useEffect(() => {
        if (!ready)
            return;
        let alive = true;
        Promise.all(reports.map(async (report) => [report.id, JSON.parse((await loadBlob(blob(report.id))) ?? "[]") as Unit[]] as const)).then((entries) => { if (alive)
            setData(Object.fromEntries(entries)); }).catch(() => undefined);
        return () => { alive = false; };
    }, [ready, reports]);
    const merge = (list: ReportInfo[]) => { const map = new Map<string, Unit>(); [...list].sort((a, b) => a.loaded.localeCompare(b.loaded)).forEach((report) => (data[report.id] ?? []).forEach((unit) => map.set(unit[2], unit))); return [...map.values()]; };
    const all = useMemo(() => merge(reports), [reports, data]);
    const byKind = (kind: Kind) => { const list = reports.filter((report) => kindOf(report) === kind && (scope === "all" || report.country === scope)); const units = merge(list); return { units: scope === "all" ? units : units.filter((unit) => unit[8] === scope), ranges: list.map(coverage) }; };
    const present = [...new Set([...Object.keys(countries), ...reports.map((report) => report.country), ...all.map((unit) => unit[8])])];
    const withSales = present.filter((code) => all.some((unit) => unit[8] === code));
    const split = present.map((code) => ({ code, ...totals(all.filter((unit) => unit[8] === code)) })).filter((row) => row.units || row.cancelled);
    const grand = totals(all);
    return <div className="dash kd">
    <div className="kd-bar">
      <div className="kd-flags" role="tablist" aria-label="Kraj">
        <button className={scope === "all" ? "is-on" : ""} style={{ "--flag": ALL_COLOR } as React.CSSProperties} onClick={() => setScope("all")}><span className="kd-globe">🌍</span>Wszystkie</button>
        {present.filter((code) => !soon[code]).map((code) => <button key={code} className={scope === code ? "is-on" : ""} style={{ "--flag": infoOf(code).color } as React.CSSProperties} onClick={() => setScope(code)} title={infoOf(code).name}><span className="kd-flag">{infoOf(code).flag}</span>{infoOf(code).name}</button>)}
        {Object.entries(soon).filter(([code]) => !present.includes(code)).map(([code, info]) => <button key={code} className="is-soon" disabled title={`${info.name} — wkrótce wchodzimy`}><span className="kd-flag">{info.flag}</span>{info.name}<em>wkrótce</em></button>)}
      </div>
      {(["tydzien", "miesiac"] as Kind[]).map((kind) => <label key={kind} className={`primary-button compact-button amazon-upload kd-upload ${busy ? "is-busy" : ""}`} title="Kaufland Seller Portal → Raporty → Sprzedaż, CSV dla każdego kraju (DE, FR, AT) — można zaznaczyć kilka naraz"><FileUp size={13}/>{busy ? "Wczytuję…" : kind === "tydzien" ? "Raport tygodniowy" : "Raport miesięczny"}<input type="file" multiple accept=".csv,text/csv" disabled={busy} onChange={(event) => { void upload(event.target.files, kind); event.target.value = ""; }}/></label>)}
      <button className="mini-link" onClick={() => setShowFiles(!showFiles)}>{reports.length} wgranych plików</button>
    </div>
    {showFiles && <ul className="kd-files">{[...reports].sort((a, b) => b.loaded.localeCompare(a.loaded)).map((report) => <li key={report.id}><span className="kd-flag">{infoOf(report.country).flag}</span><button className={`kd-kind is-${kindOf(report)}`} onClick={() => setReports((list) => list.map((item) => (item.id === report.id ? { ...item, kind: kindOf(item) === "tydzien" ? "miesiac" : "tydzien" } : item)))} title="Kliknij, żeby zmienić rodzaj">{kindOf(report) === "tydzien" ? "tydzień" : "miesiąc"}</button><b>{report.file}</b><small>okres {short(coverage(report)[0])}–{short(coverage(report)[1])} · {report.units ? `${report.units} szt.` : "pusty — brak sprzedaży"} · wgrany {short(report.loaded.slice(0, 10))}</small><button className="icon-button" onClick={() => remove(report)} aria-label="Usuń"><Trash2 size={12}/></button></li>)}
      {!reports.length && <li className="tiny-note">Kaufland Seller Portal → Raporty → Sprzedaż: pobierz CSV osobno dla każdego kraju (DE, FR, AT) i wgraj tutaj — można kilka naraz.</li>}</ul>}
    {scope === "all" && split.length > 0 && <section className="workspace-card kd-split">{split.map((row) => <div key={row.code} style={{ "--flag": infoOf(row.code).color } as React.CSSProperties}>
      <span className="kd-flag">{infoOf(row.code).flag}</span><strong>{infoOf(row.code).name}</strong><b>{euro(row.sales)}</b><small>{num(row.orders)} zam. · {num(row.units)} szt.</small>
      <i><em style={{ width: `${grand.sales ? (row.sales / grand.sales) * 100 : 0}%` }}/></i><small>{grand.sales ? num(Math.round((row.sales / grand.sales) * 1000) / 10) : 0}% sprzedaży</small></div>)}</section>}
    {scope !== "all" && !withSales.includes(scope) && reports.some((report) => report.country === scope) && <p className="tiny-note">{infoOf(scope).name}: wgrany raport jest pusty — w tym okresie nie było sprzedaży.</p>}
    <div className="dash-pair" key={scope}>
      {(["tydzien", "miesiac"] as Kind[]).map((kind) => { const own = byKind(kind); return <Group key={kind} cadence={kind} units={own.units} scope={scope} present={withSales} ranges={own.ranges}/>; })}
    </div>
  </div>;
}
export type WeekSummary = {
    week: string;
    now: {
        sales: number;
        orders: number;
        units: number;
        cancelled: number;
    };
    before?: {
        sales: number;
        orders: number;
        units: number;
    };
    best?: {
        date: string;
        sales: number;
    };
};
export function useKauflandWeek(storageKey: string): WeekSummary | null {
    const { reports, ready, blob } = useKauflandReports(storageKey);
    const [units, setUnits] = useState<Unit[] | null>(null);
    useEffect(() => {
        if (!ready)
            return;
        let alive = true;
        Promise.all(reports.map(async (report) => JSON.parse((await loadBlob(blob(report.id))) ?? "[]") as Unit[])).then((lists) => { if (!alive)
            return; const map = new Map<string, Unit>(); lists.flat().forEach((unit) => map.set(unit[2], unit)); setUnits([...map.values()]); }).catch(() => undefined);
        return () => { alive = false; };
    }, [ready, reports]);
    return useMemo(() => {
        if (!units?.length)
            return null;
        const week = shift(monday(isoDate()), -7);
        const prev = shift(week, -7);
        const inWeek = (start: string) => units.filter((unit) => { const day = unit[0].slice(0, 10); return day >= start && day <= shift(start, 6); });
        const now = totals(inWeek(week));
        if (!now.units && !now.cancelled)
            return null;
        const before = totals(inWeek(prev));
        const byDay = new Map<string, number>();
        inWeek(week).filter((unit) => !unit.at(6)).forEach((unit) => { const day = unit[0].slice(0, 10); byDay.set(day, (byDay.get(day) ?? 0) + (unit[4] + unit[5]) / 100); });
        const top = [...byDay].sort((a, b) => b[1] - a[1])[0];
        return { week, now, before: before.units ? before : undefined, best: top ? { date: top[0], sales: top[1] } : undefined };
    }, [units]);
}
