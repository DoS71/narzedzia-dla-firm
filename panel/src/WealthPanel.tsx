import { useContext, useEffect, useState, type FormEvent } from "react";
import { ArrowRightLeft, Banknote, Briefcase, CalendarClock, Check, Landmark, Pencil, PiggyBank, Plus, Trash2, X, type LucideIcon } from "lucide-react";
import { DataScopeContext, isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch, type ImportChange } from "./imports";
import { accountOf, defaultAccount, demoLabel, isAfterBase, wealthPools, type BudgetRow, type SourceKind, type WealthSettings, type WealthSource } from "./wealth";
type WealthChange = {
    id: string;
    date: string;
    sourceId: string;
    name: string;
    before: number;
    after: number;
    transfer?: {
        from: string;
        to: string;
        amount: number;
        note?: string;
    };
};
type WorkDay = {
    date: string;
    hours: number;
};
type Refund = {
    month: string;
    amount: number;
};
const kinds: Record<SourceKind, {
    label: string;
    icon: LucideIcon;
    color: string;
}> = {
    bank: { label: "Konto w banku", icon: Landmark, color: "#719bf7" },
    gotowka: { label: "Gotówka", icon: Banknote, color: "#66d39a" },
    inne: { label: "Inne", icon: PiggyBank, color: "#e58fd1" },
};
const palette = ["#719bf7", "#66d39a", "#f2c94c", "#e58fd1", "#5ec8d8", "#f59e3b"];
const money = (value: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 2 }).format(value);
const monthNames = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
const shiftMonth = (month: string, delta: number) => { const [year, number] = month.split("-").map(Number); const date = new Date(year, number - 1 + delta, 1); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`; };
const monthName = (month: string) => `${monthNames[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
const shortDate = (date: string) => date.slice(5).split("-").reverse().join(".");
const parseAmount = (value: FormDataEntryValue | null) => Number(String(value ?? "").replace(/\s/g, "").replace(",", "."));
const sourceImports: ImportBatch<WealthSource>[] = [];
export function WealthPanel() {
    const demo = useContext(DataScopeContext) === "demo";
    const [sources, setSources, sourcesReady] = useStoredState<WealthSource[]>("majatek:zrodla", []);
    const [changes, setChanges] = useStoredState<WealthChange[]>("majatek:historia", []);
    const [days] = useStoredState<WorkDay[]>("firma:days", []);
    const [refunds] = useStoredState<Refund[]>("firma:refunds", []);
    const [settings] = useStoredState<{
        rate: number;
    }>("firma:settings", { rate: 25 });
    const [budget] = useStoredState<BudgetRow[]>("budget:2026-09-import-2", []);
    const [settings_, setSettings] = useStoredState<WealthSettings>("majatek:ustawienia", { pools: {} });
    const fallback = defaultAccount(sources);
    const moves = (source: WealthSource) => budget.filter((row) => row.amount && accountOf(row, settings_, fallback) === source.id && isAfterBase(row, source));
    const signed = (row: BudgetRow) => (row.direction === "wydatek" ? -1 : 1) * (row.amount ?? 0);
    const balance = (source: WealthSource) => Math.round((source.amount + moves(source).reduce((sum, row) => sum + signed(row), 0)) * 100) / 100;
    const logImported = ({ added, changed }: ImportChange<WealthSource>) => setChanges((current) => [...current,
        ...added.map((source) => ({ id: newId(), date: source.updated, sourceId: source.id, name: `${source.name} — stan początkowy`, before: 0, after: source.amount })),
        ...changed.filter(({ before, after }) => before.amount !== after.amount).map(({ before, after }) => ({ id: newId(), date: isoDate(), sourceId: after.id, name: `${after.name} — ${after.fix ?? "korekta stanu"}`, before: balance(before), after: balance(after) }))]);
    useImports("majatek", sourceImports, sources, setSources, sourcesReady, logImported);
    const [editing, setEditing] = useState<WealthSource | "new" | null>(null);
    const [moving, setMoving] = useState(false);
    const [bulk, setBulk] = useState(false);
    const applyStates = (values: Record<string, number>, label: string, extra: WealthSource[] = []) => {
        const setAt = new Date().toISOString();
        const log: WealthChange[] = [];
        const today = isoDate();
        const next = sources.map((source) => {
            const value = values[source.id];
            if (value === undefined)
                return source;
            const was = balance(source);
            const rounded = Math.round(value * 100) / 100;
            if (rounded === was)
                return source;
            log.push({ id: newId(), date: today, sourceId: source.id, name: `${source.name} — ${label}`, before: was, after: rounded });
            return { ...source, amount: rounded, updated: today, setAt };
        });
        extra.forEach((source) => log.push({ id: newId(), date: today, sourceId: source.id, name: `${source.name} — ${label}`, before: 0, after: source.amount }));
        setSources(() => [...next, ...extra]);
        if (log.length)
            setChanges((current) => [...current, ...log]);
    };
    const saveBulk = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const values: Record<string, number> = {};
        sources.forEach((source) => { const raw = String(form.get(source.id) ?? "").trim(); const value = parseAmount(raw); if (raw && Number.isFinite(value))
            values[source.id] = value; });
        applyStates(values, "nowy stan ręcznie");
        setBulk(false);
    };
    const [maltaOutside, setMaltaOutside, maltaOutsideReady] = useStoredState<boolean>("majatek:malta-poza-budzetem", false);
    useEffect(() => {
        if (demo || !sourcesReady || !maltaOutsideReady || maltaOutside || !sources.length)
            return;
        setSources((current) => current.map((source) => (source.id === "majatek-gotowka-malta" || (source.kind === "gotowka" && /malt/i.test(`${source.name} ${source.note ?? ""}`)) ? { ...source, outside: true } : source)));
        setMaltaOutside(true);
    }, [demo, sourcesReady, maltaOutsideReady, maltaOutside, sources.length, setSources, setMaltaOutside]);
    const [moveError, setMoveError] = useState("");
    const today = isoDate();
    const counted = sources.filter((source) => !source.outside);
    const outside = sources.filter((source) => source.outside);
    const total = counted.reduce((sum, source) => sum + balance(source), 0);
    const outsideTotal = outside.reduce((sum, source) => sum + balance(source), 0);
    const rate = settings.rate || 25;
    const received = (month: string) => budget.some((row) => row.pool === "praca" && row.date.startsWith(shiftMonth(month, 1)) && row.amount);
    const upcoming = [shiftMonth(today.slice(0, 7), -1), today.slice(0, 7)].map((month) => {
        const hours = days.filter((day) => day.date.startsWith(month)).reduce((sum, day) => sum + day.hours, 0);
        const refund = refunds.filter((item) => item.month === month).reduce((sum, item) => sum + item.amount, 0);
        return { month, hours, refund, amount: hours * rate + refund, date: `${shiftMonth(month, 1)}-10`, running: month === today.slice(0, 7) };
    }).filter((item) => item.amount > 0 && !received(item.month));
    const incoming = upcoming.reduce((sum, item) => sum + item.amount, 0);
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const name = String(form.get("name") ?? "").trim();
        const amount = parseAmount(form.get("amount"));
        if (!name || !Number.isFinite(amount))
            return;
        const previous = editing && editing !== "new" ? editing : null;
        const was = previous ? balance(previous) : 0;
        const rounded = Math.round(amount * 100) / 100;
        const rebase = !previous || rounded !== was;
        const source: WealthSource = { ...(previous ?? {}), id: previous?.id ?? newId(), name, kind: (form.get("kind") as SourceKind) || "bank", note: String(form.get("note") ?? "").trim() || undefined, outside: form.get("outside") ? true : undefined, amount: rebase ? rounded : previous!.amount, updated: rebase ? today : previous!.updated, setAt: rebase ? new Date().toISOString() : previous!.setAt };
        setSources((current) => (previous ? current.map((item) => (item.id === source.id ? source : item)) : [...current, source]));
        if (rebase)
            setChanges((current) => [...current, { id: newId(), date: today, sourceId: source.id, name: previous ? `${name} — nowy stan ręcznie` : name, before: was, after: rounded }]);
        setEditing(null);
    };
    const remove = (source: WealthSource) => {
        if (!window.confirm(`Usunąć źródło „${source.name}” (${money(source.amount)})?`))
            return;
        setSources((current) => current.filter((item) => item.id !== source.id));
        setChanges((current) => [...current, { id: newId(), date: today, sourceId: source.id, name: `${source.name} (usunięte)`, before: balance(source), after: 0 }]);
    };
    const transfer = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const from = sources.find((item) => item.id === form.get("from"));
        const to = sources.find((item) => item.id === form.get("to"));
        const amount = Math.round(parseAmount(form.get("amount")) * 100) / 100;
        const note = String(form.get("note") ?? "").trim() || undefined;
        if (!from || !to || from.id === to.id) {
            setMoveError("Wybierz dwa różne konta.");
            return;
        }
        if (!Number.isFinite(amount) || amount <= 0) {
            setMoveError("Wpisz kwotę większą od zera.");
            return;
        }
        const fromNow = balance(from), toNow = balance(to);
        if (amount > fromNow && !window.confirm(`Na „${from.name}” jest ${money(fromNow)} — po przelewie stan będzie ujemny. Zapisać mimo to?`))
            return;
        const round = (value: number) => Math.round(value * 100) / 100;
        const setAt = new Date().toISOString();
        setSources((current) => current.map((item) => (item.id === from.id ? { ...item, amount: round(fromNow - amount), updated: today, setAt } : item.id === to.id ? { ...item, amount: round(toNow + amount), updated: today, setAt } : item)));
        setChanges((current) => [...current, { id: newId(), date: today, sourceId: from.id, name: `${from.name} → ${to.name}`, before: fromNow, after: round(fromNow - amount), transfer: { from: from.name, to: to.name, amount, note } }]);
        setMoving(false);
        setMoveError("");
    };
    type HistoryRow = {
        key: string;
        date: string;
        order: number;
        change?: WealthChange;
        row?: BudgetRow;
        source?: WealthSource;
    };
    const history: HistoryRow[] = [
        ...changes.map((change, index) => ({ key: change.id, date: change.date, order: index, change })),
        ...sources.flatMap((source) => moves(source).map((row) => ({ key: `${source.id}-${row.id}`, date: row.date, order: row.addedAt ? 1e6 : -1, row, source }))),
    ].sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order).slice(0, 15);
    const setPoolAccount = (pool: string, account: string) => setSettings((current) => ({ ...current, pools: { ...current.pools, [pool]: account } }));
    const current = editing && editing !== "new" ? editing : null;
    const sourceRow = (source: WealthSource) => {
        const index = sources.indexOf(source);
        const Icon = kinds[source.kind].icon;
        return <div key={source.id} className={`wealth-source ${source.outside ? "is-outside" : ""}`}>
          <span className="wealth-icon" style={{ "--tag": palette[index % palette.length] } as React.CSSProperties}><Icon size={17}/></span>
          <div><strong>{source.name}</strong><small>{kinds[source.kind].label}{source.note ? ` · ${source.note}` : ""} · stan {money(source.amount)} z {shortDate(source.updated)}{(() => { const list = moves(source); const sum = list.reduce((total, row) => total + signed(row), 0); return list.length ? ` · Budżet ${sum < 0 ? "−" : "+"}${money(Math.abs(sum))} (${list.length} poz.)` : ""; })()}</small></div>
          <b>{money(balance(source))}</b><small className="wealth-share">{source.outside ? "—" : `${total > 0 ? Math.round((balance(source) / total) * 100) : 0}%`}</small>
          <span className="row-actions"><button className="icon-button" onClick={() => setEditing(source)} aria-label={`Zmień stan: ${source.name}`}><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(source)} aria-label={`Usuń ${source.name}`}><Trash2 size={14}/></button></span>
  </div>;
    };
    return <section className="wealth">
    <div className="workspace-card wealth-hero">
      <div><span>Cały majątek</span><strong>{money(total)}</strong><small>{counted.length} {counted.length === 1 ? "źródło" : "źródła"} · zmienia się razem z Budżetem{outsideTotal ? ` · bez ${money(outsideTotal)} poza budżetem` : ""}</small></div>
      {incoming > 0 && <div className="wealth-after"><span>Po nadchodzących wpływach</span><strong>{money(total + incoming)}</strong><small>+{money(incoming)} z {demo ? "pracy" : "Firma"}</small></div>}
      {total > 0 && <i className="wealth-bar">{sources.map((source, index) => ({ source, index, value: balance(source) })).filter((item) => item.value > 0 && !item.source.outside).map(({ source, index, value }) => <b key={source.id} title={`${source.name}: ${money(value)}`} style={{ width: `${(value / total) * 100}%`, background: palette[index % palette.length] }}/>)}</i>}
    </div>

    <div className="wealth-grid">
      <div className="workspace-card wealth-sources">
        <div className="workspace-toolbar"><h3>Źródła</h3><span className="wealth-actions"><button className="secondary-button compact-button" disabled={sources.length < 2} onClick={() => { setMoveError(""); setMoving(true); }}><ArrowRightLeft size={14}/>Przelej</button><button className="secondary-button compact-button" disabled={!sources.length} onClick={() => setBulk(true)}><Pencil size={14}/>Wpisz nowe stany</button><button className="primary-button compact-button" onClick={() => setEditing("new")}><Plus size={14}/>Dodaj źródło</button></span></div>
        {counted.map((source) => sourceRow(source))}
        {outside.length > 0 && <><h4 className="wealth-outside-head">Poza budżetem <small>{money(outsideTotal)} · odłożone na cel, nie liczy się do majątku</small></h4>{outside.map((source) => sourceRow(source))}</>}
        {sources.length === 0 && <p className="tiny-note wealth-empty">Dodaj pierwsze konto albo gotówkę.</p>}
      </div>

      <div className="wealth-side">
        <div className="workspace-card wealth-incoming">
          <h3><CalendarClock size={16}/>Nadchodzące wpływy</h3>
          {upcoming.map((item) => <div key={item.month} className="wealth-income">
            <span className="wealth-icon" style={{ "--tag": "#719bf7" } as React.CSSProperties}><Briefcase size={16}/></span>
            <div><strong>{demo ? "Wypłata" : "Firma — wypłata"} za {monthName(item.month)}</strong><small>ok. {shortDate(item.date)} · {String(item.hours).replace(".", ",")} h × {money(rate)}{item.refund ? ` + ${money(item.refund)} zwrotu` : ""}{item.running ? " · miesiąc trwa, kwota jeszcze rośnie" : ""}</small></div>
            <b className="positive">+{money(item.amount)}</b>
          </div>)}
          {upcoming.length === 0 && <p className="tiny-note">Brak — wypłaty z {demo ? "pracy" : "Firma"} są już w Budżecie.</p>}
          <p className="tiny-note wealth-hint">Kwota liczy się z godzin w „{demo ? "Praca na godziny" : "Godziny pracy"}”. Znika stąd, gdy wypłata trafi do Budżetu (Wpływy praca).</p>
        </div>
        <div className="workspace-card wealth-history">
          <h3>Historia zmian</h3>
          {history.map(({ key, change, row, source }) => {
            if (row && source) {
                const value = signed(row);
                return <div key={key} className="is-budget"><span>{shortDate(row.date)}</span><strong title={row.description}>{row.description}<small>{source.name}</small></strong><b className={value < 0 ? "negative" : "positive"}>{value < 0 ? "−" : "+"}{money(Math.abs(value))}</b></div>;
            }
            if (!change)
                return null;
            const delta = change.after - change.before;
            if (change.transfer)
                return <div key={key} className="is-transfer"><span>{shortDate(change.date)}</span><strong title={change.transfer.note}><ArrowRightLeft size={12}/>{change.transfer.from} → {change.transfer.to}{change.transfer.note ? ` · ${change.transfer.note}` : ""}</strong><b>{money(change.transfer.amount)}</b></div>;
            return <div key={key}><span>{shortDate(change.date)}</span><strong>{change.name}</strong><b className={delta < 0 ? "negative" : "positive"}>{delta < 0 ? "−" : "+"}{money(Math.abs(delta))}</b></div>;
        })}
          {history.length === 0 && <p className="tiny-note">Tu pojawią się wydatki i wpływy z Budżetu oraz ręczne zmiany stanów.</p>}
        </div>
        <div className="workspace-card wealth-pools">
          <h3>Konta dla Budżetu</h3>
          <p className="tiny-note">Z którego konta idą wydatki i na które wpływają pieniądze z każdej puli. W Budżecie możesz też wybrać konto dla pojedynczej pozycji.</p>
          {wealthPools.map((pool) => <label key={pool.id}><span>{demoLabel(pool.label, demo)}</span><select value={settings_.pools[pool.id] ?? fallback} onChange={(event) => setPoolAccount(pool.id, event.target.value)}>{sources.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}<option value="">— nie wpływa na majątek</option></select></label>)}
        </div>
      </div>
    </div>

    {moving && <div className="modal-layer" onMouseDown={() => setMoving(false)}><form className="form-modal compact-modal" onSubmit={transfer} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>Przelew między kontami</h3><button type="button" onClick={() => setMoving(false)} aria-label="Zamknij"><X size={18}/></button></div>
      <p className="tiny-note wealth-move-hint">Z jednego źródła odejmie, do drugiego doda. Suma majątku się nie zmienia.</p>
      <div className="form-row"><label>Z konta<select name="from" defaultValue={sources.find((item) => item.name.toLowerCase().includes("revolut"))?.id ?? sources[0]?.id}>{sources.map((item) => <option key={item.id} value={item.id}>{item.name} ({money(balance(item))})</option>)}</select></label>
      <label>Na konto<select name="to" defaultValue={sources.find((item) => item.name.toLowerCase().includes("ing"))?.id ?? sources[1]?.id}>{sources.map((item) => <option key={item.id} value={item.id}>{item.name} ({money(balance(item))})</option>)}</select></label></div>
      <label>Kwota (zł)<input name="amount" type="number" step="0.01" min="0.01" autoFocus placeholder="0,00" required/></label>
      <label>Opis (opcjonalnie)<input name="note" placeholder="Np. odłożone na oszczędności"/></label>
      {moveError && <div className="auth-error">{moveError}</div>}
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setMoving(false)}>Anuluj</button><button type="submit" className="primary-button"><ArrowRightLeft size={15}/>Przelej</button></div>
    </form></div>}
    {bulk && <div className="modal-layer" onMouseDown={() => setBulk(false)}><form className="form-modal compact-modal" onSubmit={saveBulk} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>Nowe stany kont</h3><button type="button" onClick={() => setBulk(false)} aria-label="Zamknij"><X size={18}/></button></div>
      <p className="tiny-note">Wpisz, ile jest teraz na każdym koncie i w gotówce. Zmienione kwoty stają się nowym stanem (dalej liczą się z Budżetem) i trafiają do historii; puste albo bez zmian zostają.</p>
      {sources.map((source) => <label key={source.id}>{source.name}{source.note ? <small className="tiny-note"> · {source.note}</small> : null}<input name={source.id} type="number" step="0.01" defaultValue={balance(source)}/></label>)}
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setBulk(false)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz stany</button></div>
    </form></div>}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form className="form-modal compact-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? `Stan — ${current.name}` : "Nowe źródło"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Nazwa<input name="name" defaultValue={current?.name ?? ""} placeholder="Np. Bank ING" required/></label>
      <label>Rodzaj<select name="kind" defaultValue={current?.kind ?? "bank"}>{(Object.keys(kinds) as SourceKind[]).map((kind) => <option key={kind} value={kind}>{kinds[kind].label}</option>)}</select></label>
      <label>Aktualny stan (zł) <small className="tiny-note">zmiana kwoty = nowy stan z banku, od teraz liczony dalej z Budżetem</small><input name="amount" type="number" step="0.01" defaultValue={current ? balance(current) : ""} autoFocus placeholder="0,00" required/></label>
      <label>Notatka (opcjonalnie)<input name="note" defaultValue={current?.note ?? ""} placeholder="Np. cel: wakacje na Malcie"/></label>
      <label className="check-row"><input name="outside" type="checkbox" defaultChecked={current?.outside ?? false}/>Poza budżetem — odłożone na cel, nie liczy się do majątku</label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
