import { useState, type FormEvent } from "react";
import { Check, ExternalLink, Gavel, Pencil, Plus, Trash2, X } from "lucide-react";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
type Update = {
    id: string;
    date: string;
    note?: string;
};
const seeds: ImportBatch<Update>[] = [];
const pl = (date: string) => date.split("-").reverse().join(".");
const daysAgo = (date: string) => Math.round((new Date(`${isoDate()}T12:00:00`).getTime() - new Date(`${date}T12:00:00`).getTime()) / 86400000);
export function ItRechtView() {
    const [updates, setUpdates, ready] = useStoredState<Update[]>("amazon:it-recht-aktualizacje", []);
    useImports("amazon:it-recht-aktualizacje", seeds, updates, setUpdates, ready);
    const [editing, setEditing] = useState<Update | "new" | null>(null);
    const sorted = [...updates].sort((a, b) => b.date.localeCompare(a.date));
    const last = sorted[0];
    const shown = editing && editing !== "new" ? editing : null;
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const date = String(form.get("date") || isoDate());
        const item: Update = { id: shown?.id ?? newId(), date, note: String(form.get("note") ?? "").trim() || undefined };
        setUpdates((list) => (shown ? list.map((entry) => (entry.id === item.id ? item : entry)) : [...list, item]));
        setEditing(null);
    };
    const ago = last ? daysAgo(last.date) : 0;
    return <section className="workspace-card itr">
    <div className="workspace-toolbar"><h3><Gavel size={16}/>Aktualizacja IT-Recht</h3>
      <span className="inv-tools"><a className="mini-link strong" href="https://www.it-recht-kanzlei.de/" target="_blank" rel="noreferrer">IT-Recht<ExternalLink size={12}/></a>
        <button className="primary-button compact-button" onClick={() => setEditing("new")}><Plus size={14}/>Dodaj aktualizację</button></span></div>
    {last ? <div className="itr-last"><small>Ostatnia aktualizacja dokumentów prawnych</small><strong>{pl(last.date)}</strong><span>{ago === 0 ? "dzisiaj" : ago === 1 ? "wczoraj" : `${ago} dni temu`}{last.note ? ` · ${last.note}` : ""}</span></div>
            : <p className="tiny-note">Brak wpisów — dodaj datę ostatniej aktualizacji.</p>}
    {sorted.length > 0 && <ul className="inv-list">{sorted.map((item) => <li key={item.id} className="itr-row">
      <span className="itr-dot"/><div><strong>{pl(item.date)}</strong><small>{item.note || "aktualizacja dokumentów prawnych"}</small></div>
      <span className="row-actions"><button className="icon-button" onClick={() => setEditing(item)} aria-label={`Edytuj ${pl(item.date)}`}><Pencil size={13}/></button><button className="icon-button" onClick={() => { if (window.confirm(`Usunąć aktualizację z ${pl(item.date)}?`))
                setUpdates((list) => list.filter((entry) => entry.id !== item.id)); }} aria-label={`Usuń ${pl(item.date)}`}><Trash2 size={13}/></button></span>
    </li>)}</ul>}

    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={shown?.id ?? "new"} className="form-modal compact-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{shown ? "Edycja aktualizacji" : "Aktualizacja IT-Recht"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Kiedy<input name="date" type="date" required defaultValue={shown?.date ?? isoDate()}/></label>
      <label>Co zaktualizowane (opcjonalnie)<input name="note" defaultValue={shown?.note} placeholder="np. regulamin Amazon DE, polityka prywatności"/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
