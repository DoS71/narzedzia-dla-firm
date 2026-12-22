import { useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle, Check, CheckCircle2, ExternalLink, FlaskConical, GitCommitHorizontal, KeyRound, Lightbulb, Pencil, Plus, RotateCcw, Trash2, Workflow, Wrench, X, XCircle } from "lucide-react";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
import "./automation-tools.css";
export type FlowStatus = "Działa" | "Błąd" | "Wyłączony" | "W budowie" | "Do sprawdzenia";
export type AutoWorkflow = {
    id: string;
    name: string;
    folder?: string;
    count?: number;
    trigger?: string;
    what?: string;
    status: FlowStatus;
    link?: string;
    checked?: string;
    note?: string;
};
type Incident = {
    id: string;
    date: string;
    workflowId?: string;
    symptom: string;
    cause?: string;
    fix?: string;
    status: "Otwarty" | "Naprawiony";
    fixedAt?: string;
};
type Change = {
    id: string;
    date: string;
    workflowId?: string;
    text: string;
    version?: string;
};
type TestCase = {
    id: string;
    workflowId?: string;
    title: string;
    expected?: string;
    result?: "ok" | "blad";
    ranAt?: string;
};
type Access = {
    id: string;
    name: string;
    service?: string;
    usedIn?: string;
    expires?: string;
    note?: string;
};
type Idea = {
    id: string;
    title: string;
    why?: string;
    trigger?: string;
    output?: string;
    priority: "Wysoki" | "Średni" | "Niski";
    status: "Pomysł" | "W budowie" | "Gotowe";
};
const flowStatuses: FlowStatus[] = ["Działa", "Błąd", "Do sprawdzenia", "W budowie", "Wyłączony"];
const statusTone: Record<FlowStatus, string> = { "Działa": "green", "Błąd": "red", "Do sprawdzenia": "yellow", "W budowie": "blue", "Wyłączony": "grey" };
const pl = (date?: string) => (date ? date.split("-").reverse().join(".") : "—");
const daysSince = (date?: string) => (date ? Math.round((Date.parse(`${isoDate()}T12:00:00`) - Date.parse(`${date}T12:00:00`)) / 86400000) : Infinity);
const keys = (prefix: string) => ({ workflows: `${prefix}:workflowy`, incidents: `${prefix}:bledy`, changes: `${prefix}:zmiany`, tests: `${prefix}:testy`, access: `${prefix}:dostepy`, ideas: `${prefix}:pomysly` });
export type Field = {
    name: string;
    label: string;
    type?: "text" | "textarea" | "date" | "select" | "url" | "number";
    options?: {
        value: string;
        label: string;
    }[];
    placeholder?: string;
    required?: boolean;
};
export function RecordModal({ title, fields, value, onSave, onClose }: {
    title: string;
    fields: Field[];
    value: Record<string, unknown>;
    onSave: (data: Record<string, unknown>) => void;
    onClose: () => void;
}) {
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const data: Record<string, unknown> = {};
        for (const field of fields) {
            const raw = String(form.get(field.name) ?? "").trim();
            data[field.name] = raw === "" ? undefined : field.type === "number" ? Number(raw.replace(",", ".")) : raw;
        }
        onSave(data);
    };
    return <div className="modal-layer" onMouseDown={onClose}><form className="form-modal at-modal" onSubmit={submit} onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>{title}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    {fields.map((field, index) => {
            const current = value[field.name];
            const shown = current === undefined || current === null ? "" : String(current);
            return <label key={field.name}>{field.label}
        {field.type === "textarea" ? <textarea name={field.name} rows={3} defaultValue={shown} placeholder={field.placeholder}/>
                    : field.type === "select" ? <select name={field.name} defaultValue={shown}>{field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                        : <input name={field.name} type={field.type === "url" ? "url" : field.type === "date" ? "date" : field.type === "number" ? "number" : "text"} step={field.type === "number" ? "any" : undefined} defaultValue={shown} placeholder={field.placeholder} required={field.required} autoFocus={index === 0}/>}
      </label>;
        })}
    <div className="form-actions"><button type="button" className="secondary-button" onClick={onClose}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
  </form></div>;
}
export function useRecords<T extends {
    id: string;
}>(key: string) {
    const [items, setItems, ready] = useStoredState<T[]>(key, []);
    const save = (item: T) => setItems((list) => (list.some((one) => one.id === item.id) ? list.map((one) => (one.id === item.id ? item : one)) : [...list, item]));
    const remove = (item: T, label: string) => { if (window.confirm(`Usunąć „${label}”?`))
        setItems((list) => list.filter((one) => one.id !== item.id)); };
    return { items, setItems, ready, save, remove };
}
const workflowOptions = (workflows: AutoWorkflow[]) => [{ value: "", label: "— ogólne —" }, ...workflows.map((flow) => ({ value: flow.id, label: flow.name }))];
function FlowTag({ workflows, id }: {
    workflows: AutoWorkflow[];
    id?: string;
}) {
    const flow = workflows.find((one) => one.id === id);
    return flow ? <span className="at-flow-tag"><Workflow size={11}/>{flow.name}</span> : null;
}
export function Card({ icon, title, action, hint, children }: {
    icon: ReactNode;
    title: string;
    action?: ReactNode;
    hint?: ReactNode;
    children: ReactNode;
}) {
    return <section className="workspace-card at-card"><div className="workspace-toolbar"><h3>{icon}{title}</h3>{action}</div>{hint && <p className="tiny-note">{hint}</p>}{children}</section>;
}
export function AutomationStats({ prefix, seeds, go }: {
    prefix: string;
    seeds: ImportBatch<AutoWorkflow>[];
    go: (view: string) => void;
}) {
    const k = keys(prefix);
    const [workflows, setWorkflows, ready] = useStoredState<AutoWorkflow[]>(k.workflows, []);
    useImports(k.workflows, seeds, workflows, setWorkflows, ready);
    const [incidents] = useStoredState<Incident[]>(k.incidents, []);
    const working = workflows.filter((flow) => flow.status === "Działa").length;
    const open = incidents.filter((item) => item.status === "Otwarty").length;
    return <>
    <button onClick={() => go("workflowy")}><b className="is-green">{working}/{workflows.length}</b><span>workflowów działa</span></button>
    <button onClick={() => go("bledy")}><b className={open ? "is-orange" : ""}>{open}</b><span>otwartych błędów</span></button>
  </>;
}
const repairSteps = [
    "n8n → Executions: znajdź czerwone (nieudane) uruchomienie i otwórz je.",
    "Kliknij węzeł z błędem — przeczytaj komunikat i dane wejściowe, które dostał.",
    "Sprawdź typowe przyczyny: wygasły dostęp (zakładka Dostępy), zmieniony arkusz albo kolumny, limit API, zmiana formatu danych od serwisu.",
    "Popraw i uruchom ręcznie na tych samych danych („Retry” / „Test step”).",
    "Wpisz w „Błędy i naprawy”: objaw, przyczynę i co pomogło — następnym razem pójdzie szybciej.",
    "Jeśli zmieniłeś przepływ: dopisz wpis w „Zmiany” i odhacz test w „Testy”.",
];
export function AutomationOverview({ prefix, go }: {
    prefix: string;
    go: (view: string) => void;
}) {
    const k = keys(prefix);
    const [workflows] = useStoredState<AutoWorkflow[]>(k.workflows, []);
    const [incidents] = useStoredState<Incident[]>(k.incidents, []);
    const [tests] = useStoredState<TestCase[]>(k.tests, []);
    const [changes] = useStoredState<Change[]>(k.changes, []);
    const [access] = useStoredState<Access[]>(k.access, []);
    const attention = workflows.filter((flow) => flow.status === "Błąd" || flow.status === "Do sprawdzenia" || (flow.status === "Działa" && daysSince(flow.checked) > 7));
    const open = incidents.filter((item) => item.status === "Otwarty");
    const failing = tests.filter((test) => test.result === "blad");
    const expiring = access.filter((item) => item.expires && daysSince(item.expires) > -14);
    const recent = [...changes].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    const tile = (value: number | string, label: string, view: string, tone = "") => <button type="button" className={`at-tile ${tone}`} onClick={() => go(view)}><b>{value}</b><span>{label}</span></button>;
    return <div className="at-overview">
    <div className="at-tiles">
      {tile(`${workflows.filter((flow) => flow.status === "Działa").length}/${workflows.length}`, "workflowów działa", "workflowy", "is-green")}
      {tile(open.length, "otwartych błędów", "bledy", open.length ? "is-red" : "")}
      {tile(failing.length, "nieudanych testów", "testy", failing.length ? "is-red" : "")}
      {tile(attention.length, "do sprawdzenia", "workflowy", attention.length ? "is-yellow" : "")}
      {tile(expiring.length, "dostępów wygasa", "dostepy", expiring.length ? "is-yellow" : "")}
    </div>
    <div className="at-columns">
      <Card icon={<AlertTriangle size={16}/>} title="Wymaga uwagi">
        {attention.length || open.length || failing.length || expiring.length ? <ul className="at-list">
          {attention.map((flow) => <li key={flow.id}><span className={`jw-tag ${statusTone[flow.status]}`}>{flow.status === "Działa" ? "dawno nie sprawdzany" : flow.status}</span><strong>{flow.name}</strong><button className="mini-link" onClick={() => go("workflowy")}>workflowy</button></li>)}
          {open.map((item) => <li key={item.id}><span className="jw-tag red">błąd {pl(item.date)}</span><strong>{item.symptom}</strong><button className="mini-link" onClick={() => go("bledy")}>naprawy</button></li>)}
          {failing.map((test) => <li key={test.id}><span className="jw-tag red">test</span><strong>{test.title}</strong><button className="mini-link" onClick={() => go("testy")}>testy</button></li>)}
          {expiring.map((item) => <li key={item.id}><span className="jw-tag yellow">wygasa {pl(item.expires)}</span><strong>{item.name}</strong><button className="mini-link" onClick={() => go("dostepy")}>dostępy</button></li>)}
        </ul> : <p className="tiny-note">Wszystko w porządku — nic nie czeka na naprawę.</p>}
      </Card>
      <Card icon={<Wrench size={16}/>} title="Szybka ścieżka naprawy" hint="Gdy coś przestało działać — po kolei:">
        <ol className="at-steps">{repairSteps.map((step) => <li key={step}>{step}</li>)}</ol>
      </Card>
    </div>
    <Card icon={<GitCommitHorizontal size={16}/>} title="Ostatnie zmiany" action={<button className="mini-link strong" onClick={() => go("zmiany")}>wszystkie</button>}>
      {recent.length ? <ul className="at-list">{recent.map((item) => <li key={item.id}><small>{pl(item.date)}</small><FlowTag workflows={workflows} id={item.workflowId}/><span>{item.text}</span></li>)}</ul> : <p className="tiny-note">Brak wpisów — każdą zmianę w przepływie dopisuj w „Zmiany”.</p>}
    </Card>
  </div>;
}
export function WorkflowsView({ prefix }: {
    prefix: string;
}) {
    const { items, setItems, save, remove } = useRecords<AutoWorkflow>(keys(prefix).workflows);
    const [editing, setEditing] = useState<AutoWorkflow | null>(null);
    const sorted = [...items].sort((a, b) => flowStatuses.indexOf(a.status) - flowStatuses.indexOf(b.status) || a.name.localeCompare(b.name, "pl"));
    const patch = (id: string, change: Partial<AutoWorkflow>) => setItems((list) => list.map((flow) => (flow.id === id ? { ...flow, ...change } : flow)));
    return <Card icon={<Workflow size={16}/>} title={`Workflowy n8n (${items.length})`} action={<button className="primary-button compact-button" onClick={() => setEditing({ id: "", name: "", status: "W budowie" })}><Plus size={14}/>Dodaj workflow</button>} hint="Każdy przepływ z n8n: co go uruchamia, co robi i czy działa. „Sprawdzony dziś” po rzucie oka na Executions — po 7 dniach bez sprawdzenia trafia do „Wymaga uwagi”.">
    <ul className="at-rows">{sorted.map((flow) => <li key={flow.id} className={`at-row is-${statusTone[flow.status]}`}>
      <select className={`at-status jw-tag ${statusTone[flow.status]}`} value={flow.status} onChange={(event) => patch(flow.id, { status: event.target.value as FlowStatus })} aria-label="Status">{flowStatuses.map((status) => <option key={status}>{status}</option>)}</select>
      <div className="at-main"><strong>{flow.name}</strong>
        <small>{[flow.folder, flow.count ? `${flow.count} ${flow.count === 1 ? "workflow" : "workflowy"}` : "", flow.trigger ? `start: ${flow.trigger}` : "", flow.checked ? `sprawdzony ${pl(flow.checked)}` : "nie sprawdzany"].filter(Boolean).join(" · ")}</small>
        {flow.what && <p>{flow.what}</p>}{flow.note && <p className="at-note">{flow.note}</p>}</div>
      <span className="row-actions">
        <button className="secondary-button compact-button" onClick={() => patch(flow.id, { checked: isoDate() })} title="Zajrzałem w Executions — działa"><CheckCircle2 size={13}/>Sprawdzony dziś</button>
        {flow.link && <a className="icon-button" href={flow.link} target="_blank" rel="noreferrer" aria-label="Otwórz w n8n"><ExternalLink size={14}/></a>}
        <button className="icon-button" onClick={() => setEditing(flow)} aria-label="Edytuj"><Pencil size={14}/></button>
        <button className="icon-button" onClick={() => remove(flow, flow.name)} aria-label="Usuń"><Trash2 size={14}/></button></span>
    </li>)}</ul>
    {!items.length && <p className="tiny-note">Brak workflowów — dodaj pierwszy przepływ z n8n.</p>}
    {editing && <RecordModal title={editing.id ? "Workflow" : "Nowy workflow"} value={editing} onClose={() => setEditing(null)} onSave={(data) => { save({ ...editing, ...data, id: editing.id || newId(), status: (data.status as FlowStatus) || "W budowie" } as AutoWorkflow); setEditing(null); }} fields={[
                { name: "name", label: "Nazwa", required: true, placeholder: "np. Anulacje zamówień" },
                { name: "status", label: "Status", type: "select", options: flowStatuses.map((status) => ({ value: status, label: status })) },
                { name: "folder", label: "Gdzie w n8n (folder / plik)", placeholder: "np. Personal / Amazon / Stany magazynowe" },
                { name: "count", label: "Ile workflowów w folderze", type: "number" },
                { name: "trigger", label: "Co go uruchamia", placeholder: "np. co 15 minut, webhook, nowa wiadomość" },
                { name: "what", label: "Co robi", type: "textarea" },
                { name: "link", label: "Link do n8n", type: "url", placeholder: "https://…" },
                { name: "note", label: "Notatka", type: "textarea" },
            ]}/>}
  </Card>;
}
export function IncidentsView({ prefix }: {
    prefix: string;
}) {
    const k = keys(prefix);
    const [workflows] = useStoredState<AutoWorkflow[]>(k.workflows, []);
    const { items, setItems, save, remove } = useRecords<Incident>(k.incidents);
    const [editing, setEditing] = useState<Incident | null>(null);
    const sorted = [...items].sort((a, b) => Number(a.status === "Naprawiony") - Number(b.status === "Naprawiony") || b.date.localeCompare(a.date));
    const toggle = (item: Incident) => setItems((list) => list.map((one) => (one.id === item.id ? { ...one, status: one.status === "Otwarty" ? "Naprawiony" : "Otwarty", fixedAt: one.status === "Otwarty" ? isoDate() : undefined } : one)));
    return <Card icon={<AlertTriangle size={16}/>} title="Błędy i naprawy" action={<button className="primary-button compact-button" onClick={() => setEditing({ id: "", date: isoDate(), symptom: "", status: "Otwarty" })}><Plus size={14}/>Zgłoś błąd</button>} hint="Objaw → przyczyna → naprawa. Otwarte są na górze; zielony ptaszek = naprawione. Ta lista to ściąga na następny raz.">
    <ul className="at-rows">{sorted.map((item) => <li key={item.id} className={`at-row ${item.status === "Naprawiony" ? "is-done" : "is-red"}`}>
      <button type="button" className={`inv-check ${item.status === "Naprawiony" ? "is-on" : ""}`} onClick={() => toggle(item)} aria-label={item.status === "Naprawiony" ? "Otwórz ponownie" : "Naprawione"}>{item.status === "Naprawiony" && <Check size={13}/>}</button>
      <div className="at-main"><strong>{item.symptom}</strong><small>{pl(item.date)}{item.fixedAt ? ` · naprawione ${pl(item.fixedAt)}` : " · otwarty"} <FlowTag workflows={workflows} id={item.workflowId}/></small>
        {item.cause && <p><b>Przyczyna:</b> {item.cause}</p>}{item.fix && <p><b>Naprawa:</b> {item.fix}</p>}</div>
      <span className="row-actions"><button className="icon-button" onClick={() => setEditing(item)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(item, item.symptom)} aria-label="Usuń"><Trash2 size={14}/></button></span>
    </li>)}</ul>
    {!items.length && <p className="tiny-note">Brak zgłoszeń. Gdy coś padnie — zapisz objaw od razu, przyczynę i naprawę dopisz później.</p>}
    {editing && <RecordModal title={editing.id ? "Błąd" : "Nowy błąd"} value={editing} onClose={() => setEditing(null)} onSave={(data) => { const status = (data.status as Incident["status"]) || "Otwarty"; save({ ...editing, ...data, id: editing.id || newId(), date: (data.date as string) || isoDate(), status, fixedAt: status === "Naprawiony" ? editing.fixedAt ?? isoDate() : undefined } as Incident); setEditing(null); }} fields={[
                { name: "symptom", label: "Objaw — co się stało", required: true, placeholder: "np. agent nie odpisał na wiadomości z Kauflanda" },
                { name: "date", label: "Kiedy", type: "date" },
                { name: "workflowId", label: "Workflow", type: "select", options: workflowOptions(workflows) },
                { name: "cause", label: "Przyczyna", type: "textarea", placeholder: "np. wygasł token, zmieniła się kolumna w arkuszu" },
                { name: "fix", label: "Naprawa — co pomogło", type: "textarea" },
                { name: "status", label: "Status", type: "select", options: [{ value: "Otwarty", label: "Otwarty" }, { value: "Naprawiony", label: "Naprawiony" }] },
            ]}/>}
  </Card>;
}
export function ChangesView({ prefix }: {
    prefix: string;
}) {
    const k = keys(prefix);
    const [workflows] = useStoredState<AutoWorkflow[]>(k.workflows, []);
    const { items, save, remove } = useRecords<Change>(k.changes);
    const [editing, setEditing] = useState<Change | null>(null);
    return <Card icon={<GitCommitHorizontal size={16}/>} title="Zmiany w przepływach" action={<button className="primary-button compact-button" onClick={() => setEditing({ id: "", date: isoDate(), text: "" })}><Plus size={14}/>Dopisz zmianę</button>} hint="Co i kiedy zmieniłeś — gdy coś się zepsuje, od razu widać, co ruszałeś ostatnio. Wersja np. nazwa pliku eksportu (BOK-v7.json).">
    <ul className="at-rows">{[...items].sort((a, b) => b.date.localeCompare(a.date)).map((item) => <li key={item.id} className="at-row">
      <span className="at-date">{pl(item.date)}</span>
      <div className="at-main"><strong>{item.text}</strong><small><FlowTag workflows={workflows} id={item.workflowId}/>{item.version ? ` wersja: ${item.version}` : ""}</small></div>
      <span className="row-actions"><button className="icon-button" onClick={() => setEditing(item)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(item, item.text)} aria-label="Usuń"><Trash2 size={14}/></button></span>
    </li>)}</ul>
    {!items.length && <p className="tiny-note">Brak wpisów.</p>}
    {editing && <RecordModal title={editing.id ? "Zmiana" : "Nowa zmiana"} value={editing} onClose={() => setEditing(null)} onSave={(data) => { save({ ...editing, ...data, id: editing.id || newId(), date: (data.date as string) || isoDate() } as Change); setEditing(null); }} fields={[
                { name: "text", label: "Co zmienione", required: true, placeholder: "np. nowy adapter dla Erli" },
                { name: "date", label: "Kiedy", type: "date" },
                { name: "workflowId", label: "Workflow", type: "select", options: workflowOptions(workflows) },
                { name: "version", label: "Wersja / plik", placeholder: "np. BOK-v8.json" },
            ]}/>}
  </Card>;
}
export function TestsView({ prefix }: {
    prefix: string;
}) {
    const k = keys(prefix);
    const [workflows] = useStoredState<AutoWorkflow[]>(k.workflows, []);
    const { items, setItems, save, remove } = useRecords<TestCase>(k.tests);
    const [editing, setEditing] = useState<TestCase | null>(null);
    const mark = (item: TestCase, result: TestCase["result"]) => setItems((list) => list.map((one) => (one.id === item.id ? { ...one, result, ranAt: result ? isoDate() : undefined } : one)));
    return <Card icon={<FlaskConical size={16}/>} title="Testy" action={<button className="primary-button compact-button" onClick={() => setEditing({ id: "", title: "" })}><Plus size={14}/>Dodaj test</button>} hint="Scenariusze do przeklikania po każdej zmianie: co wysłać na wejście i czego się spodziewać. ✓ albo ✗ zapisuje wynik z dzisiejszą datą.">
    <ul className="at-rows">{[...items].sort((a, b) => Number(b.result === "blad") - Number(a.result === "blad")).map((item) => <li key={item.id} className={`at-row ${item.result === "blad" ? "is-red" : item.result === "ok" ? "is-green" : ""}`}>
      <span className={`at-result ${item.result ?? "none"}`}>{item.result === "ok" ? <CheckCircle2 size={16}/> : item.result === "blad" ? <XCircle size={16}/> : "—"}</span>
      <div className="at-main"><strong>{item.title}</strong><small>{item.ranAt ? `${item.result === "ok" ? "przeszedł" : "nie przeszedł"} ${pl(item.ranAt)}` : "jeszcze nie testowany"} <FlowTag workflows={workflows} id={item.workflowId}/></small>{item.expected && <p><b>Oczekiwane:</b> {item.expected}</p>}</div>
      <span className="row-actions">
        <button className="icon-button at-ok" onClick={() => mark(item, "ok")} aria-label="Przeszedł"><CheckCircle2 size={15}/></button>
        <button className="icon-button at-fail" onClick={() => mark(item, "blad")} aria-label="Nie przeszedł"><XCircle size={15}/></button>
        {item.result && <button className="icon-button" onClick={() => mark(item, undefined)} aria-label="Wyczyść wynik"><RotateCcw size={13}/></button>}
        <button className="icon-button" onClick={() => setEditing(item)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(item, item.title)} aria-label="Usuń"><Trash2 size={14}/></button></span>
    </li>)}</ul>
    {!items.length && <p className="tiny-note">Brak testów — dopisz np. „wiadomość z Kauflanda z numerem zamówienia → odpowiedź w kolejce Wiadomości”.</p>}
    {editing && <RecordModal title={editing.id ? "Test" : "Nowy test"} value={editing} onClose={() => setEditing(null)} onSave={(data) => { save({ ...editing, ...data, id: editing.id || newId() } as TestCase); setEditing(null); }} fields={[
                { name: "title", label: "Scenariusz — co wysyłasz / robisz", required: true },
                { name: "expected", label: "Czego się spodziewasz", type: "textarea" },
                { name: "workflowId", label: "Workflow", type: "select", options: workflowOptions(workflows) },
            ]}/>}
  </Card>;
}
export function AccessView({ prefix }: {
    prefix: string;
}) {
    const { items, save, remove } = useRecords<Access>(keys(prefix).access);
    const [editing, setEditing] = useState<Access | null>(null);
    return <Card icon={<KeyRound size={16}/>} title="Dostępy i połączenia" action={<button className="primary-button compact-button" onClick={() => setEditing({ id: "", name: "" })}><Plus size={14}/>Dodaj dostęp</button>} hint={<><b>Tylko nazwy i gdzie są — bez haseł, tokenów i kluczy.</b> Wpisz datę wygaśnięcia (np. token Amazon, OAuth Google), a panel ostrzeże 14 dni wcześniej. Wygasły dostęp to najczęstsza przyczyna „nagle przestało działać”.</>}>
    <ul className="at-rows">{[...items].sort((a, b) => (a.expires ?? "9999").localeCompare(b.expires ?? "9999")).map((item) => {
            const left = item.expires ? -daysSince(item.expires) : null;
            return <li key={item.id} className={`at-row ${left !== null && left < 0 ? "is-red" : left !== null && left <= 14 ? "is-yellow" : ""}`}>
        <KeyRound size={15} className="at-icon"/>
        <div className="at-main"><strong>{item.name}</strong><small>{[item.service, item.usedIn ? `używa: ${item.usedIn}` : "", item.expires ? (left! < 0 ? `wygasł ${pl(item.expires)}` : `ważny do ${pl(item.expires)} (${left} dni)`) : "bez daty wygaśnięcia"].filter(Boolean).join(" · ")}</small>{item.note && <p>{item.note}</p>}</div>
        <span className="row-actions"><button className="icon-button" onClick={() => setEditing(item)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(item, item.name)} aria-label="Usuń"><Trash2 size={14}/></button></span>
      </li>;
        })}</ul>
    {!items.length && <p className="tiny-note">Brak wpisów — np. „Gmail firmabox (IMAP)”, „SellAsist API”, „Google Sheets — konto Firma”.</p>}
    {editing && <RecordModal title={editing.id ? "Dostęp" : "Nowy dostęp"} value={editing} onClose={() => setEditing(null)} onSave={(data) => { save({ ...editing, ...data, id: editing.id || newId() } as Access); setEditing(null); }} fields={[
                { name: "name", label: "Nazwa w n8n (Credentials)", required: true, placeholder: "np. SellAsist API — Firma" },
                { name: "service", label: "Serwis", placeholder: "np. SellAsist, Gmail, Amazon SP-API" },
                { name: "usedIn", label: "Gdzie używany", placeholder: "np. BOK — rdzeń, Anulacje" },
                { name: "expires", label: "Wygasa", type: "date" },
                { name: "note", label: "Notatka (bez haseł!)", type: "textarea", placeholder: "np. odnawia się w Seller Central → Apps" },
            ]}/>}
  </Card>;
}
const priorityTone: Record<Idea["priority"], string> = { "Wysoki": "red", "Średni": "yellow", "Niski": "grey" };
export function IdeasView({ prefix }: {
    prefix: string;
}) {
    const { items, setItems, save, remove } = useRecords<Idea>(keys(prefix).ideas);
    const [editing, setEditing] = useState<Idea | null>(null);
    const order: Idea["status"][] = ["W budowie", "Pomysł", "Gotowe"];
    const sorted = [...items].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || ["Wysoki", "Średni", "Niski"].indexOf(a.priority) - ["Wysoki", "Średni", "Niski"].indexOf(b.priority));
    return <Card icon={<Lightbulb size={16}/>} title="Pomysły na automatyzacje" action={<button className="primary-button compact-button" onClick={() => setEditing({ id: "", title: "", priority: "Średni", status: "Pomysł" })}><Plus size={14}/>Nowy pomysł</button>} hint="Zanim zbudujesz: co ma uruchamiać przepływ i co ma być na końcu. Gotowy pomysł przenieś do „Workflowy”.">
    <ul className="at-rows">{sorted.map((item) => <li key={item.id} className={`at-row ${item.status === "Gotowe" ? "is-done" : ""}`}>
      <select className={`at-status jw-tag ${item.status === "W budowie" ? "blue" : item.status === "Gotowe" ? "green" : "grey"}`} value={item.status} onChange={(event) => setItems((list) => list.map((one) => (one.id === item.id ? { ...one, status: event.target.value as Idea["status"] } : one)))} aria-label="Status">{order.map((status) => <option key={status}>{status}</option>)}</select>
      <div className="at-main"><strong><i className={`at-dot ${priorityTone[item.priority]}`}/>{item.title}</strong>
        <small>{[item.trigger ? `start: ${item.trigger}` : "", item.output ? `wynik: ${item.output}` : ""].filter(Boolean).join(" · ") || `priorytet ${item.priority.toLowerCase()}`}</small>{item.why && <p>{item.why}</p>}</div>
      <span className="row-actions"><button className="icon-button" onClick={() => setEditing(item)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(item, item.title)} aria-label="Usuń"><Trash2 size={14}/></button></span>
    </li>)}</ul>
    {!items.length && <p className="tiny-note">Brak pomysłów.</p>}
    {editing && <RecordModal title={editing.id ? "Pomysł" : "Nowy pomysł"} value={editing} onClose={() => setEditing(null)} onSave={(data) => { save({ ...editing, ...data, id: editing.id || newId(), priority: (data.priority as Idea["priority"]) || "Średni", status: (data.status as Idea["status"]) || "Pomysł" } as Idea); setEditing(null); }} fields={[
                { name: "title", label: "Co zautomatyzować", required: true },
                { name: "why", label: "Po co — ile czasu / błędów oszczędzi", type: "textarea" },
                { name: "trigger", label: "Co uruchamia", placeholder: "np. nowe zamówienie, codziennie o 8:00" },
                { name: "output", label: "Co ma być na końcu", placeholder: "np. mail do klienta, wpis w arkuszu" },
                { name: "priority", label: "Priorytet", type: "select", options: ["Wysoki", "Średni", "Niski"].map((value) => ({ value, label: value })) },
                { name: "status", label: "Status", type: "select", options: order.map((value) => ({ value, label: value })) },
            ]}/>}
  </Card>;
}
