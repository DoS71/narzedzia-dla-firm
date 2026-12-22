import { readXlsx, type SheetCell } from "./xlsx";
export type PriceStatus = "done" | "inprog" | "no" | "other";
export type PriceItem = {
    key: string;
    row: number;
    sku: string;
    status: PriceStatus;
    statusRaw: string;
    variant: string;
    category: string;
    ean?: string;
    asin?: string;
    qty?: number;
    dims?: string;
    color?: string;
    weight?: number;
    shipping?: string;
    price?: number;
    sale?: number;
    unit?: number;
    margin?: number;
    profit?: number;
};
export type PriceList = {
    fileName: string;
    importedAt: string;
    sheet: string;
    items: PriceItem[];
};
export type PriceDiff = {
    at: string;
    fileName: string;
    added: number;
    removed: number;
    changes: {
        sku: string;
        from: PriceStatus;
        to: PriceStatus;
    }[];
};
export const statusInfo: Record<PriceStatus, {
    label: string;
    short: string;
    color: string;
}> = {
    done: { label: "Wystawione", short: "Done", color: "#66d39a" },
    inprog: { label: "W trakcie", short: "In progress", color: "#ff9900" },
    no: { label: "Nie wystawiamy", short: "No", color: "#7c8598" },
    other: { label: "Bez statusu", short: "?", color: "#c8b4ff" },
};
const normal = (value: SheetCell) => String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const text = (value: SheetCell) => (value === null || value === undefined || value === 0 ? "" : String(value).trim());
const num = (value: SheetCell) => (typeof value === "number" && Number.isFinite(value) ? Math.round(value * 100) / 100 : undefined);
export const statusOf = (value: SheetCell): PriceStatus => { const raw = normal(value); return raw === "done" ? "done" : raw.startsWith("in") ? "inprog" : raw === "no" || raw === "nie" ? "no" : "other"; };
export async function parsePriceList(file: File): Promise<PriceList> {
    const book = await readXlsx(file, (name) => name.toLowerCase().includes("cennik"));
    const sheet = book.sheets[0] ?? (await readXlsx(file)).sheets.find((item) => item.rows.some((row) => row.some((cell) => normal(cell) === "sku")));
    if (!sheet)
        throw new Error("Nie znaleziono arkusza z cennikiem (szukam arkusza „Cennik” albo kolumny SKU).");
    const headerRow = sheet.rows.findIndex((row, index) => index < 10 && row.some((cell) => normal(cell) === "sku"));
    if (headerRow < 0)
        throw new Error("Nie znaleziono wiersza nagłówków z kolumną „SKU”.");
    const header = sheet.rows[headerRow].map(normal);
    const find = (name: string, after = -1) => header.findIndex((cell, index) => index > after && cell === name);
    const col = {
        variant: 0, status: 1, qty: find("ilości"), category: find("kategoria produktu"), sku: find("sku"), ean: find("ean"), asin: header.findIndex((cell) => cell.startsWith("asin")),
        length: find("długość"), width: find("szerokość"), height: find("wysokość"), color: find("kolor"), weight: find("waga wariantu"), shipping: find("czas wysyłki"),
        sale: find("saleprice wartość brutto z prowizją euro"), price: find("standardprice wartość brutto z prowizją euro"), unit: Math.max(find("standardprice cena brutto z prowizją+prime euro"), find("standardprice cena brutto z prowizją euro")),
    };
    const margin = find("marża", col.price);
    const profit = find("zysk pl", col.price);
    const items: PriceItem[] = [];
    const seen = new Map<string, number>();
    sheet.rows.slice(headerRow + 1).forEach((row, offset) => {
        const sku = text(row[col.sku]);
        const statusRaw = text(row[col.status]);
        const category = text(row[col.category]);
        if (!sku && !statusRaw && !category)
            return;
        const rowNumber = headerRow + offset + 2;
        const base = sku || `wiersz-${rowNumber}`;
        const repeat = seen.get(base) ?? 0;
        seen.set(base, repeat + 1);
        const dims = [row[col.length], row[col.width], row[col.height]].filter((value) => typeof value === "number" && value > 0).join(" × ");
        items.push({
            key: repeat ? `${base}#${repeat + 1}` : base, row: rowNumber, sku, status: statusOf(row[col.status]), statusRaw, variant: text(row[col.variant]), category: category || "Bez kategorii",
            ean: text(row[col.ean]) || undefined, asin: text(row[col.asin]) || undefined, qty: num(row[col.qty]), dims: dims || undefined, color: text(row[col.color]) || undefined,
            weight: num(row[col.weight]), shipping: text(row[col.shipping]) || undefined, price: num(row[col.price]), sale: num(row[col.sale]), unit: num(row[col.unit]), margin: num(row[margin]), profit: num(row[profit]),
        });
    });
    if (!items.length)
        throw new Error("Cennik nie zawiera żadnych wierszy z danymi.");
    return { fileName: file.name, importedAt: new Date().toISOString(), sheet: sheet.name, items };
}
export function diffPriceLists(previous: PriceList | null, next: PriceList): PriceDiff {
    const before = new Map((previous?.items ?? []).map((item) => [item.key, item]));
    const after = new Map(next.items.map((item) => [item.key, item]));
    const changes: PriceDiff["changes"] = [];
    after.forEach((item, key) => { const old = before.get(key); if (old && old.status !== item.status)
        changes.push({ sku: item.sku || key, from: old.status, to: item.status }); });
    return { at: next.importedAt, fileName: next.fileName, added: previous ? [...after.keys()].filter((key) => !before.has(key)).length : 0, removed: [...before.keys()].filter((key) => !after.has(key)).length, changes: changes.slice(0, 300) };
}
export function issuesOf(item: PriceItem, duplicates: Set<string>, idLabel = "ASIN", checkId = true): string[] {
    const list: string[] = [];
    if (!item.sku)
        list.push("Brak SKU");
    else if (duplicates.has(item.sku))
        list.push("SKU powtarza się w cenniku");
    if (checkId && item.status === "done" && !item.asin)
        list.push(`Done, ale brak ${idLabel}`);
    if (item.status === "no" && item.asin)
        list.push(`No, ale ma ${idLabel}`);
    if (item.status === "other")
        list.push(`Nieznany status „${item.statusRaw || "pusty"}”`);
    if (item.status !== "no" && item.price === undefined)
        list.push("Brak ceny");
    return list;
}
