import { useState, type FormEvent, type ReactNode } from "react";
import { Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { newId, isoDate, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
import { nextSource, SourceBadge, type Source } from "./SourceBadge";
export type Decision = {
    id: string;
    date: string;
    topic: string;
    decision: string;
    reason?: string;
    source?: Source;
};
export const amazonDecisions: ImportBatch<Decision>[] = [];
const plDate = (iso: string) => iso.split("-").reverse().join(".");
function linked(text: string): ReactNode[] {
    return text.split(/(https?:\/\/[^\s)]+)/g).map((part, index) => (index % 2 ? <a key={index} href={part} target="_blank" rel="noreferrer">{part.replace(/^https?:\/\//, "")}</a> : part));
}
export function DecisionsView({ storageKey, seeds }: {
    storageKey: string;
    seeds: ImportBatch<Decision>[];
}) {
    const [items, setItems, ready] = useStoredState<Decision[]>(storageKey, []);
    useImports(storageKey, seeds, items, setItems, ready);
    const [editing, setEditing] = useState<Decision | "new" | null>(null);
    const [query, setQuery] = useState("");
    const current = editing && editing !== "new" ? editing : null;
    const visible = items.filter((item) => `${item.topic} ${item.decision} ${item.reason ?? ""}`.toLowerCase().includes(query.toLowerCase()))
        .sort((a, b) => b.date.localeCompare(a.date));
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const text = (name: string) => String(form.get(name) ?? "").trim();
        if (!text("topic"))
            return;
        const item: Decision = { id: current?.id ?? newId(), date: text("date") || isoDate(), topic: text("topic"), decision: text("decision"), reason: text("reason") || undefined, source: current ? items.find((entry) => entry.id === current.id)?.source ?? current.source : "claude" };
        setItems((list) => (current ? list.map((entry) => (entry.id === item.id ? item : entry)) : [...list, item]));
        setEditing(null);
    };
    return <section className="decisions">
    <div className="workspace-toolbar"><p className="tiny-note">Ustalenia i decyzje: co, kiedy i dlaczego postanowiliśmy. Najnowsze na górze.</p>
      <span className="row-actions"><label className="mini-search"><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj..."/></label>
        <button className="primary-button" onClick={() => setEditing("new")}><Plus size={15}/>Nowe ustalenie</button></span></div>
    <ol className="dc-list">{visible.map((item) => <li key={item.id} className="workspace-card dc-item">
      <time>{plDate(item.date)}</time>
      <div className="dc-body">
        <header><strong><SourceBadge source={item.source} onToggle={() => setItems((list) => list.map((entry) => (entry.id === item.id ? { ...entry, source: nextSource(entry.source) } : entry)))}/> {item.topic}</strong><span className="row-actions"><button className="icon-button" onClick={() => setEditing(item)} aria-label="Edytuj"><Pencil size={14}/></button>
          <button className="icon-button" onClick={() => { if (window.confirm(`Usunąć ustalenie „${item.topic}”?`))
            setItems((list) => list.filter((entry) => entry.id !== item.id)); }} aria-label="Usuń"><Trash2 size={14}/></button></span></header>
        {item.decision && <p className="dc-decision">{linked(item.decision)}</p>}
        <p className={`dc-reason ${item.reason ? "" : "is-empty"}`}><b>Przyczyna:</b> {item.reason ? linked(item.reason) : "do uzupełnienia"}</p>
      </div>
    </li>)}</ol>
    {!visible.length && <div className="workspace-card"><p className="amazon-empty">{items.length ? "Nic nie pasuje do wyszukiwania." : "Dodaj pierwsze ustalenie, np. jak liczymy ceny na Amazon PL."}</p></div>}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? "new"} className="form-modal wide-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? "Ustalenie" : "Nowe ustalenie"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <div className="form-row"><label>Data<input name="date" type="date" defaultValue={current?.date ?? isoDate()} required/></label><label>Temat<input name="topic" autoFocus={!current} defaultValue={current?.topic} required placeholder="Np. Ceny na Amazon PL"/></label></div>
      <label>Decyzja - opis<textarea name="decision" rows={8} defaultValue={current?.decision} placeholder="Co ustaliliśmy"/></label>
      <label>Przyczyna<textarea name="reason" rows={4} defaultValue={current?.reason} placeholder="Dlaczego tak (np. zalecenie Profitcrew)"/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
