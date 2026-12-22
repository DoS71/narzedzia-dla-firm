import { Fragment, useMemo, useState } from "react";
import { Gauge, ShoppingBag } from "lucide-react";
import { isoDate, useStoredState } from "./store";
import { ColumnChart, type Point } from "./AmazonDashboard";
import { orderDays, useAllOrders } from "./amazonOrders";
type Item = {
    id: string;
    cadence: string;
    title: string;
};
const DAILY_ID = "rg-ilosc-dzien";
const parse = (date: string) => new Date(`${date}T12:00:00`);
const pad = (value: number) => String(value).padStart(2, "0");
const shift = (date: string, days: number) => { const value = parse(date); value.setDate(value.getDate() + days); return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`; };
const monday = (date: string) => shift(date, -((parse(date).getDay() + 6) % 7));
const short = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}`;
const days = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Nd"];
const W = days.length;
export function RatingTable({ storageKey }: {
    storageKey: string;
}) {
    return <OrdersTable storageKey={storageKey} itemId="rg-ahr" title="Account Health Rating" target={250}/>;
}
export function OrdersTable({ storageKey, itemId = DAILY_ID, title, target }: {
    storageKey: string;
    itemId?: string;
    title?: string;
    target?: number;
}) {
    const rating = itemId !== DAILY_ID;
    const [items] = useStoredState<Item[]>(`${storageKey}:punkty`, []);
    const [values, setValues] = useStoredState<Record<string, string>>(`${storageKey}:wartosci`, {});
    const [, setChecks] = useStoredState<Record<string, string[]>>(`${storageKey}:odhaczone`, {});
    const [weeksShown, setWeeksShown] = useState(12);
    const [chartBy, setChartBy] = useStoredState<"dni" | "tygodnie">("zamowienia:wykres", "dni", { scoped: false });
    const daily = items.find((item) => item.id === itemId);
    const allOrders = useAllOrders(storageKey);
    const fromReport = useMemo(() => (rating ? {} : orderDays(allOrders.rows)), [allOrders.rows, rating]);
    const dayKey = (date: string) => (daily ? `dzien:${date}:${daily.id}` : "");
    const read = (key: string) => { const raw = key ? values[key] : undefined; return raw === undefined || raw === "" ? undefined : Number(raw); };
    const write = (key: string, value: string, tick?: {
        period: string;
        id: string;
    }) => {
        if (!key)
            return;
        setValues((current) => { const next = { ...current }; if (value === "")
            delete next[key];
        else
            next[key] = value; return next; });
        if (value !== "" && tick)
            setChecks((current) => { const now = current[tick.period] ?? []; return now.includes(tick.id) ? current : { ...current, [tick.period]: [...now, tick.id] }; });
    };
    const today = isoDate();
    const weeks = useMemo(() => Array.from({ length: weeksShown }, (_, index) => shift(monday(today), -7 * index)), [today, weeksShown]);
    const rows = weeks.map((week) => {
        const cells = days.map((_, index) => read(dayKey(shift(week, index))));
        const known = cells.filter((value): value is number => value !== undefined);
        const total = known.length ? known.reduce((sum, value) => sum + value, 0) : undefined;
        return { week, cells, sum: total === undefined || !rating ? total : Math.round(total / known.length) };
    });
    const lastFilled = rows.reduce((last, row, index) => (row.sum !== undefined ? index : last), -1);
    const shown = rows.slice(0, Math.max(4, lastFilled + 1));
    const column = (index: number) => rows.map((row) => (index < W ? row.cells[index] : index === W ? undefined : row.sum)).filter((value): value is number => value !== undefined);
    const stats = Array.from({ length: W + 2 }, (_, index) => { const list = column(index); return { max: list.length ? Math.max(...list) : 0, min: list.length ? Math.min(...list) : 0, avg: list.length ? list.reduce((a, b) => a + b, 0) / list.length : undefined, count: list.length }; });
    const cell = (value: number | undefined, index: number, key: string, tick: {
        period: string;
        id: string;
    } | undefined, future: boolean, date?: string) => {
        const best = !target && value !== undefined && value > 35;
        const worst = value !== undefined && (target ? value < target : value < 20);
        return <td className={`${best ? "is-best" : ""} ${worst ? "is-worst" : ""} ${future ? "is-future" : ""}`}>
      {date && <small className="ot-date">{short(date)}</small>}
      {key ? <input type="number" min={0} inputMode="numeric" value={value ?? ""} disabled={future} onChange={(event) => write(key, event.target.value, tick)} aria-label={title ?? "Ilość zamówień"}/> : <span>{value ?? "—"}</span>}
      {date && fromReport[date] && <small className={`ot-report ${value !== undefined && value !== fromReport[date].shipped ? "is-diff" : ""}`} title={`All Orders: ${fromReport[date].shipped} wysłanych, ${fromReport[date].pending} oczekujących, ${fromReport[date].cancelled} anulowanych`}>z raportu: {fromReport[date].shipped} wysł.</small>}</td>;
    };
    return <section className="workspace-card amazon-section ot">
    <header className="ot-head"><h3>{rating ? <Gauge size={16}/> : <ShoppingBag size={16}/>}{title ?? "Ilość zamówień"}</h3>
      {rating ? <p className="tiny-note">Punkty wpisujesz tu codziennie (Seller Central → Performance → Account Health → Account Health Rating). Cel: co najmniej {target} pkt — niżej na czerwono. Kolumna „Średnio” po prawej to średnia tygodnia.</p> : <p className="tiny-note">Ilość zamówień wpisujesz tu codziennie (w Regularnych jest przypomnienie). Zielone = ponad 35 zamówień, czerwone = poniżej 20.</p>}</header>
    {!daily && <p className="tiny-note">Brak punktu „{title ?? "ilość zamówień"}” w Regularnych — otwórz zakładkę Regularne, żeby się dopisał.</p>}
    <div className="ot-wrap"><table className="ot-table">
      <thead><tr><th>Tydzień</th>{days.map((day) => <th key={day}>{day}</th>)}<th>{rating ? "Średnio" : "Razem"}</th></tr></thead>
      <tbody>{shown.map((row) => <tr key={row.week} className={row.week === monday(today) ? "is-now" : ""}><th>{short(row.week)}–{short(shift(row.week, 6))}</th>
        {row.cells.map((value, index) => { const date = shift(row.week, index); return <Fragment key={date}>{cell(value, index, dayKey(date), daily ? { period: `dzien:${date}`, id: daily.id } : undefined, date > today, date)}</Fragment>; })}
        <td className="ot-sum"><b>{row.sum ?? "—"}</b></td></tr>)}</tbody>
      <tfoot><tr><th>Średnio</th>{stats.filter((_, index) => index !== W).map((stat, index) => <td key={index}>{stat.avg === undefined ? "—" : stat.avg.toLocaleString("pl-PL", { maximumFractionDigits: 1 })}</td>)}</tr></tfoot>
    </table></div>
    {(() => {
            const filled = rows.flatMap((row) => row.cells.map((value, index) => (value !== undefined ? shift(row.week, index) : ""))).filter(Boolean).sort();
            const from = filled[0] && filled[0] < shift(today, -13) ? filled[0] : shift(today, -13);
            const dayPoints: Point[] = [];
            for (let date = from; date <= today; date = shift(date, 1))
                dayPoints.push({ key: date, label: short(date), sub: `${days[(new Date(`${date}T12:00:00`).getDay() + 6) % 7]} ${short(date)}`, value: read(dayKey(date)) ?? null });
            while (dayPoints.length > 14 && dayPoints[dayPoints.length - 1].value === null)
                dayPoints.pop();
            const weekPoints: Point[] = shown.slice().reverse().map((row) => ({ key: row.week, label: short(row.week), sub: `${short(row.week)}–${short(shift(row.week, 6))}`, value: row.sum ?? null }));
            return <div className="ot-chart"><div className="ot-chart-head"><small>{rating ? "Punkty" : "Zamówienia"} na wykresie</small><span className="pill-row">{(["dni", "tygodnie"] as const).map((by) => <button key={by} type="button" className={chartBy === by ? "selected" : ""} onClick={() => setChartBy(by)}>{by === "dni" ? "Dni" : rating ? "Średnia tygodnia" : "Tygodnie"}</button>)}</span></div>
        <ColumnChart points={chartBy === "dni" ? dayPoints : weekPoints} format={(value) => Math.round(value).toLocaleString("pl-PL")} empty="Brak wpisów do wykresu." color={rating ? "#66d39a" : undefined}/></div>;
        })()}
    {lastFilled + 1 >= weeksShown && <button className="mini-link" onClick={() => setWeeksShown((count) => count + 12)}>pokaż wcześniejsze tygodnie</button>}
  </section>;
}
