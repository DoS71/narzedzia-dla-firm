import { useContext, useEffect, useMemo, useState, type FormEvent } from "react";
import { BarChart3, FileUp, Search, Trash2, X } from "lucide-react";
import { DataScopeContext, isoDate, loadBlob, newId, saveBlob, useStoredState } from "./store";
import { businessBlobKey, businessIndexKey, euro, num, parseBusinessReport, type BusinessDay, type BusinessIndex, type BusinessReport, type BusinessRow } from "./amazonReports";
import type { PriceList } from "./priceList";
import "./amazon-report.css";
type OwnFile = {
    id: string;
    file: string;
    from: string;
    to: string;
    kind: BusinessReport["kind"];
    loaded: string;
    rows: number;
};
type Source = {
    id: string;
    label: string;
    file: string;
    from: string;
    to: string;
    kind: BusinessReport["kind"];
    own: boolean;
    blob: string;
};
type Range = {
    from: string;
    to: string;
} | null;
type Mode = "rodzina" | "sku";
type Metrics = {
    units: number;
    sales: number;
    orders: number;
    sessions: number;
    pageViews: number;
    refunds: number;
    unitsB2B: number;
    salesB2B: number;
    buyBoxSum: number;
    buyBoxWeight: number;
};
type SkuLine = Metrics & {
    key: string;
    sku: string;
    asin: string;
    parent?: string;
    title: string;
};
type SortKey = "sku" | "units" | "sales" | "orders" | "sessions" | "conv" | "buyBox" | "refunds";
const REGULAR = "amazon:regularne";
const FILES = "amazon:raport:pliki";
const fileBlob = (id: string) => `amazon:raport:plik:${id}`;
const shift = (date: string, days: number) => { const day = new Date(`${date}T12:00:00`); day.setDate(day.getDate() + days); return isoDate(day); };
const monthEnd = (month: string) => shift(`${shift(`${month}-28`, 4).slice(0, 7)}-01`, -1);
const plDate = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;
const pct = (value: number) => `${value.toLocaleString("pl-PL", { maximumFractionDigits: 1 })}%`;
const empty = (): Metrics => ({ units: 0, sales: 0, orders: 0, sessions: 0, pageViews: 0, refunds: 0, unitsB2B: 0, salesB2B: 0, buyBoxSum: 0, buyBoxWeight: 0 });
function addTo(target: Metrics, row: BusinessRow | BusinessDay) {
    target.units += row.units;
    target.sales += row.sales;
    target.orders += row.orders;
    target.sessions += row.sessions;
    target.pageViews += row.pageViews ?? 0;
    target.refunds += row.refunds ?? 0;
    target.unitsB2B += row.unitsB2B ?? 0;
    target.salesB2B += row.salesB2B ?? 0;
    if (row.buyBox !== undefined) {
        const weight = row.pageViews || row.sessions || 1;
        target.buyBoxSum += row.buyBox * weight;
        target.buyBoxWeight += weight;
    }
}
const conv = (metrics: Metrics) => (metrics.sessions ? (metrics.units / metrics.sessions) * 100 : 0);
const buyBox = (metrics: Metrics) => (metrics.buyBoxWeight ? metrics.buyBoxSum / metrics.buyBoxWeight : null);
function slotRange(slot: string): {
    from: string;
    to: string;
    label: string;
} | null {
    const match = slot.match(/^(dzien|tydzien|miesiac):([\d-]+)/);
    if (!match)
        return null;
    const [, cadence, key] = match;
    if (cadence === "dzien")
        return { from: key, to: key, label: `Dzień ${plDate(key)}` };
    if (cadence === "tydzien")
        return { from: key, to: shift(key, 6), label: `Tydzień ${plDate(key)}` };
    return { from: `${key}-01`, to: monthEnd(key), label: `Miesiąc ${key.slice(5, 7)}.${key.slice(0, 4)}` };
}
function pickReports(sources: Source[], range: Range) {
    const inside = sources.filter((source) => source.kind === "asin" && (!range || (source.from >= range.from && source.to <= range.to)));
    const byLength = [...inside].sort((a, b) => (Date.parse(b.to) - Date.parse(b.from)) - (Date.parse(a.to) - Date.parse(a.from)));
    const used: Source[] = [];
    const skipped: Source[] = [];
    for (const source of byLength)
        (used.some((other) => source.from <= other.to && source.to >= other.from) ? skipped : used).push(source);
    const partial = range ? sources.filter((source) => source.kind === "asin" && !inside.includes(source) && source.from <= range.to && source.to >= range.from) : [];
    return { used: used.sort((a, b) => a.from.localeCompare(b.from)), skipped, partial };
}
const presets: {
    id: string;
    label: string;
    range: () => Range;
}[] = [
    { id: "all", label: "Całość", range: () => null },
    { id: "month", label: "Ten miesiąc", range: () => ({ from: `${isoDate().slice(0, 7)}-01`, to: monthEnd(isoDate().slice(0, 7)) }) },
    { id: "prev", label: "Poprzedni miesiąc", range: () => { const month = shift(`${isoDate().slice(0, 7)}-01`, -1).slice(0, 7); return { from: `${month}-01`, to: monthEnd(month) }; } },
    { id: "90", label: "Ostatnie 3 miesiące", range: () => ({ from: shift(isoDate(), -92), to: isoDate() }) },
    { id: "year", label: "Ten rok", range: () => ({ from: `${isoDate().slice(0, 4)}-01-01`, to: `${isoDate().slice(0, 4)}-12-31` }) },
];
export function AmazonReportTool() {
    const prefix = useContext(DataScopeContext) === "demo" ? "demo:" : "";
    const [priceList] = useStoredState<PriceList | null>("amazon:cennik", null);
    const [regular] = useStoredState<BusinessIndex>(businessIndexKey(REGULAR), {});
    const [files, setFiles] = useStoredState<OwnFile[]>(FILES, []);
    const [reports, setReports] = useState<Record<string, BusinessReport | null>>({});
    const [query, setQuery] = useState("");
    const [mode, setMode] = useState<Mode>("rodzina");
    const [preset, setPreset] = useState("all");
    const [custom, setCustom] = useState<{
        from: string;
        to: string;
    }>({ from: shift(isoDate(), -30), to: isoDate() });
    const [sort, setSort] = useState<{
        key: SortKey;
        desc: boolean;
    }>({ key: "sales", desc: true });
    const [uploadOpen, setUploadOpen] = useState(false);
    const sources = useMemo<Source[]>(() => [
        ...Object.entries(regular).flatMap(([slot, meta]) => { const range = slotRange(slot); return range ? [{ id: `r:${slot}`, label: `${range.label} (Regularne)`, file: meta.file, from: range.from, to: range.to, kind: meta.kind, own: false, blob: `${prefix}${businessBlobKey(REGULAR, slot)}` }] : []; }),
        ...files.map((file) => ({ id: `f:${file.id}`, label: file.kind === "date" ? "Po dniach" : `${plDate(file.from)} – ${plDate(file.to)}`, file: file.file, from: file.from, to: file.to, kind: file.kind, own: true, blob: `${prefix}${fileBlob(file.id)}` })),
    ].sort((a, b) => b.from.localeCompare(a.from)), [regular, files, prefix]);
    useEffect(() => {
        const missing = sources.filter((source) => !(source.id in reports));
        if (!missing.length)
            return;
        let alive = true;
        void Promise.all(missing.map((source) => loadBlob(source.blob).then((text) => [source.id, text ? JSON.parse(text) as BusinessReport : null] as const).catch(() => [source.id, null] as const)))
            .then((loaded) => { if (alive)
            setReports((current) => ({ ...current, ...Object.fromEntries(loaded) })); });
        return () => { alive = false; };
    }, [sources, reports]);
    const range: Range = preset === "custom" ? (custom.from && custom.to ? custom : null) : presets.find((item) => item.id === preset)?.range() ?? null;
    const skuOf = useMemo(() => { const map = new Map<string, string>(); priceList?.items.forEach((item) => { if (item.asin && item.sku)
        map.set(item.asin.trim(), item.sku); }); return map; }, [priceList]);
    const termKey = query.split(/[,;\s]+/).map((term) => term.trim().toLowerCase()).filter(Boolean).join(",");
    const terms = useMemo(() => (termKey ? termKey.split(",") : []), [termKey]);
    const rangeFrom = range?.from ?? "";
    const rangeTo = range?.to ?? "";
    const result = useMemo(() => {
        const range: Range = rangeFrom ? { from: rangeFrom, to: rangeTo } : null;
        const pick = pickReports(sources, range);
        const rowsOf = (source: Source) => (reports[source.id]?.rows ?? []).map((row) => ({ ...row, sku: row.sku ?? skuOf.get(row.asin) ?? "" }));
        const all = pick.used.flatMap(rowsOf);
        const exact = (row: {
            sku: string;
            asin: string;
            parent?: string;
        }, term: string) => row.sku.toLowerCase() === term || row.asin.toLowerCase() === term;
        const parents = new Set<string>();
        if (mode === "rodzina")
            for (const row of all)
                for (const term of terms) {
                    if (exact(row, term) && row.parent)
                        parents.add(row.parent.toLowerCase());
                    if (row.parent?.toLowerCase() === term)
                        parents.add(term);
                }
        const matches = (row: {
            sku: string;
            asin: string;
            parent?: string;
        }) => !terms.length || terms.some((term) => exact(row, term) || (mode === "rodzina" && ((row.parent && parents.has(row.parent.toLowerCase())) || (term.length >= 3 && row.sku.toLowerCase().startsWith(term)))));
        const lines = new Map<string, SkuLine>();
        const total = empty();
        const periods = pick.used.map((source) => { const metrics = empty(); rowsOf(source).filter(matches).forEach((row) => addTo(metrics, row)); return { source, metrics }; });
        for (const row of all.filter(matches)) {
            const key = row.sku || row.asin;
            const line = lines.get(key) ?? { ...empty(), key, sku: row.sku, asin: row.asin, parent: row.parent, title: row.title };
            addTo(line, row);
            addTo(total, row);
            lines.set(key, line);
        }
        const days = new Map<string, BusinessDay>();
        if (!terms.length)
            sources.filter((source) => source.kind === "date").forEach((source) => (reports[source.id]?.days ?? []).forEach((day) => { if (!range || (day.date >= range.from && day.date <= range.to))
                days.set(day.date, day); }));
        const dayList = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
        return { ...pick, lines: [...lines.values()], total, periods, days: dayList };
    }, [sources, reports, rangeFrom, rangeTo, terms, mode, skuOf]);
    const value = (line: SkuLine, key: SortKey) => (key === "sku" ? line.key : key === "conv" ? conv(line) : key === "buyBox" ? buyBox(line) ?? -1 : line[key]);
    const lines = [...result.lines].sort((a, b) => { const x = value(a, sort.key), y = value(b, sort.key); const order = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y); return sort.desc ? -order : order; });
    const head = (key: SortKey, label: string) => <th className={sort.key === key ? "is-sorted" : ""} onClick={() => setSort((current) => ({ key, desc: current.key === key ? !current.desc : key !== "sku" }))}>{label}{sort.key === key ? (sort.desc ? " ↓" : " ↑") : ""}</th>;
    const suggestions = useMemo(() => [...new Set([...(priceList?.items.map((item) => item.sku).filter(Boolean) ?? []), ...Object.values(reports).flatMap((report) => report?.rows.map((row) => row.sku ?? "").filter(Boolean) ?? [])])].sort().slice(0, 800), [priceList, reports]);
    const total = result.total;
    const box = buyBox(total);
    const hasData = sources.length > 0;
    const removeFile = (id: string) => { const file = files.find((item) => item.id === id); if (!file || !window.confirm(`Usunąć plik „${file.file}” z raportów?`))
        return; setFiles((current) => current.filter((item) => item.id !== id)); void saveBlob(`${prefix}${fileBlob(id)}`, null).catch(() => undefined); setReports((current) => { const next = { ...current }; delete next[`f:${id}`]; return next; }); };
    return <div className="amz-report">
    <section className="workspace-card amz-report-filters">
      <label className="amz-report-search"><Search size={15}/><input list="amz-report-skus" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="SKU albo ASIN — kilka po przecinku; puste = wszystko"/><datalist id="amz-report-skus">{suggestions.map((sku) => <option key={sku} value={sku}/>)}</datalist>{query && <button onClick={() => setQuery("")} aria-label="Wyczyść"><X size={14}/></button>}</label>
      <div className="amz-report-row">
        <div className="amz-seg">{([["rodzina", "Rodzic + dzieci"], ["sku", "Tylko ten SKU"]] as const).map(([id, label]) => <button key={id} className={mode === id ? "is-on" : ""} onClick={() => setMode(id)}>{label}</button>)}</div>
        <div className="amz-seg">{presets.map((item) => <button key={item.id} className={preset === item.id ? "is-on" : ""} onClick={() => setPreset(item.id)}>{item.label}</button>)}<button className={preset === "custom" ? "is-on" : ""} onClick={() => setPreset("custom")}>Własny</button></div>
        {preset === "custom" && <span className="amz-report-dates"><input type="date" value={custom.from} onChange={(event) => setCustom({ ...custom, from: event.target.value })}/>–<input type="date" value={custom.to} onChange={(event) => setCustom({ ...custom, to: event.target.value })}/></span>}
        <button className="secondary-button" onClick={() => setUploadOpen(true)}><FileUp size={14}/>Wgraj Business Report</button>
      </div>
      <p className="tiny-note">{range ? `Okres ${plDate(range.from)} – ${plDate(range.to)}` : "Cały zakres danych"} · liczę {result.used.length} {result.used.length === 1 ? "plik" : "plików"} po ASIN-ach{result.skipped.length ? ` · ${result.skipped.length} pominiętych, bo nakładają się na dłuższy okres` : ""}{result.partial.length ? ` · ${result.partial.length} wychodzi poza okres (nie liczę)` : ""}.</p>
    </section>

    {!hasData ? <div className="workspace-card"><p className="amazon-empty">Nie ma jeszcze żadnych Business Reportów. Wgraj plik przyciskiem „Wgraj Business Report” albo w Regularnych — raporty z obu miejsc liczą się tutaj.</p></div> : <>
      <div className="amz-report-tiles">
        <div><span>Sprzedaż</span><b>{euro(total.sales)}</b>{total.salesB2B > 0 && <small>w tym B2B {euro(total.salesB2B)}</small>}</div>
        <div><span>Sztuki (opakowania)</span><b>{num(total.units)}</b>{total.unitsB2B > 0 && <small>w tym B2B {num(total.unitsB2B)}</small>}</div>
        <div><span>Zamówienia</span><b>{num(total.orders)}</b><small>{total.orders ? `${euro(total.sales / total.orders)} na zamówienie` : "—"}</small></div>
        <div><span>Sesje</span><b>{num(total.sessions)}</b><small>{total.pageViews ? `${num(total.pageViews)} odsłon` : "odsłon brak w pliku"}</small></div>
        <div><span>Konwersja</span><b>{total.sessions ? pct(conv(total)) : "—"}</b><small>sztuki / sesje</small></div>
        <div><span>Buy Box</span><b>{box === null ? "—" : pct(box)}</b><small>średnio, ważone odsłonami</small></div>
        <div><span>Zwroty</span><b>{num(total.refunds)}</b><small>{total.units ? `${pct((total.refunds / total.units) * 100)} sztuk` : "—"}</small></div>
        <div><span>Średnia cena</span><b>{total.units ? euro(total.sales / total.units) : "—"}</b><small>za opakowanie</small></div>
      </div>

      <section className="workspace-card amz-report-table">
        <div className="workspace-toolbar"><h3><BarChart3 size={15}/>Po SKU</h3><span className="tiny-note">{lines.length} pozycji · kliknij nagłówek, żeby sortować</span></div>
        <div className="workspace-table-wrap"><table className="workspace-table">
          <thead><tr>{head("sku", "SKU / ASIN")}<th>Rodzic</th>{head("units", "Sztuki")}{head("sales", "Sprzedaż")}{head("orders", "Zamówienia")}{head("sessions", "Sesje")}{head("conv", "Konwersja")}{head("buyBox", "Buy Box")}{head("refunds", "Zwroty")}</tr></thead>
          <tbody>{lines.map((line) => {
                const bb = buyBox(line);
                return <tr key={line.key}>
            <td><strong>{line.sku || line.asin}</strong>{line.sku && <small className="amz-report-asin">{line.asin}</small>}<small className="amz-report-title" title={line.title}>{line.title}</small></td>
            <td className="amz-report-parent">{line.parent ?? "—"}</td>
            <td>{num(line.units)}</td><td>{euro(line.sales)}</td><td>{num(line.orders)}</td><td>{num(line.sessions)}</td>
            <td>{line.sessions ? pct(conv(line)) : "—"}</td><td>{bb === null ? "—" : pct(bb)}</td><td>{num(line.refunds)}</td>
          </tr>;
            })}</tbody>
        </table>{!lines.length && <p className="amazon-empty">{terms.length ? "Nic nie pasuje do wpisanego SKU w tym okresie." : "Brak danych po ASIN-ach w tym okresie."}</p>}</div>
      </section>

      {result.periods.length > 1 && <section className="workspace-card amz-report-table">
        <div className="workspace-toolbar"><h3>Po okresach</h3><span className="tiny-note">każdy wgrany plik osobno — dla wybranych SKU</span></div>
        <div className="workspace-table-wrap"><table className="workspace-table">
          <thead><tr><th>Okres</th><th>Sztuki</th><th>Sprzedaż</th><th>Zamówienia</th><th>Sesje</th><th>Konwersja</th><th>Zwroty</th></tr></thead>
          <tbody>{result.periods.map(({ source, metrics }) => <tr key={source.id}><td><strong>{plDate(source.from)} – {plDate(source.to)}</strong><small className="amz-report-title">{source.file}</small></td><td>{num(metrics.units)}</td><td>{euro(metrics.sales)}</td><td>{num(metrics.orders)}</td><td>{num(metrics.sessions)}</td><td>{metrics.sessions ? pct(conv(metrics)) : "—"}</td><td>{num(metrics.refunds)}</td></tr>)}</tbody>
        </table></div>
      </section>}

      {result.days.length > 0 && <section className="workspace-card amz-report-table">
        <div className="workspace-toolbar"><h3>Cały sklep po dniach</h3><span className="tiny-note">z raportów „By Date” — bez podziału na SKU</span></div>
        <div className="workspace-table-wrap"><table className="workspace-table">
          <thead><tr><th>Dzień</th><th>Sztuki</th><th>Sprzedaż</th><th>Zamówienia</th><th>Sesje</th><th>Konwersja</th><th>Buy Box</th></tr></thead>
          <tbody>{result.days.map((day) => <tr key={day.date}><td>{plDate(day.date)}</td><td>{num(day.units)}</td><td>{euro(day.sales)}</td><td>{num(day.orders)}</td><td>{num(day.sessions)}</td><td>{day.sessions ? pct((day.units / day.sessions) * 100) : "—"}</td><td>{day.buyBox === undefined ? "—" : pct(day.buyBox)}</td></tr>)}</tbody>
        </table></div>
      </section>}
    </>}

    <section className="workspace-card amz-report-table">
      <div className="workspace-toolbar"><h3>Pliki w raportach</h3><span className="tiny-note">{sources.length} · z Regularnych i wgrane tutaj</span></div>
      <div className="workspace-table-wrap"><table className="workspace-table">
        <thead><tr><th>Okres</th><th>Rodzaj</th><th>Plik</th><th>Wiersze</th><th /></tr></thead>
        <tbody>{sources.map((source) => {
            const report = reports[source.id];
            return <tr key={source.id} className={result.used.includes(source) ? "is-used" : ""}>
          <td><strong>{plDate(source.from)} – {plDate(source.to)}</strong><small className="amz-report-title">{source.own ? "wgrany tutaj" : "z Regularnych"}</small></td>
          <td>{source.kind === "date" ? "po dniach" : "po ASIN-ach"}</td><td className="amz-report-file">{source.file}</td>
          <td>{report === undefined ? "…" : report ? (source.kind === "date" ? report.days.length : report.rows.length) : "brak treści"}</td>
          <td>{source.own && <button className="icon-button" onClick={() => removeFile(source.id.slice(2))} aria-label="Usuń plik"><Trash2 size={14}/></button>}</td>
        </tr>;
        })}</tbody>
      </table>{!sources.length && <p className="amazon-empty">Brak plików.</p>}</div>
    </section>

    {uploadOpen && <UploadModal onClose={() => setUploadOpen(false)} onSaved={(file, report) => { setFiles((current) => [file, ...current]); setReports((current) => ({ ...current, [`f:${file.id}`]: report })); }} prefix={prefix}/>}
  </div>;
}
function UploadModal({ onClose, onSaved, prefix }: {
    onClose: () => void;
    onSaved: (file: OwnFile, report: BusinessReport) => void;
    prefix: string;
}) {
    const [busy, setBusy] = useState(false);
    const [from, setFrom] = useState(shift(isoDate(), -7));
    const [to, setTo] = useState(shift(isoDate(), -1));
    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const picked = [...((event.currentTarget.elements.namedItem("files") as HTMLInputElement).files ?? [])];
        if (!picked.length)
            return;
        setBusy(true);
        const problems: string[] = [];
        for (const file of picked) {
            try {
                const report = parseBusinessReport(await file.text(), file.name);
                const period = report.kind === "date" && report.days.length ? { from: report.days[0].date, to: report.days[report.days.length - 1].date } : { from, to };
                if (period.from > period.to)
                    throw new Error("data „od” jest po dacie „do”");
                const id = newId();
                await saveBlob(`${prefix}${fileBlob(id)}`, JSON.stringify(report));
                onSaved({ id, file: file.name, ...period, kind: report.kind, loaded: report.loaded, rows: report.kind === "date" ? report.days.length : report.rows.length }, report);
            }
            catch (problem) {
                problems.push(`${file.name}: ${problem instanceof Error ? problem.message : "nie udało się wczytać"}`);
            }
        }
        setBusy(false);
        if (problems.length)
            window.alert(problems.join("\n"));
        else
            onClose();
    };
    return <div className="modal-layer" onMouseDown={onClose}><form className="form-modal" onSubmit={(event) => void submit(event)} onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>Wgraj Business Report</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    <p className="module-help">Seller Central → Raporty → Business Reports → „Detail Page Sales and Traffic by Child Item” (najlepiej ze wszystkimi kolumnami i SKU) → pobierz CSV. Wpisz okres, który był ustawiony w Amazonie przy pobieraniu. Raport „By Date” ustawi okres sam.</p>
    <div className="form-row"><label>Od<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} required/></label><label>Do<input type="date" value={to} onChange={(event) => setTo(event.target.value)} required/></label></div>
    <label>Pliki CSV<input name="files" type="file" accept=".csv,text/csv" multiple required/></label>
    <div className="form-actions"><button type="button" className="secondary-button" onClick={onClose}>Anuluj</button><button type="submit" className="primary-button" disabled={busy}><FileUp size={15}/>{busy ? "Wczytuję…" : "Wgraj"}</button></div>
  </form></div>;
}
