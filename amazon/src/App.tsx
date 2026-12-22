import { useMemo, useState } from "react";
import { isCancelled, isRefund, mergeOrders, parseAllOrders, parseTransactions, type OrderRow, type TxRow } from "./reports";

const eur = (value: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(value);
const pct = (part: number, whole: number) => (whole ? `${((part / whole) * 100).toFixed(1).replace(".", ",")}%` : "—");
const dm = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}`;

type Loaded = { name: string; rows: number; error?: string };

export function App() {
  const [orderFiles, setOrderFiles] = useState<OrderRow[][]>([]);
  const [tx, setTx] = useState<TxRow[]>([]);
  const [loaded, setLoaded] = useState<Loaded[]>([]);
  const orders = useMemo(() => mergeOrders(orderFiles), [orderFiles]);

  const load = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      const text = await file.text();
      try {
        if (/Datum\/Uhrzeit/i.test(text.slice(0, 6000))) { const rows = parseTransactions(text); setTx((current) => [...current, ...rows]); setLoaded((l) => [...l, { name: file.name, rows: rows.length }]); }
        else { const rows = parseAllOrders(text); setOrderFiles((current) => [...current, rows]); setLoaded((l) => [...l, { name: file.name, rows: rows.length }]); }
      } catch (error) { setLoaded((l) => [...l, { name: file.name, rows: 0, error: (error as Error).message }]); }
    }
  };

  const stats = useMemo(() => {
    const byOrder = new Map<string, OrderRow[]>();
    orders.forEach((row) => byOrder.set(row.order, [...(byOrder.get(row.order) ?? []), row]));
    const all = [...byOrder.values()];
    const cancelled = all.filter((rows) => rows.every(isCancelled));
    const days = new Map<string, { orders: number; cancelled: number }>();
    all.forEach((rows) => { const d = days.get(rows[0].day) ?? { orders: 0, cancelled: 0 }; d.orders++; if (rows.every(isCancelled)) d.cancelled++; days.set(rows[0].day, d); });
    const refunds = tx.filter(isRefund);
    const refundOrders = new Map<string, number>();
    refunds.forEach((row) => refundOrders.set(row.order, (refundOrders.get(row.order) ?? 0) + row.total));
    const skuOf = new Map(orders.map((row) => [row.order, row.sku]));
    const sku = new Map<string, { units: number; cancelled: number; refunded: number; refundSum: number }>();
    const s = (key: string) => { const v = sku.get(key) ?? { units: 0, cancelled: 0, refunded: 0, refundSum: 0 }; sku.set(key, v); return v; };
    orders.forEach((row) => { const v = s(row.sku || "(brak SKU)"); if (isCancelled(row)) v.cancelled += 1; else v.units += row.qty; });
    refundOrders.forEach((sum, order) => { const v = s(skuOf.get(order) || "(zamówienie spoza raportu All Orders)"); v.refunded += 1; v.refundSum += sum; });
    return {
      orders: all.length, cancelled: cancelled.length,
      cancelledValue: cancelled.flat().reduce((sum, row) => sum + row.price + row.shipping + row.promo, 0),
      primeCancelled: cancelled.filter((rows) => rows[0].prime).length, prime: all.filter((rows) => rows[0].prime).length,
      days: [...days.entries()].sort(([a], [b]) => a.localeCompare(b)),
      refunds: refundOrders.size, refundSum: [...refundOrders.values()].reduce((a, b) => a + b, 0),
      sku: [...sku.entries()].filter(([, v]) => v.cancelled || v.refunded).sort((a, b) => b[1].cancelled + b[1].refunded - (a[1].cancelled + a[1].refunded)),
      maxDay: Math.max(1, ...[...days.values()].map((d) => d.orders)),
    };
  }, [orders, tx]);

  return (
    <main>
      <header>
        <h1>Amazon: anulacje i zwroty</h1>
        <p className="muted">Wgraj raporty z Seller Central (Amazon.de). Wszystko liczy się w Twojej przeglądarce — pliki nigdzie nie są wysyłane.</p>
      </header>
      <label className="drop">
        <input type="file" multiple accept=".txt,.csv" onChange={(event) => { void load(event.target.files); event.target.value = ""; }} />
        <strong>Wybierz pliki</strong>
        <span><b>All Orders</b> (.txt): Order Reports → All orders → Order date. Maks. 30 dni na plik — wgraj kilka, scalą się bez duplikatów.</span>
        <span><b>Transakcje</b> (.csv): Payments → Reports Repository → Transaction.</span>
      </label>
      {loaded.length > 0 && <ul className="files">{loaded.map((file, i) => <li key={i} className={file.error ? "bad" : ""}>{file.name}: {file.error ?? `${file.rows} wierszy`}</li>)}</ul>}

      {orders.length > 0 && <>
        <section className="tiles">
          <Tile label="Zamówienia" value={String(stats.orders)} note="unikalne zamówienia z raportu" />
          <Tile label="Anulowane" value={String(stats.cancelled)} note={`${pct(stats.cancelled, stats.orders)} zamówień · ${eur(stats.cancelledValue)}`} tone="red" />
          <Tile label="Anulowane z Prime" value={String(stats.primeCancelled)} note={`${pct(stats.primeCancelled, stats.prime)} zamówień Prime`} />
          {tx.length > 0 && <Tile label="Zwroty pieniędzy" value={String(stats.refunds)} note={`${pct(stats.refunds, stats.orders)} zamówień · ${eur(stats.refundSum)}`} tone="red" />}
        </section>
        <section className="card">
          <h2>Anulacje dzień po dniu</h2>
          <div className="bars">{stats.days.map(([day, d]) => (
            <div key={day} className="bar" title={`${dm(day)}: ${d.orders} zamówień, ${d.cancelled} anulowanych (${pct(d.cancelled, d.orders)})`}>
              <i style={{ height: `${(d.orders / stats.maxDay) * 100}%` }}><b style={{ height: `${d.orders ? (d.cancelled / d.orders) * 100 : 0}%` }} /></i>
              <small>{dm(day)}</small>
            </div>))}
          </div>
          <p className="muted legend"><span className="sw ok" /> zamówienia <span className="sw bad" /> anulowane</p>
        </section>
      </>}
      {stats.sku.length > 0 && <section className="card">
        <h2>Produkty z anulacjami i zwrotami</h2>
        <table><thead><tr><th>SKU</th><th>Sprzedane szt.</th><th>Anulowane pozycje</th><th>Zwroty (zamówienia)</th><th>Kwota zwrotów</th></tr></thead>
          <tbody>{stats.sku.slice(0, 50).map(([sku, v]) => <tr key={sku}><td>{sku}</td><td>{v.units}</td><td>{v.cancelled || ""}</td><td>{v.refunded || ""}</td><td>{v.refundSum ? eur(v.refundSum) : ""}</td></tr>)}</tbody>
        </table>
      </section>}
      {!orders.length && !tx.length && <p className="muted empty">Po wgraniu plików zobaczysz tu: ile zamówień anulowano (i z jakich dni), ile pieniędzy zwrócono klientom i których produktów to dotyczy.</p>}
      <footer className="muted">Część projektu Panel OS — narzędzia dla małych firm. W planach: automatyczne pilnowanie anulacji (powiadomienie, gdy odsetek rośnie) i obsługa zwrotów w panelu BOK.</footer>
    </main>
  );
}

function Tile({ label, value, note, tone }: { label: string; value: string; note: string; tone?: "red" }) {
  return <div className="card tile"><small>{label}</small><strong className={tone}>{value}</strong><span className="muted">{note}</span></div>;
}
