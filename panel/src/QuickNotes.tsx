import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Bell, Check, Download, FileText, Mic, Pause, Play, Square, StickyNote, Trash2, X } from "lucide-react";
import { loadBlob, newId, saveBlob, useStoredState } from "./store";
export type QuickNote = {
    id: string;
    kind: "pisemna" | "glosowa";
    title: string;
    text: string;
    createdAt: string;
    audio?: {
        key: string;
        type: string;
        seconds: number;
    };
};
export const QUICK_KEY = "szybkie:notatki";
const MAX_SECONDS = 180;
const MAX_BYTES = 950000;
export const useQuickNotes = () => useStoredState<QuickNote[]>(QUICK_KEY, []);
const firstWords = (text: string) => { const clean = text.trim().replace(/\s+/g, " "); return clean.length > 60 ? `${clean.slice(0, 57)}…` : clean; };
const stamp = (iso: string) => new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
type AddNote = (note: QuickNote) => void;
export function QuickActions() {
    const [open, setOpen] = useState<"pisemna" | "glosowa" | null>(null);
    const [, setNotes] = useQuickNotes();
    const add: AddNote = (note) => setNotes((current) => [note, ...current]);
    return <>
    <div className="qn-actions">
      <button className="qn-action" onClick={() => setOpen("pisemna")}><span><FileText size={20}/></span><div><strong>Notatka pisemna</strong><small>Zapisz myśl jednym kliknięciem</small></div></button>
      <button className="qn-action" onClick={() => setOpen("glosowa")}><span><Mic size={20}/></span><div><strong>Notatka głosowa</strong><small>Nagraj, a tekst spisze się sam</small></div></button>
      <button className="qn-action" disabled><span><Bell size={20}/></span><div><strong>Ustaw przypomnienie</strong><small>Wkrótce</small></div></button>
    </div>
    {open === "pisemna" && <WrittenNote add={add} onClose={() => setOpen(null)}/>}
    {open === "glosowa" && <VoiceNote add={add} onClose={() => setOpen(null)}/>}
  </>;
}
function Modal({ title, onClose, children }: {
    title: string;
    onClose: () => void;
    children: React.ReactNode;
}) {
    return <div className="modal-layer" onMouseDown={onClose}><div className="form-modal qn-modal" onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>{title}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    {children}
  </div></div>;
}
function WrittenNote({ add, onClose }: {
    add: AddNote;
    onClose: () => void;
}) {
    const [title, setTitle] = useState("");
    const [text, setText] = useState("");
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!text.trim() && !title.trim())
            return;
        add({ id: newId(), kind: "pisemna", title: title.trim() || firstWords(text), text: text.trim(), createdAt: new Date().toISOString() });
        onClose();
    };
    return <Modal title="Notatka pisemna" onClose={onClose}><form onSubmit={submit}>
    <label>Tytuł (opcjonalnie)<input value={title} onChange={(event) => setTitle(event.target.value)}/></label>
    <label>Treść<textarea autoFocus rows={8} value={text} onChange={(event) => setText(event.target.value)} placeholder="Co chcesz zapamiętać?"/></label>
    <div className="form-actions"><button type="button" className="secondary-button" onClick={onClose}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
  </form></Modal>;
}
type Recognition = {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    start: () => void;
    stop: () => void;
    onresult: ((event: {
        resultIndex: number;
        results: ArrayLike<{
            isFinal: boolean;
            0: {
                transcript: string;
            };
        }>;
    }) => void) | null;
    onend: (() => void) | null;
    onerror: (() => void) | null;
};
const speechApi = () => (window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
}).SpeechRecognition
    ?? (window as unknown as {
        webkitSpeechRecognition?: new () => Recognition;
    }).webkitSpeechRecognition;
