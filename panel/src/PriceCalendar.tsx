import { Fragment, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarDays, Check, ChevronLeft, ChevronRight, GanttChart, List, Plus, Trash2, X } from "lucide-react";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
type Kind = "przecena" | "podwyżka";
export type PriceVariant = {
    sku: string;
    oldStd?: number;
    oldSale?: number;
    oldNote?: string;
    newStd?: number;
    newSale?: number;
};
export type PriceChange = {
    id: string;
    sku: string;
    name?: string;
    kind: Kind;
    from: string;
    to?: string;
    oldPrice?: number;
    newPrice?: number;
    note?: string;
    checkAt?: string;
    variants?: PriceVariant[];
};
const kindColor: Record<Kind, string> = { przecena: "#ff7a59", podwyżka: "#5b8def" };
const months = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
const monthNames = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
const day = (date: string) => new Date(`${date}T12:00:00`).getTime() / 86400000;
const addDays = (date: string, days: number) => { const value = new Date(`${date}T12:00:00`); value.setDate(value.getDate() + days); return isoDate(value); };
const pl = (date?: string) => (date ? date.split("-").reverse().join(".") : "—");
const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
const price = (value?: number) => (value === undefined ? "" : `${value.toFixed(2).replace(".", ",")} €`);
function nextChange(change: PriceChange, today: string): {
    date: string;
    what: string;
} | null {
    if (!change.from)
        return null;
    if (change.from > today)
        return { date: change.from, what: change.kind === "przecena" ? "start przeceny" : "start podwyżki" };
    if (change.to && change.to >= today)
        return { date: change.to, what: change.kind === "przecena" ? "koniec przeceny" : "koniec podwyżki" };
    if (change.checkAt && change.checkAt >= today)
        return { date: change.checkAt, what: "sprawdzić efekt" };
    return null;
}
const active = (change: PriceChange, date: string) => !!change.from && change.from <= date && (!change.to || change.to >= date);
const priceImports: ImportBatch<PriceChange>[] = [];
const eur = (value?: number) => (value === undefined ? "–" : value.toFixed(2).replace(".", ","));
const variantLabel = (parent: string, sku: string) => { const rest = sku.startsWith(parent) ? sku.slice(parent.length) : ""; return !rest ? "1 szt." : /^\d+$/.test(rest) ? `${rest} szt.` : rest; };
const variantsWord = (count: number) => `${count} ${count === 1 ? "wariant" : count < 5 ? "warianty" : "wariantów"}`;
export function PriceCalendar({ marketKey, seed }: {
    marketKey: string;
    seed: boolean;
}) {
    const key = `${marketKey}:zmiany-cen`;
    const [changes, setChanges, ready] = useStoredState<PriceChange[]>(key, []);
    useImports(key, seed ? priceImports : [], changes, setChanges, ready);
    const [view, setView] = useState<"os" | "miesiac" | "rok" | "lista">("miesiac");
    const [scale, setScale] = useState<"miesiac" | "rok">("miesiac");
    const today = isoDate();
    const [cursor, setCursor] = useState(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 }));
    const [editing, setEditingRaw] = useState<Partial<PriceChange> | null>(null);
    const [variantDraft, setVariantDraft] = useState<PriceVariant[]>([]);
    const setEditing = (next: Partial<PriceChange> | null) => { setEditingRaw(next); setVariantDraft(next?.variants ?? []); };
    const [openRows, setOpenRows] = useState<string[]>([]);
    const [kindFilter, setKindFilter] = useState<Kind | "wszystkie">("wszystkie");
    const shown = changes.filter((change) => kindFilter === "wszystkie" || change.kind === kindFilter);
    const skus = useMemo(() => [...new Set(shown.map((change) => change.sku))].sort((a, b) => a.localeCompare(b, "pl", { numeric: true })), [shown]);
    const shift = (step: number) => setCursor((current) => {
        if (view === "rok" || (view === "os" && scale === "rok"))
            return { ...current, year: current.year + step };
        const date = new Date(current.year, current.month + step, 1);
        return { year: date.getFullYear(), month: date.getMonth() };
    });
    const yearMode = view === "rok" || (view === "os" && scale === "rok");
    const title = yearMode ? String(cursor.year) : `${monthNames[cursor.month]} ${cursor.year}`;
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const text = (name: string) => String(form.get(name) ?? "").trim();
        const number = (name: string) => { const value = text(name).replace(",", "."); return value ? Number(value) : undefined; };
        if (!text("sku"))
            return;
        const change: PriceChange = { id: editing?.id ?? newId(), sku: text("sku"), name: text("name") || undefined, kind: text("kind") as Kind, from: text("from"), to: text("to") || undefined, oldPrice: number("oldPrice"), newPrice: number("newPrice"), note: text("note") || undefined, checkAt: text("checkAt") || undefined,
            variants: variantDraft.filter((one) => one.sku.trim()).length ? variantDraft.filter((one) => one.sku.trim()) : undefined };
        if (change.to && change.from && change.to < change.from) {
            window.alert("Data końca jest przed startem.");
            return;
        }
        setChanges((list) => (list.some((item) => item.id === change.id) ? list.map((item) => (item.id === change.id ? change : item)) : [...list, change]));
        setEditing(null);
    };
    const listed = [...shown].map((change) => ({ change, next: nextChange(change, today) }))
        .sort((a, b) => (a.next ? day(a.next.date) : Infinity) - (b.next ? day(b.next.date) : Infinity) || (a.change.from ? 0 : -1) - (b.change.from ? 0 : -1) || a.change.sku.localeCompare(b.change.sku));
    const bar = (change: PriceChange) => ({ "--pc": kindColor[change.kind] } as React.CSSProperties);
    const label = (change: PriceChange) => `${change.sku}${change.name ? ` · ${change.name}` : ""} — ${change.kind}${change.newPrice !== undefined ? ` ${price(change.oldPrice)} → ${price(change.newPrice)}` : ""} · ${pl(change.from)}${change.to ? ` – ${pl(change.to)}` : " – bez końca"}`;
    return <section className="pc">
    <div className="pc-toolbar">
      <div className="view-switch">
        <button className={view === "os" ? "selected" : ""} onClick={() => setView("os")}><GanttChart size={13}/>Oś czasu</button>
        <button className={view === "miesiac" ? "selected" : ""} onClick={() => setView("miesiac")}><CalendarDays size={13}/>Miesiąc</button>
        <button className={view === "rok" ? "selected" : ""} onClick={() => setView("rok")}><CalendarDays size={13}/>Rok</button>
        <button className={view === "lista" ? "selected" : ""} onClick={() => setView("lista")}><List size={13}/>Lista</button>
      </div>
      {view !== "lista" && <div className="pc-nav"><button className="icon-button" onClick={() => shift(-1)} aria-label="Wstecz"><ChevronLeft size={15}/></button><strong>{title}</strong><button className="icon-button" onClick={() => shift(1)} aria-label="Dalej"><ChevronRight size={15}/></button>
        <button className="mini-link" onClick={() => setCursor({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 })}>dziś</button>
        {view === "os" && <span className="pc-scale"><button className={scale === "miesiac" ? "is-on" : ""} onClick={() => setScale("miesiac")}>miesiąc</button><button className={scale === "rok" ? "is-on" : ""} onClick={() => setScale("rok")}>rok</button></span>}</div>}
      <div className="pc-legend">{(["wszystkie", "przecena", "podwyżka"] as const).map((kind) => <button key={kind} className={kindFilter === kind ? "is-on" : ""} onClick={() => setKindFilter(kind)}>{kind !== "wszystkie" && <i style={{ background: kindColor[kind] }}/>}{kind === "przecena" ? "przeceny" : kind === "podwyżka" ? "podwyżki" : "wszystkie"}</button>)}</div>
      <button className="primary-button" onClick={() => setEditing({ kind: "przecena", from: today })}><Plus size={14}/>Zmiana ceny</button>
    </div>

    {view === "os" && <Timeline changes={shown} skus={skus} cursor={cursor} yearMode={scale === "rok"} today={today} onOpen={setEditing} bar={bar} label={label} onMove={(id, from, to) => setChanges((list) => list.map((item) => (item.id === id ? { ...item, from, to } : item)))}/>}
    {view === "miesiac" && <MonthGrid changes={shown} cursor={cursor} today={today} onOpen={setEditing} onAdd={(date) => setEditing({ kind: "przecena", from: date })} bar={bar} label={label}/>}
    {view === "rok" && <YearGrid changes={shown} year={cursor.year} today={today} onPick={(month) => { setCursor({ year: cursor.year, month }); setView("miesiac"); }}/>}
    {view === "lista" && <div className="workspace-card"><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Produkt</th><th>Zmiana</th><th>Od</th><th>Do</th><th>Cena</th><th>Najbliższa zmiana</th><th>Za ile dni</th><th /></tr></thead>
      <tbody>{listed.map(({ change, next }) => {
                const left = next ? Math.round(day(next.date) - day(today)) : null;
                return <Fragment key={change.id}><tr onClick={() => setEditing(change)} className="pc-row">
        <td>{change.variants?.length ? <button className="pc-expand" onClick={(event) => { event.stopPropagation(); setOpenRows((list) => (list.includes(change.id) ? list.filter((one) => one !== change.id) : [...list, change.id])); }} aria-label="Warianty"><ChevronRight size={13} className={openRows.includes(change.id) ? "is-open" : ""}/></button> : null}<strong>{change.sku}</strong>{change.name && <small className="cell-note">{change.name}</small>}</td>
        <td><span className="pc-kind" style={bar(change)}>{change.kind === "przecena" ? <ArrowDownRight size={12}/> : <ArrowUpRight size={12}/>}{change.kind}</span>{active(change, today) && <small className="cell-note">trwa teraz</small>}</td>
        <td>{change.from ? pl(change.from) : <em className="pc-missing">do uzupełnienia</em>}</td><td>{change.to ? pl(change.to) : change.from ? "bez końca" : "—"}</td>
        <td>{change.variants?.length ? variantsWord(change.variants.length) : change.newPrice !== undefined ? `${price(change.oldPrice)} → ${price(change.newPrice)}` : "—"}</td>
        <td>{next ? `${next.what} · ${pl(next.date)}` : change.from ? "zakończona" : "—"}</td>
        <td><b className={left !== null && left <= 3 ? "pc-soon" : ""}>{left === null ? "—" : left === 0 ? "dziś" : `${left} dni`}</b></td>
        <td><button className="icon-button" onClick={(event) => { event.stopPropagation(); if (window.confirm(`Usunąć zmianę ${change.sku}?`))
                    setChanges((list) => list.filter((item) => item.id !== change.id)); }} aria-label="Usuń"><Trash2 size={13}/></button></td>
      </tr>{openRows.includes(change.id) && change.variants?.length ? <tr className="pc-variants"><td colSpan={8}><table><thead><tr><th>SKU</th><th>Stara standard / sale (€)</th><th>NOWA standard / sale (€)</th><th>Zmiana sale</th></tr></thead>
        <tbody>{change.variants.map((one) => {
                            const was = one.oldSale ?? one.oldStd;
                            const now = one.newSale ?? one.newStd;
                            const diff = was && now !== undefined ? ((now - was) / was) * 100 : undefined;
                            return <tr key={one.sku}><td><b>{one.sku}</b><small>{variantLabel(change.sku, one.sku)}</small></td><td>{eur(one.oldStd)} / {eur(one.oldSale)}{one.oldNote && <small>({one.oldNote})</small>}</td><td><b>{eur(one.newStd)} / {eur(one.newSale)}</b></td>
            <td className={diff === undefined ? "" : diff < 0 ? "pc-down" : "pc-up"}>{diff === undefined ? "—" : `${diff > 0 ? "+" : ""}${diff.toFixed(0)}%`}</td></tr>;
                        })}</tbody></table></td></tr> : null}</Fragment>;
            })}</tbody></table>{!listed.length && <p className="amazon-empty">Brak zmian cen. Dodaj pierwszą przyciskiem „Zmiana ceny”.</p>}</div></div>}

    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{editing.id ? "Zmiana ceny" : "Nowa zmiana ceny"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <div className="form-row"><label>SKU<input name="sku" autoFocus defaultValue={editing.sku} list="pc-skus" required/><datalist id="pc-skus">{skus.map((sku) => <option key={sku} value={sku}/>)}</datalist></label><label>Nazwa (opcjonalnie)<input name="name" defaultValue={editing.name}/></label></div>
      <label>Rodzaj<select name="kind" defaultValue={editing.kind}><option value="przecena">Przecena</option><option value="podwyżka">Podwyżka</option></select></label>
      <div className="form-row"><label>Od<input name="from" type="date" defaultValue={editing.from}/></label><label>Do (puste = bez końca)<input name="to" type="date" defaultValue={editing.to}/></label></div>
      <div className="form-row"><label>Cena przed (€)<input name="oldPrice" inputMode="decimal" defaultValue={editing.oldPrice}/></label><label>Cena po (€)<input name="newPrice" inputMode="decimal" defaultValue={editing.newPrice}/></label></div>
      <label>Sprawdzić efekt (opcjonalnie)<input name="checkAt" type="date" defaultValue={editing.checkAt}/></label>
      <div className="pc-variant-edit"><span>Warianty (ceny w €)</span>
        {variantDraft.length > 0 && <div className="pc-variant-head"><small>SKU</small><small>Stara standard</small><small>Stara sale</small><small>NOWA standard</small><small>NOWA sale</small><i /></div>}
        {variantDraft.map((one, index) => {
                const set = (patch: Partial<PriceVariant>) => setVariantDraft((list) => list.map((item, at) => (at === index ? { ...item, ...patch } : item)));
                const n = (value: string) => { const clean = value.trim().replace(",", "."); return clean ? Number(clean) : undefined; };
                return <div key={index}><input value={one.sku} placeholder="SKU" onChange={(event) => set({ sku: event.target.value })}/>
            <input defaultValue={one.oldStd} placeholder="—" title="Stara standard price" inputMode="decimal" onChange={(event) => set({ oldStd: n(event.target.value) })}/><input defaultValue={one.oldSale} placeholder="—" title="Stara sale price" inputMode="decimal" onChange={(event) => set({ oldSale: n(event.target.value) })}/>
            <input defaultValue={one.newStd} placeholder="—" title="NOWA standard price" inputMode="decimal" onChange={(event) => set({ newStd: n(event.target.value) })}/><input defaultValue={one.newSale} placeholder="—" title="NOWA sale price" inputMode="decimal" onChange={(event) => set({ newSale: n(event.target.value) })}/>
            <button type="button" className="icon-button" onClick={() => setVariantDraft((list) => list.filter((_, at) => at !== index))} aria-label="Usuń wariant"><Trash2 size={13}/></button></div>;
            })}
        <button type="button" className="mini-link" onClick={() => setVariantDraft((list) => [...list, { sku: "" }])}><Plus size={12}/>dodaj wariant</button></div>
      <label>Notatka<textarea name="note" rows={2} defaultValue={editing.note} placeholder="Np. Prime Day, wyprzedaż końcówki"/></label>
      <div className="form-actions">{editing.id && <button type="button" className="secondary-button danger" onClick={() => { if (window.confirm("Usunąć tę zmianę ceny?")) {
            setChanges((list) => list.filter((item) => item.id !== editing.id));
            setEditing(null);
        } }}><Trash2 size={14}/>Usuń</button>}<button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
type ViewProps = {
    changes: PriceChange[];
    today: string;
    onOpen: (change: PriceChange) => void;
    bar: (change: PriceChange) => React.CSSProperties;
    label: (change: PriceChange) => string;
};
type Drag = {
    id: string;
    mode: "move" | "start" | "end";
    x: number;
    width: number;
    days: number;
    moved: boolean;
};
function Timeline({ changes, skus, cursor, yearMode, onMove, ...props }: ViewProps & {
    skus: string[];
    cursor: {
        year: number;
        month: number;
    };
    yearMode: boolean;
    onMove: (id: string, from: string, to?: string) => void;
}) {
    const start = yearMode ? `${cursor.year}-01-01` : `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}-01`;
    const length = yearMode ? (cursor.year % 4 === 0 ? 366 : 365) : daysInMonth(cursor.year, cursor.month);
    const end = addDays(start, length - 1);
    const drag = useRef<Drag | null>(null);
    const [preview, setPreview] = useState<{
        id: string;
        from: string;
        to?: string;
    } | null>(null);
    const shifted = (change: PriceChange, mode: Drag["mode"], days: number) => {
        if (mode === "move")
            return { from: addDays(change.from, days), to: change.to ? addDays(change.to, days) : undefined };
        if (mode === "start") {
            const from = addDays(change.from, days);
            return { from: change.to && from > change.to ? change.to : from, to: change.to };
        }
        const base = change.to ?? end;
        const to = addDays(base, days);
        return { from: change.from, to: to < change.from ? change.from : to };
    };
    const begin = (event: ReactPointerEvent<HTMLElement>, change: PriceChange, mode: Drag["mode"]) => {
        if (event.button !== 0)
            return;
        event.stopPropagation();
        const track = (event.currentTarget.closest(".pc-tl-track") as HTMLElement | null)?.getBoundingClientRect();
        drag.current = { id: change.id, mode, x: event.clientX, width: track?.width ?? 1, days: 0, moved: false };
        (event.currentTarget.closest(".pc-bar") as HTMLElement | null)?.setPointerCapture(event.pointerId);
    };
    const move = (event: ReactPointerEvent<HTMLElement>, change: PriceChange) => {
        const state = drag.current;
        if (!state || state.id !== change.id)
            return;
        const days = Math.round(((event.clientX - state.x) / state.width) * length);
        if (Math.abs(event.clientX - state.x) > 4)
            state.moved = true;
        if (days !== state.days) {
            state.days = days;
            setPreview({ id: change.id, ...shifted(change, state.mode, days) });
        }
    };
    const finish = (change: PriceChange) => {
        const state = drag.current;
        drag.current = null;
        if (!state)
            return;
        if (!state.moved) {
            setPreview(null);
            props.onOpen(change);
            return;
        }
        const next = shifted(change, state.mode, state.days);
        setPreview(null);
        if (state.days)
            onMove(change.id, next.from, next.to);
    };
    const pos = (date: string) => ((day(date) - day(start)) / length) * 100;
    const ticks = yearMode ? months.map((name, index) => ({ name, left: pos(`${cursor.year}-${String(index + 1).padStart(2, "0")}-01`) })) : Array.from({ length }, (_, index) => ({ name: String(index + 1), left: (index / length) * 100 }));
    const todayLeft = props.today >= start && props.today <= end ? pos(props.today) + (yearMode ? 0 : 50 / length) : null;
    const undated = changes.filter((change) => !change.from);
    return <div className="workspace-card pc-timeline">
    <div className="pc-tl-head"><span className="pc-tl-label">Produkt</span><div className="pc-tl-scale">{ticks.map((tick) => <span key={tick.name + tick.left} style={{ left: `${tick.left}%`, width: yearMode ? undefined : `${100 / length}%` }} className={!yearMode && [0, 6].includes(new Date(`${start.slice(0, 8)}${tick.name.padStart(2, "0")}T12:00:00`).getDay()) ? "is-weekend" : ""}>{tick.name}</span>)}</div></div>
    {skus.map((sku) => {
            const rows = changes.filter((change) => change.sku === sku && change.from);
            return <div key={sku} className="pc-tl-row">
      <span className="pc-tl-label" title={sku}>{sku}</span>
      <div className="pc-tl-track">
        {todayLeft !== null && <i className="pc-today" style={{ left: `${todayLeft}%` }}/>}
        {rows.filter((change) => change.from <= end && (!change.to || change.to >= start)).map((change) => {
                    const live = preview?.id === change.id ? { ...change, ...preview } : change;
                    const from = live.from < start ? start : live.from;
                    const to = !live.to || live.to > end ? end : live.to;
                    return <div key={change.id} role="button" tabIndex={0} className={`pc-bar ${live.from < start ? "cut-left" : ""} ${!live.to || live.to > end ? "cut-right" : ""} ${preview?.id === change.id ? "is-dragging" : ""}`} style={{ ...props.bar(change), left: `${pos(from)}%`, width: `${Math.max(pos(addDays(to, 1)) - pos(from), 0.8)}%` }} title={`${props.label(live)} — przeciągnij, żeby przesunąć; krawędzie zmieniają start i koniec; kliknij, żeby edytować`} onPointerDown={(event) => begin(event, change, "move")} onPointerMove={(event) => move(event, change)} onPointerUp={() => finish(change)} onPointerCancel={() => { drag.current = null; setPreview(null); }} onKeyDown={(event) => { if (event.key === "Enter")
                        props.onOpen(change); }}>
            {live.from >= start && <i className="pc-handle is-start" onPointerDown={(event) => begin(event, change, "start")}/>}
            <span>{change.kind === "przecena" ? "↓" : "↑"} {change.newPrice !== undefined ? price(change.newPrice) : change.kind}{preview?.id === change.id ? ` · ${live.from.slice(8, 10)}.${live.from.slice(5, 7)}–${live.to ? `${live.to.slice(8, 10)}.${live.to.slice(5, 7)}` : "…"}` : ""}</span>
            {(!live.to || live.to <= end) && <i className="pc-handle is-end" onPointerDown={(event) => begin(event, change, "end")}/>}</div>;
                })}
        {!rows.length && <span className="pc-tl-empty">brak dat — kliknij, żeby uzupełnić</span>}
      </div>
    </div>;
        })}
    {!skus.length && <p className="amazon-empty">Brak zmian cen.</p>}
    {undated.length > 0 && <p className="pc-undated">Bez dat: {undated.map((change) => <button key={change.id} className="mini-link" onClick={() => props.onOpen(change)}>{change.sku}</button>)} — uzupełnij start i koniec.</p>}
  </div>;
}
function MonthGrid({ changes, cursor, onAdd, ...props }: ViewProps & {
    cursor: {
        year: number;
        month: number;
    };
    onAdd: (date: string) => void;
}) {
    const first = new Date(cursor.year, cursor.month, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = addDays(isoDate(first), -offset);
    const days = Array.from({ length: 42 }, (_, index) => addDays(start, index));
    return <div className="workspace-card pc-month">
    {["pon", "wt", "śr", "czw", "pt", "sob", "nd"].map((name) => <span key={name} className="pc-weekday">{name}</span>)}
    {days.map((date) => {
            const list = changes.filter((change) => change.from === date || change.to === date || change.checkAt === date);
            return <div key={date} className={`pc-day ${Number(date.slice(5, 7)) - 1 !== cursor.month ? "is-out" : ""} ${date === props.today ? "is-today" : ""}`} onClick={() => onAdd(date)}>
        <b>{Number(date.slice(8))}</b>
        {list.slice(0, 6).map((change) => <button key={change.id} className={`pc-chip ${change.from === date ? "is-start" : ""} ${change.to === date ? "is-end" : ""}`} style={props.bar(change)} title={props.label(change)} onClick={(event) => { event.stopPropagation(); props.onOpen(change); }}>
          {change.from === date ? "▶ " : change.to === date ? "■ " : "🔍 "}{change.sku}{change.from === date ? ` ${change.kind}` : change.to === date ? " koniec" : " sprawdzić"}{change.variants?.length ? ` (${change.variants.length})` : ""}</button>)}
        {list.length > 6 && <small>+{list.length - 6}</small>}
      </div>;
        })}
    <p className="pc-hint">▶ start zmiany · ■ koniec · 🔍 sprawdzić efekt. Kliknij dzień, żeby dodać zmianę od tej daty.</p>
  </div>;
}
function YearGrid({ changes, year, today, onPick }: {
    changes: PriceChange[];
    year: number;
    today: string;
    onPick: (month: number) => void;
}) {
    return <div className="pc-year">{monthNames.map((name, month) => {
            const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
            const count = daysInMonth(year, month);
            const starts = changes.filter((change) => change.from.startsWith(prefix));
            const ends = changes.filter((change) => change.to?.startsWith(prefix));
            return <button key={name} className="workspace-card pc-year-month" onClick={() => onPick(month)}>
      <strong>{name}</strong>
      <div className="pc-mini">{Array.from({ length: count }, (_, index) => {
                    const date = `${prefix}-${String(index + 1).padStart(2, "0")}`;
                    const on = changes.filter((change) => active(change, date));
                    const kinds = [...new Set(on.map((change) => change.kind))];
                    return <i key={date} className={date === today ? "is-today" : ""} title={on.length ? `${date}: ${on.map((change) => change.sku).join(", ")}` : date} style={{ background: kinds.length === 2 ? `linear-gradient(135deg, ${kindColor.przecena} 50%, ${kindColor["podwyżka"]} 50%)` : kinds[0] ? kindColor[kinds[0]] : undefined }}/>;
                })}</div>
      <small>{starts.length ? `▶ ${starts.map((change) => change.sku).join(", ")}` : "brak startów"}{ends.length ? ` · ■ ${ends.map((change) => change.sku).join(", ")}` : ""}</small>
    </button>;
        })}</div>;
}
