import { useState, type FormEvent } from "react";
import { Check, ExternalLink, FileDown, Pencil, Plus, Trash2, X } from "lucide-react";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
type InvoiceSource = {
    id: string;
    name: string;
    url?: string;
    note?: string;
    every: "miesiac" | "rok";
};
type Done = Record<string, string[]>;
const seeds: ImportBatch<InvoiceSource>[] = [];
const monthNames = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
const monthLabel = (month: string) => { const [year, number] = month.split("-").map(Number); return `${monthNames[number - 1]} ${year}`; };
const shiftMonth = (month: string, delta: number) => { const [year, number] = month.split("-").map(Number); const date = new Date(year, number - 1 + delta, 1); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`; };
export function InvoicesView() {
    const [sources, setSources, ready] = useStoredState<InvoiceSource[]>("firma:faktury-zrodla", []);
    useImports("firma:faktury-zrodla", seeds, sources, setSources, ready);
    const [done, setDone] = useStoredState<Done>("firma:faktury-pobrane", {});
    const current = isoDate().slice(0, 7);
    const [month, setMonth] = useState(current);
    const [editing, setEditing] = useState<InvoiceSource | "new" | null>(null);
    const months = Array.from({ length: 13 }, (_, index) => shiftMonth(current, -index));
    const ticked = done[month] ?? [];
    const monthly = sources.filter((source) => source.every === "miesiac");
    const left = monthly.filter((source) => !ticked.includes(source.id)).length;
    const toggle = (id: string) => setDone((all) => { const list = all[month] ?? []; return { ...all, [month]: list.includes(id) ? list.filter((item) => item !== id) : [...list, id] }; });
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const name = String(form.get("name") ?? "").trim();
        if (!name)
            return;
        const item: InvoiceSource = { id: editing && editing !== "new" ? editing.id : newId(), name, url: String(form.get("url") ?? "").trim() || undefined, note: String(form.get("note") ?? "").trim() || undefined, every: form.get("every") === "rok" ? "rok" : "miesiac" };
        setSources((list) => (editing && editing !== "new" ? list.map((source) => (source.id === item.id ? item : source)) : [...list, item]));
        setEditing(null);
    };
    const remove = (source: InvoiceSource) => { if (window.confirm(`Usunąć „${source.name}” z listy faktur?`))
        setSources((list) => list.filter((item) => item.id !== source.id)); };
    const shown = editing && editing !== "new" ? editing : null;
    return <section className="workspace-card inv">
    <div className="workspace-toolbar"><h3><FileDown size={16}/>Faktury do kosztów</h3>
      <span className="inv-tools"><select aria-label="Miesiąc" value={month} onChange={(event) => setMonth(event.target.value)}>{months.map((item) => <option key={item} value={item}>{monthLabel(item)}</option>)}</select>
        <button className="primary-button compact-button" onClick={() => setEditing("new")}><Plus size={14}/>Dodaj źródło</button></span></div>
    <p className="tiny-note">Skąd pobrać faktury, żeby wrzucić je w koszty. Kliknij „pobierz”, a po wrzuceniu w koszty odhacz w wybranym miesiącu. {monthly.length ? (left ? `W ${monthLabel(month)} zostało ${left} z ${monthly.length}.` : `W ${monthLabel(month)} wszystko wrzucone ✓`) : ""}</p>
    <ul className="inv-list">{sources.map((source) => {
            const on = ticked.includes(source.id);
            return <li key={source.id} className={on ? "is-done" : ""}>
      <button type="button" className={`inv-check ${on ? "is-on" : ""}`} onClick={() => toggle(source.id)} aria-label={on ? "Odznacz" : "Wrzucone w koszty"}>{on && <Check size={13}/>}</button>
      <div><strong>{source.name}</strong><small>{source.every === "rok" ? "raz w roku" : "co miesiąc"}{source.note ? ` · ${source.note}` : ""}</small></div>
      {source.url && <a className="mini-link strong" href={source.url} target="_blank" rel="noreferrer">pobierz<ExternalLink size={12}/></a>}
      <span className="row-actions"><button className="icon-button" onClick={() => setEditing(source)} aria-label={`Edytuj ${source.name}`}><Pencil size={13}/></button><button className="icon-button" onClick={() => remove(source)} aria-label={`Usuń ${source.name}`}><Trash2 size={13}/></button></span>
    </li>;
        })}</ul>
    {!sources.length && <p className="tiny-note">Brak źródeł — dodaj pierwsze (np. IT-Recht, hosting, Allegro).</p>}

    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={shown?.id ?? "new"} className="form-modal compact-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{shown ? "Edycja źródła" : "Nowe źródło faktur"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Nazwa<input name="name" required autoFocus defaultValue={shown?.name} placeholder="np. IT-Recht Kanzlei"/></label>
      <label>Link do pobrania faktur<input name="url" type="url" defaultValue={shown?.url} placeholder="https://…"/></label>
      <label>Jak / gdzie (opcjonalnie)<input name="note" defaultValue={shown?.note} placeholder="np. Konto → Rechnungen"/></label>
      <label>Jak często<select name="every" defaultValue={shown?.every ?? "miesiac"}><option value="miesiac">co miesiąc</option><option value="rok">raz w roku</option></select></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
