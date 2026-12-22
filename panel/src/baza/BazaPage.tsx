import { useState } from "react";
import { BookOpen, ChevronRight, KanbanSquare, List, Orbit, Plus, Search, X } from "lucide-react";
import { CategoryTag, EntryBoard, EntryEditor, EntryList, EntryMap } from "./entries";
import { blankEntry, CategoriesContext, findCategory, useCategoryList, useEntries, type CategoryId, type Entry, type Status } from "./data";
import "./baza.css";
type View = "mapa" | "tablica" | "lista";
const byDue = (a: Entry, b: Entry) => (a.due ?? "9999").localeCompare(b.due ?? "9999") || b.createdAt.localeCompare(a.createdAt);
const counts = (list: Entry[]) => {
    const tasks = list.filter((entry) => entry.kind === "zadanie");
    return { open: tasks.filter((entry) => entry.status === "Do zrobienia").length, doing: tasks.filter((entry) => entry.status === "W trakcie").length, done: tasks.filter((entry) => entry.status === "Zrobione").length, notes: list.filter((entry) => entry.kind === "notatka").length };
};
function Workspace({ entries, firstCategory, onPick }: {
    entries: ReturnType<typeof useEntries>;
    firstCategory: CategoryId;
    onPick: (id: CategoryId) => void;
}) {
    const { entries: list, save, remove, setStatus } = entries;
    const [editing, setEditing] = useState<Entry | null>(null);
    const [view, setView] = useState<View>("mapa");
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<"wszystko" | "zadania" | "notatki" | Status>("wszystko");
    const removeEntry = (entry: Entry) => { if (window.confirm(`Usunąć „${entry.title}”?`)) {
        remove(entry.id);
        setEditing(null);
    } };
    const shown = list.filter((entry) => (!query || `${entry.title} ${entry.text ?? ""}`.toLocaleLowerCase("pl").includes(query.toLocaleLowerCase("pl")))
        && (filter === "wszystko" || (filter === "zadania" ? entry.kind === "zadanie" : filter === "notatki" ? entry.kind === "notatka" : entry.kind === "zadanie" && entry.status === filter))).sort(byDue);
    const add = (patch: Partial<Entry> = {}) => setEditing(blankEntry(firstCategory, patch));
    const views: [
        View,
        string,
        typeof Orbit
    ][] = [["mapa", "Mapa", Orbit], ["tablica", "Tablica", KanbanSquare], ["lista", "Lista", List]];
    return <>
    <div className="tk-switch-row">
      <div className="view-switch amazon-tabs">{views.map(([id, label, Icon]) => <button key={id} className={view === id ? "selected" : ""} onClick={() => setView(id)}><Icon size={13}/>{label}</button>)}</div>
      {view !== "mapa" && <label className="books-search"><Search size={13}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj…"/></label>}
      <button className="primary-button" onClick={() => add()}><Plus size={15}/>Nowy wpis</button>
    </div>
    {view === "mapa" && (list.length ? <EntryMap entries={list} layoutKey="map:wiedza-baza" onEdit={setEditing} onPickCategory={onPick}/>
            : <div className="workspace-card"><p className="tk-empty">Brak wpisów — dodaj pierwszy, a pojawi się jako gwiazda na mapie.</p></div>)}
    {view === "tablica" && <EntryBoard entries={shown} showCategory onEdit={setEditing} onStatus={setStatus} onAdd={(status) => add({ status })}/>}
    {view === "lista" && <section className="workspace-card">
      <div className="workspace-toolbar"><div className="pill-row">{(["wszystko", "zadania", "notatki", "Do zrobienia", "W trakcie", "Zrobione"] as const).map((item) => <button key={item} className={filter === item ? "selected" : ""} onClick={() => setFilter(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}</div><span className="tiny-note">{shown.length} wpisów</span></div>
      {shown.length ? <EntryList entries={shown} showCategory onEdit={setEditing} onStatus={setStatus} onRemove={removeEntry}/> : <p className="tk-empty">Nic tu nie ma.</p>}
    </section>}
    {view === "mapa" && <p className="module-help"><Orbit size={14}/>Kliknij słońce, żeby przybliżyć kategorię. Wokół niej są dwie grupy: Zadania (kropka czerwona — nieruszone, żółta — w trakcie, zielona — zakończone) i Notatki w trzech grupach. Tytuły włączysz przyciskiem „Pokaż tytuły”.</p>}
    {editing && <EntryEditor entry={editing} onClose={() => setEditing(null)} onSave={(entry) => { save(entry); setEditing(null); }} onDelete={editing.id ? () => removeEntry(editing) : undefined}/>}
  </>;
}
export default function BazaPage() {
    const { categories, labels, setLabels } = useCategoryList();
    const entries = useEntries();
    const [picked, setPicked] = useState<CategoryId | null>(null);
    const [newLabel, setNewLabel] = useState("");
    const c = counts(entries.entries);
    const pickedCategory = picked ? findCategory(categories, picked) : undefined;
    const addCategory = () => { const label = newLabel.trim(); if (label && !labels.includes(label))
        setLabels((current) => [...current, label]); setNewLabel(""); };
    const removeCategory = (label: string) => {
        const used = entries.entries.filter((entry) => entry.category === label).length;
        if (used) {
            window.alert(`W kategorii „${label}” jest ${used} wpisów. Przenieś je najpierw do innej kategorii.`);
            return;
        }
        if (window.confirm(`Usunąć kategorię „${label}”?`))
            setLabels((current) => current.filter((item) => item !== label));
    };
    const stats: [
        number,
        string,
        string?
    ][] = [[c.open, "do zrobienia"], [c.doing, "w trakcie", "is-orange"], [c.done, "zrobione", "is-green"], [c.notes, "notatki"]];
    return <CategoriesContext.Provider value={categories}>
    <div className="page workspace-page amazon-page">
      <header className="amazon-hero" style={{ "--mk": "#8b5cf6" } as React.CSSProperties}>
        <div className="amazon-hero-brand"><span className="amazon-logo-box tk-logo-box" style={{ color: "#a78bfa" }}><BookOpen size={28}/></span><div><small>Wszystkie kategorie</small><h2>Baza wiedzy</h2><p>Galaktyka wszystkich zadań i notatek. Kategorie są słońcami, a wokół nich dwie grupy: Zadania (kolor kropki to status) i Notatki w trzech grupach.</p></div></div>
        <div className="amazon-hero-stats">{stats.map(([value, label, tone]) => <button key={label} type="button"><b className={tone}>{value}</b><span>{label}</span></button>)}</div>
      </header>
      <div className="baza-cats">{categories.map((category) => <span key={category.id} className="baza-cat" style={{ "--cat": category.color } as React.CSSProperties}><i />{category.label}<b>{entries.entries.filter((entry) => entry.category === category.id).length}</b><button onClick={() => removeCategory(category.label)} aria-label={`Usuń kategorię ${category.label}`}><X size={11}/></button></span>)}
        <form className="baza-cat-add" onSubmit={(event) => { event.preventDefault(); addCategory(); }}><input value={newLabel} onChange={(event) => setNewLabel(event.target.value)} placeholder="Nowa kategoria"/><button className="icon-button" aria-label="Dodaj kategorię"><Plus size={14}/></button></form>
      </div>
      {pickedCategory && <div className="tk-picked"><CategoryTag id={pickedCategory.id}/><span>Przybliżono kategorię „{pickedCategory.label}”.</span><button className="mini-link strong" onClick={() => setPicked(null)}>wyczyść <ChevronRight size={13}/></button></div>}
      <Workspace entries={entries} firstCategory={categories[0]?.id ?? "Inne"} onPick={setPicked}/>
    </div>
  </CategoriesContext.Provider>;
}