const audioType = () => ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg"].find((type) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)) ?? "";
function VoiceNote({ add, onClose }: {
    add: AddNote;
    onClose: () => void;
}) {
    const [phase, setPhase] = useState<"start" | "rec" | "done">("start");
    const [seconds, setSeconds] = useState(0);
    const [heard, setHeard] = useState("");
    const [live, setLive] = useState("");
    const [title, setTitle] = useState("");
    const [audio, setAudio] = useState<Blob | null>(null);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const recorder = useRef<MediaRecorder | null>(null);
    const recognition = useRef<Recognition | null>(null);
    const listening = useRef(false);
    const stream = useRef<MediaStream | null>(null);
    const url = useMemo(() => (audio ? URL.createObjectURL(audio) : ""), [audio]);
    useEffect(() => () => { if (url)
        URL.revokeObjectURL(url); }, [url]);
    useEffect(() => () => { listening.current = false; recognition.current?.stop(); stream.current?.getTracks().forEach((track) => track.stop()); }, []);
    useEffect(() => {
        if (phase !== "rec")
            return;
        const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
        return () => window.clearInterval(timer);
    }, [phase]);
    useEffect(() => { if (phase === "rec" && seconds >= MAX_SECONDS)
        stop(); });
    const start = async () => {
        setError("");
        try {
            stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
        catch {
            setError("Brak dostępu do mikrofonu. Zezwól przeglądarce na mikrofon i spróbuj jeszcze raz.");
            return;
        }
        const type = audioType();
        const media = new MediaRecorder(stream.current, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
        const chunks: Blob[] = [];
        media.ondataavailable = (event) => { if (event.data.size)
            chunks.push(event.data); };
        media.onstop = () => { setAudio(new Blob(chunks, { type: media.mimeType || type || "audio/webm" })); stream.current?.getTracks().forEach((track) => track.stop()); };
        media.start(1000);
        recorder.current = media;
        const Speech = speechApi();
        if (Speech) {
            const speech = new Speech();
            speech.lang = "pl-PL";
            speech.continuous = true;
            speech.interimResults = true;
            speech.onresult = (event) => {
                let interim = "";
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const result = event.results[i];
                    if (result.isFinal)
                        setHeard((current) => `${current} ${result[0].transcript}`.trim());
                    else
                        interim += result[0].transcript;
                }
                setLive(interim);
            };
            speech.onend = () => { if (listening.current) {
                try {
                    speech.start();
                }
                catch { }
            } };
            speech.onerror = () => undefined;
            listening.current = true;
            try {
                speech.start();
            }
            catch {
                listening.current = false;
            }
            recognition.current = speech;
        }
        setSeconds(0);
        setPhase("rec");
    };
    function stop() {
        listening.current = false;
        recognition.current?.stop();
        if (recorder.current?.state !== "inactive")
            recorder.current?.stop();
        setLive("");
        setPhase("done");
    }
    const save = async () => {
        if (!audio)
            return;
        if (audio.size > MAX_BYTES) {
            setError("Nagranie jest za długie, żeby je zapisać. Nagraj krótszą notatkę (do ok. 3 minut).");
            return;
        }
        setSaving(true);
        try {
            const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(audio); });
            const id = newId(), key = `szybkie:audio:${id}`;
            await saveBlob(key, data);
            const text = heard.trim();
            add({ id, kind: "glosowa", title: title.trim() || (text ? firstWords(text) : `Notatka głosowa ${stamp(new Date().toISOString())}`), text, createdAt: new Date().toISOString(), audio: { key, type: audio.type, seconds } });
            onClose();
        }
        catch {
            setError("Nie udało się zapisać nagrania. Sprawdź połączenie i spróbuj jeszcze raz.");
            setSaving(false);
        }
    };
    return <Modal title="Notatka głosowa" onClose={onClose}>
    <div className="qn-recorder">
      {phase === "start" && <button className="qn-rec-button" onClick={start}><Mic size={26}/><span>Nagrywaj</span></button>}
      {phase === "rec" && <button className="qn-rec-button is-on" onClick={stop}><Square size={22}/><span>Zakończ · {clock(seconds)}</span></button>}
      {phase === "done" && url && <audio controls src={url}/>}
      {phase === "rec" && <small>Mów normalnie. Limit jednego nagrania: {clock(MAX_SECONDS)}.</small>}
      {phase === "start" && !speechApi() && <small>Ta przeglądarka nie spisuje mowy — nagranie się zapisze, a tekst możesz dopisać.</small>}
    </div>
    {phase !== "start" && <>
      <label>Tytuł (opcjonalnie)<input value={title} onChange={(event) => setTitle(event.target.value)}/></label>
      <label>Transkrypcja<textarea rows={6} value={phase === "rec" ? `${heard} ${live}`.trim() : heard} readOnly={phase === "rec"} onChange={(event) => setHeard(event.target.value)} placeholder={phase === "rec" ? "Tu pojawi się tekst…" : "Brak tekstu — możesz go dopisać."}/></label>
    </>}
    {error && <p className="qn-error">{error}</p>}
    <div className="form-actions">
      <button type="button" className="secondary-button" onClick={onClose}>Anuluj</button>
      <button type="button" className="primary-button" disabled={phase !== "done" || !audio || saving} onClick={save}><Check size={15}/>{saving ? "Zapisuję…" : "Zapisz"}</button>
    </div>
  </Modal>;
}
function Player({ note }: {
    note: QuickNote;
}) {
    const [src, setSrc] = useState("");
    const [state, setState] = useState<"idle" | "loading" | "error">("idle");
    const element = useRef<HTMLAudioElement>(null);
    const load = async () => {
        if (!note.audio)
            return;
        setState("loading");
        try {
            const data = await loadBlob(note.audio.key);
            if (!data)
                throw new Error();
            setSrc(data);
            setState("idle");
        }
        catch {
            setState("error");
        }
    };
    useEffect(() => { if (src)
        void element.current?.play(); }, [src]);
    if (!note.audio)
        return null;
    const extension = note.audio.type.includes("mp4") ? "m4a" : note.audio.type.includes("ogg") ? "ogg" : "webm";
    return <div className="qn-player">
    {src ? <audio ref={element} controls src={src}/> : <button className="secondary-button compact-button" onClick={load} disabled={state === "loading"}>{state === "loading" ? <Pause size={13}/> : <Play size={13}/>}{state === "error" ? "Nie udało się wczytać — spróbuj ponownie" : `Odtwórz · ${clock(note.audio.seconds)}`}</button>}
    {src && <a className="secondary-button compact-button" href={src} download={`${note.title.slice(0, 40) || "notatka"}.${extension}`}><Download size={13}/>Pobierz</a>}
  </div>;
}
export function QuickNotesPage() {
    const [notes, setNotes] = useQuickNotes();
    const remove = (note: QuickNote) => {
        if (!window.confirm(`Usunąć notatkę „${note.title}”?`))
            return;
        setNotes((current) => current.filter((item) => item.id !== note.id));
        if (note.audio)
            void saveBlob(note.audio.key, null).catch(() => undefined);
    };
    return <div className="page workspace-page">
    <div className="workspace-header"><div className="workspace-icon"><StickyNote size={23}/></div><div><h2>Szybkie notatki</h2><p>Notatki pisemne i głosowe zapisane z Pulpitu.</p></div></div>
    <QuickActions />
    {notes.length === 0 ? <p className="qn-empty">Brak notatek — kliknij „Notatka pisemna” albo „Notatka głosowa”.</p>
            : <ul className="qn-list">{notes.map((note) => <li key={note.id}>
        <span className="qn-kind">{note.kind === "glosowa" ? <Mic size={15}/> : <FileText size={15}/>}</span>
        <div className="qn-main">
          <strong>{note.title}</strong><small>{stamp(note.createdAt)}</small>
          {note.text && note.text !== note.title && <p>{note.text}</p>}
          <Player note={note}/>
        </div>
        <div className="qn-side">
          <button className="icon-button" onClick={() => remove(note)} aria-label="Usuń"><Trash2 size={14}/></button>
        </div>
      </li>)}</ul>}
  </div>;
}
