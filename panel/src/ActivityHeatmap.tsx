import { isoDate, useStoredState } from "./store";
import "./heatmap.css";
type Props = {
    title: string;
    values: Record<string, number>;
    levels: number;
    level: (value: number) => number;
    color: string;
    unit: (value: number) => string;
    legend: [
        string,
        string
    ];
    summary: string;
};
const months = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
const shift = (date: Date, days: number) => { const next = new Date(date); next.setDate(next.getDate() + days); return next; };
export function ActivityHeatmap({ title, values, levels, level, color, unit, legend, summary }: Props) {
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const monday = shift(today, -((today.getDay() + 6) % 7));
    const start = shift(monday, -52 * 7);
    const weeks = Array.from({ length: 53 }, (_, week) => Array.from({ length: 7 }, (_, day) => shift(start, week * 7 + day)));
    const todayIso = isoDate(today);
    const tone = (step: number) => step === 0 ? undefined : `color-mix(in srgb, ${color} ${Math.round(18 + (step / levels) * 82)}%, #161b26)`;
    return <section className="workspace-card heat">
    <header><h3>{title}</h3><span>{summary}</span></header>
    <div className="heat-scroll" ref={(element) => { if (element)
        element.scrollLeft = element.scrollWidth; }}>
      <div className="heat-grid" style={{ gridTemplateColumns: `22px repeat(${weeks.length}, minmax(0, 1fr))` }}>
        <span />
        {weeks.map((week, index) => { const first = week.find((day) => day.getDate() === 1); return <small key={index} className="heat-month">{first ? months[first.getMonth()] : ""}</small>; })}
        {Array.from({ length: 7 }, (_, row) => <div key={row} className="heat-row" style={{ display: "contents" }}>
          <small className="heat-day">{row === 0 ? "pon" : row === 2 ? "śr" : row === 4 ? "pt" : ""}</small>
          {weeks.map((week, index) => {
                const day = week[row];
                const iso = isoDate(day);
                const value = values[iso] ?? 0;
                const future = iso > todayIso;
                return <i key={index} className={`heat-cell ${future ? "is-future" : ""} ${iso === todayIso ? "is-today" : ""}`} style={{ background: future ? "transparent" : tone(level(value)) }} title={future ? "" : `${day.toLocaleDateString("pl-PL", { weekday: "short", day: "numeric", month: "long" })}: ${unit(value)}`}/>;
            })}
        </div>)}
      </div>
    </div>
    <footer><span>{legend[0]}</span>{Array.from({ length: levels + 1 }, (_, step) => <i key={step} className="heat-cell" style={{ background: tone(step) }}/>)}<span>{legend[1]}</span></footer>
  </section>;
}
const hoursText = (value: number) => `${String(Math.round(value * 10) / 10).replace(".", ",")} h`;
export function FirmaHeatmap() {
    const [days] = useStoredState<{
        date: string;
        hours: number;
    }[]>("firma:days", []);
    const values: Record<string, number> = {};
    for (const day of days)
        values[day.date] = (values[day.date] ?? 0) + day.hours;
    const year = Object.entries(values).filter(([date]) => date >= isoDate(shift(new Date(), -365))).reduce((sum, [, hours]) => sum + hours, 0);
    return <ActivityHeatmap title="Godziny pracy" values={values} levels={9} color="#a78bfa" legend={["0 h", "9+ h"]} level={(hours) => (hours <= 0 ? 0 : hours > 8 ? 9 : Math.max(1, Math.ceil(hours)))} unit={(hours) => (hours ? hoursText(hours) : "brak pracy")} summary={`${hoursText(year)} w ostatnim roku`}/>;
}
export function DsHeatmap() {
    const [reports] = useStoredState<{
        date: string;
        done: string[];
    }[]>("raporty:dni", []);
    const values: Record<string, number> = {};
    for (const report of reports)
        values[report.date] = (values[report.date] ?? 0) + report.done.length;
    const year = Object.entries(values).filter(([date]) => date >= isoDate(shift(new Date(), -365))).reduce((sum, [, count]) => sum + count, 0);
    return <ActivityHeatmap title="Projekt DS — zadania z raportów" values={values} levels={6} color="#a78bfa" legend={["0", "6+ zadań"]} level={(count) => Math.min(6, count)} unit={(count) => (count ? `${count} ${count === 1 ? "zadanie" : count < 5 ? "zadania" : "zadań"}` : "brak zadań")} summary={`${year} zadań w ostatnim roku`}/>;
}
