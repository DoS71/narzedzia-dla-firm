import { useFirmaTasks, type TaskArea } from "./FirmaTasks";
import { useContext, useEffect, useRef, useState, type FormEvent, type DragEvent } from "react";
import { createPortal } from "react-dom";
import { Check, GripVertical, UserRound, Headphones, ChevronDown, Activity, ArrowLeft, ChevronLeft, ChevronRight, Download, Eye, FileImage, FileText, ImageIcon, LifeBuoy, ListTodo, Package, Plus, Trash2, Truck, X, type LucideIcon } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useImports, type ImportBatch } from "./imports";
import { DataScopeContext, isoDate, loadBlob, newId, saveBlob, useStoredState } from "./store";
export type TodoCategory = "health" | "produkty" | "logistyka" | "grafiki";
export const todoCategories: {
    id: TodoCategory;
    label: string;
    icon: LucideIcon;
    color: string;
}[] = [
    { id: "health", label: "Account Health", icon: Activity, color: "#66d39a" },
    { id: "produkty", label: "Produkty", icon: Package, color: "#ff9900" },
    { id: "logistyka", label: "Logistyka", icon: Truck, color: "#60a5fa" },
    { id: "grafiki", label: "Grafiki", icon: ImageIcon, color: "#f472b6" },
];
export function CategoryTag({ id }: {
    id?: TodoCategory;
}) {
    const info = todoCategories.find((item) => item.id === id);
    if (!info)
        return null;
    const Icon = info.icon;
    return <em className="todo-cat" style={{ "--cat": info.color } as React.CSSProperties}><Icon size={11}/>{info.label}</em>;
}
export type CaseStatus = "niezaczety" | "otwarty" | "czeka" | "rozwiazany";
export type AmazonCase = {
    id: string;
    number: string;
    title: string;
    status: CaseStatus;
    opened: string;
    category?: TodoCategory;
    note?: string;
    log?: {
        id: string;
        date: string;
        text: string;
    }[];
    summary?: string;
    messages?: CaseMessage[];
    files?: CaseFile[];
    updated?: string;
    threads?: CaseThread[];
    order?: number;
    filesChecked?: boolean;
};
export type CaseFile = {
    id: string;
    n: number;
    date: string;
    ext: string;
    name?: string;
    chunks?: number;
};
export type CaseMessage = {
    id: string;
    date: string;
    time?: string;
    from: "my" | "amazon" | "system";
    author?: string;
    text: string;
};
export type CaseThread = {
    id: string;
    kind: "czat" | "mail";
    from: "my" | "amazon";
    date: string;
    time?: string;
    messages: CaseMessage[];
};
const threadsOf = (item: AmazonCase): CaseThread[] => item.threads ?? (item.messages?.length ? [{ id: `${item.id}-czat`, kind: "czat", from: item.messages[0].from === "amazon" ? "amazon" : "my", date: item.messages[0].date, time: item.messages[0].time, messages: item.messages }] : []);
const statuses: {
    id: CaseStatus;
    label: string;
}[] = [{ id: "niezaczety", label: "Nie zaczęty" }, { id: "otwarty", label: "Czeka na mnie" }, { id: "czeka", label: "Czeka na Amazon" }, { id: "rozwiazany", label: "Rozwiązany" }];
export const casesKey = (marketId: string) => `${marketId}:case`;
const marketName = (marketId: string) => ({ amazon: "Amazon", kaufland: "Kaufland", ebay: "eBay" } as Record<string, string>)[marketId] ?? marketId;
export const casePath = (marketId: string, id: string) => `/firma-${marketId}/case/${encodeURIComponent(id)}`;
const listPath = (marketId: string) => `/firma-${marketId}`;
export const caseLabel = (item: AmazonCase) => `${item.number ? `#${item.number}` : "case"} · ${item.title}`;
const pl = (date: string) => date.split("-").reverse().join(".");
type LinkedTodo = {
    id: string;
    title: string;
    caseId?: string;
    completedAt?: string;
};
function toImage(file: Blob): Promise<{
    data: string;
    ext: "png" | "jpg";
}> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new window.Image();
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("obraz")); };
        img.onload = () => {
            URL.revokeObjectURL(url);
            const canvas = document.createElement("canvas");
            const context = canvas.getContext("2d");
            if (!context) {
                reject(new Error("canvas"));
                return;
            }
            const draw = (width: number) => { const scale = Math.min(1, width / img.width); canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale); context.drawImage(img, 0, 0, canvas.width, canvas.height); };
            for (const width of [img.width, 1800, 1400, 1100, 900]) {
                draw(width);
                const data = canvas.toDataURL("image/png");
                if (data.length < 900000) {
                    resolve({ data, ext: "png" });
                    return;
                }
            }
            draw(1400);
            resolve({ data: canvas.toDataURL("image/jpeg", 0.85), ext: "jpg" });
        };
        img.src = url;
    });
}
const fileName = (item: AmazonCase, file: CaseFile) => file.name ?? `${item.number || "case"}-${file.n}.${file.ext}`;
const isImage = (file: CaseFile) => ["png", "jpg", "jpeg", "gif", "webp"].includes(file.ext);
const isShot = (file: CaseFile) => !file.name && isImage(file);
const CHUNK = 900000;
const MAX_FILE = 12000000;
const readData = (file: Blob) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error("plik")); reader.readAsDataURL(file); });
const dataToUrl = (data: string) => { const [head, body] = data.split(","); const type = head.match(/data:([^;]+)/)?.[1] ?? "application/octet-stream"; const bytes = Uint8Array.from(atob(body), (char) => char.charCodeAt(0)); return URL.createObjectURL(new Blob([bytes], { type })); };
const download = (data: string, name: string) => { const link = document.createElement("a"); link.href = data; link.download = name; document.body.appendChild(link); link.click(); link.remove(); };
function CaseFiles({ item, marketId, kind, onChange }: {
    item: AmazonCase;
    marketId: string;
    kind: "zrzuty" | "pliki";
    onChange: (patch: (item: AmazonCase) => Partial<AmazonCase>) => void;
}) {
    const demo = useContext(DataScopeContext) === "demo";
    const blobKey = (file: CaseFile) => `${demo ? "demo:" : ""}${marketId}:case:${item.id}:plik:${file.id}`;
    const shots = kind === "zrzuty";
    const all = item.files ?? [];
    const files = all.filter((file) => isShot(file) === shots).sort((a, b) => a.n - b.n);
    const [busy, setBusy] = useState(false);
    const [preview, setPreview] = useState<number | null>(null);
    const [image, setImage] = useState<{
        id: string;
        data: string;
    } | null>(null);
    const shown = preview !== null ? files[preview] : undefined;
    const loadData = async (file: CaseFile) => { if (!file.chunks)
        return loadBlob(blobKey(file)); const parts = await Promise.all(Array.from({ length: file.chunks }, (_, index) => loadBlob(`${blobKey(file)}:${index}`))); return parts.every((part) => typeof part === "string") ? parts.join("") : null; };
    const saveData = async (file: CaseFile, data: string) => { if (data.length < CHUNK) {
        await saveBlob(blobKey(file), data);
        return file;
    } const chunks = Math.ceil(data.length / CHUNK); for (let index = 0; index < chunks; index += 1)
        await saveBlob(`${blobKey(file)}:${index}`, data.slice(index * CHUNK, (index + 1) * CHUNK)); return { ...file, chunks }; };
    useEffect(() => { if (!shown)
        return; let alive = true; const id = shown.id; loadData(shown).then((data) => { if (alive && data)
        setImage({ id, data: isImage(shown) ? data : dataToUrl(data) }); }).catch(() => undefined); return () => { alive = false; }; }, [shown?.id]);
    const addFiles = async (list: File[]) => {
        if (!list.length)
            return;
        setBusy(true);
        let image = Math.max(0, ...all.filter(isShot).map((file) => file.n));
        let doc = Math.max(0, ...all.filter((file) => !isShot(file)).map((file) => file.n));
        const added: CaseFile[] = [];
        for (const blob of list) {
            try {
                if (shots && blob.type.startsWith("image/")) {
                    const { data, ext } = await toImage(blob);
                    image += 1;
                    added.push(await saveData({ id: newId(), n: image, date: isoDate(), ext }, data));
                    continue;
                }
                if (blob.size > MAX_FILE) {
                    window.alert(`${blob.name} jest za duży (ponad ${Math.round(MAX_FILE / 1000000)} MB).`);
                    continue;
                }
                const ext = (blob.name.includes(".") ? blob.name.split(".").pop()! : blob.type.split("/")[1] ?? "plik").toLowerCase().slice(0, 8);
                doc += 1;
                added.push(await saveData({ id: newId(), n: doc, date: isoDate(), ext, name: blob.name || `plik-${doc}.${ext}` }, await readData(blob)));
            }
            catch {
                window.alert(`Nie udało się dodać pliku ${blob.name || ""}.`);
            }
        }
        if (added.length)
            onChange((current) => ({ files: [...(current.files ?? []), ...added] }));
        setBusy(false);
    };
    const remove = (file: CaseFile) => { if (!window.confirm(`Usunąć ${fileName(item, file)}?`))
        return; void saveBlob(blobKey(file), null).catch(() => undefined); for (let index = 0; index < (file.chunks ?? 0); index += 1)
        void saveBlob(`${blobKey(file)}:${index}`, null).catch(() => undefined); onChange((current) => ({ files: (current.files ?? []).filter((one) => one.id !== file.id) })); setPreview(null); };
    const downloadOne = async (file: CaseFile) => { const data = await loadData(file); if (!data)
        return; if (isImage(file)) {
        download(data, fileName(item, file));
        return;
    } const url = dataToUrl(data); download(url, fileName(item, file)); window.setTimeout(() => URL.revokeObjectURL(url), 5000); };
    const downloadAll = async () => { for (const file of files) {
        await downloadOne(file);
        await new Promise((done) => window.setTimeout(done, 350));
    } };
    const [over, setOver] = useState(false);
    return <section className={`todo-detail-box case-files ${over ? "is-drop" : ""}`} onDragOver={(event) => { if ([...event.dataTransfer.types].includes("Files")) {
        event.preventDefault();
        setOver(true);
    } }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); void addFiles([...event.dataTransfer.files]); }} onPaste={(event) => { const list = [...event.clipboardData.items].filter((entry) => entry.kind === "file").map((entry) => entry.getAsFile()).filter((file): file is File => !!file); if (list.length) {
        event.preventDefault();
        void addFiles(list);
    } }} tabIndex={0}>
    <h4>{shots ? <FileImage size={14}/> : <FileText size={14}/>}{shots ? "Zrzuty ekranu" : "Pliki"} {files.length > 0 && <small>{files.length}</small>}
      <span className="case-files-actions"><label className="secondary-button compact-button"><Plus size={13}/>{shots ? "Dodaj zrzuty" : "Dodaj pliki"}<input type="file" accept={shots ? "image/*" : undefined} multiple hidden onChange={(event) => { void addFiles([...(event.target.files ?? [])]); event.target.value = ""; }}/></label>
        {files.length > 1 && <button type="button" className="secondary-button compact-button" onClick={() => void downloadAll()}><Download size={13}/>Pobierz wszystkie</button>}</span></h4>
    <p className="tiny-note">{busy ? "Zapisuję…" : over ? "Upuść pliki tutaj…" : (shots ? "Przeciągnij tu zrzuty albo kliknij i wklej (Ctrl+V) — numerują się po kolei: numer_case-1.png, -2.png…" : "Przeciągnij tu pliki (PDF, Excel, obrazki…) — zostają dokładnie pod swoją nazwą. PDF i obrazki można podejrzeć.")}</p>
    {files.length > 0 && <ul className="todo-detail-log">{files.map((file, index) => <li key={file.id}>{isImage(file) ? <FileImage size={14}/> : <FileText size={14}/>}<span className="case-file-name" title={fileName(item, file)}>{fileName(item, file)}<small>{pl(file.date)}</small></span>
      {(isImage(file) || file.ext === "pdf") && <button type="button" className="icon-button" onClick={() => setPreview(index)} aria-label="Podejrzyj"><Eye size={13}/></button>}<button type="button" className="icon-button" onClick={() => void downloadOne(file)} aria-label="Pobierz"><Download size={13}/></button><button type="button" className="icon-button" onClick={() => remove(file)} aria-label="Usuń"><Trash2 size={13}/></button></li>)}</ul>}
    {shown && createPortal(<div className="modal-layer case-preview" onMouseDown={() => setPreview(null)}><div onMouseDown={(event) => event.stopPropagation()}>
      <header><b>{fileName(item, shown)}</b><span>{preview! + 1} / {files.length}</span>
        <button type="button" className="icon-button" disabled={preview === 0} onClick={() => setPreview((value) => Math.max(0, (value ?? 0) - 1))} aria-label="Poprzedni"><ChevronLeft size={16}/></button>
        <button type="button" className="icon-button" disabled={preview === files.length - 1} onClick={() => setPreview((value) => Math.min(files.length - 1, (value ?? 0) + 1))} aria-label="Następny"><ChevronRight size={16}/></button>
        <button type="button" className="icon-button" onClick={() => void downloadOne(shown)} aria-label="Pobierz"><Download size={16}/></button><button type="button" className="icon-button" onClick={() => setPreview(null)} aria-label="Zamknij"><X size={16}/></button></header>
      {image && image.id === shown.id ? (isImage(shown) ? <img src={image.data} alt={fileName(item, shown)}/> : shown.ext === "pdf" ? <iframe className="case-preview-doc" src={image.data} title={fileName(item, shown)}/> : <p className="tiny-note">Podgląd jest tylko dla zrzutów i PDF — kliknij „Pobierz”.</p>) : <p className="tiny-note">Wczytuję…</p>}</div></div>, document.body)}
  </section>;
}
const dateTime = (value?: string) => (value ? `${pl(value.slice(0, 10))}${value.length > 10 ? `, ${value.slice(11, 16)}` : ""}` : "—");
function ThreadCard({ thread, open, onToggle, onChange, onTouched, onRemove }: {
    thread: CaseThread;
    open: boolean;
    onToggle: () => void;
    onChange: (change: (thread: CaseThread) => Partial<CaseThread>) => void;
    onTouched: (stamp: string) => void;
    onRemove: () => void;
}) {
    const [text, setText] = useState("");
    const [time, setTime] = useState("");
    const [from, setFrom] = useState<CaseMessage["from"]>(thread.from === "amazon" ? "amazon" : "my");
    const [author, setAuthor] = useState([...thread.messages].reverse().find((message) => message.from === "amazon" && message.author)?.author ?? "");
    const list = thread.messages.map((message, index) => ({ ...message, index })).sort((a, b) => (a.time ?? "").localeCompare(b.time ?? "") || a.index - b.index);
    const preview = list.find((message) => message.from !== "system")?.text ?? "";
    const add = (event: FormEvent) => {
        event.preventDefault();
        const value = text.trim();
        if (!value)
            return;
        onChange((current) => ({ messages: [...current.messages, { id: newId(), date: current.date, time: time || undefined, from, author: from === "amazon" ? author.trim() || undefined : undefined, text: value }] }));
        onTouched(`${thread.date}T${time || thread.time || "00:00"}`);
        setText("");
    };
    const Icon = thread.from === "amazon" ? Headphones : UserRound;
    return <article className={`case-thread-card is-${thread.from} ${open ? "is-open" : ""}`}>
    <button type="button" className="case-thread-head" onClick={onToggle}><Icon size={15}/><div><strong>{thread.from === "amazon" ? "Amazon" : "Ja"}<em>{thread.kind === "mail" ? "mail" : "czat"}</em></strong>{!open && <small>{preview.slice(0, 150) || "pusty — dodaj wiadomości"}</small>}</div>
      <span className="case-thread-date">{pl(thread.date)}{thread.time && <small>{thread.time}</small>}<small>{thread.messages.length} wiad.</small></span><ChevronDown size={15} className={open ? "is-open" : ""}/></button>
    {open && <div className="case-thread-body">
      <div className="case-chat" ref={(box) => { if (box && !box.dataset.scrolled) {
            box.scrollTop = box.scrollHeight;
            box.dataset.scrolled = "1";
        } }}>{list.map((message, index) => {
                const previous = list[index - 1];
                const same = previous && previous.from === message.from && previous.author === message.author;
                if (message.from === "system")
                    return <p key={message.id} className="case-chat-system">{message.text}<button type="button" className="icon-button" onClick={() => onChange((current) => ({ messages: current.messages.filter((one) => one.id !== message.id) }))} aria-label="Usuń"><Trash2 size={11}/></button></p>;
                return <div key={message.id} className={`case-bubble-row is-${message.from}`}>
          {!same && <small className="case-bubble-who">{message.from === "my" ? "Ja" : message.author || "Amazon"}<span>{message.time ?? ""}</span></small>}
          <div className="case-bubble"><p>{message.text}</p>{same && message.time && <em>{message.time}</em>}<button type="button" className="icon-button" onClick={() => onChange((current) => ({ messages: current.messages.filter((one) => one.id !== message.id) }))} aria-label="Usuń wiadomość"><Trash2 size={11}/></button></div>
        </div>;
            })}
        {!list.length && <p className="tiny-note">Dodaj wiadomości tego czatu / maila — od Amazona (z imieniem) i swoje.</p>}</div>
      <form className="case-compose" onSubmit={add}>
        <div className="case-compose-head"><span className="pill-row"><button type="button" className={from === "amazon" ? "selected" : ""} onClick={() => setFrom("amazon")}>Amazon</button><button type="button" className={from === "my" ? "selected" : ""} onClick={() => setFrom("my")}>Ja</button><button type="button" className={from === "system" ? "selected" : ""} onClick={() => setFrom("system")}>Komunikat</button></span>
          {from === "amazon" && <input value={author} onChange={(event) => setAuthor(event.target.value)} placeholder="Imię (np. Akshay)" aria-label="Kto z Amazona"/>}
          <input type="time" value={time} onChange={(event) => setTime(event.target.value)} aria-label="Godzina"/></div>
        <textarea rows={2} value={text} onChange={(event) => setText(event.target.value)} placeholder={from === "amazon" ? "Wklej wiadomość od Amazona…" : from === "my" ? "Wklej swoją wiadomość…" : "np. Połączono z Suman z Selling Partner Support"}/>
        <div className="case-compose-foot"><button type="button" className="mini-link danger-link" onClick={onRemove}><Trash2 size={12}/>usuń ten czat / mail</button><button className="secondary-button compact-button" type="submit"><Plus size={13}/>Dodaj wiadomość</button></div></form>
    </div>}
  </article>;
}
function CaseEditor({ item, todos, marketId, onChange, onRemove }: {
    item: AmazonCase;
    todos: LinkedTodo[];
    marketId: string;
    onChange: (patch: Partial<AmazonCase> | ((item: AmazonCase) => Partial<AmazonCase>)) => void;
    onRemove: () => void;
}) {
    const linked = todos.filter((todo) => todo.caseId === item.id);
    const threads = [...threadsOf(item)].sort((a, b) => `${b.date}T${b.time ?? ""}`.localeCompare(`${a.date}T${a.time ?? ""}`));
    const setThreads = (change: (list: CaseThread[]) => CaseThread[]) => onChange((current) => ({ threads: change(threadsOf(current)), messages: undefined }));
    const [openThread, setOpenThread] = useState<string | null>(threads[0]?.id ?? null);
    const [adding, setAdding] = useState(false);
    const addThread = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const thread: CaseThread = { id: newId(), kind: form.get("kind") === "mail" ? "mail" : "czat", from: form.get("from") === "amazon" ? "amazon" : "my", date: String(form.get("date") || isoDate()), time: String(form.get("time") || "") || undefined, messages: [] };
        setThreads((list) => [...list, thread]);
        setOpenThread(thread.id);
        setAdding(false);
    };
    return <div className="case-layout">
    <div className="case-main">
      <section className="workspace-card case-head">
        <textarea className="todo-detail-title case-title" rows={Math.max(1, Math.ceil(item.title.length / 70))} value={item.title} onChange={(event) => onChange({ title: event.target.value.replace(/\n/g, " ") })} placeholder="Temat case’a" aria-label="Temat"/>
        <div className="case-facts">
          <div><small>Status</small><span className="case-status-row">{statuses.map((status) => <button key={status.id} type="button" className={`case-status is-${status.id} ${item.status === status.id ? "is-on" : ""}`} onClick={() => onChange({ status: status.id })}>{status.label}</button>)}</span></div>
          <div><small>Ostatnia aktualizacja</small><label className="case-inline"><b>{dateTime(item.updated)}</b><input type="datetime-local" value={item.updated ?? ""} onChange={(event) => onChange({ updated: event.target.value || undefined })} aria-label="Ostatnia aktualizacja"/></label></div>
          <div><small>Numer case’a</small><input value={item.number} onChange={(event) => onChange({ number: event.target.value.replace(/^#/, "") })} placeholder="np. 12345678901"/></div>
          <div><small>Utworzony</small><input type="date" value={item.opened} onChange={(event) => onChange({ opened: event.target.value })}/></div>
        </div>
      </section>
      <section className="workspace-card case-block"><h4>Podsumowanie case’a</h4>
        <textarea className="case-summary" rows={Math.max(4, (item.summary ?? "").split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 105)), 0) + 1)} value={item.summary ?? ""} onChange={(event) => onChange({ summary: event.target.value })} placeholder="O co chodzi, co Amazon ustalił, co z tego wynika dla nas"/></section>
      <section className="workspace-card case-block"><h4>Wiadomości {threads.length > 0 && <small>{threads.length} {threads.length === 1 ? "wątek" : "wątków"}</small>}<button type="button" className="secondary-button compact-button case-add-thread" onClick={() => setAdding(!adding)}><Plus size={13}/>Nowy czat / mail</button></h4>
        {adding && <form className="case-new-thread" onSubmit={addThread}><select name="kind" defaultValue="czat"><option value="czat">Czat</option><option value="mail">Mail</option></select><select name="from" defaultValue="my"><option value="my">Ja</option><option value="amazon">Amazon</option></select><input name="date" type="date" defaultValue={isoDate()}/><input name="time" type="time"/><button className="primary-button compact-button" type="submit"><Check size={13}/>Dodaj</button></form>}
        <div className="case-threads">{threads.map((thread) => <ThreadCard key={thread.id} thread={thread} open={openThread === thread.id} onToggle={() => setOpenThread(openThread === thread.id ? null : thread.id)} onChange={(change) => { setThreads((list) => list.map((one) => (one.id === thread.id ? { ...one, ...change(one) } : one))); }} onTouched={(stamp) => onChange({ updated: stamp })} onRemove={() => { if (window.confirm("Usunąć ten czat / mail z case’a?"))
            setThreads((list) => list.filter((one) => one.id !== thread.id)); }}/>)}
          {!threads.length && <p className="tiny-note">Każdy czat albo mail z case’a dodajesz osobno („Nowy czat / mail”), a w nim wiadomości — jak w Seller Central.</p>}</div></section>
      <section className="workspace-card case-block"><h4><ListTodo size={14}/>Powiązane zadania {linked.length > 0 && <small>{linked.length}</small>}</h4>
        {linked.length ? <ul className="todo-detail-log">{linked.map((todo) => <li key={todo.id}><span className={todo.completedAt ? "is-strike" : ""}>{todo.title}</span><small>{todo.completedAt ? "zrobione" : "do zrobienia"}</small></li>)}</ul>
            : <p className="tiny-note">Zadanie łączysz z case’em w To do — w okienku zadania pole „Powiązany case”.</p>}</section>
      <section className="workspace-card case-block">
        <div className="todo-cat-pick"><span>Kategoria</span>{todoCategories.map((category) => { const Icon = category.icon; return <button key={category.id} type="button" className={item.category === category.id ? "is-on" : ""} style={{ "--cat": category.color } as React.CSSProperties} onClick={() => onChange({ category: item.category === category.id ? undefined : category.id })}><Icon size={13}/>{category.label}</button>; })}</div>
        <label>Notatka<textarea rows={2} value={item.note ?? ""} onChange={(event) => onChange({ note: event.target.value })}/></label>
        <div className="form-actions"><button type="button" className="secondary-button danger" onClick={onRemove}><Trash2 size={14}/>Usuń case</button></div></section>
    </div>
    <aside className="case-side"><CaseFiles item={item} marketId={marketId} kind="zrzuty" onChange={(change) => onChange(change)}/><CaseFiles item={item} marketId={marketId} kind="pliki" onChange={(change) => onChange(change)}/></aside>
  </div>;
}
const caseSeeds: ImportBatch<AmazonCase>[] = [];
export function CasesView({ marketId }: {
    marketId: string;
}) {
    const [cases, setCases, casesReady] = useStoredState<AmazonCase[]>(casesKey(marketId), []);
    useImports(casesKey(marketId), marketId === "amazon" ? caseSeeds : [], cases, setCases, casesReady);
    const todos: LinkedTodo[] = useFirmaTasks(marketId as TaskArea);
    const navigate = useNavigate();
    const [filter, setFilter] = useState<"" | CaseStatus>("");
    const natural = (a: AmazonCase, b: AmazonCase) => (a.order ?? Infinity) - (b.order ?? Infinity) || Number(a.status === "rozwiazany") - Number(b.status === "rozwiazany") || b.number.localeCompare(a.number);
    const shown = cases.filter((item) => !filter || item.status === filter).sort(natural);
    const [dragId, setDragId] = useState<string | null>(null);
    const [dropAt, setDropAt] = useState<{
        id: string;
        after: boolean;
    } | null>(null);
    const move = (id: string, targetId: string, after: boolean) => {
        if (id === targetId)
            return;
        const moved = cases.find((item) => item.id === id);
        if (!moved)
            return;
        const list = [...cases].sort(natural).filter((item) => item.id !== id);
        const at = list.findIndex((item) => item.id === targetId) + (after ? 1 : 0);
        const ordered = [...list.slice(0, at), moved, ...list.slice(at)].map((item) => item.id);
        setCases((current) => current.map((item) => ({ ...item, order: (ordered.indexOf(item.id) + 1) * 10 })));
    };
    const dragProps = (item: AmazonCase) => ({ draggable: true,
        onDragStart: (event: DragEvent) => { event.dataTransfer.effectAllowed = "move"; setDragId(item.id); },
        onDragEnd: () => { setDragId(null); setDropAt(null); },
        onDragOver: (event: DragEvent) => { if (!dragId || dragId === item.id)
            return; event.preventDefault(); const box = (event.currentTarget as HTMLElement).getBoundingClientRect(); setDropAt({ id: item.id, after: event.clientY > box.top + box.height / 2 }); },
        onDrop: (event: DragEvent) => { event.preventDefault(); if (dragId && dropAt)
            move(dragId, dropAt.id, dropAt.after); setDragId(null); setDropAt(null); } });
    const add = () => { const top = Math.min(10, ...cases.map((item) => item.order ?? 10)); const item: AmazonCase = { id: newId(), number: "", title: "", status: "otwarty", opened: isoDate(), order: top - 10 }; navigate(casePath(marketId, item.id), { state: { newCase: item } }); };
    return <section className="workspace-card inv">
    <div className="workspace-toolbar"><h3><LifeBuoy size={16}/>Case {marketName(marketId)}</h3><span className="inv-tools">
      <select aria-label="Status" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="">Wszystkie</option>{statuses.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}</select>
      <button className="primary-button compact-button" onClick={add}><Plus size={14}/>Nowy case</button></span></div>
    <p className="tiny-note">Sprawy otwarte we wsparciu sprzedawcy: numer, status i historia. {cases.filter((item) => item.status !== "rozwiazany").length} otwartych. Kolejność zmieniasz, przeciągając case w górę lub w dół.</p>
    <ul className="inv-list">{shown.map((item) => {
            const linked = todos.filter((todo) => todo.caseId === item.id && !todo.completedAt).length;
            return <li key={item.id} {...dragProps(item)} className={`case-row ${item.status === "rozwiazany" ? "is-done" : ""} ${dragId === item.id ? "is-dragging" : ""} ${dropAt?.id === item.id ? (dropAt.after ? "drop-after" : "drop-before") : ""}`} onClick={() => navigate(casePath(marketId, item.id))}>
        <GripVertical size={14} className="todo-grip case-grip"/>
        <span className={`case-status is-${item.status} is-on`}>{statuses.find((status) => status.id === item.status)?.label}</span>
        <div><strong>{item.title || "Bez tematu"}</strong>{item.summary && <span className="case-row-summary">{item.summary.split("\n")[0].slice(0, 140)}</span>}<small>{item.number ? `#${item.number}` : ""}{item.opened ? ` · otwarty ${pl(item.opened)}` : ""}{(item.messages?.length ?? 0) + (item.log?.length ?? 0) ? ` · ${(item.messages?.length ?? 0) + (item.log?.length ?? 0)} wiad.` : ""}{linked ? ` · ${linked} zadań` : ""}</small></div>
        <CategoryTag id={item.category}/>
        <button type="button" className={`case-files-check ${item.filesChecked ? "is-on" : ""}`} title="Zaznacz, gdy screeny są już w panelu" onClick={(event) => { event.stopPropagation(); setCases((list) => list.map((one) => (one.id === item.id ? { ...one, filesChecked: !one.filesChecked } : one))); }}>
          <span className={`inv-check ${item.filesChecked ? "is-on" : ""}`}>{item.filesChecked && <Check size={13}/>}</span>screeny w panelu</button>
      </li>;
        })}</ul>
    {!shown.length && <p className="tiny-note">{cases.length ? "Brak case’ów o tym statusie." : "Dodaj pierwszy case ze wsparcia sprzedawcy."}</p>}
  </section>;
}
export function CasePage({ marketId }: {
    marketId: string;
}) {
    const { id = "" } = useParams();
    const navigate = useNavigate();
    const [cases, setCases, casesReady] = useStoredState<AmazonCase[]>(casesKey(marketId), []);
    useImports(casesKey(marketId), marketId === "amazon" ? caseSeeds : [], cases, setCases, casesReady);
    const todos: LinkedTodo[] = useFirmaTasks(marketId as TaskArea);
    const item = cases.find((one) => one.id === id);
    const fresh = (useLocation().state as {
        newCase?: AmazonCase;
    } | null)?.newCase;
    const created = useRef(false);
    useEffect(() => {
        if (!casesReady || item || created.current || fresh?.id !== id)
            return;
        created.current = true;
        const timer = window.setTimeout(() => setCases((list) => (list.some((one) => one.id === fresh.id) ? list : [...list, fresh])), 0);
        return () => window.clearTimeout(timer);
    }, [casesReady, item, fresh, id, setCases]);
    const back = () => navigate(listPath(marketId), { state: { view: "case" } });
    const patch = (change: Partial<AmazonCase> | ((item: AmazonCase) => Partial<AmazonCase>)) => setCases((list) => list.map((one) => (one.id === id ? { ...one, ...(typeof change === "function" ? change(one) : change) } : one)));
    return <div className="page workspace-page amazon-page case-page-wrap">
    <nav className="kp-breadcrumb"><button className="mini-link" onClick={back}><ArrowLeft size={14}/>Case {marketName(marketId)}</button>{item?.number && <span className="tiny-note">#{item.number}</span>}</nav>
    {item ? <CaseEditor key={item.id} item={item} todos={todos} marketId={marketId} onChange={patch} onRemove={() => { if (window.confirm("Usunąć ten case?")) {
            setCases((list) => list.filter((one) => one.id !== id));
            back();
        } }}/>
            : <section className="workspace-card"><p className="tiny-note">{casesReady && fresh?.id !== id ? "Nie ma takiego case’a — mógł zostać usunięty." : "Wczytuję…"}</p><Link className="mini-link strong" to={listPath(marketId)} state={{ view: "case" }}>Wróć do listy case’ów</Link></section>}
  </div>;
}
