import { useFirmaTasks, type TaskArea } from "./FirmaTasks";
import { HealthPanel, levelOf, metrics as healthMetrics, rateOf, useHealth } from "./AccountHealth";
import { createPortal } from "react-dom";
import { Fragment, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowRight, CircleHelp, BarChart3, CalendarClock, CalendarRange, Check, Clock, Flame, Info, ListChecks, Package, RotateCcw, Sparkles, TrendingUp } from "lucide-react";
import { needsNotion, type Source } from "./SourceBadge";
import { DataScopeContext, isoDate, loadBlob, useStoredState } from "./store";
import type { PriceChange } from "./PriceCalendar";
import { periodDays, type Cadence } from "./CadenceView";
import { downloadedOf, filesFor, orderDays, tooEarly, txSummary, useAllOrders, useTransactions, type ImportIndex, type OrderDay, type TxRow } from "./amazonOrders";
import { businessBlobKey, businessIndexKey, euro, num, returnsKey, salesByProduct, salesKey, type BusinessIndex, type BusinessReport, type Returns, type SalesReport } from "./amazonReports";
import type { PriceList } from "./priceList";
import type { WeekSummary } from "./KauflandDashboard";
type Metric = "sprzedaz" | "zamowienia" | "shipped" | "sztuki" | "produkty" | "zwroty";
const metrics: {
    id: Metric;
    label: string;
}[] = [
    { id: "sprzedaz", label: "Sprzedaż produktów €" }, { id: "zamowienia", label: "Pozycje zamówień" }, { id: "shipped", label: "Paczki wysłane" }, { id: "sztuki", label: "Sztuki" }, { id: "produkty", label: "Produkty" }, { id: "zwroty", label: "Zwroty" },
];
const parse = (date: string) => new Date(`${date}T12:00:00`);
const shortDay = (date: string) => parse(date).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
const weekdayName = (date: string) => parse(date).toLocaleDateString("pl-PL", { weekday: "short" });
const periodLabel = (cadence: Cadence, period: string) => (cadence === "miesiac"
    ? parse(`${period}-15`).toLocaleDateString("pl-PL", { month: "long", year: "numeric" })
    : `${shortDay(period)}–${shortDay(periodDays(cadence, period).at(-1) ?? period)}`);
