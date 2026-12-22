import { useState } from "react";
import { Gauge, Pencil, Plus, Trash2 } from "lucide-react";
import { isoDate, newId } from "./store";
import { Card, RecordModal, useRecords } from "./AutomationTools";
import "./optimization.css";
type Metric = "ps-mobile" | "ps-desktop" | "serwer-ms" | "lcp-s" | "inne";
type Optimization = {
    id: string;
    date: string;
    what: string;
    where?: string;
    metric: Metric;
    before?: number;
    after?: number;
    checkAt: string;
    note?: string;
};
const metrics: {
    id: Metric;
    label: string;
    unit: string;
    higherBetter: boolean;
}[] = [
    { id: "ps-mobile", label: "PageSpeed — telefon", unit: "pkt", higherBetter: true },
    { id: "ps-desktop", label: "PageSpeed — komputer", unit: "pkt", higherBetter: true },
    { id: "serwer-ms", label: "Czas reakcji serwera", unit: "ms", higherBetter: false },
    { id: "lcp-s", label: "LCP (wczytanie głównej treści)", unit: "s", higherBetter: false },
    { id: "inne", label: "Inne", unit: "", higherBetter: true },
];
const pl = (date?: string) => (date ? date.split("-").reverse().join(".") : "—");
const plusDays = (date: string, days: number) => { const value = new Date(`${date}T12:00:00`); value.setDate(value.getDate() + days); return isoDate(value); };
const num = (value: unknown) => (value === "" || value === undefined || value === null || Number.isNaN(Number(value)) ? undefined : Number(String(value).replace(",", ".")));
type Verdict = {
    label: string;
    tone: string;
};
function verdictOf(item: Optimization, today: string): Verdict {
    if (item.after === undefined)
        return item.checkAt <= today ? { label: "do sprawdzenia", tone: "orange" } : { label: `czeka do ${pl(item.checkAt)}`, tone: "grey" };
    if (item.before === undefined || item.after === item.before)
        return { label: "bez zmian", tone: "grey" };
    const better = metrics.find((one) => one.id === item.metric)?.higherBetter ? item.after > item.before : item.after < item.before;
    return better ? { label: "lepiej", tone: "green" } : { label: "gorzej", tone: "red" };
}
export function OptimizationView({ prefix }: {
    prefix: string;
}) {
    const { items, save, remove } = useRecords<Optimization>(`${prefix}:optymalizacja`);
    const [editing, setEditing] = useState<Optimization | null>(null);
    const today = isoDate();
    const sorted = [...items].sort((a, b) => b.date.localeCompare(a.date));
    const toCheck = items.filter((item) => item.after === undefined && item.checkAt <= today).length;
    const value = (item: Optimization, field: "before" | "after") => { const raw = item[field]; const unit = metrics.find((one) => one.id === item.metric)?.unit ?? ""; return raw === undefined ? "—" : `${String(raw).replace(".", ",")}${unit ? ` ${unit}` : ""}`; };
    return <Card icon={<Gauge size={16}/>} title="Optymalizacja sklepu" action={<button className="primary-button compact-button" onClick={() => setEditing({ id: "", date: today, what: "", metric: "ps-mobile", checkAt: plusDays(today, 7) })}><Plus size={14}/>Dodaj zmianę</button>} hint={<>Każda zmiana na sklepie z datą i wynikiem przed. Po tygodniu wpisz wynik po — tabelka pokaże, czy się polepszyło.{toCheck > 0 && <b className="opt-alert"> Do sprawdzenia: {toCheck}</b>}</>}>
    {sorted.length ? <div className="opt-wrap"><table className="opt-table">
      <thead><tr><th>Kiedy</th><th>Co zrobiłem</th><th>Wskaźnik</th><th>Przed</th><th>Sprawdzić</th><th>Po</th><th>Wynik</th><th /></tr></thead>
      <tbody>{sorted.map((item) => {
                const verdict = verdictOf(item, today);
                return <tr key={item.id} className={verdict.label === "do sprawdzenia" ? "is-due" : ""}>
          <td>{pl(item.date)}</td>
          <td><strong>{item.what}</strong>{item.where && <small>{item.where}</small>}{item.note && <small>{item.note}</small>}</td>
          <td>{metrics.find((one) => one.id === item.metric)?.label}</td>
          <td>{value(item, "before")}</td>
          <td>{pl(item.checkAt)}</td>
          <td>{value(item, "after")}</td>
          <td><span className={`jw-tag ${verdict.tone}`}>{verdict.label}</span></td>
          <td className="opt-actions"><button className="icon-button" onClick={() => setEditing(item)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(item, item.what)} aria-label="Usuń"><Trash2 size={14}/></button></td>
        </tr>;
            })}</tbody></table></div>
            : <p className="tiny-note">Brak wpisów — dodaj pierwszą zmianę, np. „Usunięte podwójne mega menu”, z wynikiem PageSpeed przed.</p>}
    {editing && <RecordModal title={editing.id ? "Zmiana na sklepie" : "Nowa zmiana na sklepie"} value={editing} onClose={() => setEditing(null)} onSave={(data) => {
                const date = String(data.date || today);
                save({ ...editing, id: editing.id || newId(), date, what: String(data.what || ""), where: String(data.where || "") || undefined, metric: (data.metric as Metric) || "ps-mobile",
                    before: num(data.before), after: num(data.after), checkAt: String(data.checkAt || plusDays(date, 7)), note: String(data.note || "") || undefined });
                setEditing(null);
            }} fields={[
                { name: "date", label: "Kiedy zrobione", type: "date" },
                { name: "what", label: "Co zrobiłem", required: true, placeholder: "np. Usunięte podwójne mega menu" },
                { name: "where", label: "Gdzie (strona, moduł)", placeholder: "np. karta produktu, strona główna" },
                { name: "metric", label: "Wskaźnik", type: "select", options: metrics.map((one) => ({ value: one.id, label: one.label })) },
                { name: "before", label: "Wynik przed", type: "number" },
                { name: "checkAt", label: "Sprawdzić (domyślnie za tydzień)", type: "date" },
                { name: "after", label: "Wynik po (wpisz przy sprawdzeniu)", type: "number" },
                { name: "note", label: "Notatka", type: "textarea" },
            ]}/>}
  </Card>;
}
