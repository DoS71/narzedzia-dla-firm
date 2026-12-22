import { FirmaHeatmap } from "./ActivityHeatmap";
import { useContext, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Briefcase, CalendarCheck, Check, FileDown, Pencil, Plus, Settings2, ShieldCheck, Target, Trash2, Wallet, X } from "lucide-react";
import { Empty, Header } from "./WorkspacePages";
import { DataScopeContext, isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
type WorkDay = {
    id: string;
    date: string;
    hours: number;
    from?: string;
    to?: string;
    extra?: TimeRange[];
    note?: string;
    goalId?: string;
    goalAmount?: number;
};
type TimeRange = {
    from: string;
    to: string;
};
type GoalDeposit = {
    id: string;
    date?: string;
    description: string;
    amount: number;
    ref?: string;
};
type Goal = {
    id: string;
    name: string;
    month?: string;
    target: number | null;
    saved: number;
    deposits?: GoalDeposit[];
};
const round2 = (value: number) => Math.round(value * 100) / 100;
const dayToGoals = (goals: Goal[], day: WorkDay, next?: {
    goalId?: string;
    amount?: number;
}) => goals.map((goal) => {
    const ref = `firma:${day.id}`;
    let item = goal;
    const old = (item.deposits ?? []).find((deposit) => deposit.ref === ref);
    if (old)
        item = { ...item, saved: Math.max(0, round2(item.saved - old.amount)), deposits: (item.deposits ?? []).filter((deposit) => deposit.ref !== ref) };
    if (next?.goalId === goal.id && next.amount && next.amount > 0) {
        const [, m, d] = day.date.split("-");
        item = { ...item, saved: round2(item.saved + next.amount), deposits: [...(item.deposits ?? []), { id: `firma-${day.id}`, ref, date: day.date, description: `Firma ${d}.${m} — ${String(day.hours).replace(".", ",")} h pracy`, amount: round2(next.amount) }] };
    }
    return item;
});
type FirmaSettings = {
    rate: number;
};
type Refund = {
    id: string;
    month: string;
    description: string;
    amount: number;
};
type BudgetRow = {
    id: string;
    date: string;
    description: string;
    category: string;
    amount: number | null;
    direction: "wydatek" | "przychód";
    pool?: string;
    addedAt?: string;
};
const monthNames = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
const monthTitle = (month: string) => { const [year, number] = month.split("-").map(Number); const name = monthNames[number - 1]; return `${name[0].toUpperCase()}${name.slice(1)} ${year}`; };
const shiftMonth = (month: string, delta: number) => { const [year, number] = month.split("-").map(Number); const date = new Date(year, number - 1 + delta, 1); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`; };
const weekday = (date: string) => ["nd", "pn", "wt", "śr", "cz", "pt", "sb"][new Date(`${date}T12:00:00`).getDay()];
const money = (value: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 2 }).format(value);
const extraText = (value: number) => (value >= 0 ? `+ ${money(value)} zwrotu` : `− ${money(-value)} z firmowej kasy`);
const hoursText = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(2).replace(/0$/, "").replace(".", ",")} h`;
const spanHours = (from?: string, to?: string) => { if (!from || !to)
    return null; const [fh, fm] = from.split(":").map(Number); const [th, tm] = to.split(":").map(Number); let minutes = th * 60 + tm - (fh * 60 + fm); if (minutes < 0)
    minutes += 24 * 60; return Math.round((minutes / 60) * 100) / 100; };
const rangesOf = (day: WorkDay) => [...(day.from && day.to ? [`${day.from}–${day.to}`] : []), ...(day.extra ?? []).map((range) => `${range.from}–${range.to}`)];
function ExtraRanges({ initial }: {
    initial: TimeRange[];
}) {
    const [rows, setRows] = useState(() => initial.map((range, index) => ({ key: index, ...range })));
    return <>
    {rows.map((row, index) => <div key={row.key} className="form-row firma-extra-range">
      <label>Od ({index + 2}. zakres)<input name="extraFrom" type="time" defaultValue={row.from}/></label>
      <label>Do<input name="extraTo" type="time" defaultValue={row.to}/></label>
      <button type="button" className="icon-button" onClick={() => setRows((list) => list.filter((item) => item.key !== row.key))} aria-label="Usuń zakres"><X size={14}/></button>
    </div>)}
    <button type="button" className="mini-link strong firma-add-range" onClick={() => setRows((list) => [...list, { key: Math.max(-1, ...list.map((item) => item.key)) + 1, from: "", to: "" }])}><Plus size={12}/>kolejny zakres godzin</button>
  </>;
}
const payday = (month: string) => `${shiftMonth(month, 1)}-10`;
const firstMonth = "2026-01";
const dayImports: ImportBatch<WorkDay>[] = [];
const november2026: WorkDay[] = [];
const startOf = (day: WorkDay) => day.from || "99:99";
function mergeDays(days: WorkDay[], goals: Goal[]): {
    days: WorkDay[];
    goals: Goal[];
} {
    let nextDays = days;
    let nextGoals = goals;
    for (const target of november2026) {
        const same = nextDays.filter((day) => day.date === target.date).sort((a, b) => startOf(a).localeCompare(startOf(b)));
        if (!same.length) {
            nextDays = [...nextDays, target];
            continue;
        }
        if (same.length === 1)
            continue;
        const goalIds = [...new Set(same.map((day) => day.goalId).filter(Boolean))] as string[];
        if (goalIds.length > 1)
            continue;
        const base = same[0];
        const ids = new Set(same.map((day) => `firma:${day.id}`));
        const ranges = same.flatMap((day) => [...(day.from && day.to ? [{ from: day.from, to: day.to }] : []), ...(day.extra ?? [])]).sort((a, b) => a.from.localeCompare(b.from));
        const notes = [...new Set(same.map((day) => day.note?.trim()).filter(Boolean))] as string[];
        const hours = round2(same.reduce((sum, day) => sum + day.hours, 0));
        let goalAmount = round2(same.reduce((sum, day) => sum + (day.goalAmount ?? 0), 0));
        if (goalIds.length) {
            nextGoals = nextGoals.map((goal) => {
                const moved = (goal.deposits ?? []).filter((deposit) => deposit.ref && ids.has(deposit.ref));
                if (!moved.length)
                    return goal;
                const amount = round2(moved.reduce((sum, deposit) => sum + deposit.amount, 0));
                if (goal.id === goalIds[0])
                    goalAmount = amount;
                const [, m, d] = target.date.split("-");
                return { ...goal, deposits: [...(goal.deposits ?? []).filter((deposit) => !(deposit.ref && ids.has(deposit.ref))), { id: `firma-${base.id}`, ref: `firma:${base.id}`, date: target.date, description: `Firma ${d}.${m} — ${String(hours).replace(".", ",")} h pracy`, amount }] };
            });
        }
        const merged: WorkDay = { id: base.id, date: base.date, hours, from: ranges[0]?.from, to: ranges[0]?.to, ...(ranges.length > 1 ? { extra: ranges.slice(1) } : {}), ...(notes.length ? { note: notes.join("; ") } : {}), ...(goalIds.length ? { goalId: goalIds[0], goalAmount } : {}) };
        nextDays = [...nextDays.filter((day) => day.date !== target.date), merged];
    }
    return { days: nextDays, goals: nextGoals };
}
const refundImports: ImportBatch<Refund>[] = [];
const novemberRefunds: Refund[] = [];
export function FirmaWorkPage() {
    const [days, setDays, daysReady] = useStoredState<WorkDay[]>("firma:days", []);
    const [refunds, setRefunds, refundsReady] = useStoredState<Refund[]>("firma:refunds", []);
    useImports("firma:days", dayImports, days, setDays, daysReady);
    useImports("firma:refunds", refundImports, refunds, setRefunds, refundsReady);
    const refundsIn = (target: string) => refunds.filter((item) => item.month === target).reduce((sum, item) => sum + item.amount, 0);
    const [settings, setSettings] = useStoredState<FirmaSettings>("firma:settings", { rate: 30 });
    const [budget, setBudget, budgetReady] = useStoredState<BudgetRow[]>("budget:2026-09-import-2", []);
    const [goals, setGoals, goalsReady] = useStoredState<Goal[]>("budget:goals", []);
    const [toGoal, setToGoal] = useState<WorkDay | null>(null);
    const scope = useContext(DataScopeContext);
    const [migrations, setMigrations, migrationsReady] = useStoredState<string[]>("firma:migrations", []);
    const migrated = useRef(false);
    useEffect(() => {
        const id = "listopad-2026-zakresy";
        if (scope === "demo" || migrated.current || !daysReady || !goalsReady || !refundsReady || !migrationsReady || migrations.includes(id))
            return;
        const timer = window.setTimeout(() => {
            if (migrated.current)
                return;
            migrated.current = true;
            const result = mergeDays(days, goals);
            setDays(result.days);
            setGoals(result.goals);
            const known = new Set(refunds.filter((item) => item.month === "2026-11").map((item) => item.description.trim().toLowerCase()));
            const missing = novemberRefunds.filter((item) => !known.has(item.description.toLowerCase()));
            if (missing.length)
                setRefunds((list) => [...list, ...missing]);
            setMigrations((list) => [...list, id]);
        }, 0);
        return () => window.clearTimeout(timer);
    }, [scope, daysReady, goalsReady, refundsReady, migrationsReady, migrations, days, goals, refunds, setDays, setGoals, setRefunds, setMigrations]);
    const [view, setView] = useState<"miesiac" | "calosc">("miesiac");
    const [month, setMonth] = useState(isoDate().slice(0, 7));
    const [editing, setEditing] = useState<WorkDay | "new" | null>(null);
    const [rateOpen, setRateOpen] = useState(false);
    const rate = settings.rate || 30;
    const payoutFor = (target: string) => budget.filter((row) => row.pool === "praca" && row.date.startsWith(shiftMonth(target, 1)) && row.amount).reduce((sum, row) => sum + (row.amount ?? 0), 0);
    const months = useMemo(() => {
        const current = isoDate().slice(0, 7);
        const list: string[] = [];
        for (let item = current; item >= firstMonth; item = shiftMonth(item, -1))
            list.push(item);
        return list;
    }, []);
    const summary = (target: string) => {
        const list = days.filter((day) => day.date.startsWith(target));
        const hours = list.reduce((sum, day) => sum + day.hours, 0);
        const payout = payoutFor(target);
        if (list.length)
            return { month: target, hours, earned: hours * rate, days: list.filter((day) => day.hours > 0).length, payout, source: "dni" as const };
        if (payout)
            return { month: target, hours: payout / rate, earned: payout, days: 0, payout, source: "wypłata" as const };
        return { month: target, hours: 0, earned: 0, days: 0, payout: 0, source: "brak" as const };
    };
    const inMonth = days.filter((day) => day.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
    const monthSum = summary(month);
    const monthHours = inMonth.reduce((sum, day) => sum + day.hours, 0);
    const monthRefunds = refunds.filter((item) => item.month === month);
    const refundTotal = refundsIn(month);
    const refundPlus = monthRefunds.filter((item) => item.amount > 0).reduce((sum, item) => sum + item.amount, 0);
    const companyTaken = -monthRefunds.filter((item) => item.amount < 0).reduce((sum, item) => sum + item.amount, 0);
    const expected = monthHours * rate + refundTotal;
    const [refundOpen, setRefundOpen] = useState<Refund | "new" | null>(null);
    const editedRefund = refundOpen && refundOpen !== "new" ? refundOpen : null;
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const from = String(form.get("from") || "") || undefined;
        const to = String(form.get("to") || "") || undefined;
        const extraTo = form.getAll("extraTo").map(String);
        const extra: TimeRange[] = form.getAll("extraFrom").map(String).map((start, index) => ({ from: start, to: extraTo[index] ?? "" })).filter((range) => range.from && range.to);
        const spans = [spanHours(from, to), ...extra.map((range) => spanHours(range.from, range.to))].filter((value): value is number => value !== null);
        const raw = String(form.get("hours") ?? "").trim();
        const typed = Number(raw.replace(",", "."));
        const hours = raw !== "" && Number.isFinite(typed) && typed >= 0 ? typed : Math.round(spans.reduce((sum, value) => sum + value, 0) * 100) / 100;
        if (!hours && raw === "")
            return;
        const day: WorkDay = { id: editing && editing !== "new" ? editing.id : newId(), date: String(form.get("date")), hours, from, to, ...(extra.length ? { extra } : {}), note: String(form.get("note") ?? "").trim() || undefined, ...(editing && editing !== "new" && editing.goalId ? { goalId: editing.goalId, goalAmount: editing.goalAmount } : {}) };
        setDays((current) => (editing && editing !== "new" ? current.map((item) => (item.id === day.id ? day : item)) : [...current, day]));
        setMonth(day.date.slice(0, 7));
        setEditing(null);
    };
    const addPayout = (target: string, amount: number) => {
        if (!budgetReady || !window.confirm(`Zapisać w Budżecie wypłatę ${money(amount)} za ${monthTitle(target).toLowerCase()} (data ${payday(target)})?`))
            return;
        const refund = refundsIn(target);
        setBudget((current) => [...current, { id: `firma-auto-${target}`, date: payday(target), description: `Firma — wypłata za ${monthTitle(target).toLowerCase()} (${hoursText((amount - refund) / rate)}${refund ? ` ${extraText(refund)}` : ""})`, category: "Praca", amount: Math.round(amount * 100) / 100, direction: "przychód", pool: "praca", addedAt: new Date().toISOString() }]);
    };
    const exportPdf = () => {
        const title = document.title;
        document.title = `Firma-rozliczenie-${month}`;
        const restore = () => { document.title = title; window.removeEventListener("afterprint", restore); };
        window.addEventListener("afterprint", restore);
        window.print();
    };
    const report = createPortal(<div className="print-report" aria-hidden="true">
    <header><div><small>Rozliczenie pracy · Firma</small><h1>{monthTitle(month)}</h1><p>Dawid Szolc · wypłata do {payday(month).split("-").reverse().join(".")}</p></div>
      <div className="print-total"><small>Kwota do zapłaty</small><strong>{money(expected)}</strong></div></header>
    <section className="print-summary">
      <div><small>Godziny pracy</small><strong>{hoursText(monthHours)}</strong><span>{inMonth.filter((day) => day.hours > 0).length} dni</span></div>
      <div><small>Praca ({hoursText(monthHours)} × {money(rate)})</small><strong>{money(monthHours * rate)}</strong></div>
      <div><small>Dodatkowe zapłaty</small><strong>{money(refundTotal)}</strong><span>{monthRefunds.length} poz.</span></div>
    </section>
    <h2>Godziny pracy</h2>
    <table><thead><tr><th>Data</th><th>Od–do</th><th>Zakres prac</th><th className="num">Godziny</th><th className="num">Kwota</th></tr></thead>
      <tbody>{[...inMonth].reverse().map((day) => <tr key={day.id}><td className="nowrap">{day.date.split("-").reverse().join(".")} <span className="muted">{weekday(day.date)}</span></td><td className="nowrap">{rangesOf(day).join(", ") || "—"}</td><td>{day.note || "—"}</td><td className="num">{hoursText(day.hours)}</td><td className="num">{money(day.hours * rate)}</td></tr>)}</tbody>
      <tfoot><tr><td colSpan={3}>Razem praca</td><td className="num">{hoursText(monthHours)}</td><td className="num">{money(monthHours * rate)}</td></tr></tfoot></table>
    <h2>Dodatkowe zapłaty (zwroty)</h2>
    {monthRefunds.length ? <table><thead><tr><th>Opis</th><th className="num">Kwota</th></tr></thead>
      <tbody>{monthRefunds.map((item) => <tr key={item.id}><td>{item.description}</td><td className="num">{money(item.amount)}</td></tr>)}</tbody>
      <tfoot><tr><td>Razem zwroty (minus = z firmowej kasy)</td><td className="num">{money(refundTotal)}</td></tr></tfoot></table> : <p className="muted">Brak w tym miesiącu.</p>}
    <div className="print-grand"><span>Do zapłaty: praca {money(monthHours * rate)} {refundTotal >= 0 ? "+ zwroty" : "− z firmowej kasy"} {money(Math.abs(refundTotal))}</span><strong>{money(expected)}</strong></div>
    <footer>Wygenerowano {isoDate().split("-").reverse().join(".")} w DOS OS</footer>
  </div>, document.body);
    const goalName = (id: string) => goals.find((goal) => goal.id === id)?.name ?? "cel usunięty";
    const goalSplit = [...inMonth.filter((day) => day.goalId && day.goalAmount).reduce((map, day) => map.set(day.goalId!, (map.get(day.goalId!) ?? 0) + (day.goalAmount ?? 0)), new Map<string, number>())].map(([id, amount]) => ({ id, name: goalName(id), amount }));
    const onGoals = goalSplit.reduce((sum, item) => sum + item.amount, 0);
    const spentIn = (month: string) => budget.filter((row) => row.date.startsWith(month) && (row.pool ?? (row.direction === "przychód" ? "wpływy" : "bieżące")) === "bieżące").reduce((sum, row) => sum + (row.amount ?? 0), 0);
    const goalTarget = (goal: Goal) => goal.target ?? spentIn(goal.month ?? isoDate().slice(0, 7));
    const openGoals = goals.filter((goal) => goal.id === toGoal?.goalId || !(goalTarget(goal) > 0 && goal.saved >= goalTarget(goal)));
    const saveToGoal = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!toGoal || !goalsReady)
            return;
        const form = new FormData(event.currentTarget);
        const goalId = String(form.get("goal") || "") || undefined;
        const raw = String(form.get("amount") ?? "").trim().replace(",", ".");
        const amount = goalId ? (raw ? Number(raw) : round2(toGoal.hours * rate)) : undefined;
        if (goalId && (!amount || !Number.isFinite(amount) || amount <= 0))
            return;
        setGoals((list) => dayToGoals(list, toGoal, { goalId, amount }));
        setDays((list) => list.map((item) => (item.id === toGoal.id ? { ...item, goalId, goalAmount: goalId ? round2(amount!) : undefined } : item)));
        setToGoal(null);
    };
    const all = months.map(summary).filter((item) => item.source !== "brak");
    const year = isoDate().slice(0, 4);
    const yearRows = all.filter((item) => item.month.startsWith(year));
    const total = yearRows.reduce((sum, item) => sum + item.earned, 0);
    const totalHours = yearRows.reduce((sum, item) => sum + item.hours, 0);
    const best = [...yearRows].sort((a, b) => b.earned - a.earned)[0];
    const maxEarned = Math.max(1, ...all.map((item) => item.earned));
    const current = editing && editing !== "new" ? editing : null;
    return <div className="page workspace-page firma-work">
    {view === "miesiac" && report}
    <Header icon={Briefcase} title="Godziny pracy" subtitle={`Dni i godziny pracy w firmie. Zarobek = godziny × ${money(rate)} / h, wypłata 10. dnia następnego miesiąca.`} action={<button className="primary-button" onClick={() => setEditing("new")}><Plus size={15}/>Dodaj dzień</button>}/>
    <FirmaHeatmap />
    <div className="budget-heading">
      <div className="pill-row"><button className={view === "miesiac" ? "selected" : ""} onClick={() => setView("miesiac")}>Miesiąc</button><button className={view === "calosc" ? "selected" : ""} onClick={() => setView("calosc")}>Widok całościowy</button></div>
      {view === "miesiac" && <select aria-label="Wybierz miesiąc" value={month} onChange={(event) => setMonth(event.target.value)}>{months.map((item) => <option key={item} value={item}>{monthTitle(item)}</option>)}</select>}
      <button className="secondary-button compact-button" onClick={() => setRateOpen(true)}><Settings2 size={13}/>Stawka: {money(rate)} / h</button>
    </div>

    {view === "miesiac" ? <>
      <div className="stats-strip budget-stats glovo-stats">
        <div><span>Dni pracy</span><strong>{inMonth.length}</strong></div>
        <div><span>Godziny</span><strong>{hoursText(monthHours)}</strong><small>{inMonth.some((day) => day.hours > 0) ? `śr. ${hoursText(Math.round((monthHours / inMonth.filter((day) => day.hours > 0).length) * 100) / 100)} / dzień` : "—"}</small></div>
        <div><span>Zarobek (godziny × stawka)</span><strong className="positive">{money(monthHours * rate)}</strong></div>
        <div><span>Na celach</span><strong>{money(onGoals)}</strong><small>{goalSplit.length ? goalSplit.map((item) => `${item.name} ${money(item.amount)}`).join(" · ") : "nic z tego miesiąca"}</small></div>
        <div><span>Zostaje wolne</span><strong className="positive">{money(Math.max(0, monthHours * rate - onGoals - companyTaken))}</strong><small>zarobek − na celach{companyTaken ? ` − ${money(companyTaken)} z firmowej kasy` : ""}</small></div>
        <div><span>Wypłata {payday(month)}</span><strong className="positive">{money(monthSum.payout || expected)}</strong><small>{monthSum.payout ? "zapisana w Budżecie" : refundTotal || companyTaken ? `zarobek${refundPlus ? ` + ${money(refundPlus)} zwrotu` : ""}${companyTaken ? ` − ${money(companyTaken)} z firmowej kasy` : ""} · jeszcze nie ma w Budżecie` : "spodziewana · jeszcze nie ma w Budżecie"}</small></div>
      </div>
      {!inMonth.length && monthSum.source === "wypłata" && <p className="module-help"><ShieldCheck size={14}/>Ten miesiąc nie ma wpisanych dni. Z wypłaty w Budżecie wychodzi ok. {hoursText(Math.round(monthSum.hours * 10) / 10)} ({money(monthSum.payout)} ÷ {money(rate)}).</p>}
      <section className="workspace-card"><div className="workspace-toolbar"><h3>Dni pracy — {monthTitle(month)}</h3><span className="firma-toolbar-end"><span className="tiny-note">{inMonth.length} dni</span><button className="secondary-button compact-button" disabled={!inMonth.length && !monthRefunds.length} onClick={exportPdf}><FileDown size={13}/>Eksport PDF</button></span></div>
        <div className="workspace-table-wrap"><table className="workspace-table firma-table"><thead><tr><th>Data</th><th>Od–do</th><th>Godziny</th><th>Co robiłem</th><th>Zarobek</th><th /></tr></thead>
          <tbody>{inMonth.map((day) => <tr key={day.id}><td><strong>{day.date}</strong><small className="cell-note">{weekday(day.date)}</small></td><td>{rangesOf(day).length ? rangesOf(day).map((range) => <div key={range}>{range}</div>) : "—"}</td><td><strong>{hoursText(day.hours)}</strong></td><td>{day.note || <span className="tiny-note">—</span>}</td><td className="positive"><strong>{money(day.hours * rate)}</strong>{day.goalId && day.goalAmount ? <small className="cell-note firma-goal-note">→ {goalName(day.goalId)} · {money(day.goalAmount)}</small> : null}</td><td><span className="row-actions"><button className={`icon-button ${day.goalId ? "is-on" : ""}`} onClick={() => setToGoal(day)} aria-label="Na cel z tego wpisu" title="Odłóż kasę z tego wpisu na cel"><Target size={14}/></button><button className="icon-button" onClick={() => setEditing(day)} aria-label="Edytuj dzień"><Pencil size={14}/></button><button className="icon-button" onClick={() => { if (!window.confirm(`Usunąć ${day.date}?${day.goalId ? " Wpłata z tego wpisu zniknie też z celu." : ""}`))
            return; setDays((list) => list.filter((item) => item.id !== day.id)); if (day.goalId)
            setGoals((list) => dayToGoals(list, day)); }} aria-label="Usuń dzień"><Trash2 size={14}/></button></span></td></tr>)}</tbody></table>
          {!inMonth.length && <Empty title="Brak dni w tym miesiącu">Dodaj dzień po pracy: data i godziny, a jeśli chcesz — od–do i co robiłeś.</Empty>}</div></section>
      <section className="workspace-card"><div className="workspace-toolbar"><h3>Do zwrotu od Firma</h3><button className="mini-link strong" onClick={() => setRefundOpen("new")}><Plus size={12}/>dodaj</button></div>
        {monthRefunds.length ? <ul className="firma-refunds">{monthRefunds.map((item) => <li key={item.id}><span>{item.description}</span><strong className={item.amount < 0 ? "negative" : "positive"} title={item.amount < 0 ? "Z firmowej kasy dla mnie — odejmą od wypłaty" : undefined}>{item.amount > 0 ? "+" : ""}{money(item.amount)}</strong><button className="icon-button" onClick={() => setRefundOpen(item)} aria-label={`Edytuj ${item.description}`}><Pencil size={13}/></button><button className="icon-button" onClick={() => window.confirm(`Usunąć „${item.description}”?`) && setRefunds((list) => list.filter((entry) => entry.id !== item.id))} aria-label={`Usuń ${item.description}`}><Trash2 size={13}/></button></li>)}</ul> : <p className="tiny-note">Rzeczy kupione za swoje pieniądze, które Firma odda z wypłatą — doliczają się do spodziewanej wypłaty. Kwota na minus = wydatek z firmowej kasy na moje rzeczy, odejmuje się od wypłaty.</p>}</section>
      {inMonth.length > 0 && !monthSum.payout && month < isoDate().slice(0, 7) && <button className="secondary-button compact-button firma-payout" onClick={() => addPayout(month, expected)}><Wallet size={13}/>Zapisz wypłatę {money(expected)} w Budżecie ({payday(month)})</button>}
    </> : <>
      <div className="stats-strip budget-stats glovo-stats">
        <div><span>Zarobione w {year}</span><strong className="positive">{money(total)}</strong></div>
        <div><span>Godziny w {year}</span><strong>{hoursText(Math.round(totalHours))}</strong></div>
        <div><span>Średnio / miesiąc</span><strong>{money(yearRows.length ? total / yearRows.length : 0)}</strong><small>{yearRows.length} mies. z pracą</small></div>
        <div><span>Najlepszy miesiąc</span><strong>{best ? monthTitle(best.month) : "—"}</strong><small>{best ? money(best.earned) : ""}</small></div>
      </div>
      <section className="workspace-card"><div className="workspace-toolbar"><h3>Miesiąc po miesiącu</h3><span className="tiny-note">kliknij miesiąc, żeby zobaczyć dni</span></div>
        <div className="firma-months">{all.map((item) => <button key={item.month} className="firma-month" onClick={() => { setMonth(item.month); setView("miesiac"); }}>
          <span className="firma-month-name">{monthTitle(item.month)}</span>
          <span className="firma-bar"><i style={{ width: `${(item.earned / maxEarned) * 100}%` }}/></span>
          <strong className="positive">{money(item.earned)}</strong>
          <small>{hoursText(Math.round(item.hours * 10) / 10)}{item.source === "dni" ? ` · ${item.days} dni` : " · z wypłaty w Budżecie"}{refundsIn(item.month) ? ` · ${extraText(refundsIn(item.month))}` : ""} · wypłata {payday(item.month)}{item.payout ? ` ✓ ${money(item.payout)}` : ""}</small>
        </button>)}{!all.length && <Empty title="Brak danych">Dodaj dni pracy albo wypłaty Firma w Budżecie.</Empty>}</div></section>
      <p className="module-help"><CalendarCheck size={14}/>Miesiące z wpisanymi dniami liczą zarobek z godzin. Starsze miesiące biorą kwotę z wypłaty zapisanej w <Link to="/budzet">Budżecie</Link> (godziny = kwota ÷ stawka).</p>
    </>}

    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? "new"} className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? "Edycja dnia" : "Dzień pracy"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Data<input name="date" type="date" required defaultValue={current?.date ?? (isoDate().startsWith(month) ? isoDate() : `${month}-01`)}/></label>
      <div className="form-row"><label>Od<input name="from" type="time" defaultValue={current?.from}/></label><label>Do<input name="to" type="time" defaultValue={current?.to}/></label></div>
      <ExtraRanges initial={current?.extra ?? []}/>
      <label>Godziny <small className="tiny-note">puste = suma wszystkich zakresów od–do, 0 = dzień wolny</small><input name="hours" type="number" step="0.25" min="0" defaultValue={current?.hours} placeholder="np. 8"/></label>
      <label>Co robiłem (opcjonalnie)<textarea name="note" rows={3} defaultValue={current?.note} placeholder="np. pakowanie zamówień, BOK, zdjęcia produktów"/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz dzień</button></div>
    </form></div>}
    {refundOpen && <div className="modal-layer" onMouseDown={() => setRefundOpen(null)}><form key={editedRefund?.id ?? "new"} className="form-modal compact-modal" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const description = String(form.get("description") ?? "").trim();
                const amount = Number(String(form.get("amount")).replace(",", "."));
                const target = String(form.get("month") || month);
                if (description && Number.isFinite(amount) && amount !== 0)
                    setRefunds((list) => (editedRefund ? list.map((entry) => (entry.id === editedRefund.id ? { ...entry, description, amount, month: target } : entry)) : [...list, { id: newId(), month: target, description, amount }]));
                setRefundOpen(null);
            }}>
      <div className="form-modal-head"><h3>{editedRefund ? "Edycja zwrotu" : "Do zwrotu / z firmowej kasy"}</h3><button type="button" onClick={() => setRefundOpen(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Co kupiłeś<input name="description" autoFocus required defaultValue={editedRefund?.description} placeholder="np. ChatGPT, materiały do pakowania"/></label>
      <div className="form-row"><label>Kwota (zł)<input name="amount" type="number" step="0.01" required defaultValue={editedRefund?.amount}/><small className="tiny-note">minus = wziąłem z firmowej kasy dla siebie, odejmą od wypłaty</small></label>
        <label>Oddadzą z wypłatą za<select name="month" defaultValue={editedRefund?.month ?? month}>{months.map((item) => <option key={item} value={item}>{monthTitle(item)}</option>)}</select></label></div>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setRefundOpen(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>{editedRefund ? "Zapisz zmiany" : "Dodaj"}</button></div>
    </form></div>}
    {toGoal && <div className="modal-layer" onMouseDown={() => setToGoal(null)}><form key={toGoal.id} className="form-modal compact-modal" onSubmit={saveToGoal} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3><Target size={16}/> Na cel z tego wpisu</h3><button type="button" onClick={() => setToGoal(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <p className="tiny-note">{toGoal.date} · {hoursText(toGoal.hours)} · zarobek {money(toGoal.hours * rate)}. Wpłata pojawi się w historii celu w zakładce Cele (bez eksportu PDF).</p>
      <label>Cel<select name="goal" defaultValue={toGoal.goalId ?? ""}><option value="">— bez celu —</option>{openGoals.map((goal) => <option key={goal.id} value={goal.id}>{goal.name}{goal.target ? ` (${money(goal.saved)} / ${money(goal.target)})` : ""}</option>)}</select></label>
      <label>Kwota (zł) <small className="tiny-note">puste = cały zarobek z wpisu</small><input name="amount" type="number" step="0.01" min="0.01" defaultValue={toGoal.goalAmount} placeholder={String(round2(toGoal.hours * rate))}/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setToGoal(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
    {rateOpen && <div className="modal-layer" onMouseDown={() => setRateOpen(false)}><form className="form-modal compact-modal" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); const value = Number(String(new FormData(event.currentTarget).get("rate")).replace(",", ".")); if (value > 0)
            setSettings({ rate: value }); setRateOpen(false); }}>
      <div className="form-modal-head"><h3>Stawka godzinowa</h3><button type="button" onClick={() => setRateOpen(false)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Zł za godzinę<input name="rate" type="number" step="0.5" min="1" defaultValue={rate} autoFocus/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setRateOpen(false)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </div>;
}
