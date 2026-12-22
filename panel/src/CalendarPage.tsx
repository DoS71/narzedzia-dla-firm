import { useContext, useState, type FormEvent } from "react";
import { Activity, Bell, CalendarDays, Check, ChevronLeft, ChevronRight, Download, ExternalLink, KanbanSquare, List, ListFilter, ListTodo, PanelTop, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { DataScopeContext, isoDate, newId, useStoredState } from "./store";
import { areaOf, areas, useCalendarFeed, useUndatedTasks, type AreaId, type FeedEvent, type UndatedTask } from "./calendarFeed";
import { useImports, type ImportBatch } from "./imports";
export type CalendarEvent = {
    id: string;
    title: string;
    date: string;
    time: string;
    type: string;
    project: string;
    note: string;
    status: "Planowane" | "W toku" | "Zrobione";
    reminder: string;
};
const types = ["Zadanie", "Spotkanie", "Video", "Post", "Blog", "Newsletter", "Prywatne", "Inne"];
type Shown = CalendarEvent & {
    area: AreaId;
    feed?: FeedEvent;
};
const ownArea = (project: string): AreaId => (project === "Firma" ? "firma" : project === "Prywatne" ? "prywatne" : "ds");
const fromFeed = (event: FeedEvent): Shown => ({ id: event.id, title: event.title, date: event.date, time: event.time, type: areaOf(event.area).label, project: event.source, note: event.note, status: event.done ? "Zrobione" : "Planowane", reminder: "0", area: event.area, feed: event });
const defaultEvents: CalendarEvent[] = [
    { id: "cal-1", title: "Plan tygodnia", date: "2026-09-21", time: "09:00", type: "Zadanie", project: "DS", note: "Ustalić trzy najważniejsze zadania.", status: "Planowane", reminder: "60" },
    { id: "cal-2", title: "Praca nad DOS OS", date: "2026-09-22", time: "10:00", type: "Zadanie", project: "DS", note: "Rozbudowa panelu.", status: "W toku", reminder: "60" },
    { id: "cal-3", title: "Film: AI lokalnie", date: "2026-09-23", time: "13:00", type: "Video", project: "DS", note: "Nagranie i montaż.", status: "Planowane", reminder: "1440" },
    { id: "cal-4", title: "Artykuł o BOK", date: "2026-09-26", time: "11:00", type: "Blog", project: "DS", note: "Wersja do sprawdzenia.", status: "Planowane", reminder: "1440" },
];
const recordingEvents: CalendarEvent[] = [
    { id: "demo-cal-1", title: "Plan tygodnia", date: "2026-09-28", time: "09:00", type: "Zadanie", project: "DS", note: "Wybrać trzy najważniejsze rezultaty tygodnia.", status: "Zrobione", reminder: "60" },
    { id: "demo-cal-2", title: "Dopracowanie scenariusza", date: "2026-09-29", time: "10:00", type: "Video", project: "DS", note: "Sprawdzić kolejność scen i przykłady.", status: "W toku", reminder: "60" },
    { id: "demo-cal-3", title: "Nagranie prezentacji panelu", date: "2026-09-30", time: "13:00", type: "Video", project: "DS", note: "Nagranie ekranu w trybie pokazowym.", status: "Planowane", reminder: "1440" },
    { id: "demo-cal-4", title: "Przekazanie materiałów do montażu", date: "2026-10-01", time: "09:30", type: "Zadanie", project: "Zespół", note: "Paczka montażowa i lista ujęć.", status: "Planowane", reminder: "60" },
    { id: "demo-cal-5", title: "Przegląd wersji filmu", date: "2026-10-02", time: "15:00", type: "Spotkanie", project: "Zespół", note: "Akceptacja montażu i poprawek.", status: "Planowane", reminder: "60" },
    { id: "demo-cal-6", title: "Publikacja artykułu", date: "2026-10-03", time: "11:00", type: "Blog", project: "Marketing", note: "Publikacja neutralnego materiału edukacyjnego.", status: "Planowane", reminder: "1440" },
    { id: "demo-cal-7", title: "Newsletter tygodniowy", date: "2026-10-04", time: "08:30", type: "Newsletter", project: "Marketing", note: "Podsumowanie nowych materiałów.", status: "Planowane", reminder: "1440" },
    { id: "demo-cal-8", title: "Plan kolejnego odcinka", date: "2026-10-05", time: "12:00", type: "Video", project: "DS", note: "Wybór tematu z ośmiornicy.", status: "Planowane", reminder: "60" },
];
const calendarImports: ImportBatch<CalendarEvent>[] = [];
function parseDate(iso: string): Date { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); }
function addDays(date: Date, days: number): Date { const result = new Date(date); result.setDate(result.getDate() + days); return result; }
function monday(date: Date): Date { return addDays(date, -((date.getDay() + 6) % 7)); }
function dateLabel(date: Date): string { return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric" }).format(date); }
function escapeIcs(text: string): string { return text.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll(",", "\\,").replaceAll(";", "\\;"); }
function exportIcs(events: CalendarEvent[]): void {
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DOS OS//Calendar//PL", "CALSCALE:GREGORIAN"];
    for (const event of events) {
        if (!event.time) {
            lines.push("BEGIN:VEVENT", `UID:${event.id}@dos-os`, `DTSTART;VALUE=DATE:${event.date.replaceAll("-", "")}`, `SUMMARY:${escapeIcs(event.title)}`, `DESCRIPTION:${escapeIcs(event.note)}`, "END:VEVENT");
            continue;
        }
        const start = `${event.date.replaceAll("-", "")}T${event.time.replace(":", "")}00`;
        const [hour, minute] = event.time.split(":").map(Number);
        const endDate = new Date(parseDate(event.date));
        endDate.setHours(hour + 1, minute);
        const end = `${isoDate(endDate).replaceAll("-", "")}T${String(endDate.getHours()).padStart(2, "0")}${String(endDate.getMinutes()).padStart(2, "0")}00`;
        lines.push("BEGIN:VEVENT", `UID:${event.id}@dos-os`, `DTSTAMP:${new Date().toISOString().replaceAll(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")}`, `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${escapeIcs(event.title)}`, `DESCRIPTION:${escapeIcs(event.note)}`, `CATEGORIES:${escapeIcs(event.project)}`);
        if (Number(event.reminder) > 0)
            lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapeIcs(event.title)}`, `TRIGGER:-PT${event.reminder}M`, "END:VALARM");
        lines.push("END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "dos-os-kalendarz.ics";
    link.click();
    URL.revokeObjectURL(url);
}
function UndatedPanel({ tasks }: {
    tasks: UndatedTask[];
}) {
    const groups = [...new Set(tasks.map((task) => task.source))].map((source) => ({ source, items: tasks.filter((task) => task.source === source) }));
    return <section className="card calendar-undated">
    <div className="section-heading"><div><span><ListTodo size={15}/></span><h2>Bez daty</h2></div><b className="soft-tag">{tasks.length}</b></div>
    {groups.length ? groups.map((group) => <div key={group.source} className="undated-group">
      <Link to={group.items[0].path} className="undated-head"><i className={areaOf(group.items[0].area).color}/>{group.source}<b>{group.items.length}</b></Link>
      {group.items.slice(0, 5).map((task) => <Link key={task.id} to={task.path} className="undated-item" title={task.note || task.title}>{task.title}{task.note && <small>{task.note}</small>}</Link>)}
      {group.items.length > 5 && <Link to={group.items[0].path} className="undated-more">+{group.items.length - 5} więcej w zakładce</Link>}
    </div>) : <p className="tiny-note">Brak zadań bez daty w wybranych obszarach.</p>}
  </section>;
}
export default function CalendarPage() {
    const recording = useContext(DataScopeContext) === "demo";
    const [events, setEvents, eventsReady] = useStoredState<CalendarEvent[]>("calendar", recording ? recordingEvents : import.meta.env.DEV ? defaultEvents : []);
    useImports("calendar", calendarImports, events, setEvents, eventsReady);
    const [cursor, setCursor] = useState(() => new Date());
    const [view, setView] = useState<"Tydzień" | "Miesiąc" | "Lista" | "Tablica">("Tydzień");
    const feed = useCalendarFeed();
    const undatedAll = useUndatedTasks();
    const [hidden, setHidden] = useStoredState<AreaId[]>("kalendarz:ukryte", []);
    const toggleArea = (id: AreaId) => setHidden((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<CalendarEvent | null>(null);
    const [selected, setSelected] = useState<Shown | null>(null);
    const [draftDate, setDraftDate] = useState(isoDate());
    const start = monday(cursor);
    const week = Array.from({ length: 7 }, (_, index) => addDays(start, index));
    const projects = recording ? ["DS", "Zespół", "Marketing"] : ["DS", "Firma", "Prywatne"];
    const all: Shown[] = [...events.map((event) => ({ ...event, area: ownArea(event.project) })), ...feed.map(fromFeed)];
    const areaCount = (id: AreaId) => all.filter((event) => event.area === id).length + undatedAll.filter((task) => task.area === id).length;
    const filtered = all.filter((event) => !hidden.includes(event.area) && `${event.title} ${event.note} ${event.project}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
    const undated = undatedAll.filter((task) => !hidden.includes(task.area) && `${task.title} ${task.source}`.toLowerCase().includes(query.toLowerCase()));
    const weekEvents = filtered.filter((event) => event.date >= isoDate(week[0]) && event.date <= isoDate(week[6]));
    const counts = areas.map((area) => ({ type: area.label, color: area.color, count: weekEvents.filter((event) => event.area === area.id).length })).filter((item) => item.count > 0);
    const changeCursor = (offset: number) => setCursor((current) => view === "Miesiąc" ? new Date(current.getFullYear(), current.getMonth() + offset, 1) : addDays(current, offset * 7));
    const startAdd = (date = isoDate()) => { setEditing(null); setDraftDate(date); setOpen(true); };
    const save = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const form = new FormData(event.currentTarget); const title = String(form.get("title") || "").trim(); if (!title)
        return; const fields = { title, date: String(form.get("date")), time: String(form.get("time") || "09:00"), type: String(form.get("type")), project: String(form.get("project")), note: String(form.get("note") || ""), status: String(form.get("status") || "Planowane") as CalendarEvent["status"], reminder: String(form.get("reminder")) }; setEvents((current) => editing ? current.map((item) => item.id === editing.id ? { ...item, ...fields } : item) : [...current, { id: newId(), ...fields }]); setOpen(false); setEditing(null); };
    const updateStatus = (id: string, status: CalendarEvent["status"]) => { setEvents((current) => current.map((event) => event.id === id ? { ...event, status } : event)); setSelected((current) => current?.id === id ? { ...current, status } : current); };
    const deleteEvent = (id: string) => { if (!window.confirm("Usunąć to wydarzenie?"))
        return; setEvents((current) => current.filter((event) => event.id !== id)); setSelected(null); };
    const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const gridStart = monday(monthStart);
    const monthDays = Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
    return <div className="page calendar-page-v2">
    <div className="workspace-header"><div className="workspace-icon"><CalendarDays size={23}/></div><div><h2>Kalendarz</h2><p>Wszystko z panelu w jednym miejscu: praca, firma, praca dorywcza, zdrowie, auto i Twoje sprawy. Filtruj obszary przyciskami.</p></div></div>
    <div className="view-tabs calendar-views">{(["Tydzień", "Miesiąc", "Lista", "Tablica"] as const).map((tab) => { const Icon = tab === "Tydzień" ? PanelTop : tab === "Miesiąc" ? CalendarDays : tab === "Tablica" ? KanbanSquare : List; return <button key={tab} className={view === tab ? "active" : ""} onClick={() => setView(tab)}><Icon size={15}/>{tab}</button>; })}</div>
    <div className="calendar-toolbar"><div><button className="icon-button" onClick={() => changeCursor(-1)} aria-label="Poprzedni okres"><ChevronLeft size={17}/></button><strong>{view === "Miesiąc" ? new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric" }).format(cursor) : `${dateLabel(week[0])} – ${dateLabel(week[6])}`}</strong><button className="icon-button" onClick={() => changeCursor(1)} aria-label="Następny okres"><ChevronRight size={17}/></button><button className="secondary-button" onClick={() => setCursor(new Date())}>Dziś</button></div><div><label className="mini-search"><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj…"/></label><button className="secondary-button" onClick={() => exportIcs(filtered)} title="Dodaj wydarzenia do kalendarza telefonu"><Download size={15}/>.ics</button><button className="primary-button" onClick={() => startAdd()}><Plus size={16}/>Nowa sprawa</button></div></div>
    <div className="calendar-areas"><ListFilter size={15}/><button className={`cal-area ${hidden.length ? "" : "is-on"}`} onClick={() => setHidden(hidden.length ? [] : areas.map((area) => area.id))}>{hidden.length ? "Pokaż wszystko" : "Wszystko"}</button>{areas.map((area) => <button key={area.id} className={`cal-area ${area.color} ${hidden.includes(area.id) ? "" : "is-on"}`} onClick={() => toggleArea(area.id)}><i />{area.label}<b>{areaCount(area.id)}</b></button>)}</div>
    {view === "Tydzień" && <div className="calendar-layout"><div className="week-grid">{week.map((day) => { const dayEvents = filtered.filter((event) => event.date === isoDate(day)); const today = isoDate(day) === isoDate(); return <div className={`day-column ${today ? "today" : ""}`} key={isoDate(day)}><div className="day-header"><span>{new Intl.DateTimeFormat("pl-PL", { weekday: "short" }).format(day)}</span><strong>{day.getDate()}</strong></div><div className="day-body">{dayEvents.map((event) => <button className={`calendar-event ${areaOf(event.area).color} ${event.feed ? "is-feed" : ""}`} key={event.id} onClick={() => setSelected(event)}><strong>{event.title}</strong><span>{event.time || "cały dzień"} · {event.feed ? event.project : event.type}</span></button>)}<button className="day-add" onClick={() => startAdd(isoDate(day))} aria-label={`Dodaj wydarzenie ${isoDate(day)}`}><Plus size={14}/></button></div></div>; })}</div><aside className="calendar-side"><section className="card calendar-summary"><div className="section-heading"><div><span><Activity size={15}/></span><h2>Podsumowanie</h2></div></div><div className="summary-grid">{counts.length ? counts.map(({ type, color, count }) => <div className={color} key={type}><strong>{count}</strong><span>{type}</span></div>) : <p>Brak wydarzeń w tym tygodniu.</p>}</div></section><UndatedPanel tasks={undated}/></aside></div>}
    {view === "Miesiąc" && <div className="calendar-layout"><div className="month-grid">{["Pn", "Wt", "Śr", "Cz", "Pt", "Sb", "Nd"].map((name) => <div className="month-weekday" key={name}>{name}</div>)}{monthDays.map((day) => { const date = isoDate(day); const dayEvents = filtered.filter((event) => event.date === date); return <div key={date} className={`month-day ${day.getMonth() !== cursor.getMonth() ? "outside" : ""} ${date === isoDate() ? "today" : ""}`}><div><strong>{day.getDate()}</strong><button onClick={() => startAdd(date)} aria-label={`Dodaj wydarzenie ${date}`}><Plus size={13}/></button></div>{dayEvents.slice(0, 3).map((event) => <button key={event.id} className={`month-event ${areaOf(event.area).color}`} onClick={() => setSelected(event)}>{event.time} {event.title}</button>)}{dayEvents.length > 3 && <small>+{dayEvents.length - 3} więcej</small>}</div>; })}</div><aside className="calendar-side"><UndatedPanel tasks={undated}/></aside></div>}
    {view === "Tablica" && <div className="calendar-board">{(["Planowane", "W toku", "Zrobione"] as const).map((status) => <section key={status}><header>{status}<b>{filtered.filter((event) => event.status === status).length}</b></header>{filtered.filter((event) => event.status === status).map((event) => <button key={event.id} onClick={() => setSelected(event)}><span className="soft-tag">{event.project}</span><strong>{event.title}</strong><small>{event.date}{event.time ? ` · ${event.time}` : ""} · {event.type}</small></button>)}</section>)}</div>}
    {view === "Lista" && <section className="workspace-card calendar-list"><div className="workspace-toolbar"><h3>Wszystkie sprawy</h3><span className="tiny-note">Kliknij wpis, aby zobaczyć szczegóły</span></div><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Termin</th><th>Sprawa</th><th>Skąd</th><th>Status</th></tr></thead><tbody>{filtered.map((event) => <tr key={event.id} onClick={() => setSelected(event)} className="clickable-row"><td>{event.date}{event.time ? ` · ${event.time}` : ""}</td><td><strong>{event.title}</strong></td><td>{event.project}</td><td>{event.status}</td></tr>)}</tbody></table>{filtered.length === 0 && <div className="workspace-empty"><CalendarDays size={24}/><strong>Brak wydarzeń</strong><p>Zmień filtr lub dodaj pierwszą sprawę.</p><button className="primary-button" onClick={() => startAdd()}><Plus size={15}/>Dodaj pierwszą sprawę</button></div>}</div></section>}
    <p className="module-help"><Bell size={14}/>Przypomnienia na telefon: pobierz plik .ics i dodaj do kalendarza telefonu. Automatyczne powiadomienia push wymagają późniejszej synchronizacji po stronie serwera.</p>
    {open && <div className="modal-layer" onMouseDown={() => { setOpen(false); setEditing(null); }}><form key={editing?.id ?? draftDate} className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>{editing ? "Edytuj sprawę" : "Nowa sprawa w kalendarzu"}</h3><button type="button" onClick={() => { setOpen(false); setEditing(null); }} aria-label="Zamknij"><X size={18}/></button></div><label>Co jest do zrobienia?<input name="title" autoFocus defaultValue={editing?.title} placeholder="Np. nagranie materiału" required/></label><div className="form-row"><label>Data<input name="date" type="date" defaultValue={editing?.date ?? draftDate} required/></label><label>Godzina<input name="time" type="time" defaultValue={editing?.time ?? "09:00"} required/></label></div><div className="form-row"><label>Rodzaj<select name="type" defaultValue={editing?.type}>{types.map((type) => <option key={type}>{type}</option>)}</select></label><label>Projekt<select name="project" defaultValue={editing?.project}>{projects.map((project) => <option key={project}>{project}</option>)}</select></label></div><label>Status<select name="status" defaultValue={editing?.status ?? "Planowane"}><option>Planowane</option><option>W toku</option><option>Zrobione</option></select></label><label>Przypomnij przed wydarzeniem<select name="reminder" defaultValue={editing?.reminder ?? "0"}><option value="0">Bez przypomnienia</option><option value="15">15 minut</option><option value="60">1 godzina</option><option value="1440">1 dzień</option><option value="10080">7 dni</option></select></label><label>Notatka<textarea name="note" rows={3} defaultValue={editing?.note} placeholder="Opcjonalne szczegóły"/></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => { setOpen(false); setEditing(null); }}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div></form></div>}
    {selected && <div className="modal-layer" onMouseDown={() => setSelected(null)}><div className="form-modal event-detail" onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>{selected.title}</h3><button onClick={() => setSelected(null)} aria-label="Zamknij"><X size={18}/></button></div><p><CalendarDays size={16}/>{selected.date}{selected.time ? ` · ${selected.time}` : " · cały dzień"}</p><p><Activity size={16}/>{selected.feed && selected.type === selected.project ? selected.type : `${selected.type} · ${selected.project}`}</p>{selected.note && <div className="event-note">{selected.note}</div>}{selected.feed ? <><p className="tiny-note">Ten wpis pochodzi z zakładki „{selected.feed.source}” — tam go zmienisz.</p><div className="form-actions"><Link className="secondary-button" to={selected.feed.path}><ExternalLink size={14}/>Otwórz: {selected.feed.source}</Link><button className="primary-button" onClick={() => setSelected(null)}>Gotowe</button></div></> : <><label>Status<select value={selected.status} onChange={(event) => updateStatus(selected.id, event.target.value as CalendarEvent["status"])}><option>Planowane</option><option>W toku</option><option>Zrobione</option></select></label><div className="form-actions"><button className="secondary-button danger" onClick={() => deleteEvent(selected.id)}><Trash2 size={14}/>Usuń</button><button className="secondary-button" onClick={() => { setEditing(selected); setDraftDate(selected.date); setSelected(null); setOpen(true); }}><Pencil size={14}/>Edytuj</button><button className="primary-button" onClick={() => setSelected(null)}>Gotowe</button></div></>}</div></div>}
  </div>;
}
