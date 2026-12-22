import { useState } from "react";
import { ExternalLink, Pencil, Percent, Plus, Puzzle, Trash2 } from "lucide-react";
import { isoDate, newId } from "./store";
import { Card, RecordModal, useRecords } from "./AutomationTools";
type ShopApp = {
    id: string;
    name: string;
    purpose?: string;
    cost?: number;
    currency?: string;
    status: "Aktywna" | "Testowa" | "Do usunięcia";
    link?: string;
    note?: string;
};
type Discount = {
    id: string;
    code: string;
    what?: string;
    from?: string;
    to?: string;
    note?: string;
};
const pl = (date?: string) => (date ? date.split("-").reverse().join(".") : "");
const money = (value: number, currency: string) => value.toLocaleString("pl-PL", { style: "currency", currency });
const appTone: Record<ShopApp["status"], string> = { "Aktywna": "green", "Testowa": "blue", "Do usunięcia": "red" };
export function AppsView({ prefix, platform, currency }: {
    prefix: string;
    platform: string;
    currency: string;
}) {
    const { items, save, remove } = useRecords<ShopApp>(`${prefix}:aplikacje`);
    const [editing, setEditing] = useState<ShopApp | null>(null);
    const monthly = items.filter((app) => app.status !== "Do usunięcia" && (app.currency ?? currency) === currency).reduce((sum, app) => sum + (app.cost ?? 0), 0);
    return <Card icon={<Puzzle size={16}/>} title={`Aplikacje ${platform}`} action={<button className="primary-button compact-button" onClick={() => setEditing({ id: "", name: "", status: "Aktywna", currency })}><Plus size={14}/>Dodaj aplikację</button>} hint={<>Wtyczki i aplikacje sklepu: po co są i ile kosztują miesięcznie. Razem (aktywne i testowe): <b>{money(monthly, currency)}</b> / mies. „Do usunięcia” = do wyłączenia przy najbliższej okazji.</>}>
    <ul className="at-rows">{[...items].sort((a, b) => a.status.localeCompare(b.status) || a.name.localeCompare(b.name, "pl")).map((app) => <li key={app.id} className={`at-row is-${appTone[app.status]}`}>
      <span className={`jw-tag ${appTone[app.status]}`}>{app.status}</span>
      <div className="at-main"><strong>{app.name}</strong><small>{app.cost !== undefined ? `${money(app.cost, app.currency ?? currency)} / mies.` : "koszt nieznany"}</small>{app.purpose && <p>{app.purpose}</p>}{app.note && <p className="at-note">{app.note}</p>}</div>
      <span className="row-actions">{app.link && <a className="icon-button" href={app.link} target="_blank" rel="noreferrer" aria-label="Otwórz"><ExternalLink size={14}/></a>}
        <button className="icon-button" onClick={() => setEditing(app)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(app, app.name)} aria-label="Usuń"><Trash2 size={14}/></button></span>
    </li>)}</ul>
    {!items.length && <p className="tiny-note">Brak aplikacji — dopisz te, które są zainstalowane w sklepie.</p>}
    {editing && <RecordModal title={editing.id ? "Aplikacja" : "Nowa aplikacja"} value={editing} onClose={() => setEditing(null)} onSave={(data) => { save({ ...editing, ...data, id: editing.id || newId(), status: (data.status as ShopApp["status"]) || "Aktywna", currency: (data.currency as string) || currency } as ShopApp); setEditing(null); }} fields={[
                { name: "name", label: "Nazwa", required: true },
                { name: "purpose", label: "Po co jest", type: "textarea" },
                { name: "cost", label: "Koszt miesięcznie", type: "number" },
                { name: "currency", label: "Waluta", type: "select", options: ["PLN", "EUR", "USD"].map((value) => ({ value, label: value })) },
                { name: "status", label: "Status", type: "select", options: ["Aktywna", "Testowa", "Do usunięcia"].map((value) => ({ value, label: value })) },
                { name: "link", label: "Link (panel aplikacji)", type: "url" },
                { name: "note", label: "Notatka", type: "textarea" },
            ]}/>}
  </Card>;
}
export function DiscountsView({ prefix }: {
    prefix: string;
}) {
    const { items, save, remove } = useRecords<Discount>(`${prefix}:rabaty`);
    const [editing, setEditing] = useState<Discount | null>(null);
    const today = isoDate();
    const state = (item: Discount) => (item.to && item.to < today ? "zakończony" : item.from && item.from > today ? "zaplanowany" : "aktywny");
    const tone = { aktywny: "green", zaplanowany: "blue", "zakończony": "grey" } as const;
    const rank = { aktywny: 0, zaplanowany: 1, "zakończony": 2 } as const;
    return <Card icon={<Percent size={16}/>} title="Rabaty i kampanie" action={<button className="primary-button compact-button" onClick={() => setEditing({ id: "", code: "", from: today })}><Plus size={14}/>Dodaj rabat</button>} hint="Kody rabatowe, promocje i kampanie z datami — status liczy się sam z dat (aktywny, zaplanowany, zakończony).">
    <ul className="at-rows">{[...items].sort((a, b) => rank[state(a)] - rank[state(b)] || (b.from ?? "").localeCompare(a.from ?? "")).map((item) => {
            const now = state(item);
            return <li key={item.id} className={`at-row is-${tone[now]} ${now === "zakończony" ? "is-done" : ""}`}>
        <span className={`jw-tag ${tone[now]}`}>{now}</span>
        <div className="at-main"><strong>{item.code}</strong><small>{item.from || item.to ? `${pl(item.from) || "…"} – ${pl(item.to) || "bez końca"}` : "bez dat"}</small>{item.what && <p>{item.what}</p>}{item.note && <p className="at-note">{item.note}</p>}</div>
        <span className="row-actions"><button className="icon-button" onClick={() => setEditing(item)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(item, item.code)} aria-label="Usuń"><Trash2 size={14}/></button></span>
      </li>;
        })}</ul>
    {!items.length && <p className="tiny-note">Brak rabatów.</p>}
    {editing && <RecordModal title={editing.id ? "Rabat" : "Nowy rabat"} value={editing} onClose={() => setEditing(null)} onSave={(data) => { save({ ...editing, ...data, id: editing.id || newId() } as Discount); setEditing(null); }} fields={[
                { name: "code", label: "Kod / nazwa kampanii", required: true, placeholder: "np. BLACKWEEK10" },
                { name: "what", label: "Co daje", placeholder: "np. -10% na kartony, darmowa wysyłka od 200 zł" },
                { name: "from", label: "Od", type: "date" },
                { name: "to", label: "Do", type: "date" },
                { name: "note", label: "Notatka", type: "textarea" },
            ]}/>}
  </Card>;
}
