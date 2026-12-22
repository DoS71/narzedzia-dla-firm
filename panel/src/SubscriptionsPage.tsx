import { useState } from "react";
import { Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { isoDate, newId } from "./store";
import { useImports, type ImportBatch } from "./imports";
import { Header } from "./WorkspacePages";
import { RecordModal, useRecords } from "./AutomationTools";
import { brandLogos } from "./brandLogos";
import "./subscriptions.css";
type Currency = "zł" | "$" | "€";
type Cycle = "miesiac" | "rok";
type Subscription = {
    id: string;
    name: string;
    amount?: number;
    currency: Currency;
    cycle: Cycle;
    next?: string;
    firma?: "tak" | "nie";
    note?: string;
    link?: string;
    off?: "tak";
    color?: string;
    credits?: number;
    creditsNext?: string;
    planEnd?: string;
};
const KEY = "prywatne:subskrypcje";
const seeds: ImportBatch<Subscription>[] = [];
const palette = ["#0080ff", "#c084fc", "#c6f432", "#1ed760", "#d97757", "#f472b6", "#22d3ee", "#f2c94c", "#fb923c", "#ef4444", "#8b95ff", "#66d39a"];
const brandColors: [
    RegExp,
    string
][] = [[/higgs/i, "#c6f432"], [/eleven/i, "#c084fc"], [/digital ?ocean/i, "#0080ff"], [/spotify/i, "#1ed760"], [/claude/i, "#d97757"], [/google play/i, "#22d3ee"], [/apple/i, "#e9ecf7"]];
const colorOf = (item: Subscription) => item.color || brandColors.find(([match]) => match.test(item.name))?.[1] || palette[[...item.name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % palette.length];
function Logo({ item }: {
    item: Subscription;
}) {
    const logo = brandLogos.find((one) => one.match.test(item.name));
    return <span className="subs-logo" style={{ "--sub": colorOf(item) } as React.CSSProperties}>{logo ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d={logo.path}/></svg> : <b>{item.name.trim().charAt(0).toUpperCase() || "?"}</b>}</span>;
}
const pl = (date?: string) => (date ? date.split("-").reverse().join(".") : "—");
const shift = (date: string, cycle: Cycle) => { const value = new Date(`${date}T12:00:00`); if (cycle === "rok")
    value.setFullYear(value.getFullYear() + 1);
else
    value.setMonth(value.getMonth() + 1); return isoDate(value); };
const upcoming = (item: Subscription, today: string) => { if (!item.next)
    return undefined; let date = item.next; for (let guard = 0; date < today && guard < 240; guard += 1)
    date = shift(date, item.cycle); return date; };
const remainingPayments = (item: Subscription, today: string) => {
    if (!item.planEnd || item.off === "tak")
        return undefined;
    let date = upcoming(item, today);
    let count = 0;
    for (let guard = 0; date && date < item.planEnd && guard < 240; guard += 1) {
        count += 1;
        date = shift(date, item.cycle);
    }
    return count;
};
const daysTo = (date: string, today: string) => Math.round((Date.parse(`${date}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / 86400000);
const money = (value: number, currency: Currency) => `${value.toFixed(2).replace(".", ",")} ${currency}`;
export function SubscriptionsPage() {
    const { items, setItems, ready, save, remove } = useRecords<Subscription>(KEY);
    useImports(KEY, seeds, items, setItems, ready);
    const [editing, setEditing] = useState<Subscription | null>(null);
    const today = isoDate();
    const active = items.filter((item) => item.off !== "tak");
    const rows = [...items].map((item) => ({ item, date: upcoming(item, today) }))
        .sort((a, b) => Number(a.item.off === "tak") - Number(b.item.off === "tak") || (a.date ?? "9999").localeCompare(b.date ?? "9999") || a.item.name.localeCompare(b.item.name));
    const totals = (["zł", "$", "€"] as Currency[]).map((currency) => ({ currency, sum: active.filter((item) => item.currency === currency && item.amount).reduce((sum, item) => sum + (item.amount ?? 0) / (item.cycle === "rok" ? 12 : 1), 0) })).filter((one) => one.sum > 0);
    const soon = rows.filter(({ item, date }) => item.off !== "tak" && date && daysTo(date, today) <= 7);
    return <div className="page workspace-page subs-page">
    <Header icon={Repeat} title="Subskrypcje" subtitle="Co płacę co miesiąc albo co rok, ile i kiedy się odnawia." action={<button className="primary-button" onClick={() => setEditing({ id: "", name: "", currency: "zł", cycle: "miesiac" })}><Plus size={15}/>Dodaj subskrypcję</button>}/>
    <div className="subs-stats">
      <div className="workspace-card"><small>Aktywne</small><strong>{active.length}</strong></div>
      <div className="workspace-card"><small>Miesięcznie</small><strong>{totals.length ? totals.map((one) => money(one.sum, one.currency)).join(" + ") : "—"}</strong></div>
      <div className="workspace-card"><small>Odnowienia w 7 dni</small><strong className={soon.length ? "subs-soon" : ""}>{soon.length ? soon.map(({ item }) => item.name).join(", ") : "brak"}</strong></div>
    </div>
    <section className="workspace-card"><div className="workspace-table-wrap"><table className="workspace-table subs-table">
      <thead><tr><th>Subskrypcja</th><th>Kwota</th><th>Okres</th><th>Najbliższe odnowienie</th><th>Za ile dni</th><th>Odnowienie tokenów</th><th>Zwraca Firma</th><th /></tr></thead>
      <tbody>{rows.map(({ item, date }) => {
            const left = date ? daysTo(date, today) : undefined;
            return <tr key={item.id} className={item.off === "tak" ? "is-off" : ""} style={{ "--sub": colorOf(item) } as React.CSSProperties} onClick={() => setEditing(item)}>
          <td className="subs-name"><Logo item={item}/><div><strong>{item.link ? <a href={item.link} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>{item.name}</a> : item.name}</strong>{item.note && <small>{item.note}</small>}{(() => { const left = remainingPayments(item, today); return left === undefined ? null : <span className="subs-left">{item.firma === "tak" ? "Firma: " : ""}zostało <b>{left}</b> {left === 1 ? "płatność" : left > 1 && left < 5 ? "płatności" : "płatności"}{item.amount ? ` · ${money(item.amount * left, item.currency)}` : ""} do {pl(item.planEnd)}</span>; })()}</div></td>
          <td>{item.amount !== undefined ? money(item.amount, item.currency) : <em className="subs-missing">do uzupełnienia</em>}</td>
          <td>{item.cycle === "rok" ? "co rok" : "co miesiąc"}</td>
          <td>{item.off === "tak" ? "wyłączona" : date ? pl(date) : <em className="subs-missing">do uzupełnienia</em>}</td>
          <td>{item.off === "tak" || left === undefined ? "—" : <b className={left <= 3 ? "subs-soon" : ""}>{left === 0 ? "dziś" : `${left} dni`}</b>}</td>
          <td>{(() => {
                    const date = upcoming({ ...item, next: item.creditsNext, cycle: "miesiac" }, today);
                    if (!date)
                        return "—";
                    const left = daysTo(date, today);
                    return <span className="subs-credits">{pl(date)} <b className={left <= 3 ? "subs-soon" : ""}>({left === 0 ? "dziś" : `za ${left} dni`})</b>{item.credits ? <small>{item.credits.toLocaleString("pl-PL")} kredytów co miesiąc</small> : null}</span>;
                })()}</td>
          <td>{item.firma === "tak" ? "tak" : "—"}</td>
          <td className="subs-actions"><button className="icon-button" onClick={(event) => { event.stopPropagation(); setEditing(item); }} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={(event) => { event.stopPropagation(); remove(item, item.name); }} aria-label="Usuń"><Trash2 size={14}/></button></td>
        </tr>;
        })}</tbody></table></div>
      {!items.length && <p className="tiny-note">Brak subskrypcji.</p>}</section>
    {editing && <RecordModal title={editing.id ? editing.name : "Nowa subskrypcja"} value={editing} onClose={() => setEditing(null)} onSave={(data) => {
                save({ ...editing, id: editing.id || newId(), name: String(data.name || ""), amount: data.amount as number | undefined, currency: (data.currency as Currency) || "zł", cycle: (data.cycle as Cycle) || "miesiac",
                    next: (data.next as string) || undefined, credits: data.credits as number | undefined, planEnd: (data.planEnd as string) || undefined, creditsNext: (data.creditsNext as string) || undefined, color: (data.color as string) || undefined, firma: data.firma === "tak" ? "tak" : undefined, off: data.off === "tak" ? "tak" : undefined, note: (data.note as string) || undefined, link: (data.link as string) || undefined });
                setEditing(null);
            }} fields={[
                { name: "name", label: "Nazwa", required: true, placeholder: "np. ElevenLabs" },
                { name: "amount", label: "Kwota", type: "number" },
                { name: "currency", label: "Waluta", type: "select", options: [{ value: "zł", label: "zł" }, { value: "$", label: "$" }, { value: "€", label: "€" }] },
                { name: "cycle", label: "Okres", type: "select", options: [{ value: "miesiac", label: "co miesiąc" }, { value: "rok", label: "co rok" }] },
                { name: "next", label: "Dzień odnowienia (dowolne odnowienie — dalej liczy się samo)", type: "date" },
                { name: "firma", label: "Zwraca Firma?", type: "select", options: [{ value: "", label: "nie" }, { value: "tak", label: "tak" }] },
                { name: "off", label: "Status", type: "select", options: [{ value: "", label: "aktywna" }, { value: "tak", label: "wyłączona" }] },
                { name: "color", label: "Kolor", type: "select", options: [{ value: "", label: "kolor marki" }, ...palette.map((one) => ({ value: one, label: one }))] },
                { name: "link", label: "Link do konta / płatności", type: "url" },
                { name: "creditsNext", label: "Odnowienie tokenów / kredytów co miesiąc (opcjonalnie — dalej liczy się samo)", type: "date" },
                { name: "credits", label: "Ile tokenów / kredytów na miesiąc", type: "number" },
                { name: "planEnd", label: "Koniec planu (liczy, ile płatności zostało)", type: "date" },
                { name: "note", label: "Notatka", type: "textarea" },
            ]}/>}
  </div>;
}
