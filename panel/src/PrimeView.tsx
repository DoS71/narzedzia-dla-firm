import { Fragment, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, ChevronDown, Crown, ExternalLink, FileJson, Plus, ShieldOff, X } from "lucide-react";
import { isoDate, useStoredState } from "./store";
type Order = {
    order_id: string;
    kraj?: string;
    plz?: string;
    opis?: string;
};
type Warning = {
    nr: number;
    tydzien_od: string | null;
    tydzien_do: string | null;
    wynik: string | null;
    mail?: string;
    za_co?: string;
    zamowienia: Order[];
};
type WeekStatus = "przeszedl" | "nie_przeszedl" | "w_ocenie";
type Week = {
    od: string;
    do: string;
    wynik?: string;
    status: WeekStatus;
    uwaga?: string;
};
type Metric = {
    id: string;
    nazwa: string;
    nazwa_amazon?: string;
    prog?: string;
    ostrzezenia: Warning[];
    tygodnie: Week[];
    uwaga?: string;
};
type HistoryWeek = {
    od: string;
    do: string;
    paczki?: number;
    vtr?: number;
    vtr_defekty?: number;
    otd?: number;
    otd_jedn?: string;
    anul?: number;
    ostrzezenie?: string;
    status?: string;
};
export type PrimeData = {
    stan_na: string;
    zrodlo?: string;
    historia_tygodni?: HistoryWeek[];
    rynek: string;
    tier: string;
    linki: Record<string, string>;
    zasady: Record<string, string | number>;
    wskazniki: Metric[];
};
const seed: PrimeData = { "stan_na": "", "rynek": "DE", "tier": "Standard", "linki": {}, "zasady": {}, "wskazniki": [] };
const parse = (date: string) => new Date(`${date}T12:00:00`);
const shift = (date: string, days: number) => { const value = parse(date); value.setDate(value.getDate() + days); return isoDate(value); };
const between = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86400000);
const dm = (date: string) => `${Number(date.slice(8, 10))}.${date.slice(5, 7)}`;
const range = (from: string, to: string) => (from.slice(5, 7) === to.slice(5, 7) ? `${Number(from.slice(8, 10))}–${dm(to)}` : `${dm(from)}–${dm(to)}`);
const pretty = (value?: string | null) => (value ?? "").replace(/(\d)\.(\d)/g, "$1,$2");
const goal = (value?: string) => pretty(value).replace(/>=\s*/g, "≥ ").replace(/<=\s*/g, "≤ ");
const unsure = (text?: string | null) => !!text && /DO POTWIERDZENIA/i.test(text);
const strip = (text?: string | null) => (text ?? "").replace(/DO POTWIERDZENIA\s*[-–—:]?\s*/i, "").trim();
type State = {
    metric: Metric;
    level: number;
    nr: number;
    last?: Warning;
    end?: string;
    days?: number;
    reset: boolean;
};
function stateOf(metric: Metric, today: string, windowDays: number, suspendAt: number): State {
    const last = [...metric.ostrzezenia].sort((a, b) => b.nr - a.nr)[0];
    if (!last)
        return { metric, level: 0, nr: 0, reset: false };
    if (!last.tydzien_do)
        return { metric, level: Math.min(last.nr, suspendAt), nr: last.nr, last, reset: false };
    const end = shift(last.tydzien_do, windowDays);
    if (today > end)
        return { metric, level: 0, nr: last.nr, last, end, reset: true };
    return { metric, level: Math.min(last.nr, suspendAt), nr: last.nr, last, end, days: between(today, end), reset: false };
}
const levels = [
    { label: "czysto", cls: "is-ok" }, { label: "1. ostrzeżenie", cls: "is-warn" }, { label: "2. ostrzeżenie", cls: "is-bad" }, { label: "ZAWIESZONY", cls: "is-dead" },
];
const weekIcon: Record<WeekStatus | "biezacy" | "przyszly", string> = { przeszedl: "✅", nie_przeszedl: "❌", w_ocenie: "⏳", biezacy: "⏳", przyszly: "⏳" };
const weekLabel: Record<WeekStatus, string> = { przeszedl: "przeszedł", nie_przeszedl: "nie przeszedł", w_ocenie: "w ocenie" };
function Unsure({ text }: {
    text?: string | null;
}) { return unsure(text) ? <em className="sfp-unsure">do potwierdzenia</em> : null; }
export function PrimeView() {
    const [data, setData] = useStoredState<PrimeData>("amazon:prime-sfp-v2", seed);
    const [open, setOpen] = useState<Record<string, boolean>>({});
    const [rules, setRules] = useState(false);
    const [editing, setEditing] = useState<"ostrzezenie" | "tydzien" | "json" | null>(null);
    const today = isoDate();
    const windowDays = Number(data.zasady?.okno_dni) || 28;
    const suspendAt = Number(data.zasady?.zawieszenie_przy_nr) || 3;
    const states = data.wskazniki.map((metric) => stateOf(metric, today, windowDays, suspendAt))
        .sort((a, b) => b.level - a.level || (a.days ?? 999) - (b.days ?? 999));
    const worst = states[0]?.level ?? 0;
    const alarms = states.filter((state) => state.level === 2 && state.end);
    const focus = states.find((state) => state.level > 0 && state.end && state.last?.tydzien_do);
    const link = (key: string) => data.linki?.[key];
    const orderUrl = (id: string) => (link("zamowienie") ?? "").replace("{order_id}", encodeURIComponent(id));
    const axis = focus ? Array.from({ length: Math.round(windowDays / 7) }, (_, index) => {
        const od = shift(focus.last!.tydzien_do!, 1 + index * 7);
        const to = shift(od, 6);
        const week = focus.metric.tygodnie.find((item) => item.od === od);
        const status: keyof typeof weekIcon = week?.status ?? (today >= od && today <= to ? "biezacy" : today < od ? "przyszly" : "w_ocenie");
        return { od, to, week, status, current: today >= od && today <= to };
    }) : [];
    return <section className={`workspace-card sfp sfp-level-${worst}`}>
    <header className="sfp-head">
      <h3><Crown size={16}/>PRIME (SFP) <span>· {data.rynek} · {data.tier}</span></h3>
      <span className={`sfp-badge ${worst >= suspendAt ? "is-dead" : "is-live"}`}>● {worst >= suspendAt ? "ZAWIESZONY" : "AKTYWNY"}</span>
      <small>stan na {dm(data.stan_na)}</small>
    </header>
    {alarms.map((state) => <p key={state.metric.id} className="sfp-alarm"><AlertTriangle size={15}/><b>{state.metric.nazwa}:</b> 1 krok do zawieszenia — wszystkie tygodnie muszą przejść do {dm(state.end!)} (ok.)</p>)}

    <div className="sfp-rows">{states.map((state) => {
            const metric = state.metric;
            const lastWeek = [...metric.tygodnie].sort((a, b) => b.od.localeCompare(a.od))[0];
            const info = levels[Math.min(state.level, 3)];
            return <Fragment key={metric.id}><div className={`sfp-row ${info.cls}`}>
        <div className="sfp-name"><strong>{metric.nazwa}</strong><small>{metric.nazwa_amazon}{metric.prog ? ` · próg ${unsure(metric.prog) ? "" : goal(metric.prog)}` : ""}<Unsure text={metric.prog}/></small>
          {lastWeek && <small className="sfp-last">ostatni: {range(lastWeek.od, lastWeek.do)} {pretty(lastWeek.wynik)} {lastWeek.status === "w_ocenie" ? <em className="sfp-chip is-pending">w ocenie</em> : lastWeek.status === "nie_przeszedl" ? <em className="sfp-chip is-bad">nie przeszedł</em> : null}</small>}</div>
        <span className="sfp-dots" title={`poziom ${state.level} z ${suspendAt}`}>{Array.from({ length: suspendAt }, (_, index) => <i key={index} className={index < state.level ? "is-on" : ""}/>)}</span>
        <span className={`sfp-chip ${info.cls}`}>{info.label}</span>
        <span className="sfp-until">{state.level > 0 && state.end ? <>do {dm(state.end)} · {state.days} {state.days === 1 ? "dzień" : "dni"} <small>(ok.)</small></> : state.level > 0 ? <em className="sfp-unsure">data do potwierdzenia</em> : state.reset ? <small>reset po {dm(state.end!)} — historia wyszarzona</small> : null}</span>
        <button type="button" className="mini-link" onClick={() => setOpen((all) => ({ ...all, [metric.id]: !all[metric.id] }))}>historia<ChevronDown size={12} className={open[metric.id] ? "is-open" : ""}/></button>
      </div>
      {open[metric.id] && <div className={`sfp-history ${state.reset ? "is-reset" : ""}`}>
        {metric.ostrzezenia.length ? <table><thead><tr><th>Nr</th><th>Tydzień</th><th>Wynik</th><th>Za co</th><th>Zamówienia</th></tr></thead>
          <tbody>{[...metric.ostrzezenia].sort((a, b) => b.nr - a.nr).map((warning) => <tr key={warning.nr}><td><b>{warning.nr}.</b>{warning.mail && <small>mail {dm(warning.mail)}</small>}</td><td>{warning.tydzien_od && warning.tydzien_do ? range(warning.tydzien_od, warning.tydzien_do) : <em className="sfp-unsure">do potwierdzenia</em>}</td><td>{pretty(warning.wynik) || "—"}</td>
            <td>{strip(warning.za_co) || "—"}<Unsure text={warning.za_co}/></td>
            <td>{warning.zamowienia.length ? warning.zamowienia.map((order) => <div key={order.order_id} className="sfp-order"><a href={orderUrl(order.order_id)} target="_blank" rel="noreferrer">{order.order_id}</a><small>{[order.kraj, order.plz].filter(Boolean).join(" ")}{order.opis ? ` · ${order.opis}` : ""}</small></div>) : "—"}</td></tr>)}</tbody></table>
                        : <p className="tiny-note">Brak ostrzeżeń.</p>}
        {metric.tygodnie.length > 0 && <table className="sfp-weeks"><thead><tr><th>Tydzień</th><th>Wynik</th><th>Status</th><th>Uwaga</th></tr></thead>
          <tbody>{[...metric.tygodnie].sort((a, b) => b.od.localeCompare(a.od)).map((week) => <tr key={week.od}><td>{range(week.od, week.do)}</td><td>{pretty(week.wynik) || "—"}</td><td>{weekIcon[week.status]} {weekLabel[week.status]}</td><td>{week.uwaga || "—"}</td></tr>)}</tbody></table>}
      </div>}</Fragment>;
        })}</div>

    {focus && <div className="sfp-axis"><small>Tygodnie do przejścia · {focus.metric.nazwa}</small>
      <div>{axis.map((week) => <span key={week.od} className={`sfp-week is-${week.status} ${week.current ? "is-current" : ""}`} title={week.week ? `${weekLabel[week.week.status]}${week.week.wynik ? ` · ${week.week.wynik}` : ""}` : week.current ? "w trakcie" : "przyszły"}>{range(week.od, week.to)} {weekIcon[week.status]}</span>)}</div></div>}

    {(data.historia_tygodni?.length ?? 0) > 1 && <HistoryChart weeks={data.historia_tygodni!}/>}
    <div className="sfp-links">
      {link("dashboard") && <a className="secondary-button compact-button" href={link("dashboard")} target="_blank" rel="noreferrer">Dashboard SFP<ExternalLink size={12}/></a>}
      {link("bezpiecznik_wylacz_prime") && <a className="secondary-button compact-button sfp-fuse" href={link("bezpiecznik_wylacz_prime")} target="_blank" rel="noreferrer"><ShieldOff size={13}/>Wyłącz Prime (bezpiecznik)<ExternalLink size={12}/></a>}
      <button type="button" className="secondary-button compact-button" onClick={() => setRules(!rules)}>Zasady<ChevronDown size={12} className={rules ? "is-open" : ""}/></button>
      <span className="sfp-edit"><button type="button" className="mini-link" onClick={() => setEditing("ostrzezenie")}><Plus size={12}/>ostrzeżenie</button><button type="button" className="mini-link" onClick={() => setEditing("tydzien")}><Plus size={12}/>wynik tygodnia</button><button type="button" className="mini-link" onClick={() => setEditing("json")}><FileJson size={12}/>JSON</button></span>
    </div>
    {rules && <ul className="sfp-rules">
      <li>Amazon ocenia każdy wskaźnik osobno, co tydzień od niedzieli do soboty; paczka liczy się do tygodnia obiecanej daty dostawy.</li>
      <li>Tydzień poniżej progu = 1. ostrzeżenie. Kolejny nieudany tydzień w ciągu {windowDays} dni od ostrzeżenia = 2. ostrzeżenie.</li>
      <li>Kolejny nieudany tydzień w ciągu {windowDays} dni od 2. ostrzeżenia = zawieszenie: oferty tracą Prime, powrót tylko przez nowy okres próbny.</li>
      <li>Reset: {windowDays} dni bez nieudanego tygodnia tego wskaźnika (liczone od soboty tygodnia z ostatnim ostrzeżeniem) = poziom 0; kolejny błąd to znów 1. ostrzeżenie. Data jest orientacyjna.</li>
      <li>Wynik tygodnia przychodzi mailem {data.zasady?.opoznienie_wyniku_dni ?? "8–9"} dni po sobocie — do tego czasu tydzień jest „w ocenie”.</li>
      <li>Wszystkie defekty VTR w historii = pusta metoda wysyłki (Ship method) w Amazonie i zero skanów. Paczki z metodą DHL zawsze mają ważny tracking. Kontrola dzienna: żadne potwierdzone zamówienie bez metody DHL i bez numeru JJD…</li>
      <li>Numer ostrzeżenia wpisujemy z maila Amazona; poziom po resecie panel liczy sam. {link("pomoc_wymagania") && <a href={link("pomoc_wymagania")} target="_blank" rel="noreferrer">Wymagania Amazona ↗</a>}</li>
    </ul>}
    {data.zrodlo && <p className="sfp-source">Źródło: {data.zrodlo} · stan na {dm(data.stan_na)}</p>}
    {editing && <PrimeEditor kind={editing} data={data} onSave={(next) => { setData(next); setEditing(null); }} onClose={() => setEditing(null)}/>}
  </section>;
}
function HistoryChart({ weeks }: {
    weeks: HistoryWeek[];
}) {
    const list = [...weeks].sort((a, b) => a.od.localeCompare(b.od));
    const width = 720, height = 190, left = 34, right = 14, top = 26, bottom = 30;
    const values = list.flatMap((week) => [week.vtr, week.otd]).filter((value): value is number => typeof value === "number");
    const min = Math.min(90, Math.floor(Math.min(...values))), max = 100;
    const x = (index: number) => left + (list.length < 2 ? 0 : (index / (list.length - 1)) * (width - left - right));
    const y = (value: number) => top + ((max - value) / (max - min)) * (height - top - bottom);
    const series = [{ key: "vtr" as const, label: "VTR %", color: "#a78bfa", limit: 99 }, { key: "otd" as const, label: "OTD %", color: "#5ec8d8", limit: 92 }];
    const pending = (week: HistoryWeek) => week.status === "w_ocenie";
    return <div className="sfp-chart">
    <div className="sfp-chart-head"><small>Historia tygodni</small>{series.map((line) => <span key={line.key}><i style={{ background: line.color }}/>{line.label} <em>próg {line.limit}%</em></span>)}<span><i className="is-dot"/>ostrzeżenie</span></div>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Historia tygodni VTR i OTD">
      {[min, (min + max) / 2, max].map((tick) => <g key={tick}><line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} className="sfp-grid"/><text x={left - 6} y={y(tick) + 3} className="sfp-axis-label" textAnchor="end">{Math.round(tick)}</text></g>)}
      {series.map((line) => <line key={`limit-${line.key}`} x1={left} x2={width - right} y1={y(line.limit)} y2={y(line.limit)} stroke={line.color} strokeDasharray="5 4" strokeOpacity={0.7}/>)}
      {series.map((line) => {
            const points = list.map((week, index) => ({ index, value: week[line.key], week })).filter((point): point is {
                index: number;
                value: number;
                week: HistoryWeek;
            } => typeof point.value === "number");
            const solid = points.filter((point) => !pending(point.week));
            const last = points[points.length - 1];
            const before = solid[solid.length - 1];
            return <g key={line.key}>
          <polyline points={solid.map((point) => `${x(point.index)},${y(point.value)}`).join(" ")} fill="none" stroke={line.color} strokeWidth={2.2} strokeLinejoin="round"/>
          {last && before && pending(last.week) && <line x1={x(before.index)} y1={y(before.value)} x2={x(last.index)} y2={y(last.value)} stroke={line.color} strokeWidth={2.2} strokeDasharray="3 3" strokeOpacity={0.45}/>}
          {points.map((point) => <circle key={point.index} cx={x(point.index)} cy={y(point.value)} r={3.2} fill={line.color} fillOpacity={pending(point.week) ? 0.4 : 1}><title>{`${range(point.week.od, point.week.do)} · ${line.label} ${pretty(point.value.toFixed(2))}%${pending(point.week) ? " (w ocenie)" : ""}`}</title></circle>)}
        </g>;
        })}
      {list.map((week, index) => {
            if (!week.ostrzezenie)
                return null;
            const which = /OTD/i.test(week.ostrzezenie) ? "otd" : "vtr";
            const value = week[which];
            if (typeof value !== "number")
                return null;
            return <g key={`warn-${week.od}`}><circle cx={x(index)} cy={y(value)} r={6} fill="#e5484d" stroke="#0f1218" strokeWidth={2}/><text x={x(index)} y={y(value) + (which === "otd" ? 18 : -10)} textAnchor="middle" className="sfp-warn-label">{week.ostrzezenie}</text></g>;
        })}
      {list.map((week, index) => <text key={`x-${week.od}`} x={x(index)} y={height - 10} textAnchor="middle" className={`sfp-axis-label ${pending(week) ? "is-pending" : ""}`}>{dm(week.od)}</text>)}
    </svg>
  </div>;
}
function PrimeEditor({ kind, data, onSave, onClose }: {
    kind: "ostrzezenie" | "tydzien" | "json";
    data: PrimeData;
    onSave: (data: PrimeData) => void;
    onClose: () => void;
}) {
    const [error, setError] = useState("");
    const withMetric = (id: string, change: (metric: Metric) => Metric): PrimeData => ({ ...data, stan_na: isoDate(), wskazniki: data.wskazniki.map((metric) => (metric.id === id ? change(metric) : metric)) });
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const get = (name: string) => String(form.get(name) ?? "").trim();
        if (kind === "json") {
            try {
                const next = JSON.parse(get("json")) as PrimeData;
                if (!Array.isArray(next.wskazniki))
                    throw new Error("brak listy „wskazniki”");
                onSave(next);
            }
            catch (problem) {
                setError(problem instanceof Error ? problem.message : "Błędny JSON");
            }
            return;
        }
        const id = get("metric");
        if (kind === "ostrzezenie") {
            const orders: Order[] = get("orders").split("\n").map((line) => line.trim()).filter(Boolean).map((line) => { const [order_id, ...rest] = line.split(/\s+/); const kraj = /^[A-Z]{2}$/.test(rest[0] ?? "") ? rest.shift() : undefined; const plz = /^\d{3,5}$/.test(rest[0] ?? "") ? rest.shift() : undefined; return { order_id, kraj, plz, opis: rest.join(" ") || undefined }; });
            const warning: Warning = { nr: Number(get("nr")) || 1, tydzien_od: get("od") || null, tydzien_do: get("do") || null, wynik: get("wynik") || null, mail: get("mail") || undefined, za_co: get("za_co") || undefined, zamowienia: orders };
            onSave(withMetric(id, (metric) => ({ ...metric, ostrzezenia: [...metric.ostrzezenia.filter((item) => item.nr !== warning.nr), warning] })));
            return;
        }
        const week: Week = { od: get("od"), do: get("do") || shift(get("od"), 6), wynik: get("wynik") || undefined, status: (get("status") as WeekStatus) || "w_ocenie", uwaga: get("uwaga") || undefined };
        if (!week.od)
            return;
        onSave(withMetric(id, (metric) => ({ ...metric, tygodnie: [...metric.tygodnie.filter((item) => item.od !== week.od), week] })));
    };
    const metricSelect = <label>Wskaźnik<select name="metric" defaultValue={data.wskazniki[0]?.id}>{data.wskazniki.map((metric) => <option key={metric.id} value={metric.id}>{metric.nazwa}</option>)}</select></label>;
    return createPortal(<div className="modal-layer" onMouseDown={onClose}><form className={`form-modal ${kind === "json" ? "wide-modal" : ""}`} onSubmit={submit} onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>{kind === "json" ? "Dane Prime (SFP) — JSON" : kind === "ostrzezenie" ? "Nowe ostrzeżenie (z maila Amazona)" : "Wynik tygodnia"}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    {kind === "json" ? <label>Wszystkie dane karty — możesz poprawić i zapisać<textarea name="json" rows={22} className="sfp-json" defaultValue={JSON.stringify(data, null, 2)}/></label>
            : kind === "ostrzezenie" ? <>{metricSelect}
        <div className="form-row"><label>Nr ostrzeżenia (z maila)<select name="nr" defaultValue="1"><option value="1">1.</option><option value="2">2.</option><option value="3">3. (zawieszenie)</option></select></label><label>Mail z dnia<input name="mail" type="date" defaultValue={isoDate()}/></label></div>
        <div className="form-row"><label>Tydzień od (niedziela)<input name="od" type="date"/></label><label>do (sobota)<input name="do" type="date"/></label></div>
        <label>Wynik<input name="wynik" placeholder="np. 91.86% (79/86)"/></label>
        <label>Za co<textarea name="za_co" rows={2}/></label>
        <label>Zamówienia (jedno w linii: numer kraj kod opis)<textarea name="orders" rows={4} placeholder={"303-0000000-0000001 AT 1190 brak metody\n303-0000000-0000001 DE"}/></label></>
                : <>{metricSelect}
        <div className="form-row"><label>Tydzień od (niedziela)<input name="od" type="date" required/></label><label>do (sobota)<input name="do" type="date"/></label></div>
        <div className="form-row"><label>Wynik<input name="wynik" placeholder="np. 99.01% (101/102)"/></label><label>Status<select name="status" defaultValue="w_ocenie"><option value="w_ocenie">w ocenie</option><option value="przeszedl">przeszedł</option><option value="nie_przeszedl">nie przeszedł</option></select></label></div>
        <label>Uwaga<textarea name="uwaga" rows={2}/></label>
        <p className="tiny-note">Ten sam tydzień (ta sama niedziela) nadpisuje poprzedni wpis — tak zmienisz „w ocenie” na wynik z maila.</p></>}
    {error && <p className="sfp-error">{error}</p>}
    <div className="form-actions"><button type="button" className="secondary-button" onClick={onClose}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
  </form></div>, document.body);
}
