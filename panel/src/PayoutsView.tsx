import { useEffect } from "react";
import { Plus, Trash2, Wallet } from "lucide-react";
import { settlements, useTransactions } from "./amazonOrders";
import { newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
type Payout = {
    id: string;
    from: string;
    to: string;
    eur?: number;
    pln?: number;
    bank?: number;
    note?: string;
    parts?: Record<string, number>;
    paidOn?: string;
    held?: number;
    settlement?: string;
};
export const amazonPayouts: ImportBatch<Payout>[] = [];
const money = (value?: number, currency = "PLN") => (value === undefined ? "—" : value.toLocaleString("pl-PL", { style: "currency", currency }));
const plus7 = (date: string) => { const value = new Date(`${date}T12:00:00`); value.setDate(value.getDate() + 7); return value.toISOString().slice(0, 10); };
export function PayoutsView({ storageKey, seeds, title, service = "serwis", countries, bankEur, singleDate, txFrom }: {
    storageKey: string;
    seeds: ImportBatch<Payout>[];
    title: string;
    service?: string;
    countries?: string[];
    bankEur?: boolean;
    singleDate?: boolean;
    txFrom?: string;
}) {
    const [rows, setRows, ready] = useStoredState<Payout[]>(storageKey, []);
    useImports(storageKey, seeds, rows, setRows, ready);
    const tx = useTransactions(txFrom ?? "brak");
    const settled = txFrom ? settlements(tx.rows) : [];
    const lastTx = tx.rows.reduce((max, row) => (row.d > max ? row.d : max), "");
    const fresh = !!lastTx && (Date.now() - Date.parse(`${lastTx}T12:00:00`)) / 86400000 <= 10;
    const open = fresh ? settled.filter((item) => !item.payout).at(-1) : undefined;
    const signature = settled.map((item) => `${item.n}:${item.payout?.amount ?? ""}:${item.held}`).join("|");
    useEffect(() => {
        if (!txFrom || !ready || !settled.length)
            return;
        setRows((list) => {
            let next = [...list];
            let changed = false;
            settled.filter((item) => item.payout).forEach((item) => {
                const patch = { eur: Math.round(item.payout!.amount * 100) / 100, paidOn: item.payout!.date, held: Math.round(item.held * 100) / 100, settlement: item.n };
                const own = next.find((row) => row.settlement === item.n) ?? next.find((row) => !row.settlement && row.from <= item.to && row.to >= item.from);
                if (own) {
                    if (own.eur !== patch.eur || own.paidOn !== patch.paidOn || own.held !== patch.held || own.settlement !== patch.settlement) {
                        next = next.map((row) => (row.id === own.id ? { ...row, ...patch } : row));
                        changed = true;
                    }
                }
                else {
                    next = [...next, { id: `tx-${item.n}`, from: item.from, to: item.to, ...patch }];
                    changed = true;
                }
            });
            return changed ? next : list;
        });
    }, [signature, ready, txFrom]);
    const sorted = [...rows].sort((a, b) => b.from.localeCompare(a.from));
    const change = (id: string, patch: Partial<Payout>) => setRows((list) => list.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    const amount = (raw: string) => { const value = Number(raw.replace(/\s/g, "").replace(",", ".")); return raw.trim() === "" || Number.isNaN(value) ? undefined : value; };
    const add = () => { const last = sorted[0]; const from = last ? plus7(last.from) : new Date().toISOString().slice(0, 10); setRows((list) => [...list, { id: newId(), from, to: singleDate || !last ? from : plus7(last.to) }]); };
    const setPart = (row: Payout, country: string, value?: number) => {
        const parts = { ...(row.parts ?? {}) };
        if (value === undefined)
            delete parts[country];
        else
            parts[country] = value;
        const list = Object.values(parts);
        change(row.id, { parts, eur: list.length ? Math.round(list.reduce((total, item) => total + item, 0) * 100) / 100 : undefined });
    };
    const partCell = (row: Payout, country: string) => <td key={country}><input inputMode="decimal" defaultValue={row.parts?.[country] === undefined ? "" : String(row.parts[country]).replace(".", ",")} key={`${row.id}-${country}-${row.parts?.[country]}`} onBlur={(event) => setPart(row, country, amount(event.target.value))} placeholder="—" aria-label={`${country} €`}/></td>;
    const partSum = (country: string) => rows.reduce((total, row) => total + (row.parts?.[country] ?? 0), 0);
    const sum = (key: "eur" | "pln" | "bank") => rows.reduce((total, row) => total + (row[key] ?? 0), 0);
    const numberCell = (row: Payout, key: "eur" | "pln" | "bank") => <td><input inputMode="decimal" defaultValue={row[key] === undefined ? "" : String(row[key]).replace(".", ",")} key={`${row.id}-${key}-${row[key]}`} onBlur={(event) => change(row.id, { [key]: amount(event.target.value) })} placeholder="—" aria-label={key}/></td>;
    return <section className="workspace-card amazon-section ot pay">
    <header className="ot-head"><h3><Wallet size={16}/>{title}</h3>
      <p className="tiny-note">Co tydzień: {singleDate ? "data wypłaty" : "okres wypłaty"}, {countries ? `euro osobno za każdy kraj (${countries.join(", ")}) — suma liczy się sama, ` : ""}{bankEur ? `kwota w euro według ${service} i co faktycznie przyszło do banku (w euro). Różnica liczy się sama.` : `kwota w euro i w złotówkach według ${service === "serwis" ? "serwisu" : service} oraz co faktycznie przyszło do banku. Kurs i różnica liczą się same.`}</p></header>
    <div className="ot-wrap"><table className="ot-table pay-table">
      <thead><tr><th>{singleDate ? "Data wypłaty" : "Okres"}</th>{txFrom && <th>Przelew</th>}{txFrom && <th>Wstrzymane w rozliczeniu</th>}{countries?.map((country) => <th key={country}>{country} €</th>)}<th>{countries ? "Razem €" : `Euro ${service}`}</th>{!bankEur && <th>PLN {service}</th>}<th>Bank ({bankEur ? "EUR" : "PLN"})</th>{!bankEur && <th>Kurs</th>}<th>Bank − {service}</th><th /></tr></thead>
      <tbody>{sorted.map((row) => {
            const base = bankEur ? row.eur : row.pln;
            const diff = row.bank !== undefined && base !== undefined ? Math.round((row.bank - base) * 100) / 100 : undefined;
            return <tr key={row.id}>
        
        <th>{singleDate ? <span className="pay-dates"><input type="date" value={row.from} onChange={(event) => change(row.id, { from: event.target.value, to: event.target.value })} aria-label="Data wypłaty"/></span> : <span className="pay-dates"><input type="date" value={row.from} onChange={(event) => change(row.id, { from: event.target.value })} aria-label="Od"/>–<input type="date" value={row.to} onChange={(event) => change(row.id, { to: event.target.value })} aria-label="Do"/></span>}</th>
        {txFrom && <td className="pay-calc">{row.paidOn ? row.paidOn.split("-").reverse().join(".") : "—"}</td>}{txFrom && <td className="pay-calc">{row.held ? money(row.held, "EUR") : "—"}</td>}
        {countries?.map((country) => partCell(row, country))}{countries ? <td className="pay-calc">{row.eur === undefined ? "—" : row.eur.toLocaleString("pl-PL", { maximumFractionDigits: 2 })}</td> : numberCell(row, "eur")}{!bankEur && numberCell(row, "pln")}{numberCell(row, "bank")}
        {!bankEur && <td className="pay-calc">{row.eur && row.pln ? (row.pln / row.eur).toLocaleString("pl-PL", { maximumFractionDigits: 4 }) : "—"}</td>}
        <td className={`pay-calc ${diff === undefined ? "" : diff >= 0 ? "is-plus" : "is-minus"}`}>{diff === undefined ? "—" : `${diff >= 0 ? "+" : ""}${money(diff, bankEur ? "EUR" : "PLN")}`}</td>
        <td><button className="icon-button" onClick={() => { if (window.confirm("Usunąć tę wypłatę?"))
                setRows((list) => list.filter((item) => item.id !== row.id)); }} aria-label="Usuń"><Trash2 size={13}/></button></td>
      </tr>;
        })}</tbody>
      <tfoot><tr><th>Razem</th>{txFrom && <td />}{txFrom && <td />}{countries?.map((country) => <td key={country}>{money(partSum(country), "EUR")}</td>)}<td>{money(sum("eur"), "EUR")}</td>{!bankEur && <td>{money(sum("pln"))}</td>}<td>{money(sum("bank"), bankEur ? "EUR" : "PLN")}</td>{!bankEur && <td />}<td>{money(sum("bank") - rows.reduce((total, row) => total + (row.bank !== undefined ? (bankEur ? row.eur : row.pln) ?? 0 : 0), 0), bankEur ? "EUR" : "PLN")}</td><td /></tr></tfoot>
    </table></div>
    {open && <p className="tiny-note pay-open">Bieżące rozliczenie {open.from.split("-").reverse().join(".")}–{open.to.split("-").reverse().join(".")}: suma {money(open.total, "EUR")} − wstrzymane {money(open.held, "EUR")} = <b>do wypłaty {money(open.total - open.held, "EUR")}</b> (wstrzymane czekają na doręczenie).</p>}
    {txFrom && !tx.index.files.length && <p className="tiny-note">„Euro Amazon” i data przelewu uzupełnią się same po wgraniu raportu transakcji w Regularnych.</p>}
    <button className="mini-link" onClick={add}><Plus size={12}/>dodaj kolejny tydzień</button>
  </section>;
}
