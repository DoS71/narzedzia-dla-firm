import { useMemo, useState } from "react";
import { CalendarDays, Check, Truck } from "lucide-react";
import { isoDate, useStoredState } from "./store";
const markets = [{ id: "amazon", name: "Amazon" }, { id: "kaufland", name: "Kaufland" }, { id: "ebay", name: "eBay" }] as const;
type Mark = Partial<Record<(typeof markets)[number]["id"], "wydluzone" | "przywrocone">>;
const pad = (value: number) => String(value).padStart(2, "0");
const ymd = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parse = (date: string) => new Date(`${date}T12:00:00`);
const shift = (date: string, days: number) => { const value = parse(date); value.setDate(value.getDate() + days); return ymd(value); };
function easter(year: number) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return `${year}-${pad(month)}-${pad(day)}`;
}
export function polishHolidays(year: number) {
    const e = easter(year);
    return [
        [`${year}-01-01`, "Nowy Rok"], [`${year}-01-06`, "Trzech Króli"], [e, "Wielkanoc"], [shift(e, 1), "Poniedziałek Wielkanocny"],
        [`${year}-05-01`, "Święto Pracy"], [`${year}-05-03`, "Święto Konstytucji 3 Maja"], [shift(e, 49), "Zielone Świątki"], [shift(e, 60), "Boże Ciało"],
        [`${year}-08-15`, "Wniebowzięcie NMP"], [`${year}-11-01`, "Wszystkich Świętych"], [`${year}-11-11`, "Święto Niepodległości"],
        [`${year}-12-24`, "Wigilia"], [`${year}-12-25`, "Boże Narodzenie"], [`${year}-12-26`, "Drugi dzień Bożego Narodzenia"],
    ].map(([date, name]) => ({ date, name })).sort((a, b) => a.date.localeCompare(b.date));
}
const weekday = (date: string) => parse(date).toLocaleDateString("pl-PL", { weekday: "long" });
const isWeekend = (date: string) => [0, 6].includes(parse(date).getDay());
export function HolidayCalendar({ current }: {
    current: string;
}) {
    const today = isoDate();
    const [marks, setMarks] = useStoredState<Record<string, Mark>>("marketplace:swieta", {});
    const [showPast, setShowPast] = useState(false);
    const year = Number(today.slice(0, 4));
    const blocks = useMemo(() => {
        const days = [...polishHolidays(year), ...polishHolidays(year + 1)];
        const groups: {
            from: string;
            to: string;
            names: string[];
        }[] = [];
        days.filter((day) => !isWeekend(day.date)).forEach((day) => {
            const last = groups.at(-1);
            let joined = false;
            if (last) {
                let probe = shift(last.to, 1);
                while (probe < day.date && isWeekend(probe))
                    probe = shift(probe, 1);
                joined = probe === day.date;
            }
            if (joined && last) {
                last.to = day.date;
                last.names.push(day.name);
            }
            else
                groups.push({ from: day.date, to: day.date, names: [day.name] });
        });
        return groups.map((group) => {
            let from = group.from;
            while (isWeekend(shift(from, -1)))
                from = shift(from, -1);
            let to = group.to;
            while (isWeekend(shift(to, 1)))
                to = shift(to, 1);
            const free = Math.round((parse(to).getTime() - parse(from).getTime()) / 86400000) + 1;
            return { ...group, free, wideFrom: from, wideTo: to, key: group.from };
        });
    }, [year]);
    const upcoming = blocks.filter((block) => block.wideTo >= today);
    const past = blocks.filter((block) => block.wideTo < today);
    const toggle = (key: string, market: (typeof markets)[number]["id"]) => setMarks((all) => {
        const mark = all[key] ?? {};
        const now = mark[market];
        const next = now === undefined ? "wydluzone" : now === "wydluzone" ? "przywrocone" : undefined;
        const updated = { ...mark };
        if (next)
            updated[market] = next;
        else
            delete updated[market];
        return { ...all, [key]: updated };
    });
    const row = (block: (typeof blocks)[number]) => {
        const days = Math.round((parse(block.from).getTime() - parse(today).getTime()) / 86400000);
        const soon = days >= 0 && days <= 10;
        const mark = marks[block.key] ?? {};
        return <li key={block.key} className={`hc-row ${soon ? "is-soon" : ""} ${block.wideTo < today ? "is-past" : ""}`}>
      <div className="hc-date"><b>{block.from === block.to ? `${block.from.slice(8, 10)}.${block.from.slice(5, 7)}` : `${block.from.slice(8, 10)}.${block.from.slice(5, 7)}–${block.to.slice(8, 10)}.${block.to.slice(5, 7)}`}</b><small>{weekday(block.from)}{block.from.slice(0, 4) !== String(year) ? ` · ${block.from.slice(0, 4)}` : ""}</small></div>
      <div className="hc-name"><strong>{block.names.join(" + ")}</strong><small>{block.free > 1 ? `${block.free} dni bez wysyłki (${block.wideFrom.slice(8, 10)}.${block.wideFrom.slice(5, 7)}–${block.wideTo.slice(8, 10)}.${block.wideTo.slice(5, 7)})` : "1 dzień bez wysyłki"}{days >= 0 ? ` · za ${days} dni` : ""}</small></div>
      <div className="hc-marks">{markets.map((market) => <button key={market.id} className={`hc-mark is-${mark[market.id] ?? "brak"} ${market.id === current ? "is-current" : ""}`} onClick={() => toggle(block.key, market.id)} title="Kliknij: wydłużone → przywrócone → brak">{mark[market.id] === "przywrocone" ? <Check size={11}/> : <Truck size={11}/>}{market.name}<em>{mark[market.id] === "wydluzone" ? "wydłużone" : mark[market.id] === "przywrocone" ? "przywrócone" : "do ustawienia"}</em></button>)}</div>
    </li>;
    };
    return <section className="workspace-card hc">
    <header><h3><CalendarDays size={16}/>Święta w Polsce — czas dostawy na marketplace’ach</h3>
      <p className="tiny-note">Wspólny kalendarz dla Amazona, Kauflanda i eBaya. Przed świętem wydłuż czas wysyłki (handling time) na każdym serwisie i kliknij go tutaj („wydłużone”), po święcie przywróć i kliknij jeszcze raz („przywrócone”). Na żółto: święta w ciągu 10 dni.</p></header>
    <ul className="hc-list">{upcoming.map(row)}</ul>
    {past.length > 0 && <button className="mini-link" onClick={() => setShowPast(!showPast)}>{showPast ? "ukryj minione" : `pokaż minione (${past.length})`}</button>}
    {showPast && <ul className="hc-list">{past.map(row)}</ul>}
  </section>;
}
