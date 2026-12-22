// Parsers for two Amazon Seller Central (Amazon.de) reports. Everything runs in the browser.
//  - "All Orders" (Order Reports → All orders, .txt, tab separated)
//  - "Transaction" report (Payments → Reports Repository, .csv, German number format, 9-line preamble)
// Buyer personal data (address, name, company, VAT) is never read.

const berlin = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });
/** Amazon gives UTC timestamps; the business day is the day in Germany/Poland. */
export const berlinDate = (iso: string) => { const date = new Date(iso); return Number.isNaN(date.getTime()) ? "" : berlin.format(date); };

export type OrderRow = { order: string; item: string; day: string; status: string; sku: string; qty: number; price: number; shipping: number; promo: number; prime: boolean; business: boolean; updated: string };
const dot = (value = "") => { const clean = value.trim().replace(/[^\d.,-]/g, ""); if (!clean) return 0; return Number(clean.includes(",") && !clean.includes(".") ? clean.replace(",", ".") : clean.replace(/,/g, "")) || 0; };

export function parseAllOrders(text: string): OrderRow[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  const header = (lines[0] ?? "").split("\t").map((cell) => cell.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  if (["amazon-order-id", "purchase-date", "order-status"].some((name) => col(name) < 0)) throw new Error("To nie jest raport „All Orders” (brak kolumn amazon-order-id / purchase-date / order-status).");
  return lines.slice(1).flatMap((line, index) => {
    const cells = line.split("\t");
    const cell = (name: string) => { const at = col(name); return at >= 0 ? (cells[at] ?? "").trim() : ""; };
    const order = cell("amazon-order-id"); const day = berlinDate(cell("purchase-date"));
    if (!order || !day) return [];
    return [{ order, item: cell("order-item-id") || `${order}#${index}`, day, status: cell("order-status") || "Unknown", sku: cell("sku"), qty: dot(cell("quantity")), price: dot(cell("item-price")), shipping: dot(cell("shipping-price")), promo: dot(cell("item-promotion-discount")), prime: /^true$/i.test(cell("is-prime")), business: /^true$/i.test(cell("is-business-order")), updated: cell("last-updated-date") }];
  });
}
/** Several overlapping files (Amazon allows max 30 days per file): one row per order item, the latest update wins. */
export function mergeOrders(files: OrderRow[][]): OrderRow[] {
  const map = new Map<string, OrderRow>();
  for (const row of files.flat()) { const old = map.get(row.item); if (!old || row.updated >= old.updated) map.set(row.item, row); }
  return [...map.values()];
}
export const isCancelled = (row: OrderRow) => /cancel/i.test(row.status);

export type TxRow = { day: string; type: string; description: string; order: string; sales: number; total: number };
const de = (value = "") => { const clean = value.trim().replace(/[^\d.,-]/g, ""); return clean ? Number(clean.replace(/\./g, "").replace(",", ".")) || 0 : 0; };
function splitCsv(line: string, delimiter: string): string[] {
  const out: string[] = []; let cur = ""; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted; }
    else if (ch === delimiter && !quoted) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur); return out.map((cell) => cell.trim());
}
const txDate = (value: string) => {
  const m = value.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (!m) return "";
  return berlinDate(`${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${(m[4] ?? "12").padStart(2, "0")}:${m[5] ?? "00"}:00Z`);
};
export function parseTransactions(text: string): TxRow[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  // The report starts with ~9 lines of definitions; one of them also begins with "Datum/Uhrzeit:".
  const at = lines.findIndex((line) => /^"?Datum\/Uhrzeit/i.test(line.trim()) && /abrechnungsnummer/i.test(line));
  if (at < 0) throw new Error("To nie jest raport transakcji (brak nagłówka „Datum/Uhrzeit … Abrechnungsnummer”).");
  const delimiter = lines[at].includes(";") && !lines[at].includes(",") ? ";" : ",";
  const header = splitCsv(lines[at], delimiter).map((cell) => cell.toLowerCase());
  const col = (name: string) => header.findIndex((cell) => cell === name.toLowerCase());
  const c = { t: col("Datum/Uhrzeit"), typ: col("Typ"), o: col("Bestellnummer"), opis: col("Beschreibung"), sales: col("Umsätze"), total: col("Gesamt") };
  return lines.slice(at + 1).filter((line) => line.trim()).flatMap((line) => {
    const cells = splitCsv(line, delimiter); const cell = (i: number) => (i >= 0 ? cells[i] ?? "" : "");
    const day = txDate(cell(c.t)); if (!day) return [];
    return [{ day, type: cell(c.typ), description: cell(c.opis), order: cell(c.o), sales: de(cell(c.sales)), total: de(cell(c.total)) }];
  });
}
export const isRefund = (row: TxRow) => /erstattung/i.test(row.type);
