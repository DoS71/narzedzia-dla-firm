import { useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, ExternalLink, FileSpreadsheet, Link2, Plus, RefreshCw, Search, Trash2, TriangleAlert, X } from "lucide-react";
import { Header } from "./WorkspacePages";
import { api, DataScopeContext, loadBlob, newId, saveBlob, useStoredState } from "./store";
import { csvRows } from "./amazonReports";
type SheetFile = {
    id: string;
    name: string;
    url: string;
    sheetId: string;
    gid: string;
    pub?: boolean;
    fetchedAt?: string;
    rows?: number;
};
type Status = {
    configured: boolean;
    connected: boolean;
    needsReconnect: boolean;
    sheetsGranted?: boolean;
};
type Tab = {
    gid: string;
    title: string;
};
type Cell = {
    row: number;
    col: number;
    value: string;
};
const POLL_MS = 30000;
const dev = import.meta.env.DEV;
function parseSheetUrl(url: string): {
    sheetId: string;
    gid: string;
    pub: boolean;
} | null {
    const published = url.match(/\/spreadsheets\/d\/e\/([A-Za-z0-9_-]+)/);
    const normal = url.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/);
    const gid = url.match(/[#&?]gid=(\d+)/)?.[1] ?? "0";
    if (published)
        return { sheetId: published[1], gid, pub: true };
    if (normal)
        return { sheetId: normal[1], gid, pub: false };
    return null;
}
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const parseCache = (text: string): string[][] => { try {
    const value = JSON.parse(text);
    if (Array.isArray(value))
        return value as string[][];
}
catch { } return csvRows(text.replace(/^\uFEFF/, "")); };
export function DsFilesPage() {
    const demo = useContext(DataScopeContext) === "demo";
    const [params, setParams] = useSearchParams();
    const [files, setFiles] = useStoredState<SheetFile[]>("ds:pliki", []);
    const [status, setStatus] = useState<Status | null>(null);
    const [openId, setOpenId] = useState<string | null>(null);
    const [data, setData] = useState<{
        id: string;
        rows: string[][];
        tabs?: Tab[];
    } | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [query, setQuery] = useState("");
    const [cell, setCell] = useState<Cell | null>(null);
    const [adding, setAdding] = useState<string[] | null>(null);
    const current = files.find((file) => file.id === openId) ?? files[0];
    const google = !!status?.sheetsGranted;
    const blobKey = (file: SheetFile) => `${demo ? "demo:" : ""}ds:pliki:csv:${file.id}`;
    const saved = useRef("");
    useEffect(() => { if (dev)
        return; api<Status>("yt_status").then(setStatus).catch(() => setStatus({ configured: false, connected: false, needsReconnect: false })); }, []);
    const back = params.get("youtube");
    useEffect(() => {
        if (!back)
            return;
        const timer = window.setTimeout(() => { if (back === "blad")
            setError(params.get("powod") || "Nie udało się połączyć z Google."); setParams({}, { replace: true }); }, 0);
        return () => window.clearTimeout(timer);
    }, [back, params, setParams]);
    useEffect(() => { if (!current)
        return; let alive = true; const id = current.id; loadBlob(blobKey(current)).then((text) => { if (alive && text) {
        saved.current = text;
        setData((now) => (now?.id === id ? now : { id, rows: parseCache(text) }));
    } }).catch(() => undefined); return () => { alive = false; }; }, [current?.id]);
    const load = useCallback(async (file: SheetFile, quiet = false) => {
        if (!quiet) {
            setBusy(true);
            setError("");
        }
        try {
            let rows: string[][];
            let tabs: Tab[] | undefined;
            let fetchedAt: string;
            if (google && !file.pub) {
                const result = await api<{
                    values: string[][];
                    tabs: Tab[];
                    tab: Tab;
                    fetchedAt: string;
                }>("yt_sheet_get", "GET", undefined, { id: file.sheetId, gid: file.gid });
                rows = result.values.map((row) => row.map((value) => String(value ?? "")));
                tabs = result.tabs;
                fetchedAt = result.fetchedAt;
            }
            else {
                const result = await api<{
                    csv: string;
                    fetchedAt: string;
                }>("sheet_csv", "POST", { id: file.sheetId, gid: file.gid, pub: !!file.pub });
                if (typeof result?.csv !== "string")
                    throw new Error("Serwer panelu nie odpowiedział danymi arkusza (podgląd lokalny nie ma serwera).");
                rows = csvRows(result.csv.replace(/^\uFEFF/, ""));
                fetchedAt = result.fetchedAt;
            }
            setData((now) => ({ id: file.id, rows, tabs: tabs ?? (now?.id === file.id ? now.tabs : undefined) }));
            const text = JSON.stringify(rows);
            if (text !== saved.current && text.length < 950000) {
                saved.current = text;
                void saveBlob(blobKey(file), text).catch(() => undefined);
            }
            setFiles((list) => list.map((item) => (item.id === file.id ? { ...item, fetchedAt, rows: Math.max(0, rows.length - 1) } : item)));
            if (quiet)
                setError("");
        }
        catch (problem) {
            if (!quiet)
                setError(problem instanceof Error ? problem.message : "Nie udało się pobrać arkusza.");
        }
        if (!quiet)
            setBusy(false);
    }, [google, demo]);
    const editingRef = useRef(false);
    useEffect(() => { editingRef.current = !!cell || !!adding; }, [cell, adding]);
    useEffect(() => {
        if (!current || dev || !status)
            return;
        const tick = () => { if (document.visibilityState === "visible" && !editingRef.current)
            void load(current, true); };
        const first = window.setTimeout(() => void load(current), 0);
        const timer = window.setInterval(tick, POLL_MS);
        document.addEventListener("visibilitychange", tick);
        return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
    }, [current?.id, current?.gid, status, load]);
    const connect = async () => {
        try {
            const { url } = await api<{
                url: string;
            }>("yt_connect", "POST", { back: "/ds-pliki" });
            window.location.href = url;
        }
        catch (problem) {
            setError(problem instanceof Error ? problem.message : "Nie udało się otworzyć Google.");
        }
    };
    const add = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const url = String(form.get("url") ?? "").trim();
        const parsed = parseSheetUrl(url);
        if (!parsed) {
            setError("To nie wygląda na link do arkusza Google (docs.google.com/spreadsheets/…).");
            return;
        }
        const file: SheetFile = { id: newId(), name: String(form.get("name") ?? "").trim() || "Arkusz", url, ...parsed };
        setFiles((list) => [...list, file]);
        setOpenId(file.id);
        setData(null);
        event.currentTarget.reset();
    };
    const remove = (file: SheetFile) => { if (!window.confirm(`Usunąć „${file.name}” z listy? (arkusz w Google zostaje)`))
        return; void saveBlob(blobKey(file), null).catch(() => undefined); setFiles((list) => list.filter((item) => item.id !== file.id)); setOpenId(null); setData(null); };
    const switchTab = (file: SheetFile, tab: Tab) => { setFiles((list) => list.map((item) => (item.id === file.id ? { ...item, gid: tab.gid } : item))); setQuery(""); };
    const saveCell = async () => {
        if (!cell || !current || !data)
            return;
        const edit = cell;
        setCell(null);
        if ((data.rows[edit.row]?.[edit.col] ?? "") === edit.value)
            return;
        setData((now) => { if (!now)
            return now; const rows = now.rows.map((row) => [...row]); while (rows.length <= edit.row)
            rows.push([]); while (rows[edit.row].length <= edit.col)
            rows[edit.row].push(""); rows[edit.row][edit.col] = edit.value; return { ...now, rows }; });
        try {
            await api("yt_sheet_set", "POST", { id: current.sheetId, gid: current.gid, row: edit.row, col: edit.col, value: edit.value });
            window.setTimeout(() => void load(current, true), 1500);
        }
        catch (problem) {
            setError(problem instanceof Error ? problem.message : "Nie udało się zapisać komórki.");
            void load(current, true);
        }
    };
    const saveRow = async () => {
        if (!adding || !current)
            return;
        const values = adding;
        try {
            await api("yt_sheet_append", "POST", { id: current.sheetId, gid: current.gid, values });
            setAdding(null);
            await load(current, true);
        }
        catch (problem) {
            setError(problem instanceof Error ? problem.message : "Nie udało się dodać wiersza.");
        }
    };
    const table = useMemo(() => {
        if (!current || data?.id !== current.id)
            return null;
        const head = data.rows[0] ?? [];
        const width = Math.max(head.length, ...data.rows.map((row) => row.length), 1);
        const body = data.rows.map((row, index) => ({ row, index })).slice(1).filter(({ row }) => row.some((value) => String(value).trim()));
        return { head, width, body };
    }, [data, current]);
    const shown = table ? table.body.filter(({ row }) => !query || row.join(" ").toLowerCase().includes(query.toLowerCase())) : [];
    const editable = google && !!current && !current.pub;
    const columns = table ? Array.from({ length: table.width }, (_, index) => index) : [];
    const cellView = (row: string[], rowIndex: number, col: number, header = false) => {
        const value = row[col] ?? "";
        const Tag = header ? "th" : "td";
        if (cell && cell.row === rowIndex && cell.col === col)
            return <Tag key={col} className="is-editing"><input autoFocus value={cell.value} onChange={(event) => setCell({ ...cell, value: event.target.value })} onBlur={() => void saveCell()} onKeyDown={(event) => { if (event.key === "Enter")
                event.currentTarget.blur(); if (event.key === "Escape")
                setCell(null); }}/></Tag>;
        return <Tag key={col} className={editable ? "is-editable" : undefined} onClick={editable ? () => setCell({ row: rowIndex, col, value }) : undefined}>{value}</Tag>;
    };
    return <div className="page workspace-page ds-files">
    <Header icon={FileSpreadsheet} title="Pliki" subtitle="Arkusze Google w panelu — zmiany w arkuszu widać tu same, a edycja w panelu zapisuje się w arkuszu."/>
    {!dev && status && !google && <div className="workspace-card ds-files-connect">
      <Link2 size={18}/><div><strong>Połącz arkusze z kontem Google</strong>
        <p className="tiny-note">{status.configured ? "Wtedy panel otworzy Twoje arkusze bez udostępniania, będzie je sam odświeżał co 30 s i pozwoli je edytować. Najpierw w Google Cloud (ten sam projekt co YouTube) włącz „Google Sheets API”, potem kliknij przycisk i zaznacz wszystkie zgody." : "Najpierw dodaj klucz Google na stronie YouTube (Client ID i Client Secret) — arkusze używają tego samego połączenia."}</p></div>
      {status.configured ? <button className="primary-button" onClick={() => void connect()}><Link2 size={15}/>Połącz z Google</button> : <a className="secondary-button" href="/youtube-kanal">Strona YouTube</a>}
    </div>}
    <form className="workspace-card ds-files-add" onSubmit={add}><input name="url" required placeholder="Link do arkusza Google (docs.google.com/spreadsheets/…)"/><input name="name" placeholder="Nazwa, np. Plan treści"/><button className="primary-button" type="submit"><Plus size={15}/>Dodaj arkusz</button></form>
    <p className="tiny-note ds-files-hint">{google ? "Połączono z Google: wklej link do dowolnego swojego arkusza. Kliknij komórkę, żeby ją zmienić — zapis idzie od razu do arkusza." : "Bez połączenia z Google arkusz musi być udostępniony: „Udostępnij” → „Każda osoba mająca link” (przeglądający). Wtedy panel tylko czyta."}</p>
    {error && <p className="ds-files-error"><TriangleAlert size={14}/>{error}<button type="button" className="icon-button" onClick={() => setError("")} aria-label="Zamknij"><X size={13}/></button></p>}
    <div className="ds-files-layout">
      <aside className="workspace-card ds-files-list">{files.length ? files.map((file) => <button key={file.id} type="button" className={file.id === current?.id ? "is-on" : ""} onClick={() => { setOpenId(file.id); setQuery(""); setCell(null); setAdding(null); }}>
        <FileSpreadsheet size={16}/><span><strong>{file.name}</strong><small>{file.rows !== undefined ? `${file.rows} wierszy · ` : ""}{when(file.fetchedAt)}</small></span></button>) : <p className="tiny-note">Brak arkuszy — dodaj pierwszy link.</p>}</aside>
      {current && <section className="workspace-card ds-files-view">
        <div className="workspace-toolbar"><h3>{current.name}</h3><span className="ds-files-tools">
          <label className="books-search"><Search size={13}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj w arkuszu…"/></label>
          {editable && table && <button className="secondary-button compact-button" onClick={() => setAdding(columns.map(() => ""))}><Plus size={13}/>Wiersz</button>}
          <button className="secondary-button compact-button" disabled={busy} onClick={() => void load(current)}><RefreshCw size={13} className={busy ? "spin" : ""}/>Odśwież</button>
          <a className="secondary-button compact-button" href={current.url} target="_blank" rel="noreferrer"><ExternalLink size={13}/>Google</a>
          <button className="icon-button" onClick={() => remove(current)} aria-label="Usuń z listy"><Trash2 size={14}/></button></span></div>
        {data?.id === current.id && (data.tabs?.length ?? 0) > 1 && <div className="ds-files-tabs">{data.tabs!.map((tab) => <button key={tab.gid} type="button" className={tab.gid === current.gid ? "is-on" : ""} onClick={() => switchTab(current, tab)}>{tab.title}</button>)}</div>}
        <p className="tiny-note ds-files-meta">{google && !current.pub ? "Na żywo z Google · " : ""}Ostatni odczyt: {when(current.fetchedAt)}{table ? ` · ${shown.length} z ${table.body.length} wierszy` : ""}</p>
        {adding && <div className="ds-files-newrow">{columns.map((col) => <label key={col}><span>{table?.head[col] || `Kolumna ${col + 1}`}</span><input autoFocus={col === 0} value={adding[col] ?? ""} onChange={(event) => setAdding(adding.map((value, index) => (index === col ? event.target.value : value)))}/></label>)}
          <span className="ds-files-newrow-actions"><button type="button" className="secondary-button compact-button" onClick={() => setAdding(null)}>Anuluj</button><button type="button" className="primary-button compact-button" onClick={() => void saveRow()}><Check size={13}/>Dodaj do arkusza</button></span></div>}
        {table ? <div className="ds-files-table"><table><thead><tr>{columns.map((col) => cellView(table.head, 0, col, true))}</tr></thead>
          <tbody>{shown.slice(0, 500).map(({ row, index }) => <tr key={index}>{columns.map((col) => cellView(row, index, col))}</tr>)}</tbody></table>
          {shown.length > 500 && <p className="tiny-note">Pokazuję pierwsze 500 wierszy — zawęź wyszukiwaniem.</p>}</div>
                : <p className="tiny-note">{busy ? "Pobieram arkusz…" : "Brak danych — kliknij „Odśwież”."}</p>}
      </section>}
    </div>
  </div>;
}
