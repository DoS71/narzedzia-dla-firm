import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { isoDate, useStoredState } from "./store";
export const RATING_ID = "rg-ahr";
const LIMIT = 250;
const DAYS = 180;
const GRACE = 10;
const parse = (date: string) => new Date(`${date}T12:00:00`);
const shift = (date: string, days: number) => { const value = parse(date); value.setDate(value.getDate() + days); return isoDate(value); };
const between = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86400000);
const plDay = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;
const level = (points: number) => (points >= 200 ? "ok" : points >= 100 ? "warn" : "bad");
export function useRatings(storageKey: string) {
    const [values, setValues, ready] = useStoredState<Record<string, string>>(`${storageKey}:wartosci`, {});
    const prefix = "dzien:";
    const suffix = `:${RATING_ID}`;
    return Object.entries(values).filter(([key, value]) => key.startsWith(prefix) && key.endsWith(suffix) && value !== "").map(([key, value]) => ({ date: key.slice(prefix.length, -suffix.length), points: Number(value) })).filter((entry) => !Number.isNaN(entry.points)).sort((a, b) => a.date.localeCompare(b.date));
}
function assurance(history: {
    date: string;
    points: number;
}[], today: string) {
    let start = history[0]?.date ?? today;
    let below: string | null = null;
    let reset = false;
    for (const entry of history) {
        if (entry.points < LIMIT) {
            below ??= entry.date;
            if (between(below, entry.date) + 1 > GRACE)
                reset = true;
        }
        else {
            if (reset) {
                start = entry.date;
                reset = false;
            }
            below = null;
        }
    }
    const lost = reset;
    const dipDays = below ? between(below, today) + 1 : 0;
    const target = shift(start, DAYS);
    return { start, target, left: Math.max(0, between(today, target)), done: Math.min(DAYS, Math.max(0, between(start, today))), below, dipDays, lost, reached: !lost && today >= target };
}
export function RatingCard({ storageKey, onNavigate }: {
    storageKey: string;
    onNavigate: (view: string) => void;
}) {
    const history = useRatings(storageKey);
    const [hover, setHover] = useState<number | null>(null);
    const today = isoDate();
    const last = history.at(-1);
    const previous = history.at(-2);
    const state = assurance(history, today);
    const shown = history.slice(-60);
    const max = Math.max(300, ...shown.map((entry) => entry.points));
    const min = Math.min(200, ...shown.map((entry) => entry.points));
    const span = Math.max(1, max - min);
    const x = (index: number) => (shown.length < 2 ? 50 : (index / (shown.length - 1)) * 100);
    const y = (points: number) => 92 - ((points - min) / span) * 84;
    return <section className="workspace-card ahr">
    <header><h3><ShieldCheck size={16}/>Account Health Rating</h3><button className="mini-link" onClick={() => onNavigate("regularne")}>wpisuj codziennie w Regularnych</button></header>
    <div className="ahr-body">
      <div className="ahr-now">
        {last ? <><b className={`is-${level(last.points)}`}>{last.points}<small> pkt</small></b>
          <span className={`ahr-badge is-${level(last.points)}`}>{last.points >= 200 ? "Healthy" : last.points >= 100 ? "At risk" : "Critical"}</span>
          {previous && last.points !== previous.points && <em className={last.points > previous.points ? "is-up" : "is-down"}>{last.points > previous.points ? "▲" : "▼"} {Math.abs(last.points - previous.points)} od {plDay(previous.date).slice(0, 5)}</em>}
          <small>ostatni wpis z codziennych: {plDay(last.date)}</small></> : <p className="tiny-note">Brak wpisów — wpisz punkty w Regularnych (codziennie).</p>}
        <div className="ahr-scale"><i style={{ left: `${Math.min(100, ((last?.points ?? 0) / 1000) * 100)}%` }}/><span>0</span><span>100</span><span>200</span><span>1000</span></div>
      </div>
      <div className="ahr-assurance">
        <strong>Do Account Health Assurance</strong>
        {state.reached ? <p className="ahr-big is-ok">Ochrona konta aktywna 🎉</p> : <p className="ahr-big">{state.left} <small>dni</small></p>}
        <i className="ahr-progress"><em style={{ width: `${(state.done / DAYS) * 100}%` }}/></i>
        <small>pół roku ≥ {LIMIT} pkt: od {plDay(state.start)} do {plDay(state.target)} · {state.done}/{DAYS} dni</small>
        {state.below && !state.lost && <p className="ahr-warn">Poniżej {LIMIT} od {plDay(state.below)} — dzień {state.dipDays} z {GRACE}. Wróć ≥ {LIMIT}, zanim minie {GRACE} dni, inaczej odliczanie od nowa.</p>}
        {state.lost && <p className="ahr-warn is-bad">Ponad {GRACE} dni poniżej {LIMIT} — odliczanie zacznie się od nowa od pierwszego dnia z powrotem ≥ {LIMIT}.</p>}
      </div>
      <div className="ahr-history" onMouseLeave={() => setHover(null)}>
        <strong>Historia punktów</strong>
        {shown.length ? <div className="ahr-chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line x1="0" x2="100" y1={y(LIMIT)} y2={y(LIMIT)} className="ahr-limit" vectorEffect="non-scaling-stroke"/>
          <polyline points={shown.map((entry, index) => `${x(index)},${y(entry.points)}`).join(" ")} className="ahr-line" vectorEffect="non-scaling-stroke"/></svg>
          {shown.map((entry, index) => <i key={entry.date} className={`ahr-dot ${entry.points < LIMIT ? "is-low" : ""}`} style={{ left: `${x(index)}%`, top: `${y(entry.points)}%` }} onMouseEnter={() => setHover(index)}/>)}
          <span className="ahr-limit-label" style={{ top: `${y(LIMIT)}%` }}>{LIMIT}</span>
          {hover !== null && <span className="ahr-tip" style={{ left: `${x(hover)}%` }}>{plDay(shown[hover].date).slice(0, 5)}: <b>{shown[hover].points}</b></span>}
        </div> : <p className="tiny-note">Historia pojawi się po kilku wpisach.</p>}
        {shown.length > 0 && <small>{plDay(shown[0].date).slice(0, 5)}–{plDay(shown[shown.length - 1].date).slice(0, 5)} · {shown.length} wpisów · najniżej {Math.min(...shown.map((entry) => entry.points))}, najwyżej {Math.max(...shown.map((entry) => entry.points))}</small>}
      </div>
    </div>
  </section>;
}
