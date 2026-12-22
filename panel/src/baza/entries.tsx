import { lazy, Suspense, useState, type FormEvent } from "react";
import { Check, Clock, FileText, KanbanSquare, Pencil, Plus, Trash2, X } from "lucide-react";
import { NoteArea } from "./NoteArea";
import { newId } from "../store";
import { findCategory, isLate, useCategories, noteGroupOf, noteGroups, shortDate, statusDot, statuses, statusTone, toMapNote, type CategoryId, type Entry, type Kind, type NoteGroup, type Status } from "./data";
const KnowledgeMap = lazy(() => import("./KnowledgeMap"));
export function Tag({ tone, children }: {
    tone: string;
    children: React.ReactNode;
}) {
    return <span className={`tk-tag ${tone}`}>{children}</span>;
}
export function CategoryTag({ id }: {
    id: CategoryId;
}) {
    const category = findCategory(useCategories(), id);
    if (!category)
        return null;
    return <span className="tk-tag" style={{ borderColor: category.color, color: category.color, background: `${category.color}1f` }}>{category.label}</span>;
}
export function EntryEditor({ entry, onClose, onSave, onDelete }: {
    entry: Entry;
    onClose: () => void;
    onSave: (entry: Entry) => void;
    onDelete?: () => void;
}) {
    const categories = useCategories();
    const [draft, setDraft] = useState<Entry>(entry);
    const change = <K extends keyof Entry>(key: K, value: Entry[K]) => setDraft((current) => ({ ...current, [key]: value }));
    const isTask = draft.kind === "zadanie";
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const status: Status = isTask ? draft.status : "Do zrobienia";
        onSave({ ...draft, id: draft.id || newId(), title: draft.title.trim(), text: draft.text?.trim() || undefined, status,
            due: draft.due || undefined, doneAt: status === "Zrobione" ? draft.doneAt ?? new Date().toISOString() : undefined });
    };
    return <div className="modal-layer" onMouseDown={onClose}><form className="form-modal tk-modal" onSubmit={submit} onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>{entry.id ? "Edycja wpisu" : "Nowy wpis"}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    <div className="tk-kind">{(["zadanie", "notatka"] as Kind[]).map((kind) => <button type="button" key={kind} className={draft.kind === kind ? "is-active" : ""} onClick={() => change("kind", kind)}>
      {kind === "zadanie" ? <KanbanSquare size={14}/> : <FileText size={14}/>}{kind === "zadanie" ? "Zadanie" : "Notatka"}</button>)}</div>
    <label>Tytuł<input autoFocus required value={draft.title} onChange={(event) => change("title", event.target.value)}/></label>
    <div className="form-row">
      <label>Kategoria<select value={draft.category} onChange={(event) => change("category", event.target.value as CategoryId)}>{categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select></label>
      {isTask ? <label>Status<select value={draft.status} onChange={(event) => change("status", event.target.value as Status)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
            : <label>Grupa notatek<select value={noteGroupOf(draft)} onChange={(event) => change("noteGroup", event.target.value as NoteGroup)}>{noteGroups.map((group) => <option key={group}>{group}</option>)}</select></label>}
    </div>
    <label>{isTask ? "Termin" : "Data (opcjonalnie)"}<input type="date" value={draft.due ?? ""} onChange={(event) => change("due", event.target.value)}/></label>
    <NoteArea label={isTask ? "Opis zadania" : "Treść notatki"} rows={7} value={draft.text ?? ""} onChange={(value) => change("text", value)} placeholder="Szczegóły, linki, ustalenia… Ważny fragment zaznacz i kliknij „Zakreśl zaznaczone”."/>
    <div className="form-actions">
      {onDelete && <button type="button" className="secondary-button danger" onClick={onDelete}><Trash2 size={14}/>Usuń</button>}
      <button type="button" className="secondary-button" onClick={onClose}>Anuluj</button>
      <button type="submit" className="primary-button"><Check size={15}/>Zapisz</button>
    </div>
  </form></div>;
}
export function EntryList({ entries, showCategory, onEdit, onStatus, onRemove }: {
    entries: Entry[];
    showCategory?: boolean;
    onEdit: (entry: Entry) => void;
    onStatus: (id: string, status: Status) => void;
    onRemove: (entry: Entry) => void;
}) {
    return <ul className="tk-tasks">{entries.map((entry) => {
            const done = entry.kind === "zadanie" && entry.status === "Zrobione";
            return <li key={entry.id} className={done ? "is-done" : ""}>
      {entry.kind === "zadanie"
                    ? <button className="tk-check" onClick={() => onStatus(entry.id, done ? "Do zrobienia" : "Zrobione")} aria-label={done ? `Cofnij: ${entry.title}` : `Zrobione: ${entry.title}`}>{done && <Check size={14}/>}</button>
                    : <span className="tk-note-icon"><FileText size={14}/></span>}
      <div className="tk-task-main" onClick={() => onEdit(entry)}>
        <strong>{entry.title}</strong>
        {entry.text && <small>{entry.text.replace(/==/g, "")}</small>}
      </div>
      {showCategory && <CategoryTag id={entry.category}/>}
      {entry.due && <span className={`tk-due ${isLate(entry) ? "is-late" : ""}`}><Clock size={12}/>{shortDate(entry.due)}</span>}
      {entry.kind === "zadanie" && <select className={`inline-select tk-select ${statusTone[entry.status]}`} aria-label={`Status: ${entry.title}`} value={entry.status} onChange={(event) => onStatus(entry.id, event.target.value as Status)}>
        {statuses.map((status) => <option key={status}>{status}</option>)}
      </select>}
      <span className="op-row-actions">
        <button className="icon-button" onClick={() => onEdit(entry)} aria-label="Edytuj"><Pencil size={14}/></button>
        <button className="icon-button" onClick={() => onRemove(entry)} aria-label="Usuń"><Trash2 size={14}/></button>
      </span>
    </li>;
        })}</ul>;
}
export function EntryBoard({ entries, showCategory, onEdit, onStatus, onAdd }: {
    entries: Entry[];
    showCategory?: boolean;
    onEdit: (entry: Entry) => void;
    onStatus: (id: string, status: Status) => void;
    onAdd: (status: Status) => void;
}) {
    const tasks = entries.filter((entry) => entry.kind === "zadanie");
    return <div className="kanban-board tk-board">{statuses.map((status, index) => {
            const column = tasks.filter((entry) => entry.status === status);
            return <section className="kanban-column" key={status} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const id = event.dataTransfer.getData("text/plain"); if (id)
                onStatus(id, status); }}>
      <header><span className={`column-dot dot-${index}`} style={{ background: statusDot[status] }}/>{status}<b>{column.length}</b></header>
      {column.map((entry) => <article key={entry.id} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", entry.id)}>
        <strong onClick={() => onEdit(entry)}>{entry.title}</strong>
        {entry.text && <p>{entry.text.replace(/==/g, "").slice(0, 140)}</p>}
        <div className="tk-board-tags">{showCategory && <CategoryTag id={entry.category}/>}{entry.due && <span className={`tk-due ${isLate(entry) ? "is-late" : ""}`}><Clock size={11}/>{shortDate(entry.due)}</span>}</div>
        <div>
          <select className={`inline-select tk-select ${statusTone[entry.status]}`} aria-label={`Status: ${entry.title}`} value={entry.status} onChange={(event) => onStatus(entry.id, event.target.value as Status)}>
            {statuses.map((option) => <option key={option}>{option}</option>)}
          </select>
          <button className="icon-button" onClick={() => onEdit(entry)} aria-label="Edytuj"><Pencil size={14}/></button>
        </div>
      </article>)}
      <button onClick={() => onAdd(status)}><Plus size={15}/>Dodaj zadanie</button>
    </section>;
        })}</div>;
}
export function EntryMap({ entries, only, layoutKey, onEdit, onPickCategory }: {
    entries: Entry[];
    only?: CategoryId;
    layoutKey: string;
    onEdit: (entry: Entry) => void;
    onPickCategory?: (id: CategoryId) => void;
}) {
    const notes = entries.map(toMapNote);
    const categories = useCategories();
    const labels = only ? [only] : categories.map((category) => category.label);
    return <Suspense fallback={<p className="tk-map-empty">Ładowanie mapy…</p>}>
    <div className="tk-map">
      <KnowledgeMap notes={notes} visible={notes} categories={labels} layoutKey={layoutKey} editLabel="Otwórz wpis" onPickCategory={(label) => { const category = categories.find((item) => item.label === label); if (category)
        onPickCategory?.(category.id); }} onEdit={(id) => { const entry = entries.find((item) => item.id === id); if (entry)
        onEdit(entry); }}/>
    </div>
  </Suspense>;
}
