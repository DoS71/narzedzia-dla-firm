import { useContext, useEffect, useState } from "react";
import { DataScopeContext, loadBlob, saveBlob, useStoredState } from "./store";
const berlin = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });
export const berlinDate = (iso: string) => { const date = new Date(iso); return Number.isNaN(date.getTime()) ? "" : berlin.format(date); };
const plusDays = (date: string, days: number) => { const value = new Date(`${date}T12:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); };
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
const MONTHS: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };
const periodName = /20\d{2}[A-Za-z]{3}\d{1,2}-20\d{2}[A-Za-z]{3}\d{1,2}/;
export function nameRange(name: string): {
    from: string;
    to: string;
} | undefined {
    const match = name.match(/(20\d{2})([A-Za-z]{3})(\d{1,2})-(20\d{2})([A-Za-z]{3})(\d{1,2})/);
    const one = (year: string, mon: string, day: string) => (MONTHS[mon.toLowerCase()] ? `${year}-${MONTHS[mon.toLowerCase()]}-${day.padStart(2, "0")}` : undefined);
    const from = match && one(match[1], match[2], match[3]);
    const to = match && one(match[4], match[5], match[6]);
    return from && to ? { from, to } : undefined;
}
export function downloadedOf(name: string, lastModified?: number): string | undefined {
    if (periodName.test(name))
        return lastModified ? new Date(lastModified).toISOString().slice(0, 10) : undefined;
    let match = name.match(/(\d{2})[-_.](\d{2})[-_.](20\d{2})/);
    if (match)
        return `${match[3]}-${match[2]}-${match[1]}`;
    match = name.match(/(?:^|\D)(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})(?:\D|$)/);
    if (match && Number(match[2]) <= 12 && Number(match[3]) <= 31)
        return `${match[1]}-${match[2]}-${match[3]}`;
    match = name.match(/(20\d{2})([A-Za-z]{3})(\d{1,2})/);
    if (match && MONTHS[match[2].toLowerCase()])
        return `${match[1]}-${MONTHS[match[2].toLowerCase()]}-${match[3].padStart(2, "0")}`;
    return lastModified ? new Date(lastModified).toISOString().slice(0, 10) : undefined;
}
export const tooEarly = (downloaded: string | undefined, periodEnd: string, kind: "tydzien" | "miesiac") => !!downloaded && downloaded < plusDays(periodEnd, kind === "miesiac" ? 3 : 2);
export type OrderRow = {
    o: string;
    i: string;
    d: string;
    s: string;
    q: number;
    p: number;
    sh: number;
    pr: number;
    b?: 1;
    pm?: 1;
    c?: string;
    u: string;
};
const dot = (value = "") => { const clean = value.trim().replace(/[^\d.,-]/g, ""); if (!clean)
    return 0; return Number(clean.includes(",") && !clean.includes(".") ? clean.replace(",", ".") : clean.replace(/,/g, "")) || 0; };
export function parseAllOrders(text: string): OrderRow[] {
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
    const header = (lines[0] ?? "").split("\t").map((cell) => cell.trim().toLowerCase());
    const col = (name: string) => header.indexOf(name);
    const need = ["amazon-order-id", "purchase-date", "order-status", "quantity", "item-price"];
    if (need.some((name) => col(name) < 0))
        throw new Error("To nie wygląda na raport „All Orders” (brak kolumn amazon-order-id / purchase-date / order-status).");
    const c = { o: col("amazon-order-id"), i: col("order-item-id"), d: col("purchase-date"), s: col("order-status"), q: col("quantity"), p: col("item-price"), sh: col("shipping-price"), pr: col("item-promotion-discount"), b: col("is-business-order"), pm: col("is-prime"), c: col("ship-country"), u: col("last-updated-date") };
    return lines.slice(1).flatMap((line, index) => {
        const cells = line.split("\t");
        const cell = (at: number) => (at >= 0 ? (cells[at] ?? "").trim() : "");
        const order = cell(c.o);
        const day = berlinDate(cell(c.d));
        if (!order || !day)
            return [];
        const row: OrderRow = { o: order, i: cell(c.i) || `${order}#${index}`, d: day, s: cell(c.s) || "Unknown", q: dot(cell(c.q)), p: dot(cell(c.p)), sh: dot(cell(c.sh)), pr: dot(cell(c.pr)), u: cell(c.u) };
        if (/^true$/i.test(cell(c.b)))
            row.b = 1;
        if (/^true$/i.test(cell(c.pm)))
            row.pm = 1;
        if (cell(c.c))
            row.c = cell(c.c);
        return [row];
    });
}
export const isCancelled = (row: OrderRow) => /cancel/i.test(row.s);
export type OrderDay = {
    orders: number;
    shipped: number;
    pending: number;
    cancelled: number;
    items: number;
    units: number;
    productSales: number;
    revenue: number;
};
export function orderDays(rows: OrderRow[]): Record<string, OrderDay> {
    const byOrder = new Map<string, OrderRow[]>();
    rows.forEach((row) => byOrder.set(row.o, [...(byOrder.get(row.o) ?? []), row]));
    const out: Record<string, OrderDay> = {};
    byOrder.forEach((list) => {
        const day = (out[list[0].d] ??= { orders: 0, shipped: 0, pending: 0, cancelled: 0, items: 0, units: 0, productSales: 0, revenue: 0 });
        const live = list.filter((row) => !isCancelled(row));
        if (!live.length) {
            day.cancelled += 1;
            return;
        }
        day.orders += 1;
        if (live.some((row) => /^shipped$/i.test(row.s)))
            day.shipped += 1;
        else
            day.pending += 1;
        live.forEach((row) => { day.items += 1; day.units += row.q; day.productSales += row.p; day.revenue += row.p + row.sh + row.pr; });
    });
    return out;
}
export type TxRow = {
    t: string;
    d: string;
    n: string;
    typ: string;
    opis?: string;
    o?: string;
    sales: number;
    ship: number;
    promo: number;
    fees: number;
    otherFees: number;
    other: number;
    total: number;
    st: "P" | "V";
    rel?: string;
};
const de = (value = "") => { const clean = value.trim().replace(/[^\d.,-]/g, ""); return clean ? Number(clean.replace(/\./g, "").replace(",", ".")) || 0 : 0; };
const utcIso = (value: string) => {
    const text = value.trim();
    const match = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (match)
        return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}T${(match[4] ?? "0").padStart(2, "0")}:${match[5] ?? "00"}:${match[6] ?? "00"}Z`;
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
};
function splitCsv(line: string, delimiter: string): string[] {
    const out: string[] = [];
    let cell = "";
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
        const char = line[index];
        if (quoted) {
            if (char === '"' && line[index + 1] === '"') {
                cell += '"';
                index += 1;
            }
            else if (char === '"')
                quoted = false;
            else
                cell += char;
            continue;
        }
        if (char === '"')
            quoted = true;
        else if (char === delimiter) {
            out.push(cell);
            cell = "";
        }
        else
            cell += char;
    }
    out.push(cell);
    return out;
}
export function parseTransactions(text: string): TxRow[] {
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
    const at = lines.findIndex((line) => /^"?Datum\/Uhrzeit"?[,;]/i.test(line.trim()) && /abrechnungsnummer/i.test(line));
    if (at < 0)
        throw new Error("To nie wygląda na raport transakcji (brak nagłówka „Datum/Uhrzeit”).");
    const delimiter = (lines[at].match(/;/g)?.length ?? 0) > (lines[at].match(/,/g)?.length ?? 0) ? ";" : ",";
    const header = splitCsv(lines[at], delimiter).map((cell) => cell.trim().toLowerCase());
    const col = (...names: string[]) => header.findIndex((cell) => names.some((name) => cell.startsWith(name)));
    const c = { t: col("datum/uhrzeit"), n: col("abrechnungsnummer"), typ: col("typ"), o: col("bestellnummer"), opis: col("beschreibung", "produktdetails", "bezeichnung"), sales: col("umsätze", "umsatz"), ship: col("gutschrift für versandkosten"), promo: col("rabatte aus werbeaktionen"), fees: col("verkaufsgebühren"), otherFees: col("andere transaktionsgebühren"), other: col("andere"), total: col("gesamt"), st: col("transaktionsstatus"), rel: col("freigabedatum") };
    if (c.total < 0 || c.typ < 0)
        throw new Error("W raporcie transakcji brakuje kolumn „Typ” albo „Gesamt”.");
    c.other = header.findIndex((cell) => cell === "andere");
    return lines.slice(at + 1).filter((line) => line.trim()).flatMap((line) => {
        const cells = splitCsv(line, delimiter);
        const cell = (index: number) => (index >= 0 ? (cells[index] ?? "").trim() : "");
        const t = utcIso(cell(c.t));
        if (!t)
            return [];
        const row: TxRow = { t, d: berlinDate(t), n: cell(c.n), typ: cell(c.typ), sales: de(cell(c.sales)), ship: de(cell(c.ship)), promo: de(cell(c.promo)), fees: de(cell(c.fees)), otherFees: de(cell(c.otherFees)), other: de(cell(c.other)), total: de(cell(c.total)), st: /verz/i.test(cell(c.st)) ? "V" : "P" };
        if (cell(c.opis))
            row.opis = cell(c.opis).slice(0, 80);
        if (cell(c.o))
            row.o = cell(c.o);
        if (cell(c.rel))
            row.rel = utcIso(cell(c.rel)).slice(0, 10) || cell(c.rel);
        return [row];
    });
}
export const isTransfer = (row: TxRow) => /übertrag/i.test(row.typ);
export const isAd = (row: TxRow) => /werbekosten/i.test(`${row.typ} ${row.opis ?? ""}`);
export const isRefund = (row: TxRow) => /erstattung/i.test(row.typ);
export type TxSummary = {
    sales: number;
    ship: number;
    fees: number;
    ads: number;
    refunds: number;
    net: number;
    held: number;
    transfers: {
        date: string;
        amount: number;
    }[];
};
export function txSummary(rows: TxRow[]): TxSummary {
    const live = rows.filter((row) => !isTransfer(row));
    return {
        sales: live.filter((row) => !isRefund(row)).reduce((sum, row) => sum + row.sales, 0),
        ship: live.filter((row) => !isRefund(row)).reduce((sum, row) => sum + row.ship, 0),
        fees: live.reduce((sum, row) => sum + row.fees, 0),
        ads: live.filter(isAd).reduce((sum, row) => sum + row.total, 0),
        refunds: live.filter(isRefund).reduce((sum, row) => sum + row.sales + row.ship + row.promo, 0),
        net: live.reduce((sum, row) => sum + row.total, 0),
        held: live.filter((row) => row.st === "V").reduce((sum, row) => sum + row.total, 0),
        transfers: rows.filter(isTransfer).map((row) => ({ date: row.d, amount: Math.abs(row.total) })),
    };
}
export type Settlement = {
    n: string;
    from: string;
    to: string;
    total: number;
    held: number;
    payout?: {
        date: string;
        amount: number;
    };
};
export function settlements(rows: TxRow[]): Settlement[] {
    const numbers = [...new Set(rows.filter((row) => row.n).map((row) => row.n))].sort((a, b) => (a.length - b.length) || a.localeCompare(b));
    return numbers.map((n, index) => {
        const own = rows.filter((row) => row.n === n && !isTransfer(row));
        const days = own.map((row) => row.d).sort();
        const transfer = rows.find((row) => isTransfer(row) && row.n === numbers[index + 1]);
        return { n, from: days[0] ?? "", to: days.at(-1) ?? "", total: own.reduce((sum, row) => sum + row.total, 0), held: own.filter((row) => row.st === "V").reduce((sum, row) => sum + row.total, 0), payout: transfer ? { date: transfer.d, amount: Math.abs(transfer.total) } : undefined };
    }).filter((item) => item.from);
}
export type ImportFile = {
    name: string;
    loaded: string;
    downloaded?: string;
    from: string;
    to: string;
    rows: number;
};
export type ImportIndex = {
    files: ImportFile[];
    months: string[];
};
export const ordersIndexKey = (storageKey: string) => `${storageKey}:all-orders`;
export const txIndexKey = (storageKey: string) => `${storageKey}:transakcje`;
const monthBlob = (prefix: string, base: string, month: string) => `${prefix}${base}:${month}`;
const byMonth = <T extends {
    d: string;
}>(rows: T[]) => rows.reduce((map, row) => map.set(row.d.slice(0, 7), [...(map.get(row.d.slice(0, 7)) ?? []), row]), new Map<string, T[]>());
const cache = new Map<string, unknown[]>();
async function loadMonth<T>(key: string): Promise<T[]> { if (cache.has(key))
    return cache.get(key) as T[]; const text = await loadBlob(key).catch(() => null); const rows = text ? JSON.parse(text) as T[] : []; cache.set(key, rows); return rows; }
async function saveMonth<T>(key: string, rows: T[]) { cache.set(key, rows); await saveBlob(key, JSON.stringify(rows)); }
export async function importOrders(prefix: string, storageKey: string, files: {
    name: string;
    text: string;
    lastModified?: number;
}[], index: ImportIndex): Promise<ImportIndex> {
    const next: ImportIndex = { files: [...index.files], months: [...index.months] };
    for (const file of files) {
        const rows = parseAllOrders(file.text);
        if (!rows.length)
            continue;
        for (const [month, list] of byMonth(rows)) {
            const key = monthBlob(prefix, ordersIndexKey(storageKey), month);
            const merged = new Map((await loadMonth<OrderRow>(key)).map((row) => [row.i, row]));
            list.forEach((row) => { const old = merged.get(row.i); if (!old || (row.u || "") >= (old.u || ""))
                merged.set(row.i, row); });
            await saveMonth(key, [...merged.values()]);
            if (!next.months.includes(month))
                next.months.push(month);
        }
        const days = rows.map((row) => row.d).sort();
        next.files = [...next.files.filter((item) => item.name !== file.name), { name: file.name, loaded: new Date().toISOString(), downloaded: downloadedOf(file.name, file.lastModified), from: days[0], to: days.at(-1) ?? days[0], rows: rows.length }];
    }
    next.months.sort();
    return next;
}
export async function importTransactions(prefix: string, storageKey: string, files: {
    name: string;
    text: string;
    lastModified?: number;
}[], index: ImportIndex): Promise<ImportIndex> {
    const next: ImportIndex = { files: [...index.files], months: [...index.months] };
    for (const file of files) {
        const rows = parseTransactions(file.text);
        if (!rows.length)
            continue;
        const days = rows.map((row) => row.d).sort();
        const range = nameRange(file.name);
        const from = range && range.from <= days[0] ? range.from : days[0];
        const to = range && range.to >= (days.at(-1) ?? days[0]) ? range.to : days.at(-1) ?? from;
        const months = new Set([...byMonth(rows).keys()]);
        for (const month of months) {
            const key = monthBlob(prefix, txIndexKey(storageKey), month);
            const kept = (await loadMonth<TxRow>(key)).filter((row) => row.d < from || row.d > to);
            await saveMonth(key, [...kept, ...rows.filter((row) => row.d.slice(0, 7) === month)].sort((a, b) => a.t.localeCompare(b.t)));
            if (!next.months.includes(month))
                next.months.push(month);
        }
        next.files = [...next.files.filter((item) => item.name !== file.name), { name: file.name, loaded: new Date().toISOString(), downloaded: downloadedOf(file.name, file.lastModified), from, to, rows: rows.length }];
    }
    next.months.sort();
    return next;
}
const emptyIndex: ImportIndex = { files: [], months: [] };
function useMonthRows<T>(indexKey: string, storageKey: string) {
    const prefix = useContext(DataScopeContext) === "demo" ? "demo:" : "";
    const [index, setIndex, ready] = useStoredState<ImportIndex>(indexKey, emptyIndex);
    const [rows, setRows] = useState<T[]>([]);
    const months = (index.months ?? []).join(",");
    const version = (index.files ?? []).map((file) => file.loaded).join(",");
    useEffect(() => {
        let alive = true;
        void Promise.all((index.months ?? []).map((month) => loadMonth<T>(`${prefix}${indexKey}:${month}`))).then((parts) => { if (alive)
            setRows(parts.flat()); });
        return () => { alive = false; };
    }, [months, version, prefix, indexKey]);
    void storageKey;
    return { index, setIndex, ready, rows, prefix };
}
export const useAllOrders = (storageKey: string) => useMonthRows<OrderRow>(ordersIndexKey(storageKey), storageKey);
export const useTransactions = (storageKey: string) => useMonthRows<TxRow>(txIndexKey(storageKey), storageKey);
export const filesFor = (index: ImportIndex, from: string, to: string) => index.files.map((file) => { const range = nameRange(file.name); return range ? { ...file, from: range.from < file.from ? range.from : file.from, to: range.to > file.to ? range.to : file.to } : file; })
    .filter((file) => file.from <= to && file.to >= from).map((file) => (periodName.test(file.name) && file.downloaded && file.downloaded <= file.to ? { ...file, downloaded: undefined } : file));
