import { FirmaCasesSection } from "./OperationsPages";
import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Calculator, CalendarDays, Check, ChevronRight, Clock, ExternalLink, FolderKanban, KanbanSquare, Link2, List, ListTodo, Pencil, Plus, Search, Store, Trash2, Workflow, X, type LucideIcon, } from "lucide-react";
import { isoDate, newId, useStoredState } from "./store";
import { KnowledgeView, MeetingsView, type Meeting, type Setter } from "./MarketplaceHub";
import type { MapNote } from "./KnowledgeMap";
import "./firma-projekty.css";
const projectKinds = ["Sklep", "Automatyzacja", "Narzędzie", "Migracja", "Inne"] as const;
const projectStatuses = ["Planowany", "W toku", "Wstrzymany", "Gotowy"] as const;
const taskStatuses = ["Do zrobienia", "W toku", "Do sprawdzenia", "Gotowe"] as const;
const priorities = ["Niski", "Średni", "Wysoki"] as const;
type ProjectKind = (typeof projectKinds)[number];
type ProjectStatus = (typeof projectStatuses)[number];
type TaskStatus = (typeof taskStatuses)[number];
type Priority = (typeof priorities)[number];
type Project = {
    id: string;
    name: string;
    kind: ProjectKind;
    status: ProjectStatus;
    next?: string;
    note?: string;
    link?: string;
};
type ProjectTask = {
    id: string;
    projectId: string;
    title: string;
    status: TaskStatus;
    priority: Priority;
    deadline?: string;
    note?: string;
    createdAt: string;
    doneAt?: string;
};
type ProjectNote = MapNote & {
    projectId: string;
};
type ProjectMeeting = Meeting & {
    projectId: string;
};
const initialProjects: Project[] = [
    { id: "sklep24-de", name: "Sklep sklep24.de", kind: "Sklep", status: "W toku" },
    { id: "sklep24-pl", name: "Sklep sklep24.pl", kind: "Sklep", status: "W toku" },
    { id: "bok-firma", name: "Automatyzacja BOK-u Firma", kind: "Automatyzacja", status: "W toku" },
    { id: "storefront", name: "Storefront Firma", kind: "Migracja", status: "W toku" },
    { id: "kalkulator", name: "Kalkulator kartonów Firma", kind: "Narzędzie", status: "W toku" },
];
const kindIcons: Record<ProjectKind, LucideIcon> = { "Sklep": Store, "Automatyzacja": Workflow, "Narzędzie": Calculator, "Migracja": Link2, "Inne": FolderKanban };
const statusColors: Record<ProjectStatus, string> = { "Planowany": "grey", "W toku": "blue", "Wstrzymany": "yellow", "Gotowy": "green" };
const taskColors: Record<TaskStatus, string> = { "Do zrobienia": "grey", "W toku": "blue", "Do sprawdzenia": "yellow", "Gotowe": "green" };
const priorityColors: Record<Priority, string> = { "Niski": "grey", "Średni": "blue", "Wysoki": "red" };
const shortDate = (date: string) => new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short" }).format(new Date(`${date}T12:00:00`));
const percent = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);
function Tag({ tone, children }: {
    tone: string;
    children: React.ReactNode;
}) {
    return <span className={`kp-tag ${tone}`}>{children}</span>;
}
function Empty({ title, children, onAdd, addLabel }: {
    title: string;
    children?: React.ReactNode;
    onAdd?: () => void;
    addLabel?: string;
}) {
    return <div className="op-empty"><FolderKanban size={26}/><strong>{title}</strong>{children && <p>{children}</p>}
    {onAdd && <button className="primary-button" onClick={onAdd}><Plus size={15}/>{addLabel ?? "Dodaj pierwszy wpis"}</button>}</div>;
}
function Modal({ title, onClose, children }: {
    title: string;
    onClose: () => void;
    children: React.ReactNode;
}) {
    return <div className="modal-layer" onMouseDown={onClose}><div className="form-modal kp-modal" onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>{title}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    {children}
  </div></div>;
}
export function FirmaProjectsPage({ embedded }: {
    embedded?: boolean;
} = {}) {
    const [projects, setProjects] = useStoredState<Project[]>("firma:projekty", initialProjects);
    const [tasks] = useStoredState<ProjectTask[]>("firma:projekty:zadania", []);
    const [knowledge] = useStoredState<ProjectNote[]>("firma:projekty:wiedza", []);
    const [meetings] = useStoredState<ProjectMeeting[]>("firma:projekty:spotkania", []);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<ProjectStatus | "Wszystkie">("Wszystkie");
    const [editing, setEditing] = useState<Project | null>(null);
    const shown = projects.filter((project) => (filter === "Wszystkie" || project.status === filter)
        && (!query || `${project.name} ${project.kind} ${project.next ?? ""} ${project.note ?? ""}`.toLocaleLowerCase("pl").includes(query.toLocaleLowerCase("pl"))));
    const save = (project: Project) => {
        setProjects((current) => (current.some((item) => item.id === project.id) ? current.map((item) => (item.id === project.id ? project : item)) : [...current, project]));
        setEditing(null);
    };
    const remove = (project: Project) => {
        if (!window.confirm(`Usunąć projekt „${project.name}”? Zadania, wiedza i spotkania tego projektu zostaną ukryte.`))
            return;
        setProjects((current) => current.filter((item) => item.id !== project.id));
        setEditing(null);
    };
    return <div className={embedded ? "operations-page kp-page kp-embedded" : "page workspace-page operations-page kp-page"}>
    {embedded ? <div className="kp-embedded-bar"><button className="primary-button compact-button" onClick={() => setEditing({ id: "", name: "", kind: "Sklep", status: "Planowany" })}><Plus size={14}/>Dodaj projekt</button></div> : <header className="op-header">
      <span className="op-header-icon"><FolderKanban size={23}/></span>
      <div><h2>Firma · projekty</h2><p>Projekty z zadaniami (kanban), bazą wiedzy i spotkaniami, a pod nimi bieżące sprawy.</p></div>
      <div className="op-header-action"><button className="primary-button" onClick={() => setEditing({ id: "", name: "", kind: "Sklep", status: "Planowany" })}><Plus size={15}/>Dodaj projekt</button></div>
    </header>}

    <section className="op-card">
      <div className="op-toolbar">
        <label className="op-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj projektu…"/></label>
        <label><span>Status</span><select value={filter} onChange={(event) => setFilter(event.target.value as ProjectStatus | "Wszystkie")}>
          <option>Wszystkie</option>{projectStatuses.map((status) => <option key={status}>{status}</option>)}
        </select></label>
      </div>
      {shown.length ? <div className="kp-grid">{shown.map((project) => {
                const projectTasks = tasks.filter((task) => task.projectId === project.id);
                const done = projectTasks.filter((task) => task.status === "Gotowe").length;
                const open = projectTasks.length - done;
                const progress = percent(done, projectTasks.length);
                const Icon = kindIcons[project.kind];
                const nextMeeting = meetings.filter((meeting) => meeting.projectId === project.id && meeting.date >= isoDate()).sort((a, b) => a.date.localeCompare(b.date))[0];
                return <article key={project.id} className="kp-card">
          <header>
            <span className="kp-card-icon"><Icon size={18}/></span>
            <div><h3>{project.name}</h3><small>{project.kind}</small></div>
            <span className="op-row-actions">
              <button className="icon-button" onClick={() => setEditing(project)} aria-label={`Edytuj ${project.name}`}><Pencil size={14}/></button>
              <button className="icon-button" onClick={() => remove(project)} aria-label={`Usuń ${project.name}`}><Trash2 size={14}/></button>
            </span>
          </header>
          <div className="kp-card-tags"><Tag tone={statusColors[project.status]}>{project.status}</Tag>{project.link && <a className="mini-link" href={project.link} target="_blank" rel="noreferrer">link<ExternalLink size={11}/></a>}</div>
          <div className="kp-progress" title={`${done} z ${projectTasks.length} zadań zrobione`}><i style={{ width: `${progress}%` }}/><b>{progress}%</b></div>
          {project.next && <p className="kp-next"><strong>Następny krok:</strong> {project.next}</p>}
          <dl className="kp-counts">
            <div><dt><ListTodo size={13}/>Zadania</dt><dd>{open ? `${open} otwarte` : projectTasks.length ? "wszystko zrobione" : "brak"}</dd></div>
            <div><dt><BookOpen size={13}/>Wiedza</dt><dd>{knowledge.filter((entry) => entry.projectId === project.id).length || "brak"}</dd></div>
            <div><dt><CalendarDays size={13}/>Spotkanie</dt><dd>{nextMeeting ? shortDate(nextMeeting.date) : "brak"}</dd></div>
          </dl>
          <Link className="kp-open" to={project.id === "storefront" ? "/firma-storefront" : `/firma-projekty/${project.id}`}>Otwórz projekt<ChevronRight size={15}/></Link>
        </article>;
            })}</div> : <Empty title={query || filter !== "Wszystkie" ? "Nic nie pasuje do filtrów" : "Brak projektów"} onAdd={() => setEditing({ id: "", name: "", kind: "Sklep", status: "Planowany" })} addLabel="Dodaj projekt">
        Dodaj projekt, a w środku poprowadzisz zadania, wiedzę i spotkania.
      </Empty>}
    </section>

    <FirmaCasesSection />

    {editing && <ProjectEditor project={editing} onClose={() => setEditing(null)} onSave={save} onDelete={editing.id ? () => remove(editing) : undefined}/>}
  </div>;
}
function ProjectEditor({ project, onClose, onSave, onDelete }: {
    project: Project;
    onClose: () => void;
    onSave: (project: Project) => void;
    onDelete?: () => void;
}) {
    const [draft, setDraft] = useState<Project>(project);
    const change = <K extends keyof Project>(key: K, value: Project[K]) => setDraft((current) => ({ ...current, [key]: value }));
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        onSave({ ...draft, id: draft.id || newId(), name: draft.name.trim(), next: draft.next?.trim() || undefined, note: draft.note?.trim() || undefined, link: draft.link?.trim() || undefined });
    };
    return <Modal title={project.id ? "Edycja projektu" : "Nowy projekt"} onClose={onClose}>
    <form onSubmit={submit}>
      <label>Nazwa<input autoFocus required value={draft.name} onChange={(event) => change("name", event.target.value)} placeholder="np. Sklep sklep24.de"/></label>
      <div className="form-row">
        <label>Rodzaj<select value={draft.kind} onChange={(event) => change("kind", event.target.value as ProjectKind)}>{projectKinds.map((kind) => <option key={kind}>{kind}</option>)}</select></label>
        <label>Status<select value={draft.status} onChange={(event) => change("status", event.target.value as ProjectStatus)}>{projectStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
      </div>
      <label>Następny krok<input value={draft.next ?? ""} onChange={(event) => change("next", event.target.value)} placeholder="Co jest teraz najważniejsze"/></label>
      <label>Link (sklep, repozytorium, panel)<input value={draft.link ?? ""} onChange={(event) => change("link", event.target.value)} placeholder="https://…"/></label>
      <label>Notatka<textarea rows={3} value={draft.note ?? ""} onChange={(event) => change("note", event.target.value)}/></label>
      <div className="form-actions">
        {onDelete && <button type="button" className="secondary-button danger" onClick={onDelete}><Trash2 size={14}/>Usuń</button>}
        <button type="button" className="secondary-button" onClick={onClose}>Anuluj</button>
        <button type="submit" className="primary-button"><Check size={15}/>Zapisz projekt</button>
      </div>
    </form>
  </Modal>;
}
const kindAccents: Record<ProjectKind, string> = { "Sklep": "#5b8def", "Automatyzacja": "#b08cec", "Narzędzie": "#66d39a", "Migracja": "#d7b95b", "Inne": "#8c98b2" };
const noteCategories = ["Ustalenia", "Instrukcja", "Konfiguracja", "Problem", "Rozwiązanie", "Inne"];
export function FirmaProjectPage() {
    const { id = "" } = useParams();
    const [projects] = useStoredState<Project[]>("firma:projekty", initialProjects);
    const project = projects.find((item) => item.id === id);
    if (!project)
        return <div className="page workspace-page operations-page kp-page">
    <header className="op-header"><span className="op-header-icon"><FolderKanban size={23}/></span><div><h2>Nie ma takiego projektu</h2><p>Projekt mógł zostać usunięty.</p></div></header>
    <section className="op-card"><Empty title="Wróć do listy projektów"><Link className="mini-link strong" to="/firma">Firma · projekty</Link></Empty></section>
  </div>;
    return <ProjectBody key={project.id} project={project}/>;
}
function ProjectBody({ project }: {
    project: Project;
}) {
    const id = project.id;
    const navigate = useNavigate();
    const [, setProjects] = useStoredState<Project[]>("firma:projekty", initialProjects);
    const [tasks, setTasks] = useStoredState<ProjectTask[]>("firma:projekty:zadania", []);
    const [notes, setNotes] = useStoredState<ProjectNote[]>("firma:projekty:wiedza", []);
    const [categories, setCategories] = useStoredState<string[]>(`firma:projekt:${id}:wiedza:kategorie`, noteCategories);
    const [meetings, setMeetings] = useStoredState<ProjectMeeting[]>("firma:projekty:spotkania", []);
    const [view, setView] = useState<"zadania" | "wiedza" | "spotkania">("zadania");
    const projectTasks = useMemo(() => tasks.filter((task) => task.projectId === id), [tasks, id]);
    const projectNotes = useMemo(() => notes.filter((note) => note.projectId === id), [notes, id]);
    const projectMeetings = useMemo(() => meetings.filter((meeting) => meeting.projectId === id), [meetings, id]);
    const setProjectNotes: Setter<MapNote[]> = (value) => setNotes((all) => {
        const mine = all.filter((note) => note.projectId === id);
        const next = typeof value === "function" ? (value as (current: MapNote[]) => MapNote[])(mine) : value;
        return [...all.filter((note) => note.projectId !== id), ...next.map((note) => ({ ...note, projectId: id }))];
    });
    const setProjectMeetings: Setter<Meeting[]> = (value) => setMeetings((all) => {
        const mine = all.filter((meeting) => meeting.projectId === id);
        const next = typeof value === "function" ? (value as (current: Meeting[]) => Meeting[])(mine) : value;
        return [...all.filter((meeting) => meeting.projectId !== id), ...next.map((meeting) => ({ ...meeting, projectId: id }))];
    });
    const done = projectTasks.filter((task) => task.status === "Gotowe").length;
    const open = projectTasks.length - done;
    const progress = percent(done, projectTasks.length);
    const nextMeeting = [...projectMeetings].filter((meeting) => meeting.date >= isoDate()).sort((a, b) => a.date.localeCompare(b.date))[0];
    const Icon = kindIcons[project.kind];
    const scope = { id: `firma-projekt-${id}`, name: project.name, about: `w projekcie „${project.name}”` };
    return <div className="page workspace-page amazon-page kp-project" style={{ "--mk": kindAccents[project.kind] } as React.CSSProperties}>
    <nav className="kp-breadcrumb"><button className="mini-link" onClick={() => navigate("/firma")}><ArrowLeft size={14}/>Projekty Firmaa</button></nav>
    <header className="amazon-hero">
      <div className="amazon-hero-brand">
        <span className="amazon-logo-box kp-logo-box"><Icon size={26}/></span>
        <div><small>Firma · projekt</small><h2>{project.name}</h2><p>{project.note || `${project.kind} — zadania z tablicą, baza wiedzy i spotkania w jednym miejscu.`}</p></div>
      </div>
      <div className="amazon-hero-stats">
        <button onClick={() => setView("zadania")}><b className="is-green">{progress}%</b><span>postęp zadań</span></button>
        <button onClick={() => setView("zadania")}><b className="is-orange">{open}</b><span>do zrobienia</span></button>
        <button onClick={() => setView("wiedza")}><b>{projectNotes.length}</b><span>wpisy w wiedzy</span></button>
        <button onClick={() => setView("spotkania")}><b>{nextMeeting ? shortDate(nextMeeting.date) : "—"}</b><span>najbliższe spotkanie</span></button>
      </div>
    </header>

    <div className="kp-next-bar">
      <select className="kp-status-select" value={project.status} aria-label="Status projektu" onChange={(event) => setProjects((current) => current.map((item) => (item.id === id ? { ...item, status: event.target.value as ProjectStatus } : item)))}>
        {projectStatuses.map((status) => <option key={status}>{status}</option>)}
      </select>
      {project.next ? <span><strong>Następny krok:</strong> {project.next}</span> : <span className="kp-muted">Następny krok ustawisz ołówkiem na liście projektów.</span>}
      {project.link && <a className="mini-link" href={project.link} target="_blank" rel="noreferrer">otwórz link<ExternalLink size={12}/></a>}
    </div>

    <div className="view-switch amazon-tabs">
      <button className={view === "zadania" ? "selected" : ""} onClick={() => setView("zadania")}><ListTodo size={13}/>Zadania</button>
      <button className={view === "wiedza" ? "selected" : ""} onClick={() => setView("wiedza")}><BookOpen size={13}/>Baza wiedzy</button>
      <button className={view === "spotkania" ? "selected" : ""} onClick={() => setView("spotkania")}><CalendarDays size={13}/>Spotkania</button>
    </div>

    {view === "zadania" && <TasksView projectId={id} tasks={projectTasks} setTasks={setTasks}/>}
    {view === "wiedza" && <KnowledgeView notes={projectNotes} setNotes={setProjectNotes} categories={categories} setCategories={setCategories} scope={scope}/>}
    {view === "spotkania" && <MeetingsView meetings={projectMeetings} setMeetings={setProjectMeetings} scope={scope}/>}
  </div>;
}
export function ProjectTasks({ projectId }: {
    projectId: string;
}) {
    const [tasks, setTasks] = useStoredState<ProjectTask[]>("firma:projekty:zadania", []);
    return <TasksView projectId={projectId} tasks={tasks.filter((task) => task.projectId === projectId)} setTasks={setTasks}/>;
}
export function useProjectTaskStats(projectId: string) {
    const [tasks] = useStoredState<ProjectTask[]>("firma:projekty:zadania", []);
    const mine = tasks.filter((task) => task.projectId === projectId);
    return { open: mine.filter((task) => task.status !== "Gotowe").length, total: mine.length };
}
function TasksView({ projectId, tasks, setTasks }: {
    projectId: string;
    tasks: ProjectTask[];
    setTasks: (next: (current: ProjectTask[]) => ProjectTask[]) => void;
}) {
    const [mode, setMode] = useState<"lista" | "tablica">("lista");
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<TaskStatus | "Wszystkie">("Wszystkie");
    const [editing, setEditing] = useState<ProjectTask | null>(null);
    const shown = tasks.filter((task) => (filter === "Wszystkie" || task.status === filter)
        && (!query || `${task.title} ${task.note ?? ""}`.toLocaleLowerCase("pl").includes(query.toLocaleLowerCase("pl"))));
    const ordered = [...shown].sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") || a.createdAt.localeCompare(b.createdAt));
    const save = (task: ProjectTask) => {
        setTasks((current) => (current.some((item) => item.id === task.id) ? current.map((item) => (item.id === task.id ? task : item)) : [task, ...current]));
        setEditing(null);
    };
    const remove = (task: ProjectTask) => { if (window.confirm(`Usunąć zadanie „${task.title}”?`))
        setTasks((current) => current.filter((item) => item.id !== task.id)); };
    const setStatus = (task: ProjectTask, status: TaskStatus) => setTasks((current) => current.map((item) => (item.id === task.id
        ? { ...item, status, doneAt: status === "Gotowe" ? item.doneAt ?? new Date().toISOString() : undefined } : item)));
    const toggle = (task: ProjectTask) => setStatus(task, task.status === "Gotowe" ? "Do zrobienia" : "Gotowe");
    const blank = (): ProjectTask => ({ id: "", projectId, title: "", status: "Do zrobienia", priority: "Średni", createdAt: new Date().toISOString() });
    return <>
    <section className="op-card">
      <div className="op-toolbar">
        <div className="pill-row kp-modes">
          <button className={mode === "lista" ? "selected" : ""} onClick={() => setMode("lista")}><List size={13}/>Lista</button>
          <button className={mode === "tablica" ? "selected" : ""} onClick={() => setMode("tablica")}><KanbanSquare size={13}/>Tablica</button>
        </div>
        <label className="op-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj zadania…"/></label>
        {mode === "lista" && <label><span>Status</span><select value={filter} onChange={(event) => setFilter(event.target.value as TaskStatus | "Wszystkie")}>
          <option>Wszystkie</option>{taskStatuses.map((status) => <option key={status}>{status}</option>)}
        </select></label>}
        <button className="primary-button" onClick={() => setEditing(blank())}><Plus size={15}/>Nowe zadanie</button>
      </div>

      {mode === "lista" ? (ordered.length ? <ul className="kp-tasks">{ordered.map((task) => {
                const late = task.deadline && task.deadline < isoDate() && task.status !== "Gotowe";
                return <li key={task.id} className={task.status === "Gotowe" ? "is-done" : ""}>
          <button className="kp-check" onClick={() => toggle(task)} aria-label={task.status === "Gotowe" ? `Cofnij zadanie ${task.title}` : `Oznacz jako gotowe: ${task.title}`}>{task.status === "Gotowe" && <Check size={14}/>}</button>
          <div className="kp-task-main">
            <strong>{task.title}</strong>
            {task.note && <small>{task.note}</small>}
          </div>
          <Tag tone={priorityColors[task.priority]}>{task.priority}</Tag>
          {task.deadline && <span className={`kp-due ${late ? "is-late" : ""}`}><Clock size={12}/>{shortDate(task.deadline)}</span>}
          <select className={`inline-select kp-select ${taskColors[task.status]}`} aria-label={`Status zadania ${task.title}`} value={task.status} onChange={(event) => setStatus(task, event.target.value as TaskStatus)}>
            {taskStatuses.map((status) => <option key={status}>{status}</option>)}
          </select>
          <span className="op-row-actions">
            <button className="icon-button" onClick={() => setEditing(task)} aria-label="Edytuj zadanie"><Pencil size={14}/></button>
            <button className="icon-button" onClick={() => remove(task)} aria-label="Usuń zadanie"><Trash2 size={14}/></button>
          </span>
        </li>;
            })}</ul> : <Empty title={query || filter !== "Wszystkie" ? "Nic nie pasuje do filtrów" : "Brak zadań"} onAdd={() => setEditing(blank())} addLabel="Dodaj zadanie">
        Rozpisz, co trzeba zrobić w tym projekcie — potem przeciągniesz je na tablicy.
      </Empty>)
            : <div className="kanban-board kp-board">{taskStatuses.map((status, index) => {
                    const columnTasks = shown.filter((task) => task.status === status);
                    return <section className="kanban-column" key={status} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const dropped = tasks.find((task) => task.id === event.dataTransfer.getData("text/plain")); if (dropped)
                        setStatus(dropped, status); }}>
            <header><span className={`column-dot dot-${index}`}/>{status}<b>{columnTasks.length}</b></header>
            {columnTasks.map((task) => <article key={task.id} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", task.id)}>
              <strong>{task.title}</strong>
              {task.note && <p>{task.note}</p>}
              <div className="kp-board-tags"><Tag tone={priorityColors[task.priority]}>{task.priority}</Tag>{task.deadline && <span className="kp-due"><Clock size={11}/>{shortDate(task.deadline)}</span>}</div>
              <div>
                <select className={`inline-select kp-select ${taskColors[task.status]}`} aria-label={`Status zadania ${task.title}`} value={task.status} onChange={(event) => setStatus(task, event.target.value as TaskStatus)}>
                  {taskStatuses.map((option) => <option key={option}>{option}</option>)}
                </select>
                <button className="icon-button" onClick={() => setEditing(task)} aria-label="Edytuj zadanie"><Pencil size={14}/></button>
                <button className="icon-button" onClick={() => remove(task)} aria-label="Usuń zadanie"><Trash2 size={14}/></button>
              </div>
            </article>)}
            <button onClick={() => setEditing({ ...blank(), status })}><Plus size={15}/>Dodaj zadanie</button>
          </section>;
                })}</div>}
    </section>
    {mode === "tablica" && <p className="module-help"><KanbanSquare size={14}/>Przeciągaj karty między kolumnami albo zmieniaj etap listą na karcie — na telefonie działa lista.</p>}
    {editing && <TaskEditor task={editing} onClose={() => setEditing(null)} onSave={save} onDelete={editing.id ? () => { remove(editing); setEditing(null); } : undefined}/>}
  </>;
}
function TaskEditor({ task, onClose, onSave, onDelete }: {
    task: ProjectTask;
    onClose: () => void;
    onSave: (task: ProjectTask) => void;
    onDelete?: () => void;
}) {
    const [draft, setDraft] = useState<ProjectTask>(task);
    const change = <K extends keyof ProjectTask>(key: K, value: ProjectTask[K]) => setDraft((current) => ({ ...current, [key]: value }));
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        onSave({ ...draft, id: draft.id || newId(), title: draft.title.trim(), note: draft.note?.trim() || undefined, deadline: draft.deadline || undefined,
            doneAt: draft.status === "Gotowe" ? draft.doneAt ?? new Date().toISOString() : undefined });
    };
    return <Modal title={task.id ? "Edycja zadania" : "Nowe zadanie"} onClose={onClose}>
    <form onSubmit={submit}>
      <label>Co jest do zrobienia<input autoFocus required value={draft.title} onChange={(event) => change("title", event.target.value)}/></label>
      <div className="form-row">
        <label>Status<select value={draft.status} onChange={(event) => change("status", event.target.value as TaskStatus)}>{taskStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
        <label>Priorytet<select value={draft.priority} onChange={(event) => change("priority", event.target.value as Priority)}>{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
      </div>
      <label>Termin<input type="date" value={draft.deadline ?? ""} onChange={(event) => change("deadline", event.target.value)}/></label>
      <label>Notatka<textarea rows={3} value={draft.note ?? ""} onChange={(event) => change("note", event.target.value)}/></label>
      <div className="form-actions">
        {onDelete && <button type="button" className="secondary-button danger" onClick={onDelete}><Trash2 size={14}/>Usuń</button>}
        <button type="button" className="secondary-button" onClick={onClose}>Anuluj</button>
        <button type="submit" className="primary-button"><Check size={15}/>Zapisz zadanie</button>
      </div>
    </form>
  </Modal>;
}
