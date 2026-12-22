import { DsHeatmap } from "./ActivityHeatmap";
import { useCallback, useState, type FormEvent } from "react";
import { Check, ClipboardList, ListTodo, Pencil, Plus, Trash2, X } from "lucide-react";
import { Empty, Header } from "./WorkspacePages";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
type DayReport = {
    id: string;
    date: string;
    done: string[];
    note?: string;
};
type Todo = {
    id: string;
    text: string;
    doneOn?: string;
};
const dateLabel = (date: string) => new Intl.DateTimeFormat("pl-PL", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${date}T12:00:00`));
const linesOf = (text: string) => text.split("\n").map((line) => line.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
const todoImports: ImportBatch<Todo>[] = [];
const reportImports: ImportBatch<DayReport>[] = [];
const mergeDays = (list: DayReport[]) => list.reduce<DayReport[]>((all, report) => {
    const same = all.find((item) => item.date === report.date);
    if (!same)
        return [...all, report];
    return all.map((item) => (item === same ? { ...item, done: [...item.done, ...report.done.filter((line) => !item.done.includes(line))], note: [item.note, report.note].filter(Boolean).join("\n") || undefined } : item));
}, []);
export function ReportsPage() {
    const [reports, setReports, reportsReady] = useStoredState<DayReport[]>("raporty:dni", []);
    const [todos, setTodos, todosReady] = useStoredState<Todo[]>("raporty:do-zrobienia", []);
    useImports("raporty-do-zrobienia", todoImports, todos, setTodos, todosReady);
    const setReportsMerged = useCallback((next: (current: DayReport[]) => DayReport[]) => setReports((current) => mergeDays(next(current))), [setReports]);
    useImports("raporty-dni", reportImports, reports, setReportsMerged, reportsReady);
    const [editing, setEditing] = useState<DayReport | "new" | null>(null);
    const [newTodo, setNewTodo] = useState("");
    const today = isoDate();
    const sorted = [...reports].sort((a, b) => b.date.localeCompare(a.date));
    const month = today.slice(0, 7);
    const daysThisMonth = reports.filter((report) => report.date.startsWith(month) && report.done.length).length;
    const doneThisMonth = reports.filter((report) => report.date.startsWith(month)).reduce((sum, report) => sum + report.done.length, 0);
    const addToDay = (date: string, items: string[]) => setReports((current) => {
        const existing = current.find((report) => report.date === date);
        if (existing)
            return current.map((report) => (report.id === existing.id ? { ...report, done: [...report.done, ...items.filter((item) => !report.done.includes(item))] } : report));
        return [...current, { id: newId(), date, done: items }];
    });
    const removeFromDay = (date: string, item: string) => setReports((current) => current.map((report) => (report.date === date ? { ...report, done: report.done.filter((line) => line !== item) } : report)));
    const toggleTodo = (todo: Todo) => {
        if (todo.doneOn) {
            removeFromDay(todo.doneOn, todo.text);
            setTodos((current) => current.map((item) => (item.id === todo.id ? { ...item, doneOn: undefined } : item)));
            return;
        }
        addToDay(today, [todo.text]);
        setTodos((current) => current.map((item) => (item.id === todo.id ? { ...item, doneOn: today } : item)));
    };
    const addTodo = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const text = newTodo.trim(); if (!text)
        return; setTodos((current) => [...current, { id: newId(), text }]); setNewTodo(""); };
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const date = String(form.get("date") || today);
        const done = linesOf(String(form.get("done") ?? ""));
        const note = String(form.get("note") ?? "").trim() || undefined;
        if (!done.length && !note)
            return;
        setReports((current) => {
            const id = editing && editing !== "new" ? editing.id : current.find((report) => report.date === date)?.id;
            if (!id)
                return [...current, { id: newId(), date, done, note }];
            const merge = editing === "new";
            return current.filter((report) => report.id === id || report.date !== date).map((report) => (report.id === id ? { ...report, date, done: merge ? [...report.done, ...done.filter((item) => !report.done.includes(item))] : done, note: merge ? [report.note, note].filter(Boolean).join("\n") || undefined : note } : report));
        });
        setEditing(null);
    };
    const remove = (report: DayReport) => { if (window.confirm(`Usunąć raport z ${dateLabel(report.date)}?`))
        setReports((current) => current.filter((item) => item.id !== report.id)); };
    const open = todos.filter((todo) => !todo.doneOn);
    const closed = todos.filter((todo) => todo.doneOn).sort((a, b) => (b.doneOn ?? "").localeCompare(a.doneOn ?? "")).slice(0, 8);
    const current = editing && editing !== "new" ? editing : null;
    return <div className="page workspace-page reports-page">
    <Header icon={ClipboardList} title="Raporty" subtitle="Co każdego dnia udało się zrobić. Jedna rzecz w linii — potem widać cały miesiąc pracy." action={<button className="primary-button" onClick={() => setEditing("new")}><Plus size={15}/>Raport z dziś</button>}/>
    <DsHeatmap />
    <div className="stats-strip">
      <div><span>Dni z raportem w tym miesiącu</span><strong>{daysThisMonth}</strong></div>
      <div><span>Zrobione rzeczy w tym miesiącu</span><strong>{doneThisMonth}</strong></div>
      <div><span>Do zrobienia</span><strong>{open.length}</strong></div>
    </div>
    <div className="reports-layout">
      <section className="reports-days">
        {sorted.length === 0 && <div className="workspace-card"><Empty title="Brak raportów">Kliknij „Raport z dziś” i wpisz, co udało się zrobić — każda rzecz w osobnej linii.</Empty></div>}
        {sorted.map((report) => <article key={report.id} className={`workspace-card report-day ${report.date === today ? "is-today" : ""}`}>
          <header><div><strong>{dateLabel(report.date)}</strong>{report.date === today && <span className="soft-tag">dziś</span>}</div>
            <span className="row-actions"><button className="icon-button" onClick={() => setEditing(report)} aria-label="Edytuj raport"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(report)} aria-label="Usuń raport"><Trash2 size={14}/></button></span></header>
          {report.done.length > 0 && <ul>{report.done.map((item) => <li key={item}><Check size={14}/>{item}</li>)}</ul>}
          {report.note && <p className="report-note">{report.note}</p>}
        </article>)}
      </section>
      <aside className="workspace-card reports-todo">
        <h3><ListTodo size={16}/>Do zrobienia</h3>
        <p className="tiny-note">Odhacz — trafi do dzisiejszego raportu.</p>
        <ul>{open.map((todo) => <li key={todo.id}><button className="todo-check" onClick={() => toggleTodo(todo)} aria-label={`Zrobione: ${todo.text}`}/><span>{todo.text}</span><button className="icon-button" onClick={() => setTodos((list) => list.filter((item) => item.id !== todo.id))} aria-label={`Usuń ${todo.text}`}><X size={13}/></button></li>)}</ul>
        {open.length === 0 && <p className="tiny-note">Wszystko zrobione.</p>}
        <form onSubmit={addTodo} className="todo-add"><input value={newTodo} onChange={(event) => setNewTodo(event.target.value)} placeholder="Nowa rzecz do zrobienia…"/><button className="icon-button" type="submit" aria-label="Dodaj"><Plus size={15}/></button></form>
        {closed.length > 0 && <><h4>Ostatnio zrobione</h4><ul className="todo-closed">{closed.map((todo) => <li key={todo.id}><button className="todo-check done" onClick={() => toggleTodo(todo)} aria-label={`Cofnij: ${todo.text}`}><Check size={12}/></button><span>{todo.text}</span><small>{todo.doneOn?.slice(5).split("-").reverse().join(".")}</small></li>)}</ul></>}
      </aside>
    </div>
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? "Edytuj raport" : "Raport dnia"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Data<input name="date" type="date" defaultValue={current?.date ?? today} required/></label>
      <label>Co udało się zrobić (jedna rzecz w linii)<textarea name="done" rows={7} autoFocus defaultValue={current?.done.join("\n") ?? ""} placeholder={"Np. nagrany odcinek\nrozliczone Glovo\n2 h nauki"}/></label>
      <label>Notatka (opcjonalnie)<textarea name="note" rows={3} defaultValue={current?.note ?? ""} placeholder="Jak poszło, co przeszkadzało, co jutro…"/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </div>;
}
