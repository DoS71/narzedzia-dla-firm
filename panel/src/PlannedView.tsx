import { useState, type FormEvent } from "react";
import { CalendarClock, Check, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
type Planned = {
    id: string;
    date: string;
    title: string;
    note?: string;
    doneAt?: string;
};
const seeds: ImportBatch<Planned>[] = [];
const pl = (date: string) => date.split("-").reverse().join(".");
const weekday = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("pl-PL", { weekday: "long" });
const daysTo = (date: string) => Math.round((new Date(`${date}T12:00:00`).getTime() - new Date(`${isoDate()}T12:00:00`).getTime()) / 86400000);
const when = (date: string) => { const days = daysTo(date); return days === 0 ? "dziś" : days === 1 ? "jutro" : days < 0 ? `${-days} dni po terminie` : `za ${days} dni`; };
export function PlannedView({ storageKey }: {
    storageKey: string;
}) {
    const [items, setItems, ready] = useStoredState<Planned[]>(storageKey, []);
    useImports(storageKey, storageKey === "amazon:zaplanowane" ? seeds : [], items, setItems, ready);
    const [editing, setEditing] = useState<Planned | "new" | null>(null);
    const today = isoDate();
    const open = items.filter((item) => !item.doneAt).sort((a, b) => a.date.localeCompare(b.date));
    const done = items.filter((item) => item.doneAt).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""));
    const shown = editing && editing !== "new" ? editing : null;
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const title = String(form.get("title") ?? "").trim();
        if (!title)
            return;
        const item: Planned = { ...(shown ?? {}), id: shown?.id ?? newId(), title, date: String(form.get("date") || today), note: String(form.get("note") ?? "").trim() || undefined };
        setItems((list) => (shown ? list.map((entry) => (entry.id === item.id ? item : entry)) : [...list, item]));
        setEditing(null);
    };
    const toggle = (item: Planned) => setItems((list) => list.map((entry) => (entry.id === item.id ? { ...entry, doneAt: entry.doneAt ? undefined : new Date().toISOString() } : entry)));
    const row = (item: Planned) => {
        const days = daysTo(item.date);
        const state = item.doneAt ? "is-done" : days < 0 ? "is-late" : days === 0 ? "is-today" : days <= 3 ? "is-soon" : "";
        return <li key={item.id} className={`plan-row ${state}`}>
      <button type="button" className={`inv-check ${item.doneAt ? "is-on" : ""}`} onClick={() => toggle(item)} aria-label={item.doneAt ? "Cofnij" : "Zrobione"}>{item.doneAt && <Check size={13}/>}</button>
      <div className="plan-date"><strong>{pl(item.date)}</strong><small>{weekday(item.date)}</small></div>
      <div><strong>{item.title}</strong><small>{item.doneAt ? `zrobione ${pl(item.doneAt.slice(0, 10))}` : when(item.date)}{item.note ? ` · ${item.note}` : ""}</small></div>
      <span className="row-actions">{item.doneAt ? <button className="icon-button" onClick={() => toggle(item)} aria-label="Przywróć"><RotateCcw size={13}/></button> : <button className="icon-button" onClick={() => setEditing(item)} aria-label="Edytuj"><Pencil size={13}/></button>}
        <button className="icon-button" onClick={() => { if (window.confirm(`Usunąć „${item.title}”?`))
            setItems((list) => list.filter((entry) => entry.id !== item.id)); }} aria-label="Usuń"><Trash2 size={13}/></button></span>
    </li>;
    };
    return <section className="workspace-card inv plan">
    <div className="workspace-toolbar"><h3><CalendarClock size={16}/>Zaplanowane</h3><span className="inv-tools"><button className="primary-button compact-button" onClick={() => setEditing("new")}><Plus size={14}/>Zaplanuj</button></span></div>
    <p className="tiny-note">Rzeczy na dalszy termin — każda z datą, kiedy ją zrobić. Na żółto: dziś i w ciągu 3 dni, na czerwono: po terminie. Codziennie w Regularnych jest przypomnienie, żeby tu zajrzeć.</p>
    <ul className="inv-list">{open.map(row)}</ul>
    {!open.length && <p className="tiny-note">Nic nie zaplanowane.</p>}
    {done.length > 0 && <><h4 className="amazon-subhead">Zrobione</h4><ul className="inv-list">{done.map(row)}</ul></>}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={shown?.id ?? "new"} className="form-modal compact-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{shown ? "Edycja" : "Zaplanuj"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Co<input name="title" required autoFocus defaultValue={shown?.title} placeholder="np. Włączenie Prime na Austrię"/></label>
      <label>Kiedy<input name="date" type="date" required defaultValue={shown?.date ?? today}/></label>
      <label>Notatka (opcjonalnie)<input name="note" defaultValue={shown?.note}/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