const weekStart = (date: string) => { const value = parse(date); value.setDate(value.getDate() - ((value.getDay() + 6) % 7)); return isoDate(value); };
export type Point = {
    key: string;
    label: string;
    sub: string;
    value: number | null;
};
export function ColumnChart({ points, format, empty, color }: {
    points: Point[];
    format: (value: number) => string;
    empty: string;
    color?: string;
}) {
    const [hover, setHover] = useState<number | null>(null);
    const known = points.filter((point) => point.value !== null) as (Point & {
        value: number;
    })[];
    if (!known.length)
        return <p className="dash-empty">{empty}</p>;
    const max = Math.max(...known.map((point) => point.value), 0) || 1;
    const top = known.reduce((best, point) => (point.value > best.value ? point : best), known[0]);
    const dense = points.length > 14;
    const x = (index: number) => ((index + 0.5) / points.length) * 100;
    const y = (value: number) => 96 - (value / max) * 88;
    const segments: string[][] = [];
    let run: string[] = [];
    points.forEach((point, index) => { if (point.value === null) {
        if (run.length)
            segments.push(run);
        run = [];
    }
    else
        run.push(`${x(index)},${y(point.value)}`); });
    if (run.length)
        segments.push(run);
    const area = segments.map((segment) => { const first = segment[0].split(",")[0]; const last = segment[segment.length - 1].split(",")[0]; return `M${first},96 L${segment.join(" L")} L${last},96 Z`; }).join(" ");
    return <div className="dash-chart" style={color ? { "--chart": color } as React.CSSProperties : undefined} onMouseLeave={() => setHover(null)}>
    <div className="dash-grid"><span>{format(max)}</span><span>{format(max / 2)}</span><span>0</span></div>
    <div className="dash-plot">
      <div className="dash-plot-area">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line x1="0" x2="100" y1="52" y2="52" className="dash-gridline" vectorEffect="non-scaling-stroke"/>
          <path d={area} className="dash-area"/>
          {segments.map((segment) => <polyline key={segment[0]} points={segment.join(" ")} className="dash-line" vectorEffect="non-scaling-stroke"/>)}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1="0" y2="96" className="dash-cross" vectorEffect="non-scaling-stroke"/>}
        </svg>
        {points.map((point, index) => point.value === null ? <i key={point.key} className="dash-missing" style={{ left: `${x(index)}%` }}>brak danych</i> : <i key={point.key} className={`dash-dot ${hover === index ? "is-on" : ""}`} style={{ left: `${x(index)}%`, top: `${y(point.value)}%` }}>
          {point.key === top.key && <b>{format(point.value)}</b>}</i>)}
        <div className="dash-hits">{points.map((point, index) => <span key={point.key} onMouseEnter={() => setHover(index)}/>)}</div>
      </div>
      <div className="dash-labels">{points.map((point, index) => <small key={point.key}>{dense ? (index % 3 === 0 ? point.label : "") : point.label}</small>)}</div>
    </div>
    {hover !== null && <div className={`dash-tooltip ${(hover + 0.5) / points.length > 0.75 ? "is-left" : (hover + 0.5) / points.length < 0.2 ? "is-right" : ""}`} style={{ left: `calc(${((hover + 0.5) / points.length) * 100}% + 40px)` }}><strong>{points[hover].sub}</strong><span>{points[hover].value === null ? "brak danych" : format(points[hover].value as number)}</span></div>}
  </div>;
}
export function Delta({ now, before }: {
    now: number;
    before?: number;
}) {
    if (before === undefined || !before)
        return null;
    const change = ((now - before) / before) * 100;
    if (Math.abs(change) < 0.05)
        return <em className="is-flat">= 0%</em>;
    return <em className={change >= 0 ? "is-up" : "is-down"}>{change >= 0 ? "▲" : "▼"} {num(Math.abs(change))}%</em>;
}
type ReportSum = {
    sales: number;
    orders: number;
    units: number;
    sessions: number;
    refunds?: number;
    shipped?: number;
    shippedUnits?: number;
    shippedSales?: number;
};
type ReportFact = {
    label: string;
    source: string;
    value: string;
    raw: number;
    prev?: number;
    note?: string;
    hint?: string;
};
function reportFacts(now: ReportSum, before?: ReportSum, src = "Business Report"): ReportFact[] {
    const perItem = (sum?: ReportSum) => (sum?.orders ? sum.sales / sum.orders : undefined);
    const conversion = (sum?: ReportSum) => (sum?.sessions ? (sum.units / sum.sessions) * 100 : undefined);
    return [
        { label: "Sprzedaż produktów (bez wysyłki)", source: `${src}: Ordered Product Sales`, value: euro(now.sales), raw: now.sales, prev: before?.sales, hint: "brutto, bez anulowanych, bez opłat za wysyłkę" },
        { label: "Pozycje zamówień", source: `${src}: Total order items`, value: num(now.orders), raw: now.orders, prev: before?.orders, hint: "pozycje bez anulowanych; zamówienie z 2 SKU = 2 pozycje" },
        { label: "Sztuki (opak.)", source: `${src}: Units ordered`, value: num(now.units), raw: now.units, prev: before?.units },
        { label: "Śr. sprzedaż na pozycję", source: `${src}: Average sales per order item`, value: perItem(now) !== undefined ? euro(perItem(now)!) : "—", raw: perItem(now) ?? 0, prev: perItem(before) },
        { label: "Sesje", source: `${src}: Sessions – Total`, value: now.sessions ? num(now.sessions) : "—", raw: now.sessions, prev: before?.sessions || undefined },
        { label: "Konwersja (sztuki / sesje)", source: `${src}: Unit Session Percentage`, value: conversion(now) !== undefined ? `${num(conversion(now)!)}%` : "—", raw: conversion(now) ?? 0, prev: conversion(before) },
        { label: "Zwroty zaksięgowane w okresie (szt.)", source: `${src}: Units refunded`, value: now.refunds !== undefined ? num(now.refunds) : "—", raw: now.refunds ?? 0, prev: before?.refunds, note: now.refunds !== undefined && now.units ? `${num((now.refunds / now.units) * 100)}% sztuk` : undefined, hint: "dotyczą zwykle wcześniejszych zamówień" },
        { label: "Paczki wysłane (wg dnia wysyłki)", source: `${src}: Orders shipped`, value: now.shipped !== undefined ? num(now.shipped) : "—", raw: now.shipped ?? 0, prev: before?.shipped,
            note: now.shipped === undefined ? "wgraj plik By Date ponownie" : [now.shippedUnits !== undefined && `${num(now.shippedUnits)} szt.`, now.shippedSales !== undefined && euro(now.shippedSales)].filter(Boolean).join(" · ") || undefined, hint: "to nie są zamówienia z tego okresu; w poniedziałki wchodzi weekend" },
    ];
}
const tileInfo: Record<string, {
    short: string;
    long: string;
}> = {
    "Sprzedaż produktów (bez wysyłki)": { short: "Wartość produktów z zamówień złożonych w tym okresie.", long: "Business Report → Ordered Product Sales. Kwota brutto (z VAT) za produkty z zamówień złożonych w tych dniach, bez anulowanych. Bez opłat za wysyłkę, które płaci klient — to ok. 17% przychodu (patrz „Przychód z wysyłką”). Dzień = data złożenia zamówienia, czas niemiecki." },
    "Pozycje zamówień": { short: "Ile pozycji (linii) było w zamówieniach.", long: "Total order items: każde SKU w zamówieniu to osobna pozycja — zamówienie z 2 różnymi produktami = 2 pozycje. Bez anulowanych. To NIE jest liczba zamówień (ta jest w kafelku „Zamówienia”, z All Orders)." },
    "Sztuki (opak.)": { short: "Ile opakowań (ofert) klienci zamówili.", long: "Units ordered: suma ilości ze wszystkich pozycji. Jedna sztuka = jedna oferta, np. paczka 5er liczy się jako 1. Ile kartonów jest w środku, pokazuje wykres „Produkty” (opakowania × ilość w paczce z cennika)." },
    "Śr. sprzedaż na pozycję": { short: "Średnia wartość jednej pozycji zamówienia.", long: "Sprzedaż produktów ÷ pozycje zamówień, bez wysyłki. Rośnie, gdy klienci biorą większe paczki albo droższe produkty; spada przy przecenach i małych zamówieniach." },
    "Sesje": { short: "Ile wizyt klientów było na Twoich ofertach.", long: "Sessions – Total: wizyty na stronach produktów (przeglądarka + aplikacja). Jedna osoba oglądająca ofertę kilka razy w ciągu 24 h = jedna sesja tej oferty." },
    "Konwersja (sztuki / sesje)": { short: "Ile sztuk sprzedaje się na 100 wizyt.", long: "Unit Session Percentage = sztuki ÷ sesje × 100. To sztuki, nie zamówienia — jedno duże zamówienie podbija konwersję. Spada, gdy przychodzi więcej przypadkowego ruchu albo cena / termin dostawy są mniej konkurencyjne." },
    "Zwroty zaksięgowane w okresie (szt.)": { short: "Ile sztuk zwrócono (zaksięgowano zwrot) w tym okresie.", long: "Units refunded: zwroty rozliczone w tych dniach. Zwykle dotyczą zamówień z wcześniejszych tygodni, więc nie porównuj ich 1:1 ze sprzedażą tego okresu. % = zwroty ÷ sztuki zamówione." },
    "Paczki wysłane (wg dnia wysyłki)": { short: "Ile zamówień wysłano w tym okresie.", long: "Orders shipped: liczone wg dnia potwierdzenia wysyłki, nie złożenia — to nie są zamówienia z tego okresu. W poniedziałki wchodzi weekend. Obok: sztuki i wartość wysłanych produktów (Shipped product sales)." },
    "Przychód z wysyłką": { short: "Ile klienci zapłacili łącznie: produkty + wysyłka − rabaty.", long: "All Orders: item-price + shipping-price + item-promotion-discount dla zamówień złożonych w okresie, bez anulowanych. Pełny przychód, którego Business Report nie pokazuje (wysyłka to ok. 17%). Nie odejmuje opłat Amazona — te są w „Koszty Amazona”." },
    "Zamówienia": { short: "Ile różnych zamówień złożono w tym okresie.", long: "All Orders: unikalne numery zamówień wg daty złożenia (czas niemiecki), bez anulowanych. Wysłane = status Shipped, oczekujące = jeszcze niewysłane (Pending / Unshipped). Tę samą definicję ma tabela „Ilość zamówień”." },
    "Anulowane": { short: "Ile zamówień anulowano i jaki to procent wszystkich.", long: "All Orders: zamówienia, których wszystkie pozycje mają status Cancelled (anulował klient albo Amazon). % = anulowane ÷ (zamówienia + anulowane). Średnio ok. 8%, w szczytach do 20%. Zmiana ▲▼ dotyczy procentu — ▼ to dobrze." },
    "Koszty Amazona": { short: "Jaki procent przychodu zabiera Amazon.", long: "Raport transakcji: (prowizje + reklama + zwroty) ÷ (sprzedaż + wysyłka). Prowizje = Verkaufsgebühren, reklama = Servicegebühr „Werbekosten”, zwroty = oddane kwoty z Erstattung. Transakcje księgują się w dniu wysyłki, nie zamówienia (w weekend ich nie ma, wpadają w poniedziałek). „Z 1 € na konto” = netto ÷ przychód." },
    "Wypłata / wstrzymane": { short: "Ile Amazon przelał na konto i ile jeszcze trzyma.", long: "Raport transakcji: wiersze Übertrag to przelewy na konto — każdy wypłaca poprzednie rozliczenie. Wstrzymane = transakcje „Verzögert”, które Amazon oddaje dopiero po doręczeniu paczki." },
};
export function TileHelp({ label, source }: {
    label: string;
    source?: string;
}) {
    const info = tileInfo[label];
    const [at, setAt] = useState<{
        left: number;
        top: number;
        up: boolean;
    } | null>(null);
    if (!info && !source)
        return null;
    const show = (event: {
        currentTarget: HTMLElement;
    }) => {
        const box = event.currentTarget.getBoundingClientRect();
        const width = 320;
        const up = box.bottom + 260 > window.innerHeight && box.top > 260;
        setAt({ left: Math.max(8, Math.min(box.left - 12, window.innerWidth - width - 8)), top: up ? box.top - 8 : box.bottom + 8, up });
    };
    return <span className="dash-help" tabIndex={0} aria-label={`Co to jest: ${label}`} onMouseEnter={show} onFocus={show} onMouseLeave={() => setAt(null)} onBlur={() => setAt(null)}><CircleHelp size={13}/>
    {at && createPortal(<span className={`dash-help-pop ${at.up ? "is-up" : ""}`} role="tooltip" style={{ left: at.left, top: at.top }}>{info && <b>{info.short}</b>}{info && <span>{info.long}</span>}{source && <small>źródło: {source}</small>}</span>, document.body)}</span>;
}
type OrderSum = OrderDay & {
    days: number;
};
const sumOrders = (map: Record<string, OrderDay>, days: string[]): OrderSum | undefined => {
    const got = days.filter((day) => map[day]);
    if (!got.length)
        return undefined;
    return got.reduce((all, day) => { const one = map[day]; return { orders: all.orders + one.orders, shipped: all.shipped + one.shipped, pending: all.pending + one.pending, cancelled: all.cancelled + one.cancelled, items: all.items + one.items, units: all.units + one.units, productSales: all.productSales + one.productSales, revenue: all.revenue + one.revenue, days: all.days + 1 }; }, { orders: 0, shipped: 0, pending: 0, cancelled: 0, items: 0, units: 0, productSales: 0, revenue: 0, days: 0 });
};
const covers = (index: ImportIndex, from: string, to: string) => { const own = filesFor(index, from, to); return own.some((file) => file.from <= from) && own.some((file) => file.to >= to); };
const pobrany = (index: ImportIndex, from: string, to: string) => { const latest = filesFor(index, from, to).map((file) => file.downloaded ?? "").sort().at(-1); return latest ? `pobrany ${latest.split("-").reverse().slice(0, 2).join(".")}` : ""; };
function moneyFacts(now: OrderSum | undefined, before: OrderSum | undefined, tx: TxRow[] | undefined, txBefore: TxRow[] | undefined, src: {
    orders: string;
    tx: string;
}): ReportFact[] {
    const facts: ReportFact[] = [];
    if (now) {
        const all = now.orders + now.cancelled;
        const prevAll = before ? before.orders + before.cancelled : 0;
        facts.push({ label: "Przychód z wysyłką", source: `${src.orders}: item + shipping + promocja, bez anulowanych`, value: euro(now.revenue), raw: now.revenue, prev: before?.revenue, note: now.revenue ? `wysyłka i rabaty: ${euro(now.revenue - now.productSales)} (${num(((now.revenue - now.productSales) / now.revenue) * 100)}%)` : undefined });
        facts.push({ label: "Zamówienia", source: `${src.orders}: unikalne zamówienia wg daty złożenia (Berlin), bez anulowanych`, value: num(now.orders), raw: now.orders, prev: before?.orders, note: `wysłane ${num(now.shipped)} · oczekujące ${num(now.pending)}` });
        facts.push({ label: "Anulowane", source: `${src.orders}: zamówienia Cancelled`, value: `${num(now.cancelled)}${all ? ` (${num((now.cancelled / all) * 100)}%)` : ""}`, raw: all ? (now.cancelled / all) * 100 : 0, prev: before && prevAll ? (before.cancelled / prevAll) * 100 : undefined, hint: "zmiana liczona dla % anulowanych" });
    }
    if (tx?.length) {
        const sum = txSummary(tx);
        const base = sum.sales + sum.ship;
        const prev = txBefore?.length ? txSummary(txBefore) : undefined;
        const cost = base ? ((sum.fees + sum.ads + sum.refunds) / base) * 100 : 0;
        facts.push({ label: "Koszty Amazona", source: `${src.tx}: prowizje, reklama, zwroty`, value: base ? `${num(Math.abs(cost))}% przychodu` : "—", raw: Math.abs(cost), prev: prev && prev.sales + prev.ship ? Math.abs(((prev.fees + prev.ads + prev.refunds) / (prev.sales + prev.ship)) * 100) : undefined,
            note: `prowizje ${euro(sum.fees)} · reklama ${euro(sum.ads)} · zwroty ${euro(sum.refunds)}${base ? ` · z 1 € przychodu na konto ok. ${num(sum.net / base)} €` : ""}` });
        const paid = sum.transfers.reduce((total, item) => total + item.amount, 0);
        facts.push({ label: "Wypłata / wstrzymane", source: `${src.tx}: Übertrag i „Verzögert”`, value: sum.transfers.length ? euro(paid) : "—", raw: paid, note: [sum.transfers.map((item) => `${item.date.split("-").reverse().slice(0, 2).join(".")}: ${euro(item.amount)}`).join(" · "), sum.held ? `wstrzymane w tym okresie: ${euro(sum.held)}` : ""].filter(Boolean).join(" · ") || "brak przelewu w tym okresie" });
    }
    return facts;
}
function DashboardGroup({ cadence, storageKey, priceList, sales, business, returns }: {
    cadence: Cadence;
    storageKey: string;
    priceList: PriceList | null;
    sales: Record<string, SalesReport>;
    business: BusinessIndex;
    returns: Returns;
}) {
    const blobPrefix = useContext(DataScopeContext) === "demo" ? "demo:" : "";
    const allOrders = useAllOrders(storageKey);
    const transactions = useTransactions(storageKey);
    const orderMap = useMemo(() => orderDays(allOrders.rows), [allOrders.rows]);
    const salesByPeriod = useMemo(() => { const map = new Map<string, SalesReport>(); Object.entries(sales).forEach(([key, report]) => { const [kind, period] = key.split(":"); if (kind === cadence && (!map.has(period) || report.loaded > (map.get(period)?.loaded ?? "")))
        map.set(period, report); }); return map; }, [sales, cadence]);
    const periods = useMemo(() => [...new Set([...salesByPeriod.keys(), ...Object.keys(business).filter((key) => key.startsWith(`${cadence}:`)).map((key) => key.split(":")[1]), ...Object.keys(returns).filter((key) => key.startsWith(`${cadence}:`)).map((key) => key.split(":")[1])])].sort().reverse(), [salesByPeriod, business, returns, cadence]);
    const [chosen, setChosen] = useState<string | null>(null);
    const [metric, setMetric] = useState<Metric>("sprzedaz");
    const period = chosen && periods.includes(chosen) ? chosen : periods[0];
    const previous = period ? periods[periods.indexOf(period) + 1] : undefined;
    const [detail, setDetail] = useState<{
        period: string;
        byDate: BusinessReport | null;
        byAsin: BusinessReport | null;
    } | null>(null);
    const bizKey = period ? `${cadence}:${period}` : "";
    const bizAsin = period ? business[bizKey] : undefined;
    const bizDate = period ? business[`${bizKey}:daty`] : undefined;
    useEffect(() => {
        if (!period || (!bizAsin && !bizDate))
            return;
        let alive = true;
        const load = (slot: string, has: unknown) => (has ? loadBlob(`${blobPrefix}${businessBlobKey(storageKey, slot)}`).then((text) => (text ? JSON.parse(text) as BusinessReport : null)).catch(() => null) : Promise.resolve(null));
        void Promise.all([load(`${bizKey}:daty`, bizDate), load(bizKey, bizAsin)]).then(([byDate, byAsin]) => { if (alive)
            setDetail({ period, byDate, byAsin }); });
        return () => { alive = false; };
    }, [period, bizAsin, bizDate, bizKey, blobPrefix, storageKey]);
    const report = period ? salesByPeriod.get(period) : undefined;
    const current = detail && detail.period === period ? detail : null;
    const dayReport = current?.byDate?.kind === "date" ? current.byDate : current?.byAsin?.kind === "date" ? current.byAsin : null;
    const asinReport = current?.byAsin?.kind === "asin" ? current.byAsin : null;
    const title = cadence === "tydzien" ? "Tydzień" : "Miesiąc";
    if (!period)
        return <section className="workspace-card dash-group"><header><h3><CalendarRange size={16}/>{title}</h3></header>
    <p className="dash-empty">Brak danych. W zakładce Regularne, przy „{cadence === "tydzien" ? "Raporty sprzedaży" : "Raport miesięczny"}”, wgraj Business Report „Detail page sales and traffic” (By Date) i „by child item” (By ASIN) za {cadence === "tydzien" ? "tydzień" : "miesiąc"}.</p></section>;
    const dataDays = dayReport?.days.length ? dayReport.days.map((day) => day.date) : report?.days.length ? report.days.map((day) => day.date) : [];
    const frame = dataDays.length ? periodDays(cadence, cadence === "miesiac" ? dataDays[0].slice(0, 7) : weekStart(dataDays[0])) : periodDays(cadence, period);
    const days = [...new Set([...frame, ...dataDays])].sort();
    const got = returns[bizKey] ?? {};
    const autoDays = dayReport?.hasRefunds ? dayReport : null;
    const manualTotal = Object.values(got).reduce((sum, value) => sum + value, 0);
    const returnsTotal = autoDays ? autoDays.days.reduce((sum, day) => sum + (day.refunds ?? 0), 0) : asinReport?.hasRefunds ? asinReport.rows.reduce((sum, row) => sum + (row.refunds ?? 0), 0) : bizAsin?.refunds ?? bizDate?.refunds ?? manualTotal;
    const point = (date: string, value: number | null): Point => ({ key: date, label: cadence === "tydzien" ? weekdayName(date) : String(parse(date).getDate()), sub: `${weekdayName(date)} ${shortDay(date)}`, value });
    const salesDay = (date: string) => report?.days.find((day) => day.date === date);
    const bizDay = (date: string) => dayReport?.days.find((day) => day.date === date);
    const series: Record<Exclude<Metric, "produkty">, Point[]> = {
        sprzedaz: days.map((date) => point(date, bizDay(date)?.sales ?? salesDay(date)?.sales ?? null)),
        sztuki: days.map((date) => point(date, bizDay(date)?.units ?? salesDay(date)?.units ?? null)),
        zamowienia: days.map((date) => point(date, bizDay(date)?.orders ?? null)),
        shipped: days.map((date) => point(date, bizDay(date)?.shipped ?? null)),
        zwroty: days.map((date) => point(date, autoDays ? (bizDay(date) ? bizDay(date)?.refunds ?? 0 : null) : got[date] ?? null)),
    };
    const products = asinReport ? salesByProduct(asinReport, priceList) : [];
    const topProducts = products.slice(0, 12);
    const maxUnits = Math.max(...topProducts.map((item) => item.pieces), 1);
    const sum = (periodKey?: string) => {
        if (!periodKey)
            return undefined;
        const sale = salesByPeriod.get(periodKey);
        const dated = business[`${cadence}:${periodKey}:daty`];
        const byAsin = business[`${cadence}:${periodKey}`];
        return { sales: sale?.sales ?? dated?.sales ?? byAsin?.sales ?? 0, orders: sale?.orderItems ?? dated?.orders ?? byAsin?.orders ?? 0, units: sale?.units ?? dated?.units ?? byAsin?.units ?? 0, sessions: dated?.sessions || byAsin?.sessions || 0, shipped: dated?.shipped ?? byAsin?.shipped, shippedUnits: dated?.shippedUnits ?? byAsin?.shippedUnits, shippedSales: dated?.shippedSales ?? byAsin?.shippedSales, refunds: dated?.refunds ?? byAsin?.refunds ?? Object.values(returns[`${cadence}:${periodKey}`] ?? {}).reduce((total, value) => total + value, 0) };
    };
    const now = sum(period)!;
    const before = sum(previous);
    const complete = !dataDays.length || frame.every((day) => dataDays.includes(day));
    const prevBiz = previous ? business[`${cadence}:${previous}:daty`] : undefined;
    const prevComplete = !prevBiz?.days || prevBiz.days >= periodDays(cadence, previous ?? period).length;
    const compare = complete && prevComplete;
    const brFile = bizDate ?? bizAsin;
    const brDownloaded = brFile ? brFile.downloaded ?? downloadedOf(brFile.file) : undefined;
    const dm = (date?: string) => (date ? date.split("-").reverse().slice(0, 2).join(".") : "");
    const brSrc = `${bizDate ? "BR By Date" : "Business Report"}${brDownloaded ? ` (pobrany ${dm(brDownloaded)})` : ""}`;
    const from = frame[0];
    const to = frame.at(-1) ?? from;
    const kind = cadence === "miesiac" ? "miesiac" as const : "tydzien" as const;
    const brEarly = tooEarly(brDownloaded, to, kind);
    const prevFrame = cadence === "miesiac" ? (() => { const date = parse(`${from.slice(0, 7)}-15`); date.setMonth(date.getMonth() - 1); return periodDays("miesiac", isoDate(date).slice(0, 7)); })() : frame.map((day) => { const date = parse(day); date.setDate(date.getDate() - 7); return isoDate(date); });
    const ordersNow = covers(allOrders.index, from, to) ? sumOrders(orderMap, frame) : undefined;
    const ordersBefore = covers(allOrders.index, prevFrame[0], prevFrame.at(-1) ?? prevFrame[0]) ? sumOrders(orderMap, prevFrame) : undefined;
    const txIn = (days: string[]) => (covers(transactions.index, days[0], days.at(-1) ?? days[0]) ? transactions.rows.filter((row) => row.d >= days[0] && row.d <= (days.at(-1) ?? days[0])) : undefined);
    const ordersSrc = `All Orders${pobrany(allOrders.index, from, to) ? ` (${pobrany(allOrders.index, from, to)})` : ""}`;
    const txSrc = `Raport transakcji${pobrany(transactions.index, from, to) ? ` (${pobrany(transactions.index, from, to)})` : ""}`;
    const ordersEarly = tooEarly(filesFor(allOrders.index, from, to).map((file) => file.downloaded ?? "").sort().at(-1) || undefined, to, kind);
    const tiles = [...reportFacts({ ...now, refunds: returnsTotal }, compare ? before : undefined, brSrc), ...moneyFacts(ordersNow, ordersBefore, txIn(frame), txIn(prevFrame), { orders: ordersSrc, tx: txSrc })];
    const ordersNote = dayReport ? "Brak danych w raporcie." : `Zamówienia na dzień są w Business Report „Detail page sales and traffic” (By Date) — wgraj go w Regularnych. Łącznie w tym okresie: ${num(now.orders)}.`;
    return <section className="workspace-card dash-group">
    <header>
      <h3><CalendarRange size={16}/>{title}</h3>
      <select value={period} onChange={(event) => setChosen(event.target.value)} aria-label={`Wybierz ${title.toLowerCase()}`}>{periods.map((key) => { const own = salesByPeriod.get(key)?.days; return <option key={key} value={key}>dane za {own?.length ? `${shortDay(own[0].date)}–${shortDay(own[own.length - 1].date)}` : periodLabel(cadence, key)}</option>; })}</select>
      {dataDays.length > 0 && <span className="dash-range">dane: {shortDay(dataDays[0])}–{shortDay(dataDays[dataDays.length - 1])}{dataDays.length < frame.length ? (() => { const missing = frame.length - dataDays.filter((day) => frame.includes(day)).length; return ` · brak ${missing} ${missing === 1 ? "dnia" : "dni"}`; })() : ""}</span>}
      <small>{[report && `Sales Dashboard: ${report.file}`, bizDate && `By Date: ${bizDate.file}`, bizAsin && `By child item: ${bizAsin.file}`].filter(Boolean).join(" · ") || "tylko zwroty"}{previous && compare ? ` · porównanie z: ${periodLabel(cadence, previous)}` : ""}</small>
    </header>
    {!complete && <p className="dash-warn"><AlertTriangle size={13}/>Niepełny okres ({dataDays.filter((day) => frame.includes(day)).length} z {frame.length} dni) — porównanie po uzupełnieniu. Wgraj Business Report jeszcze raz {cadence === "tydzien" ? "w środę" : "3.–5. dnia roboczego"}.</p>}
    {complete && !prevComplete && <p className="dash-warn"><Info size={13}/>Poprzedni okres był niepełny ({prevBiz?.days} dni) — bez porównania %, dopóki go nie uzupełnisz.</p>}
    {(brEarly || ordersEarly) && <p className="dash-warn"><Clock size={13}/>Pobrany za wcześnie: {[brEarly && `Business Report (${dm(brDownloaded)})`, ordersEarly && "All Orders"].filter(Boolean).join(", ")} — {cadence === "tydzien" ? "tydzień pobieraj min. 2 dni po niedzieli" : "miesiąc pobieraj min. 3 dni po końcu"}; mogą brakować ostatnie dni i anulacje.</p>}
    <div className="dash-tiles">{tiles.map((tile) => <div key={tile.label} className="dash-tile"><span className="dash-tile-label">{tile.label}<TileHelp label={tile.label} source={tile.source}/></span><b>{tile.value}</b>{tile.value !== "—" && <Delta now={tile.raw} before={tile.prev}/>}{tile.note && <small className="dash-note">{tile.note}</small>}</div>)}</div>
    <div className="pill-row dash-filters">{metrics.map((item) => <button key={item.id} className={metric === item.id ? "selected" : ""} onClick={() => setMetric(item.id)}>{item.label}</button>)}</div>
    {metric === "sprzedaz" && <ColumnChart points={series.sprzedaz} format={euro} empty="Brak sprzedaży na dzień — wgraj plik 1 „Po dniach” (By Date → Detail page sales and traffic) w Regularnych."/>}
    {metric === "sztuki" && <ColumnChart points={series.sztuki} format={(value) => `${num(value)} szt.`} empty="Brak sztuk na dzień — wgraj plik 1 „Po dniach” (By Date → Detail page sales and traffic) w Regularnych."/>}
    {metric === "zamowienia" && <ColumnChart points={series.zamowienia} format={(value) => `${num(value)} poz.`} empty={ordersNote}/>}
    {metric === "shipped" && <ColumnChart points={series.shipped} format={(value) => `${num(value)} wysł.`} empty="Brak „Orders shipped” — wgraj ponownie Business Report po dniach (By Date) w Regularnych."/>}
    {metric === "zwroty" && <>
      {autoDays || !asinReport?.hasRefunds ? <ColumnChart points={series.zwroty} format={(value) => `${num(value)} zwr.`} empty="Brak zwrotów na dzień — wgraj Business Report By Date ze wszystkimi kolumnami (ma „Units refunded”) albo wpisz je w Regularnych."/>
                : <p className="tiny-note">Zwroty na dzień pokażą się z Business Report By Date w wersji ze wszystkimi kolumnami. Łącznie w okresie: <b>{num(returnsTotal)}</b> opak.</p>}
      {asinReport?.hasRefunds && (() => {
                const refunded = products.filter((item) => item.refunds > 0).sort((a, b) => b.refunds - a.refunds).slice(0, 10);
                const max = Math.max(...refunded.map((item) => item.refunds), 1);
                return refunded.length ? <div className="dash-products"><p className="tiny-note">Najwięcej zwrotów (opakowania, z „by child item”):</p>{refunded.map((item) => <div key={item.key} className="dash-product" title={`${item.label}\n${item.skus.join(", ")}`}>
          <span>{item.label}</span><div><i style={{ width: `${(item.refunds / max) * 100}%` }}/></div><b>{num(item.refunds)} zwr.</b><small>{item.units ? `${num((item.refunds / item.units) * 100)}% sprzedanych` : ""}</small></div>)}</div> : <p className="tiny-note">Żaden produkt nie miał zwrotów w tym okresie.</p>;
            })()}
    </>}
    {metric === "produkty" && (topProducts.length ? <div className="dash-products">
      <p className="tiny-note">Suma po produkcie (SKU bez ilości, np. P32BP + P32BP5 + P32BP50) — sztuki = opakowania × ilość w paczce, z Business Report. ASIN-y spoza cennika w panelu grupuję po tytule.</p>
      {topProducts.map((item) => <div key={item.key} className="dash-product" title={`${item.label}\n${item.skus.join(", ")}`}>
        <span>{item.label}</span><div><i style={{ width: `${(item.pieces / maxUnits) * 100}%` }}/></div><b>{num(item.pieces)} szt.</b><small>{num(item.units)} opak. · {euro(item.sales)}</small>
      </div>)}
      {products.length > topProducts.length && <p className="tiny-note">+ {products.length - topProducts.length} innych produktów</p>}
    </div> : <p className="dash-empty">Wgraj Business Report „Detail page sales and traffic by child item” (By ASIN), żeby zobaczyć, co sprzedało się najlepiej.</p>)}
  </section>;
}
type Notice = {
    id: string;
    level: "alert" | "warn" | "info";
    title: string;
    text: string;
};
const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86400000);
function notices(changes: PriceChange[], hasWeekReport: boolean, today: string, kaufland = false): Notice[] {
    const list: Notice[] = [];
    changes.forEach((change) => {
        const what = `${change.kind === "przecena" ? "Przecena" : "Podwyżka"} ${change.sku}${change.name ? ` (${change.name})` : ""}`;
        if (!change.from) {
            list.push({ id: `${change.id}:brak-daty`, level: "info", title: `${what} bez daty`, text: "Uzupełnij datę startu w zakładce Zmiany cen." });
            return;
        }
        if (change.to && change.to < today)
            list.push({ id: `${change.id}:koniec:${change.to}`, level: "alert", title: `${what} — minął termin`, text: `Zakończyła się ${shortDay(change.to)}. Sprawdź, czy cena na Amazonie wróciła${change.oldPrice ? ` do ${euro(change.oldPrice)}` : ""}, albo przedłuż termin.` });
        else if (change.to && daysBetween(today, change.to) <= 3)
            list.push({ id: `${change.id}:konczy:${change.to}`, level: "warn", title: `${what} — kończy się ${change.to === today ? "dziś" : `za ${daysBetween(today, change.to)} dni`}`, text: `Termin ${shortDay(change.to)}. Zdecyduj, czy przedłużyć.` });
        if (change.from >= today && daysBetween(today, change.from) <= 2)
            list.push({ id: `${change.id}:start:${change.from}`, level: "info", title: `${what} — start ${change.from === today ? "dziś" : `za ${daysBetween(today, change.from)} dni`}`, text: `Od ${shortDay(change.from)}${change.newPrice ? `, nowa cena ${euro(change.newPrice)}` : ""}. Sprawdź, czy jest ustawiona na Amazonie.` });
    });
    const reportDay = kaufland ? parse(today).getDay() !== 0 : [0, 3, 4, 5, 6].includes(parse(today).getDay());
    if (!hasWeekReport && reportDay)
        list.push({ id: `raport:${weekStart(today)}`, level: "info", title: "Brak raportu sprzedaży za poprzedni tydzień", text: kaufland ? "Wgraj raport sprzedaży Kauflanda (DE, FR, AT) w Regularnych (co tydzień)." : "Wgraj w Regularnych (co tydzień, w środę) Business Report po dniach i po produktach, All Orders i raport transakcji." });
    return list.sort((a, b) => ["alert", "warn", "info"].indexOf(a.level) - ["alert", "warn", "info"].indexOf(b.level));
}
type Task = {
    id: string;
    text: string;
    done?: boolean;
    list?: string;
};
type ProductCard = {
    id: string;
    name: string;
    status: string;
    tasks?: Task[];
};
type Todo = {
    id: string;
    title: string;
    completedAt?: string;
    due?: string;
};
type Meeting = {
    id: string;
    date: string;
    topic: string;
    with?: string;
};
type WithSource = {
    id: string;
    source?: Source;
    reason?: string;
};
type CadenceItemLite = {
    id: string;
    cadence: Cadence;
    title: string;
};
const daysTo = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86400000);
const when = (days: number) => (days === 0 ? "dziś" : days === 1 ? "jutro" : days < 0 ? `${-days} dni temu` : `za ${days} dni`);
function Overview({ marketKey, storageKey, priceList, sales, business, onNavigate, ownWeek }: {
    marketKey: string;
    storageKey: string;
    priceList: PriceList | null;
    sales: Record<string, SalesReport>;
    business: BusinessIndex;
    onNavigate: (view: string) => void;
    ownWeek?: WeekSummary | null;
}) {
    const today = isoDate();
    const [products] = useStoredState<ProductCard[]>(`${marketKey}:asortyment`, []);
    const todos: Todo[] = useFirmaTasks(marketKey as TaskArea);
    const [meetings] = useStoredState<Meeting[]>(`${marketKey}:spotkania`, []);
    const [changes] = useStoredState<PriceChange[]>(`${marketKey}:zmiany-cen`, []);
    const [notes] = useStoredState<WithSource[]>(`${marketKey}:wiedza`, []);
    const [procedures] = useStoredState<WithSource[]>(`${marketKey}:procedury`, []);
    const [decisions] = useStoredState<WithSource[]>(`${marketKey}:ustalenia`, []);
    const [cadenceItems] = useStoredState<CadenceItemLite[]>(`${storageKey}:punkty`, []);
    const [checks] = useStoredState<Record<string, string[]>>(`${storageKey}:odhaczone`, {});
    const weeks = [...new Set([...Object.keys(business), ...Object.keys(sales)].filter((key) => key.startsWith("tydzien:")).map((key) => key.split(":")[1]))].sort().reverse();
    const week = weeks[0];
    const prevWeek = weeks[1];
    const stat = (period?: string) => {
        if (!period)
            return undefined;
        const dated = business[`tydzien:${period}:daty`];
        const asin = business[`tydzien:${period}`];
        const sale = Object.entries(sales).find(([key]) => key.startsWith(`tydzien:${period}:`))?.[1];
        return { sales: dated?.sales ?? sale?.sales ?? asin?.sales ?? 0, orders: dated?.orders ?? sale?.orderItems ?? asin?.orders ?? 0, units: dated?.units ?? sale?.units ?? asin?.units ?? 0, sessions: dated?.sessions || asin?.sessions || 0, shipped: dated?.shipped ?? asin?.shipped, shippedUnits: dated?.shippedUnits ?? asin?.shippedUnits, shippedSales: dated?.shippedSales ?? asin?.shippedSales, refunds: dated?.refunds ?? asin?.refunds };
    };
    const now = stat(week);
    const before = stat(prevWeek);
    const fullWeek = (period?: string) => { const days = period ? business[`tydzien:${period}:daty`]?.days : undefined; return days === undefined || days >= 7; };
    const weekCompare = fullWeek(week) && fullWeek(prevWeek);
    const allOrders = useAllOrders(storageKey);
    const orderMap = useMemo(() => orderDays(allOrders.rows), [allOrders.rows]);
    const weekDays = week ? periodDays("tydzien", week) : [];
    const weekOrders = week && covers(allOrders.index, weekDays[0], weekDays[6]) ? sumOrders(orderMap, weekDays) : undefined;
    const prevDays = prevWeek ? periodDays("tydzien", prevWeek) : [];
    const prevOrders = prevWeek && covers(allOrders.index, prevDays[0], prevDays[6]) ? sumOrders(orderMap, prevDays) : undefined;
    const bestByRevenue = weekOrders ? weekDays.filter((day) => orderMap[day]).sort((a, b) => orderMap[b].revenue - orderMap[a].revenue)[0] : undefined;
    const [bestDay, setBestDay] = useState<{
        week: string;
        date: string;
        sales: number;
    } | null>(null);
    const blobPrefix = useContext(DataScopeContext) === "demo" ? "demo:" : "";
    useEffect(() => {
        if (!week || !business[`tydzien:${week}:daty`])
            return;
        let alive = true;
        loadBlob(`${blobPrefix}${businessBlobKey(storageKey, `tydzien:${week}:daty`)}`).then((text) => { if (!alive || !text)
            return; const report = JSON.parse(text) as BusinessReport; const top = [...report.days].sort((a, b) => b.sales - a.sales)[0]; if (top)
            setBestDay({ week, date: top.date, sales: top.sales }); }).catch(() => undefined);
        return () => { alive = false; };
    }, [week, business, blobPrefix, storageKey]);
    const cards = products.map((card) => { const main = (card.tasks ?? []).filter((task) => !task.list); return { ...card, done: main.filter((task) => task.done).length, total: main.length }; });
    const skuDone = cards.reduce((sum, card) => sum + card.done, 0);
    const skuTotal = cards.reduce((sum, card) => sum + card.total, 0);
    const price = priceList ? { done: priceList.items.filter((item) => item.status === "done").length, inprog: priceList.items.filter((item) => item.status === "inprog").length, no: priceList.items.filter((item) => item.status === "no").length } : null;
    const overdue = todos.filter((todo) => !todo.completedAt && todo.due && todo.due < today);
    const openTodos = todos.filter((todo) => !todo.completedAt).length;
    const dayKey = `dzien:${today}`;
    const weekKey = `tydzien:${weekStart(today)}`;
    const daily = cadenceItems.filter((item) => item.cadence === "dzien");
    const weekly = cadenceItems.filter((item) => item.cadence === "tydzien");
    const dailyLeft = daily.filter((item) => !(checks[dayKey] ?? []).includes(item.id)).length;
    const weeklyLeft = weekly.filter((item) => !(checks[weekKey] ?? []).includes(item.id)).length;
    const [read, setRead] = useStoredState<string[]>(`${marketKey}:powiadomienia:odczytane`, []);
    const [showRead, setShowRead] = useState(false);
    const thisWeek = `tydzien:${(() => { const date = parse(weekStart(today)); date.setDate(date.getDate() - 7); return isoDate(date); })()}`;
    const hasWeekReport = ownWeek !== undefined ? !!ownWeek : Object.keys(sales).some((key) => key.startsWith(`${thisWeek}:`)) || Object.keys(business).some((key) => key.startsWith(thisWeek));
    const allNotices = notices(changes, hasWeekReport, today, ownWeek !== undefined);
    const freshNotices = allNotices.filter((notice) => !read.includes(notice.id));
    const shownNotices = showRead ? allNotices : freshNotices;
    const toNotion = [...notes, ...procedures, ...decisions].filter((item) => needsNotion(item.source)).length;
    const noReason = decisions.filter((item) => !item.reason).length;
    const [health] = useHealth(storageKey);
    const lastHealth = [...health].filter((item) => Object.keys(item.values).length).sort((a, b) => b.id.localeCompare(a.id))[0];
    const offTarget = lastHealth ? healthMetrics.filter((metric) => levelOf(metric, rateOf(lastHealth.values[metric.id])) === "bad") : [];
    const attention = [
        { show: offTarget.length > 0, level: "alert", text: `Account Health: ${offTarget.length} poza normą`, sub: offTarget.map((metric) => `${metric.label} ${metric.window}`).join(" · "), view: "pulpit" },
        { show: marketKey === "amazon" && (!lastHealth || lastHealth.id < weekStart(today)), level: "info", text: "Wpisz wskaźniki Account Health za ten tydzień", sub: "Regularne → co tydzień → Account Health", view: "regularne" },
        { show: overdue.length > 0, level: "alert", text: `${overdue.length} zadań po terminie`, sub: overdue.slice(0, 2).map((todo) => todo.title).join(" · "), view: "todo" },
        { show: dailyLeft > 0, level: "warn", text: `Regularne na dziś: zostało ${dailyLeft} z ${daily.length}`, sub: "codzienny obchód Seller Central", view: "regularne" },
        { show: weeklyLeft > 0, level: "info", text: `Ten tydzień: zostało ${weeklyLeft} z ${weekly.length} punktów`, sub: "przegląd konta i raporty", view: "regularne" },
        { show: toNotion > 0, level: "info", text: `${toNotion} wpisów do wgrania do Notion`, sub: "znaczki C i N+C w bazie wiedzy, procedurach, ustaleniach", view: "wiedza" },
        { show: noReason > 0, level: "info", text: `${noReason} ustaleń bez przyczyny`, sub: "uzupełnij „dlaczego”", view: "ustalenia" },
        { show: !!price && price.inprog > 0, level: "info", text: `${price?.inprog ?? 0} pozycji cennika w trakcie (In_prog)`, sub: "do wystawienia", view: "cennik" },
    ].filter((item) => item.show);
    const upcoming = [
        ...meetings.filter((meeting) => meeting.date >= today).map((meeting) => ({ date: meeting.date, text: meeting.topic, kind: "Spotkanie", view: "spotkania" })),
        ...changes.filter((change) => change.from && change.from >= today).map((change) => ({ date: change.from, text: `${change.kind === "przecena" ? "Start przeceny" : "Start podwyżki"} ${change.sku}`, kind: "Cena", view: "ceny" })),
        ...changes.filter((change) => change.to && change.to >= today).map((change) => ({ date: change.to as string, text: `Koniec: ${change.kind} ${change.sku}`, kind: "Cena", view: "ceny" })),
        ...todos.filter((todo) => !todo.completedAt && todo.due && todo.due >= today).map((todo) => ({ date: todo.due as string, text: todo.title, kind: "To do", view: "todo" })),
    ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
    return <div className="dash-overview">
    <section className="workspace-card dash-feature is-hero">
      <header><h3><TrendingUp size={16}/>Ostatni tydzień</h3>{ownWeek ? <small>dane za {periodLabel("tydzien", ownWeek.week)}</small> : week && <small>dane za {periodLabel("tydzien", week)}</small>}</header>
      {ownWeek !== undefined ? (ownWeek ? <>
        <div className="dash-hero"><b>{euro(ownWeek.now.sales)}</b><Delta now={ownWeek.now.sales} before={ownWeek.before?.sales}/></div>
        <dl className="dash-facts">
          <dt>Zamówienia</dt><dd>{ownWeek.now.orders} <Delta now={ownWeek.now.orders} before={ownWeek.before?.orders}/></dd>
          <dt>Sztuki (oferty)</dt><dd>{ownWeek.now.units} <Delta now={ownWeek.now.units} before={ownWeek.before?.units}/></dd>
          <dt>Śr. wartość zamówienia</dt><dd>{ownWeek.now.orders ? euro(ownWeek.now.sales / ownWeek.now.orders) : "—"}</dd>
          {ownWeek.now.cancelled > 0 && <><dt>Anulowane</dt><dd>{ownWeek.now.cancelled}</dd></>}
          {ownWeek.best && <><dt><Flame size={12}/> Najlepszy dzień</dt><dd>{weekdayName(ownWeek.best.date)} {shortDay(ownWeek.best.date)} · {euro(ownWeek.best.sales)}</dd></>}
        </dl>
      </> : <p className="tiny-note">Wgraj raport sprzedaży za poprzedni tydzień w Regularnych (co tydzień) albo przyciskiem „Raport tygodniowy”.</p>) : now ? <>
        <div className="dash-hero"><b>{euro(now.sales)}</b>{weekCompare && <Delta now={now.sales} before={before?.sales}/>}<small className="dash-note">sprzedaż produktów (bez wysyłki)</small></div>
        {!fullWeek(week) && <p className="dash-warn"><AlertTriangle size={13}/>Niepełny tydzień ({business[`tydzien:${week}:daty`]?.days} z 7 dni) — porównanie po uzupełnieniu.</p>}
        <dl className="dash-facts">
          
          {weekOrders && <><dt title="All Orders: unikalne zamówienia wg daty złożenia, bez anulowanych">Zamówienia</dt><dd>{num(weekOrders.orders)}{weekCompare && <> <Delta now={weekOrders.orders} before={prevOrders?.orders}/></>}<small className="dash-note">wysłane {num(weekOrders.shipped)} · oczekujące {num(weekOrders.pending)} · anulowane {num(weekOrders.cancelled)}</small></dd></>}
          {weekOrders && <><dt title="All Orders: item + shipping + promocja, bez anulowanych">Przychód z wysyłką</dt><dd>{euro(weekOrders.revenue)}{weekCompare && <> <Delta now={weekOrders.revenue} before={prevOrders?.revenue}/></>}</dd></>}
          {reportFacts(now, weekCompare ? before : undefined).slice(1).map((fact) => <Fragment key={fact.label}><dt>{fact.label}<TileHelp label={fact.label} source={fact.source}/></dt><dd>{fact.value}{fact.value !== "—" && <> <Delta now={fact.raw} before={fact.prev}/></>}{fact.note && <small className="dash-note">{fact.note}</small>}</dd></Fragment>)}
          {bestByRevenue ? <><dt><Flame size={12}/> Najlepszy dzień</dt><dd>{weekdayName(bestByRevenue)} {shortDay(bestByRevenue)} · {euro(orderMap[bestByRevenue].revenue)}<small className="dash-note">przychód z wysyłką · {num(orderMap[bestByRevenue].orders)} zamówień</small></dd></>
                : bestDay?.week === week && <><dt><Flame size={12}/> Najlepszy dzień</dt><dd>{weekdayName(bestDay.date)} {shortDay(bestDay.date)} · {euro(bestDay.sales)}<small className="dash-note">sprzedaż produktów — wgraj All Orders, żeby liczyć z wysyłką</small></dd></>}
        </dl>
      </> : <p className="tiny-note">Wgraj raporty w Regularnych (co tydzień → Raporty sprzedaży).</p>}
    </section>
    <section className="workspace-card dash-feature">
      <header><h3><Package size={16}/>Zatowarowanie</h3><button className="mini-link" onClick={() => onNavigate("asortyment")}>asortyment<ArrowRight size={12}/></button></header>
      {skuTotal > 0 && <div className="dash-meter"><span>SKU wystawione</span><b>{skuDone}/{skuTotal}</b><i><em style={{ width: `${(skuDone / skuTotal) * 100}%` }}/></i></div>}
      <ul className="dash-cards">{cards.filter((card) => card.total > 0).sort((a, b) => a.done / a.total - b.done / b.total).slice(0, 4).map((card) => <li key={card.id}><span>{card.name}</span><i><em style={{ width: `${(card.done / card.total) * 100}%` }}/></i><small>{card.done}/{card.total}</small></li>)}</ul>
      {price && <p className="dash-price"><b>{price.done}</b> wystawione · <b>{price.inprog}</b> w trakcie · <b>{price.no}</b> nie wystawiamy <small>(cennik)</small></p>}
      {!skuTotal && !price && <p className="tiny-note">Dodaj listy SKU w Asortymencie albo wczytaj cennik.</p>}
    </section>
    <section className="workspace-card dash-feature">
      <header><h3><ListChecks size={16}/>Wymaga uwagi{freshNotices.length + attention.length > 0 && <span className="dash-badge">{freshNotices.length + attention.length}</span>}</h3>
        {allNotices.length > freshNotices.length ? <button className="mini-link" onClick={() => setShowRead(!showRead)}>{showRead ? "ukryj odczytane" : `odczytane (${allNotices.length - freshNotices.length})`}</button> : <small>{openTodos} otwartych to do</small>}</header>
      {shownNotices.length > 0 && <ul className="dash-attention">{shownNotices.map((notice) => {
                const done = read.includes(notice.id);
                return <li key={notice.id} className={`is-${notice.level} ${done ? "is-read" : ""}`}>
        <div className="dash-notice"><span>{notice.level === "alert" ? <AlertTriangle size={13}/> : notice.level === "warn" ? <Clock size={13}/> : <Info size={13}/>}</span>
          <button className="dash-notice-text" onClick={() => onNavigate(notice.id.startsWith("raport:") ? "regularne" : "ceny")}><strong>{notice.title}</strong><small>{notice.text}</small></button>
          <button className="icon-button" onClick={() => setRead((list) => (done ? list.filter((id) => id !== notice.id) : [...list, notice.id]))} title={done ? "Przywróć" : "Odczytane"} aria-label={done ? "Przywróć" : "Odczytane"}>{done ? <RotateCcw size={12}/> : <Check size={12}/>}</button></div></li>;
            })}</ul>}
      {attention.length ? <ul className="dash-attention">{attention.map((item) => <li key={item.text} className={`is-${item.level}`}><button onClick={() => onNavigate(item.view)}><strong>{item.text}</strong><small>{item.sub}</small><ArrowRight size={12}/></button></li>)}</ul>
            : !shownNotices.length && <p className="tiny-note"><Sparkles size={12}/> Wszystko ogarnięte.</p>}
    </section>
    <section className="workspace-card dash-feature">
      <header><h3><CalendarClock size={16}/>Najbliżej</h3></header>
      {upcoming.length ? <ul className="dash-upcoming">{upcoming.map((item) => <li key={`${item.kind}-${item.date}-${item.text}`}><button onClick={() => onNavigate(item.view)}><time>{shortDay(item.date)}<small>{when(daysTo(today, item.date))}</small></time><span><strong>{item.text}</strong><small>{item.kind}</small></span></button></li>)}</ul>
            : <p className="tiny-note">Brak zaplanowanych terminów.</p>}
    </section>
  </div>;
}
export function MarketDashboard({ storageKey, marketKey, priceList, onNavigate, children, ownWeek }: {
    storageKey: string;
    marketKey: string;
    priceList: PriceList | null;
    onNavigate: (view: string) => void;
    children?: ReactNode;
    ownWeek?: WeekSummary | null;
}) {
    const [sales] = useStoredState<Record<string, SalesReport>>(salesKey(storageKey), {});
    const [business] = useStoredState<BusinessIndex>(businessIndexKey(storageKey), {});
    return <div className="dash">
    <Overview marketKey={marketKey} storageKey={storageKey} priceList={priceList} sales={sales} business={business} onNavigate={onNavigate} ownWeek={ownWeek}/>
    {children}
  </div>;
}
export function AmazonDashboard({ storageKey, marketKey, priceList, onNavigate }: {
    storageKey: string;
    marketKey: string;
    priceList: PriceList | null;
    onNavigate: (view: string) => void;
}) {
    const [sales] = useStoredState<Record<string, SalesReport>>(salesKey(storageKey), {});
    const [business] = useStoredState<BusinessIndex>(businessIndexKey(storageKey), {});
    const [returns] = useStoredState<Returns>(returnsKey(storageKey), {});
    return <div className="dash">
    <Overview marketKey={marketKey} storageKey={storageKey} priceList={priceList} sales={sales} business={business} onNavigate={onNavigate}/>
    <HealthPanel storageKey={storageKey} onNavigate={onNavigate}/>
    <p className="tiny-note dash-intro"><BarChart3 size={13}/>Wykresy z raportów wgranych w zakładce Regularne: co tydzień przy „Raporty sprzedaży”, co miesiąc przy „Raport miesięczny”.</p>
    <div className="dash-pair">
      <DashboardGroup cadence="tydzien" storageKey={storageKey} priceList={priceList} sales={sales} business={business} returns={returns}/>
      <DashboardGroup cadence="miesiac" storageKey={storageKey} priceList={priceList} sales={sales} business={business} returns={returns}/>
    </div>
  </div>;
}
