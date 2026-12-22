import { useMemo, useState } from "react";
import { ClipboardList, Copy, Factory, Radio, RefreshCw, Search, Trash2 } from "lucide-react";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
import { useSellasist } from "./sellasist";
import { computeLive, emptySettings, type Move, type RowInfo, type StockSettings } from "./stock";
import { LinksSection, MovesSection, N8nConnection, NextRefresh, OrdersSection, StatusSection, UnmatchedSection } from "./StockLive";
type Row = {
    sku: string;
    size: string;
    corners: string;
    color: string;
    start?: number;
    out?: number;
    amazon?: number;
    stock?: number;
    hall?: number;
    order?: string;
    note?: string;
    mark?: "bez-zmian" | "zamowic";
    crossed?: boolean;
};
type Extra = {
    title: string;
    note?: string;
    columns: string[];
    rows: (string | number)[][];
};
export type Remanent = {
    id: string;
    date: string;
    category: string;
    title: string;
    description?: string;
    notes?: string[];
    rows: Row[];
    extras?: Extra[];
    live?: {
        since: string;
    };
    moves?: Move[];
};
const seeds: ImportBatch<Remanent>[] = [];
const numCols: {
    key: "start" | "out" | "amazon" | "stock" | "hall";
    label: string;
}[] = [{ key: "start", label: "Remanent (start)" }, { key: "out", label: "Zeszło razem" }, { key: "amazon", label: "w tym Amazon" }, { key: "stock", label: "Stan" }, { key: "hall", label: "Na hali" }];
const plDay = (date: string) => date.split("-").reverse().join(".");
const plSince = (since: string) => `${plDay(since.slice(0, 10))} ${since.slice(11, 16)}`;
const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "0");
const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
type Show = "all" | "moving" | "low" | "order";
export function RemanentView() {
    const [list, setList, ready] = useStoredState<Remanent[]>("firma:remanenty", []);
    useImports("firma:remanenty", seeds, list, setList, ready);
    const [settings, setSettings] = useStoredState<StockSettings>("firma:magazyn", emptySettings);
    const categories = useMemo(() => [...new Set(list.map((item) => item.category))].sort(), [list]);
    const [category, setCategory] = useState("Wszystkie");
    const shown = [...list].filter((item) => category === "Wszystkie" || item.category === category).sort((a, b) => b.date.localeCompare(a.date) || Number(!!b.live) - Number(!!a.live));
    const [openId, setOpenId] = useState<string | null>(null);
    const current = shown.find((item) => item.id === openId) ?? shown[0];
    const live = current?.live;
    const sa = useSellasist(live?.since ?? null);
    const activeRows = current?.rows.filter((row) => !row.crossed) ?? [];
    const infos: RowInfo[] = activeRows.map((row) => ({ sku: row.sku, size: row.size, corners: row.corners, color: row.color }));
    const result = live && current ? computeLive(live.since, activeRows.map((row) => row.sku), current.category, sa.orders, current.moves ?? [], settings) : null;
    const liveOf = (row: Row) => (row.crossed ? undefined : result?.rows[row.sku]);
    const stockOf = (row: Row) => { const counted = liveOf(row); return counted ? (row.start ?? 0) - counted.sold + counted.moves : row.stock; };
    const [query, setQuery] = useState("");
    const [size, setSize] = useState("");
    const [corners, setCorners] = useState("");
    const [color, setColor] = useState("");
    const [show, setShow] = useState<Show>("all");
    const [low, setLow] = useState(50);
    const [skuFilter, setSkuFilter] = useState("");
    const [ordersOpen, setOrdersOpen] = useState(false);
    const values = (key: "size" | "corners" | "color") => [...new Set(current?.rows.map((row) => row[key]) ?? [])];
    const visible = (current?.rows ?? []).map((row, index) => ({ row, index })).filter(({ row }) => {
        const stock = stockOf(row) ?? 0;
        const moved = live ? !!liveOf(row)?.sold || !!liveOf(row)?.moves : (row.out ?? 0) > 0;
        return (!query || row.sku.toLowerCase().includes(query.trim().toLowerCase())) && (!size || row.size === size) && (!corners || row.corners === corners) && (!color || row.color === color)
            && (show === "all" || (show === "moving" && moved) || (show === "low" && !row.crossed && stock <= low) || (show === "order" && row.mark === "zamowic"));
    });
    const patchCurrent = (change: Partial<Remanent>) => setList((all) => all.map((item) => (item.id === current?.id ? { ...item, ...change } : item)));
    const patchRow = (index: number, change: Partial<Row>) => setList((all) => all.map((item) => (item.id === current?.id ? { ...item, rows: item.rows.map((row, at) => (at === index ? { ...row, ...change } : row)) } : item)));
    const addFrom = (source: Remanent, date: string, extra: Partial<Remanent> = {}) => {
        const fresh: Remanent = { id: newId(), date, category: source.category, title: `Remanent — ${source.category} — ${plDay(date)}`, description: `Start = stan z remanentu ${plDay(source.date)}.`, rows: source.rows.filter((row) => !row.crossed).map((row) => ({ sku: row.sku, size: row.size, corners: row.corners, color: row.color, start: stockOf(row) })), ...extra };
        setList((all) => [...all, fresh]);
        setOpenId(fresh.id);
    };
    const copy = () => { if (!current)
        return; const date = window.prompt("Data nowego remanentu (RRRR-MM-DD):", isoDate())?.trim(); if (date)
        addFrom(current, date); };
    const askSince = (initial: string) => {
        const value = window.prompt("Od kiedy liczyć zamówienia z Sellasist? Wpisz chwilę liczenia remanentu (RRRR-MM-DD GG:MM).", initial)?.trim();
        if (!value)
            return null;
        if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value)) {
            window.alert("Format: RRRR-MM-DD GG:MM, np. 2026-10-27 15:00.");
            return null;
        }
        return value;
    };
    const goLive = () => {
        if (!current)
            return;
        if (!live && current.rows.some((row) => row.out)) {
            if (!window.confirm("Na tej kartce sprzedaż jest już odjęta (kolumna „Zeszło razem”). Utworzyć nowy remanent ze stanem z kartki i liczyć go na żywo?"))
                return;
            const next = new Date(`${current.date}T12:00:00`);
            next.setDate(next.getDate() + 1);
            const since = askSince(`${isoDate(next)} 00:00`);
            if (since)
                addFrom(current, current.date, { title: `Remanent — ${current.category} — stan z ${plDay(current.date)}, na żywo`, live: { since } });
            return;
        }
        const since = askSince(live?.since ?? `${current.date} 00:00`);
        if (since)
            patchCurrent({ live: { since } });
    };
    const stopLive = () => {
        if (!current || !window.confirm("Wyłączyć liczenie na żywo? Obecne liczby zostaną wpisane do tabeli."))
            return;
        patchCurrent({ live: undefined, rows: current.rows.map((row) => { const counted = liveOf(row); return counted ? { ...row, out: counted.sold - counted.moves, amazon: counted.amazon, stock: stockOf(row) } : row; }) });
    };
    const showOrders = (sku: string) => { setSkuFilter(sku); setOrdersOpen(true); window.setTimeout(() => document.getElementById("mg-orders")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };
    const total = (key: (typeof numCols)[number]["key"]) => visible.reduce((sum, { row }) => sum + (row[key] ?? 0), 0);
    const liveTotal = (pick: (row: Row) => number) => visible.reduce((sum, { row }) => sum + (row.crossed ? 0 : pick(row)), 0);
    const outside = Object.entries(result?.outside ?? {});
    return <div className="rm">
    <div className="rm-bar">
      <div className="pill-row">{["Wszystkie", ...categories].map((name) => <button key={name} className={category === name ? "selected" : ""} onClick={() => setCategory(name)}>{name}</button>)}</div>
      <div className="rm-list">{shown.map((item) => <button key={item.id} className={item.id === current?.id ? "is-on" : ""} onClick={() => setOpenId(item.id)}><ClipboardList size={13}/><span><b>{item.category}</b> · {plDay(item.date)}{item.live && <i className="mg-dot" title="na żywo z Sellasist"/>}</span></button>)}</div>
      {current && <button className="secondary-button compact-button" onClick={copy}><Copy size={13}/>Nowy remanent (z tego stanu)</button>}
    </div>
    {!current ? <p className="amazon-empty">Brak remanentów.</p> : <section className="workspace-card rm-card">
      <header><h3>{current.title}</h3>{current.description && <p className="tiny-note">{current.description}</p>}</header>
      {current.notes && <ul className="rm-notes">{current.notes.map((note) => <li key={note}>{note}</li>)}</ul>}
      {live ? <div className="mg-livebar">
        <span><i className="mg-dot"/>Na żywo z Sellasist od <b>{plSince(live.since)}</b> <button className="mini-link" onClick={goLive}>zmień</button></span>
        <span className="mg-muted">{sa.state?.lastIngest ? `ostatnia paczka z n8n ${when(sa.state.lastIngest.at)}` : sa.state && !sa.state.connected ? "n8n niepołączony — na dole „Połączenie z n8n”" : "n8n jeszcze nic nie przysłał"}</span>
        <span className="mg-muted">{sa.waiting ? "n8n pobiera zamówienia…" : <NextRefresh every={sa.state?.every ?? 15} last={sa.state?.lastIngest?.at}/>}</span>
        <button className="secondary-button compact-button" onClick={() => void sa.refreshNow()} disabled={sa.waiting || !sa.state?.hookHost} title={sa.state?.hookHost ? "Uruchom n8n teraz" : "Najpierw wklej adres webhooka n8n (na dole)"}><RefreshCw size={13} className={sa.waiting ? "mg-spin" : ""}/>Odśwież teraz</button>
        <button className="mini-link" onClick={stopLive}>wyłącz</button>
      </div> : <button className="secondary-button compact-button mg-golive" onClick={goLive}><Radio size={13}/>Licz na żywo z Sellasist</button>}
      {sa.error && live && <p className="mg-error">{sa.error}</p>}
      {live && sa.state?.connected && (!sa.state.coverage || sa.state.coverage.from > `${live.since}:00`) && <p className="tiny-note">n8n dociągnie zamówienia od {plSince(live.since)} przy najbliższym odświeżeniu.</p>}
      <div className="mg-filters">
        <label className="mg-search"><Search size={13}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="SKU" aria-label="Szukaj SKU"/></label>
        <select value={size} onChange={(event) => setSize(event.target.value)} aria-label="Rozmiar"><option value="">Rozmiar: wszystkie</option>{values("size").map((value) => <option key={value}>{value}</option>)}</select>
        <select value={corners} onChange={(event) => setCorners(event.target.value)} aria-label="Rogi"><option value="">Rogi: wszystkie</option>{values("corners").map((value) => <option key={value}>{value}</option>)}</select>
        <select value={color} onChange={(event) => setColor(event.target.value)} aria-label="Kolor"><option value="">Kolor: wszystkie</option>{values("color").map((value) => <option key={value}>{value}</option>)}</select>
        <select value={show} onChange={(event) => setShow(event.target.value as Show)} aria-label="Pokaż"><option value="all">Pokaż: wszystkie</option><option value="moving">ze sprzedażą / ruchem</option><option value="low">mało na stanie</option><option value="order">do zamówienia</option></select>
        {show === "low" && <label className="mg-low">≤ <input className="mg-num" inputMode="numeric" value={low} onChange={(event) => setLow(Number(event.target.value.replace(/\D/g, "")) || 0)} aria-label="Próg niskiego stanu"/> szt.</label>}
        {visible.length !== current.rows.length && <span className="mg-muted">{visible.length} z {current.rows.length}</span>}
      </div>
      <div className="ot-wrap"><table className="rm-table">
        {live ? <>
          <thead><tr><th>Rozmiar</th><th>Rogi</th><th>Kolor</th><th>SKU</th><th>Remanent (start)</th><th>Zeszło (Sellasist)</th><th>w tym Amazon</th><th>Ruchy ręczne</th><th>Stan</th><th>Na hali</th><th>Zamówienie / dopisek</th><th>Uwagi</th></tr></thead>
          <tbody>{visible.map(({ row, index }) => {
                    const counted = liveOf(row);
                    const stock = stockOf(row) ?? 0;
                    return <tr key={`${row.sku}-${index}`} className={`${row.mark ? `is-${row.mark}` : ""} ${row.crossed ? "is-crossed" : ""}`}>
            <td>{row.size}</td><td>{row.corners}</td><td>{row.color}</td><td><b>{row.sku}</b></td>
            <td><input inputMode="numeric" value={row.start ?? ""} onChange={(event) => patchRow(index, { start: event.target.value === "" ? undefined : Number(event.target.value) || 0 })} aria-label={`${row.sku} remanent`}/></td>
            <td>{counted?.sold ? <button className="mg-link" onClick={() => showOrders(row.sku)} title={`${counted.orders} zamówień — pokaż`}>{counted.sold}</button> : "—"}</td>
            <td>{counted?.amazon || "—"}</td>
            <td>{counted?.moves ? signed(counted.moves) : "—"}</td>
            <td className={`mg-stock ${row.crossed ? "" : stock < 0 ? "is-neg" : stock <= low ? "is-low" : ""}`}>{row.crossed ? "—" : stock}</td>
            <td><input inputMode="numeric" value={row.hall ?? ""} onChange={(event) => patchRow(index, { hall: event.target.value === "" ? undefined : Number(event.target.value) || 0 })} aria-label={`${row.sku} na hali`}/></td>
            <td><input value={row.order ?? ""} onChange={(event) => patchRow(index, { order: event.target.value || undefined })} aria-label={`${row.sku} zamówienie`}/></td>
            <td className="rm-note"><textarea rows={1} value={row.note ?? ""} onChange={(event) => patchRow(index, { note: event.target.value || undefined })} aria-label={`${row.sku} uwagi`}/></td>
          </tr>;
                })}</tbody>
          <tfoot><tr><th colSpan={4}>Razem</th><td>{liveTotal((row) => row.start ?? 0) || "—"}</td><td>{liveTotal((row) => liveOf(row)?.sold ?? 0) || "—"}</td><td>{liveTotal((row) => liveOf(row)?.amazon ?? 0) || "—"}</td><td>{signed(liveTotal((row) => liveOf(row)?.moves ?? 0))}</td><td>{liveTotal((row) => stockOf(row) ?? 0)}</td><td>{liveTotal((row) => row.hall ?? 0) || "—"}</td><td colSpan={2}/></tr></tfoot>
        </> : <>
          <thead><tr><th>Rozmiar</th><th>Rogi</th><th>Kolor</th><th>SKU</th>{numCols.map((col) => <th key={col.key}>{col.label}</th>)}<th>Zamówienie / dopisek</th><th>Uwagi</th></tr></thead>
          <tbody>{visible.map(({ row, index }) => <tr key={`${row.sku}-${index}`} className={`${row.mark ? `is-${row.mark}` : ""} ${row.crossed ? "is-crossed" : ""}`}>
            <td>{row.size}</td><td>{row.corners}</td><td>{row.color}</td><td><b>{row.sku}</b></td>
            {numCols.map((col) => <td key={col.key}><input inputMode="numeric" value={row[col.key] ?? ""} onChange={(event) => patchRow(index, { [col.key]: event.target.value === "" ? undefined : Number(event.target.value) || 0 })} aria-label={`${row.sku} ${col.label}`}/></td>)}
            <td><input value={row.order ?? ""} onChange={(event) => patchRow(index, { order: event.target.value || undefined })} aria-label={`${row.sku} zamówienie`}/></td>
            <td className="rm-note"><textarea rows={1} value={row.note ?? ""} onChange={(event) => patchRow(index, { note: event.target.value || undefined })} aria-label={`${row.sku} uwagi`}/></td>
          </tr>)}</tbody>
          <tfoot><tr><th colSpan={4}>Razem</th>{numCols.map((col) => <td key={col.key}>{total(col.key) || "—"}</td>)}<td colSpan={2}/></tr></tfoot>
        </>}
      </table></div>
      <p className="tiny-note"><span className="rm-dot is-bez-zmian"/> bez zmian — brak sprzedaży od poprzedniego remanentu · <span className="rm-dot is-zamowic"/> zaznaczone do zamówienia{live && " · Stan = remanent − zeszło ± ruchy ręczne; kliknij liczbę w „Zeszło”, żeby zobaczyć zamówienia."}</p>
      {outside.length > 0 && <p className="tiny-note">Poza tym remanentem zeszło: {outside.map(([sku, pieces]) => `${sku} × ${pieces}`).join(", ")}.</p>}
      {result && <>
        <UnmatchedSection items={result.unmatched} rows={infos} setSettings={setSettings}/>
        <div id="mg-orders"><OrdersSection result={result} settings={settings} setSettings={setSettings} sku={skuFilter} clearSku={() => setSkuFilter("")} open={ordersOpen} setOpen={setOrdersOpen}/></div>
        <MovesSection moves={current.moves ?? []} rows={infos} onChange={(moves) => patchCurrent({ moves })}/>
        <StatusSection state={sa.state} result={result} settings={settings} setSettings={setSettings}/>
        <LinksSection settings={settings} setSettings={setSettings}/>
      </>}
      {current.extras?.map((extra) => <div key={extra.title} className="rm-extra"><h4>{extra.title}</h4>{extra.note && <p className="tiny-note">{extra.note}</p>}
        <div className="ot-wrap"><table className="rm-table is-static"><thead><tr>{extra.columns.map((col) => <th key={col}>{col}</th>)}</tr></thead><tbody>{extra.rows.map((row, index) => <tr key={index}>{row.map((cell, at) => <td key={at}>{cell}</td>)}</tr>)}</tbody></table></div></div>)}
      <button className="mini-link danger-link" onClick={() => { if (window.confirm(`Usunąć „${current.title}”?`))
            setList((all) => all.filter((item) => item.id !== current.id)); }}><Trash2 size={12}/>usuń remanent</button>
    </section>}
    <N8nConnection state={sa.state} onState={sa.setState}/>
  </div>;
}
type PriceGroup = {
    name: string;
    rows: {
        size: string;
        values: (number | null)[];
    }[];
};
export type ProducerPrices = {
    id: string;
    producer: string;
    title: string;
    date: string;
    columns: string[];
    groups: PriceGroup[];
    terms?: string[];
    extra?: {
        title: string;
        lines: string[];
    }[];
    note?: string;
};
const priceSeeds: ImportBatch<ProducerPrices>[] = [];
const zl = (value: number | null) => (value === null ? "—" : value.toLocaleString("pl-PL", { minimumFractionDigits: 2 }));
export function ProducerPricesView() {
    const [list, setList, ready] = useStoredState<ProducerPrices[]>("firma:ceny-producentow", []);
    useImports("firma:ceny-producentow", priceSeeds, list, setList, ready);
    return <div className="pp">{list.map((item) => <section key={item.id} className="workspace-card rm-card">
    <header><h3><Factory size={16}/>{item.title}</h3><small>{item.producer} · wpisane {plDay(item.date)}</small></header>
    <div className="pp-groups">{item.groups.map((group) => <div key={group.name} className="ot-wrap"><table className="rm-table is-static">
      <thead><tr><th>{group.name}</th>{item.columns.map((col) => <th key={col}>{col}</th>)}</tr></thead>
      <tbody>{group.rows.map((row) => <tr key={row.size}><td><b>{row.size}</b></td>{row.values.map((value, index) => <td key={index}>{zl(value)}</td>)}</tr>)}</tbody></table></div>)}</div>
    {item.terms && <ul className="rm-notes">{item.terms.map((term) => <li key={term}>{term}</li>)}</ul>}
    {item.extra?.map((block) => <div key={block.title} className="rm-extra"><h4>{block.title}</h4><ul className="rm-notes">{block.lines.map((line) => <li key={line}>{line}</li>)}</ul></div>)}
    <label className="pp-note">Notatka<textarea rows={2} value={item.note ?? ""} onChange={(event) => setList((all) => all.map((entry) => (entry.id === item.id ? { ...entry, note: event.target.value || undefined } : entry)))} placeholder="Np. porównanie z innym producentem, ustalenia"/></label>
  </section>)}{!list.length && <p className="amazon-empty">Brak cenników producentów.</p>}</div>;
}
