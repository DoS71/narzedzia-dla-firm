import type { PriceList } from "./priceList";
export type SalesReport = {
    file: string;
    loaded: string;
    updated?: string;
    orderItems: number;
    units: number;
    sales: number;
    avgUnits: number;
    avgSales: number;
    days: {
        date: string;
        sales: number;
        units: number;
    }[];
    rows: string[][];
};
export type BusinessExtra = {
    pageViews?: number;
    buyBox?: number;
    unitsB2B?: number;
    salesB2B?: number;
    ordersB2B?: number;
    sessionsB2B?: number;
    shipped?: number;
    shippedUnits?: number;
    shippedSales?: number;
};
export type BusinessRow = {
    parent?: string;
    asin: string;
    sku?: string;
    title: string;
    units: number;
    sales: number;
    orders: number;
    sessions: number;
    refunds?: number;
} & BusinessExtra;
export type BusinessDay = {
    date: string;
    units: number;
    sales: number;
    orders: number;
    sessions: number;
    refunds?: number;
} & BusinessExtra;
export type BusinessReport = {
    file: string;
    loaded: string;
    kind: "asin" | "date";
    rows: BusinessRow[];
    days: BusinessDay[];
    hasRefunds?: boolean;
};
export const hasReport = (item: {
    id: string;
    title: string;
}) => item.id === "rg-raporty" || /raporty sprzedaży|raport miesięczny/i.test(item.title);
export const salesKey = (storageKey: string) => `${storageKey}:raporty`;
export const businessIndexKey = (storageKey: string) => `${storageKey}:biznes`;
export const businessBlobKey = (storageKey: string, period: string) => `${storageKey}:biznes:${period.replace(/[^a-z0-9:_-]/gi, "-").toLowerCase()}`;
export const returnsKey = (storageKey: string) => `${storageKey}:zwroty`;
export type BusinessIndex = Record<string, {
    file: string;
    loaded: string;
    kind: BusinessReport["kind"];
    downloaded?: string;
    days?: number;
    from?: string;
    to?: string;
    units: number;
    sales: number;
    sessions: number;
    orders: number;
    refunds?: number;
    shipped?: number;
    shippedUnits?: number;
    shippedSales?: number;
}>;
export type Returns = Record<string, Record<string, number>>;
export function csvRows(text: string, delimiter = ","): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = "";
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
        const char = text[index];
        if (quoted) {
            if (char === '"' && text[index + 1] === '"') {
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
            row.push(cell);
            cell = "";
        }
        else if (char === "\n") {
            row.push(cell);
            rows.push(row);
            row = [];
            cell = "";
        }
        else if (char !== "\r")
            cell += char;
    }
    if (cell || row.length) {
        row.push(cell);
        rows.push(row);
    }
    return rows;
}
export const amount = (value = "") => Number(value.replace(/[^\d.,-]/g, "").replace(/,/g, "")) || 0;
export function parseSalesDashboard(text: string, file: string): SalesReport {
    const rows = csvRows(text.replace(/^\uFEFF/, ""));
    const head = rows.findIndex((row) => row[0]?.trim() === "Total order items");
    const totals = head >= 0 ? rows[head + 1] : rows[10];
    if (!totals || !/^\d/.test(totals[0] ?? ""))
        throw new Error("To nie wygląda na eksport Sales Dashboard (brak wiersza „Total order items”).");
    const days = rows.filter((row) => /^\d{4}-\d{2}-\d{2}T/.test(row[0] ?? "")).map((row) => ({ date: row[0].slice(0, 10), sales: amount(row[1]), units: amount(row[2]) }));
    return { file, loaded: new Date().toISOString(), updated: rows.find((row) => row[0] === "Last updated")?.[1], orderItems: amount(totals[0]), units: amount(totals[1]), sales: amount(totals[2]), avgUnits: amount(totals[3]), avgSales: amount(totals[4]), days, rows };
}
function isoFrom(value: string): string | null {
    const text = value.trim();
    let match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match)
        return `${match[1]}-${match[2]}-${match[3]}`;
    match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (match) {
        const year = match[3].length === 2 ? `20${match[3]}` : match[3];
        const [dd, mm] = Number(match[2]) > 12 ? [match[2], match[1]] : [match[1], match[2]];
        return `${year}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
    }
    match = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (match)
        return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
    return null;
}
export function parseBusinessReport(text: string, file: string): BusinessReport {
    const rows = csvRows(text.replace(/^\uFEFF/, "")).filter((row) => row.some((cell) => cell.trim()));
    const header = (rows[0] ?? []).map((cell) => cell.trim().toLowerCase());
    const col = (...names: string[]) => header.findIndex((cell) => !cell.includes("b2b") && names.some((name) => cell === name || cell.startsWith(name)));
    const units = col("units ordered");
    const sales = col("ordered product sales");
    const orders = col("total order items");
    const sessions = col("sessions – total", "sessions - total", "sessions");
    if (units < 0 || sales < 0)
        throw new Error("To nie wygląda na Business Report (brak kolumn „Units ordered” i „Ordered Product Sales”).");
    const refunds = col("units refunded");
    const date = col("date", "datum");
    const b2b = (name: string) => header.findIndex((cell) => cell.includes("b2b") && cell.startsWith(name));
    const extraCols = { pageViews: col("page views – total", "page views - total", "page views"), buyBox: col("featured offer (buy box) percentage", "buy box percentage"), unitsB2B: b2b("units ordered"), salesB2B: b2b("ordered product sales"), ordersB2B: b2b("total order items"), sessionsB2B: b2b("sessions"), shipped: col("orders shipped"), shippedUnits: col("units shipped"), shippedSales: col("shipped product sales") };
    const extra = (row: string[]): BusinessExtra => Object.fromEntries(Object.entries(extraCols).filter(([, index]) => index >= 0).map(([name, index]) => [name, amount(row[index])]));
    const loaded = new Date().toISOString();
    if (date >= 0) {
        const days: BusinessDay[] = rows.slice(1).flatMap((row) => { const iso = isoFrom(row[date] ?? ""); return iso ? [{ date: iso, units: amount(row[units]), sales: amount(row[sales]), orders: orders >= 0 ? amount(row[orders]) : 0, sessions: sessions >= 0 ? amount(row[sessions]) : 0, refunds: refunds >= 0 ? amount(row[refunds]) : undefined, ...extra(row) }] : []; })
            .sort((a, b) => a.date.localeCompare(b.date));
        return { file, loaded, kind: "date", rows: [], days, hasRefunds: refunds >= 0 };
    }
    const asin = col("(child) asin", "asin");
    const parent = col("(parent) asin");
    const title = col("title");
    const sku = col("sku");
    if (asin < 0)
        throw new Error("Business Report bez kolumny ASIN ani daty.");
    const list = rows.slice(1).filter((row) => row[asin]?.trim()).map((row) => ({ parent: parent >= 0 ? row[parent]?.trim() || undefined : undefined, asin: row[asin].trim(), sku: sku >= 0 ? row[sku]?.trim() || undefined : undefined, title: (row[title] ?? "").slice(0, 120), units: amount(row[units]), sales: amount(row[sales]), orders: orders >= 0 ? amount(row[orders]) : 0, sessions: sessions >= 0 ? amount(row[sessions]) : 0, refunds: refunds >= 0 ? amount(row[refunds]) : undefined, ...extra(row) }));
    return { file, loaded, kind: "asin", rows: list, days: [], hasRefunds: refunds >= 0 };
}
export function baseSku(sku: string, qty?: number): string {
    const trimmed = sku.trim();
    const suffix = trimmed.match(/^(.+?)(Mini|mini|Mikro|mikro|K\d|P\d)$/);
    if (suffix)
        return suffix[1];
    if (qty && qty > 1 && trimmed.endsWith(String(qty)) && trimmed.length > String(qty).length)
        return trimmed.slice(0, -String(qty).length);
    return trimmed;
}
const titleKey = (title: string) => title.replace(/\b\d+\s*(er|Stück|Stk\.?)\b\s*/gi, "").replace(/\s+/g, " ").split(" - ")[0].split(" | ")[0].trim();
export type ProductSales = {
    key: string;
    label: string;
    units: number;
    pieces: number;
    sales: number;
    orders: number;
    refunds: number;
    skus: string[];
};
export function salesByProduct(report: BusinessReport, priceList: PriceList | null): ProductSales[] {
    const byAsin = new Map<string, {
        sku: string;
        qty?: number;
    }>();
    priceList?.items.forEach((item) => { if (item.asin && item.sku)
        byAsin.set(item.asin.trim(), { sku: item.sku, qty: item.qty }); });
    const groups = new Map<string, ProductSales>();
    report.rows.forEach((row) => {
        const match = byAsin.get(row.asin);
        const key = match ? baseSku(match.sku, match.qty) : `t:${titleKey(row.title)}`;
        const label = match ? key : titleKey(row.title) || row.asin;
        const group = groups.get(key) ?? { key, label, units: 0, pieces: 0, sales: 0, orders: 0, refunds: 0, skus: [] };
        const pack = match?.qty ?? Number(row.title.match(/\b(\d+)\s*(?:er|Stück|Stk)\b/i)?.[1] ?? 1);
        group.units += row.units;
        group.refunds += row.refunds ?? 0;
        group.pieces += row.units * (pack || 1);
        group.sales += row.sales;
        group.orders += row.orders;
        const name = match?.sku ?? row.asin;
        if (!group.skus.includes(name))
            group.skus.push(name);
        groups.set(key, group);
    });
    return [...groups.values()].filter((group) => group.units > 0 || group.sales > 0 || group.refunds > 0).sort((a, b) => b.pieces - a.pieces || b.sales - a.sales);
}
export const euro = (value: number) => value.toLocaleString("pl-PL", { style: "currency", currency: "EUR" });
export const num = (value: number) => value.toLocaleString("pl-PL", { maximumFractionDigits: 2 });
