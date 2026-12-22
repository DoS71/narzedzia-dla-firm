import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Details, DetailsContent, DetailsSummary } from "@tiptap/extension-details";
import Image from "@tiptap/extension-image";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { AlignCenter, AlignLeft, AlignRight, Bike, Bold, BookOpen, Brain, Briefcase, CalendarDays, Camera, Car, ChevronRight, Church, Code, CodeSquare, Coffee, Dumbbell, Eraser, FileText, Film, Flag, Folder, Gift, Globe, GraduationCap, Heading1, Heading2, Heading3, Heart, Highlighter, House, ImagePlus, Italic, Key, Leaf, Lightbulb, Link2, List, ListChecks, ListOrdered, Map as MapIcon, Megaphone, MessageSquare, Mic, Minus, Music, NotebookPen, Package, PanelTop, Pilcrow, PiggyBank, Pizza, Plane, Quote, Redo2, Rocket, Search, ShoppingCart, Smile, Sparkles, Star, Stethoscope, Store, Strikethrough, Table, Target, Trash2, Underline, Undo2, Users, Video, Wallet, Wrench, Zap, } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { DataScopeContext, loadBlob, newId, saveBlob, useStoredState } from "./store";
import "./notes.css";
import { useQuickNotes } from "./QuickNotes";
type NoteMeta = {
    id: string;
    title: string;
    updatedAt: string;
    createdAt: string;
    folderId?: string;
    parentId?: string;
    icon?: string;
    iconColor?: string;
    order?: number;
    toolbar?: boolean;
};
type NoteFolder = {
    id: string;
    name: string;
    parentId?: string;
    color?: string;
};
const MAX_CHARS = 950000;
const colors = ["#e5e7eb", "#f87171", "#fb923c", "#facc15", "#4ade80", "#38bdf8", "#a78bfa", "#f472b6"];
const when = (iso: string) => new Date(iso).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
function shrinkImage(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
            const img = new window.Image();
            img.onerror = reject;
            img.onload = () => {
                const scale = Math.min(1, 1400 / img.width);
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const context = canvas.getContext("2d");
                if (!context) {
                    reject(new Error("canvas"));
                    return;
                }
                context.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/jpeg", 0.8));
            };
            img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
    });
}
type SlashItem = {
    label: string;
    hint: string;
    keys: string;
    icon: typeof Bold;
    run: (editor: Editor, onImage: () => void) => void;
};
const slashItems: SlashItem[] = [
    { label: "Tekst", hint: "Zwykły akapit", keys: "tekst akapit paragraf", icon: Pilcrow, run: (e) => e.chain().focus().setParagraph().run() },
    { label: "Nagłówek 1", hint: "Duży nagłówek", keys: "naglowek h1 tytul heading", icon: Heading1, run: (e) => e.chain().focus().setHeading({ level: 1 }).run() },
    { label: "Nagłówek 2", hint: "Średni nagłówek", keys: "naglowek h2 heading", icon: Heading2, run: (e) => e.chain().focus().setHeading({ level: 2 }).run() },
    { label: "Nagłówek 3", hint: "Mały nagłówek", keys: "naglowek h3 heading", icon: Heading3, run: (e) => e.chain().focus().setHeading({ level: 3 }).run() },
    { label: "Lista z checkboxami", hint: "Zadania do odhaczenia", keys: "checkbox zadania todo lista task", icon: ListChecks, run: (e) => e.chain().focus().toggleTaskList().run() },
    { label: "Lista punktowana", hint: "Kropki", keys: "lista punkty bullet", icon: List, run: (e) => e.chain().focus().toggleBulletList().run() },
    { label: "Lista numerowana", hint: "1, 2, 3", keys: "lista numerowana numery ordered", icon: ListOrdered, run: (e) => e.chain().focus().toggleOrderedList().run() },
    { label: "Lista rozwijana", hint: "Toggle — chowa treść", keys: "toggle rozwijana zwijana details", icon: ChevronRight, run: (e) => e.chain().focus().setDetails().run() },
    { label: "Cytat", hint: "Wyróżniony fragment", keys: "cytat quote", icon: Quote, run: (e) => e.chain().focus().toggleBlockquote().run() },
    { label: "Blok kodu", hint: "Kod albo polecenie", keys: "kod code blok", icon: CodeSquare, run: (e) => e.chain().focus().toggleCodeBlock().run() },
    { label: "Tabela", hint: "3 × 3 z nagłówkiem", keys: "tabela table", icon: Table, run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
    { label: "Zdjęcie", hint: "Wstaw z dysku", keys: "zdjecie obraz image foto", icon: ImagePlus, run: (_e, onImage) => onImage() },
    { label: "Linia", hint: "Oddzielenie sekcji", keys: "linia separator hr", icon: Minus, run: (e) => e.chain().focus().setHorizontalRule().run() },
];
const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");
type Slash = {
    from: number;
    query: string;
    index: number;
};
const filterSlash = (query: string) => slashItems.filter((item) => !query || plain(`${item.label} ${item.keys}`).includes(plain(query)));
function Btn({ on, title, onClick, children, disabled }: {
    on?: boolean;
    title: string;
    onClick: () => void;
    children: React.ReactNode;
    disabled?: boolean;
}) {
    return <button type="button" className={`nt-btn ${on ? "is-on" : ""}`} title={title} aria-label={title} disabled={disabled} onMouseDown={(event) => event.preventDefault()} onClick={onClick}>{children}</button>;
}
function Toolbar({ editor, onImage }: {
    editor: Editor;
    onImage?: () => void;
}) {
    const state = useEditorState({ editor, selector: ({ editor: e }) => ({
            h1: e.isActive("heading", { level: 1 }), h2: e.isActive("heading", { level: 2 }), h3: e.isActive("heading", { level: 3 }), p: e.isActive("paragraph"),
            bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"), code: e.isActive("code"), mark: e.isActive("highlight"),
            bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"), task: e.isActive("taskList"), details: e.isActive("details"), quote: e.isActive("blockquote"), codeBlock: e.isActive("codeBlock"),
            left: e.isActive({ textAlign: "left" }), center: e.isActive({ textAlign: "center" }), right: e.isActive({ textAlign: "right" }), link: e.isActive("link"),
            undo: e.can().undo(), redo: e.can().redo(),
        }) });
    const chain = () => editor.chain().focus();
    const link = () => {
        const previous = editor.getAttributes("link").href as string | undefined;
        const url = window.prompt("Adres linku (puste = usuń link):", previous ?? "https://");
        if (url === null)
            return;
        if (!url.trim())
            chain().extendMarkRange("link").unsetLink().run();
        else
            chain().extendMarkRange("link").setLink({ href: url.trim() }).run();
    };
    return <div className="nt-toolbar">
    <Btn title="Cofnij (Ctrl+Z)" onClick={() => chain().undo().run()} disabled={!state.undo}><Undo2 size={15}/></Btn>
    <Btn title="Ponów (Ctrl+Y)" onClick={() => chain().redo().run()} disabled={!state.redo}><Redo2 size={15}/></Btn>
    <i />
    <Btn title="Tekst" on={state.p && !state.task} onClick={() => chain().setParagraph().run()}><Pilcrow size={15}/></Btn>
    <Btn title="Nagłówek 1 (# )" on={state.h1} onClick={() => chain().toggleHeading({ level: 1 }).run()}><Heading1 size={16}/></Btn>
    <Btn title="Nagłówek 2 (## )" on={state.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}><Heading2 size={16}/></Btn>
    <Btn title="Nagłówek 3 (### )" on={state.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}><Heading3 size={16}/></Btn>
    <i />
    <Btn title="Pogrubienie (Ctrl+B)" on={state.bold} onClick={() => chain().toggleBold().run()}><Bold size={15}/></Btn>
    <Btn title="Kursywa (Ctrl+I)" on={state.italic} onClick={() => chain().toggleItalic().run()}><Italic size={15}/></Btn>
    <Btn title="Podkreślenie (Ctrl+U)" on={state.underline} onClick={() => chain().toggleUnderline().run()}><Underline size={15}/></Btn>
    <Btn title="Przekreślenie" on={state.strike} onClick={() => chain().toggleStrike().run()}><Strikethrough size={15}/></Btn>
    <Btn title="Kod w tekście" on={state.code} onClick={() => chain().toggleCode().run()}><Code size={15}/></Btn>
    <Btn title="Zakreślacz" on={state.mark} onClick={() => chain().toggleHighlight().run()}><Highlighter size={15}/></Btn>
    <span className="nt-colors" title="Kolor tekstu">{colors.map((color) => <button key={color} type="button" style={{ background: color }} onMouseDown={(event) => event.preventDefault()} onClick={() => (color === colors[0] ? chain().unsetColor().run() : chain().setColor(color).run())} aria-label={`Kolor ${color}`}/>)}</span>
    <Btn title="Link" on={state.link} onClick={link}><Link2 size={15}/></Btn>
    <i />
    <Btn title="Lista punktowana (- )" on={state.bullet} onClick={() => chain().toggleBulletList().run()}><List size={15}/></Btn>
    <Btn title="Lista numerowana (1. )" on={state.ordered} onClick={() => chain().toggleOrderedList().run()}><ListOrdered size={15}/></Btn>
    <Btn title="Lista z checkboxami ([] )" on={state.task} onClick={() => chain().toggleTaskList().run()}><ListChecks size={15}/></Btn>
    <Btn title="Lista rozwijana (toggle)" on={state.details} onClick={() => (state.details ? chain().unsetDetails().run() : chain().setDetails().run())}><ChevronRight size={15}/></Btn>
    <Btn title="Cytat (> )" on={state.quote} onClick={() => chain().toggleBlockquote().run()}><Quote size={15}/></Btn>
    <Btn title="Blok kodu (``` )" on={state.codeBlock} onClick={() => chain().toggleCodeBlock().run()}><CodeSquare size={15}/></Btn>
    <Btn title="Linia oddzielająca (--- )" onClick={() => chain().setHorizontalRule().run()}><Minus size={15}/></Btn>
    <Btn title="Tabela 3×3" onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table size={15}/></Btn>
    {onImage && <Btn title="Zdjęcie" onClick={onImage}><ImagePlus size={15}/></Btn>}
    <i />
    <Btn title="Do lewej" on={state.left} onClick={() => chain().setTextAlign("left").run()}><AlignLeft size={15}/></Btn>
    <Btn title="Do środka" on={state.center} onClick={() => chain().setTextAlign("center").run()}><AlignCenter size={15}/></Btn>
    <Btn title="Do prawej" on={state.right} onClick={() => chain().setTextAlign("right").run()}><AlignRight size={15}/></Btn>
    <Btn title="Wyczyść formatowanie" onClick={() => chain().unsetAllMarks().clearNodes().run()}><Eraser size={15}/></Btn>
  </div>;
}
export function RichNoteEditor({ storageKey, onTouched, fallbackHtml, pasteOnly }: {
    storageKey: string;
    onTouched?: (html: string) => void;
    fallbackHtml?: string;
    pasteOnly?: boolean;
}) {
    return <NoteEditor storageKey={storageKey} onTouched={(html) => onTouched?.(html)} fallbackHtml={fallbackHtml} pasteOnly={pasteOnly}/>;
}
function NoteEditor({ note, storageKey, onTitle, onTouched, fallbackHtml, pasteOnly, top, extra, toolbar = true, slashExtra }: {
    note?: NoteMeta;
    storageKey: string;
    onTitle?: (title: string) => void;
    onTouched: (html: string) => void;
    fallbackHtml?: string;
    pasteOnly?: boolean;
    top?: React.ReactNode;
    extra?: React.ReactNode;
    toolbar?: boolean;
    slashExtra?: SlashItem[];
}) {
    const extraSlash = useRef(slashExtra);
    useEffect(() => { extraSlash.current = slashExtra; });
    const pickSlash = (extraList: SlashItem[] | undefined, query: string) => [...(extraList ?? []).filter((item) => !query || plain(`${item.label} ${item.keys}`).includes(plain(query))), ...filterSlash(query).filter((item) => !pasteOnly || item.label !== "Zdjęcie")];
    const slashItems = (query: string) => pickSlash(extraSlash.current, query);
    const [status, setStatus] = useState<"wczytuję" | "zapisano" | "zapisuję" | "za duża" | "błąd">("wczytuję");
    const fallback = useRef(fallbackHtml);
    const timer = useRef<number | undefined>(undefined);
    const pending = useRef<string | null>(null);
    const file = useRef<HTMLInputElement>(null);
    const ready = useRef(false);
    const [slash, setSlash] = useState<Slash | null>(null);
    const slashRef = useRef<Slash | null>(null);
    const editorRef = useRef<Editor | null>(null);
    const matches = slash ? pickSlash(slashExtra, slash.query) : [];
    const updateSlash = (next: Slash | null) => { slashRef.current = next; setSlash(next); };
    const detectSlash = (e: Editor) => {
        const { selection } = e.state;
        if (!selection.empty) {
            if (slashRef.current)
                updateSlash(null);
            return;
        }
        const { $from } = selection;
        const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
        const match = before.match(/(^|\s)\/([\p{L}\d]*)$/u);
        if (!match || $from.parent.type.name === "codeBlock") {
            if (slashRef.current)
                updateSlash(null);
            return;
        }
        const from = $from.pos - match[2].length - 1;
        const previous = slashRef.current;
        updateSlash({ from, query: match[2], index: previous && previous.from === from && previous.query === match[2] ? previous.index : 0 });
    };
    const runSlash = (item: SlashItem, e: Editor, current: Slash) => {
        e.chain().focus().deleteRange({ from: current.from, to: e.state.selection.from }).run();
        setSlash(null);
        item.run(e, () => document.getElementById(`nt-file-${storageKey}`)?.click());
    };
    const save = (html: string) => {
        window.clearTimeout(timer.current);
        setStatus("zapisuję");
        pending.current = html;
        timer.current = window.setTimeout(() => {
            pending.current = null;
            if (html.length > MAX_CHARS) {
                setStatus("za duża");
                return;
            }
            saveBlob(storageKey, html).then(() => { setStatus("zapisano"); onTouched(html); }).catch(() => setStatus("błąd"));
        }, 700);
    };
    const editor = useEditor({
        extensions: [
            StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
            TaskList, TaskItem.configure({ nested: true }),
            Details.configure({ persist: true }), DetailsSummary, DetailsContent,
            Image.configure({ allowBase64: true }), Highlight, TextStyle, Color, TableKit.configure({ table: { resizable: false } }),
            TextAlign.configure({ types: ["heading", "paragraph"] }),
            Placeholder.configure({ placeholder: ({ node }) => (node.type.name === "heading" ? "Nagłówek" : node.type.name === "detailsSummary" ? "Tytuł listy rozwijanej" : "Pisz albo użyj paska u góry… (# nagłówek, - lista, [] checkbox, > cytat)") }),
        ],
        content: "",
        onUpdate: ({ editor: e }) => { detectSlash(e); if (ready.current)
            save(e.getHTML()); },
        onSelectionUpdate: ({ editor: e }) => detectSlash(e),
        onBlur: () => window.setTimeout(() => updateSlash(null), 150),
        editorProps: {
            attributes: { spellcheck: "false" },
            handlePaste: (_view, event) => {
                const images = [...(event.clipboardData?.items ?? [])].filter((item) => item.type.startsWith("image/")).map((item) => item.getAsFile()).filter((file): file is File => !!file);
                if (!images.length)
                    return false;
                event.preventDefault();
                images.forEach((picked) => { void shrinkImage(picked).then((src) => editorRef.current?.chain().focus().setImage({ src, alt: "zrzut ekranu" }).run()).catch(() => window.alert("Nie udało się wkleić zdjęcia.")); });
                return true;
            },
            handleKeyDown: (view, event) => {
                const current = slashRef.current;
                const list = current ? slashItems(current.query) : [];
                if (!current || !list.length)
                    return false;
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    const step = event.key === "ArrowDown" ? 1 : -1;
                    updateSlash({ ...current, index: (current.index + step + list.length) % list.length });
                    return true;
                }
                if (event.key === "Enter" || event.key === "Tab") {
                    event.preventDefault();
                    const target = list[current.index];
                    if (target && editorRef.current)
                        runSlash(target, editorRef.current, current);
                    return true;
                }
                if (event.key === "Escape") {
                    updateSlash(null);
                    return true;
                }
                return Boolean(view) && false;
            },
        },
    }, [storageKey]);
    useEffect(() => { editorRef.current = editor; }, [editor]);
    useEffect(() => { slashRef.current = slash; }, [slash]);
    useEffect(() => { document.querySelector(".nt-slash .is-on")?.scrollIntoView({ block: "nearest" }); }, [slash?.index]);
    useEffect(() => {
        if (!editor)
            return;
        ready.current = false;
        let alive = true;
        loadBlob(storageKey).then((html) => { if (!alive)
            return; editor.commands.setContent(html ?? fallback.current ?? "", { emitUpdate: false }); ready.current = true; setStatus("zapisano"); })
            .catch(() => { if (alive) {
            ready.current = true;
            setStatus("błąd");
        } });
        return () => {
            alive = false;
            window.clearTimeout(timer.current);
            if (pending.current !== null && pending.current.length <= MAX_CHARS)
                void saveBlob(storageKey, pending.current).catch(() => undefined);
            pending.current = null;
        };
    }, [editor, storageKey]);
    const addImage = async (picked?: File) => {
        if (!picked || !editor)
            return;
        try {
            const src = await shrinkImage(picked);
            editor.chain().focus().setImage({ src, alt: picked.name }).run();
        }
        catch {
            window.alert("Nie udało się wczytać zdjęcia.");
        }
    };
    return <div className="nt-editor">
    {top}
    {note && <input className="nt-title" spellCheck={false} value={note.title} onChange={(event) => onTitle?.(event.target.value)} placeholder="Bez tytułu"/>}
    <div className="nt-meta">{note ? <span>Utworzono {when(note.createdAt)}</span> : <span>Notatki zapisują się same</span>}<span className={`nt-status is-${status.replace(" ", "-")}`}>{status === "za duża" ? "Notatka jest za duża — usuń albo zmniejsz zdjęcia" : status === "błąd" ? "Nie zapisano — sprawdź połączenie" : status}</span></div>
    {extra}
    {editor && toolbar && <Toolbar editor={editor} onImage={pasteOnly ? undefined : () => file.current?.click()}/>}
    <input ref={file} id={`nt-file-${storageKey}`} type="file" accept="image/*" hidden onChange={(event) => { void addImage(event.target.files?.[0]); event.target.value = ""; }}/>
    <EditorContent editor={editor} className="nt-content"/>
    {slash && editor && matches.length > 0 && (() => {
            const at = editor.view.coordsAtPos(slash.from);
            return <div className="nt-slash" style={{ left: at.left, top: at.bottom + 6 }} onMouseDown={(event) => event.preventDefault()}>
      <small>Wstaw blok</small>
      {matches.map((item, index) => { const Icon = item.icon; return <button key={item.label} type="button" className={index === slash.index ? "is-on" : ""} onMouseEnter={() => setSlash({ ...slash, index })} onClick={() => runSlash(item, editor, slash)}><span><Icon size={16}/></span><div><strong>{item.label}</strong><em>{item.hint}</em></div></button>; })}
    </div>;
        })()}
  </div>;
}
const ROOT = "centrum-notatek";
const pageIcons: Record<string, typeof Bold> = {
    FileText, NotebookPen, Folder, Star, Heart, Lightbulb, Target, Briefcase, BookOpen, CalendarDays, Camera, Car, Code, Coffee, Wallet, Flag, Gift, Globe,
    GraduationCap, House, Key, Leaf, MapIcon, Music, Package, Pizza, Plane, Rocket, ShoppingCart, Sparkles, Users, Video, Wrench, Zap, Brain, Mic, Film, Dumbbell,
    Bike, Church, Store, Megaphone, ListChecks, MessageSquare, PiggyBank, Stethoscope,
};
const pageColors = ["#e5e7eb", "#a78bfa", "#60a5fa", "#22d3ee", "#34d399", "#a3e635", "#facc15", "#fb923c", "#f87171", "#f472b6", "#94a3b8"];
function PageIcon({ page, size = 16 }: {
    page: NoteMeta;
    size?: number;
}) {
    const Icon = (page.icon && pageIcons[page.icon]) || FileText;
    const color = page.icon ? page.iconColor ?? pageColors[0] : undefined;
    return <Icon size={size} className={page.icon ? "np-icon is-set" : "np-icon"} style={color ? { color } : undefined}/>;
}
function IconPicker({ page, onPick }: {
    page: NoteMeta;
    onPick: (icon?: string, color?: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const color = page.iconColor ?? pageColors[0];
    return <div className="np-picker" onMouseLeave={() => setOpen(false)}>
    <button type="button" className={`np-picker-button ${page.icon ? "" : "is-empty"}`} onClick={() => setOpen(!open)} title="Ikonka strony">{page.icon ? <PageIcon page={page} size={40}/> : <><Smile size={15}/>Dodaj ikonkę</>}</button>
    {open && <div className="np-picker-pop">
      <div className="np-picker-colors">{pageColors.map((item) => <button key={item} type="button" className={item === color ? "is-on" : ""} style={{ background: item }} onClick={() => onPick(page.icon ?? "FileText", item)} title="Kolor"/>)}</div>
      <div className="np-picker-grid">{Object.entries(pageIcons).map(([name, Icon]) => <button key={name} type="button" className={page.icon === name ? "is-on" : ""} onClick={() => { onPick(name, color); setOpen(false); }} title={name}><Icon size={18} style={{ color }}/></button>)}</div>
      {page.icon && <button type="button" className="mini-link" onClick={() => { onPick(undefined, undefined); setOpen(false); }}>usuń ikonkę</button>}
    </div>}
  </div>;
}
export function NotesPage() {
    const scope = useContext(DataScopeContext);
    const [notes, setNotes, notesReady] = useStoredState<NoteMeta[]>("notatki:lista", []);
    const [quickNotes, setQuickNotes, quickReady] = useQuickNotes();
    const [quickMerged, setQuickMerged, quickMergedReady] = useStoredState<boolean>("notatki:szybkie-tematy-osmiornicy-2026-10-18", false);
    const mergingQuick = useRef(false);
    useEffect(() => {
        if (scope === "demo" || mergingQuick.current || !quickMergedReady || quickMerged || !quickReady || !notesReady)
            return;
        const source = quickNotes.filter((note) => note.id.startsWith("osmiornica-") || note.title.startsWith("Tematy z ośmiornicy"));
        if (!source.length) {
            setQuickMerged(true);
            return;
        }
        mergingQuick.current = true;
        const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const html = `<p>Tematy ośmiornicy z 11.10.2026, przeniesione z szybkich notatek. Przy każdym temacie: problem obszaru i [format, priorytet, status].</p>` + source.map((note) => `<h2>${esc(note.title.replace(/^Tematy z ośmiornicy — /, ""))}</h2><ul>${note.text.split("\n").map((line) => line.replace(/^•\s*/, "").trim()).filter(Boolean).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`).join("");
        const id = newId();
        const now = new Date().toISOString();
        saveBlob(`notatki:doc:${id}`, html).then(() => {
            setNotes((list) => [{ id, title: "Tematy z ośmiornicy (z szybkich notatek, 11.10)", createdAt: now, updatedAt: now }, ...list]);
            const ids = new Set(source.map((note) => note.id));
            setQuickNotes((list) => list.filter((note) => !ids.has(note.id)));
            setQuickMerged(true);
        }).catch(() => { mergingQuick.current = false; });
    }, [scope, quickMergedReady, quickMerged, quickReady, notesReady, quickNotes, setNotes, setQuickNotes, setQuickMerged]);
    const [folders, , foldersReady] = useStoredState<NoteFolder[]>("notatki:foldery", []);
    const [paged, setPaged, pagedReady] = useStoredState<boolean>("notatki:strony-2026-10-26", false);
    useEffect(() => {
        if (!notesReady || !foldersReady || !pagedReady || paged)
            return;
        const now = new Date().toISOString();
        const ids = new Set(notes.map((note) => note.id));
        const fromFolders: NoteMeta[] = folders.filter((folder) => !ids.has(folder.id)).map((folder) => ({ id: folder.id, title: folder.name, parentId: folder.parentId ?? ROOT, icon: "Folder", iconColor: folder.color ?? pageColors[1], createdAt: now, updatedAt: now }));
        const root: NoteMeta[] = ids.has(ROOT) ? [] : [{ id: ROOT, title: "Centrum notatek", icon: "NotebookPen", iconColor: pageColors[1], createdAt: now, updatedAt: now }];
        setNotes((list) => [...root, ...fromFolders, ...list.map((note) => (note.id === ROOT || note.parentId ? note : { ...note, parentId: note.folderId ?? ROOT }))]);
        setPaged(true);
    }, [notesReady, foldersReady, pagedReady, paged, notes, folders, setNotes, setPaged]);
    const [params, setParams] = useSearchParams();
    const [query, setQuery] = useState("");
    const [dragging, setDragging] = useState<string | null>(null);
    const [dropOn, setDropOn] = useState<string | null>(null);
    const [dropAt, setDropAt] = useState<"before" | "inside" | "after">("inside");
    const prefix = scope === "demo" ? "demo:" : "";
    const byId = useMemo(() => new Map(notes.map((note) => [note.id, note])), [notes]);
    const parentOf = (note: NoteMeta): string | undefined => (note.id === ROOT ? undefined : note.parentId && byId.has(note.parentId) && note.parentId !== note.id ? note.parentId : ROOT);
    const childrenOf = (id: string) => notes.filter((note) => note.id !== ROOT && parentOf(note) === id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt));
    const path = (id: string): NoteMeta[] => { const out: NoteMeta[] = []; let page = byId.get(id); while (page && out.length < 30) {
        out.unshift(page);
        const up = parentOf(page);
        page = up ? byId.get(up) : undefined;
    } return out; };
    const inside = (id: string, ancestor: string) => path(id).some((page) => page.id === ancestor);
    const rootPage: NoteMeta = byId.get(ROOT) ?? { id: ROOT, title: "Centrum notatek", icon: "NotebookPen", iconColor: pageColors[1], createdAt: "", updatedAt: "" };
    const current = byId.get(params.get("strona") ?? "") ?? rootPage;
    const go = (id: string) => { setParams(id === ROOT ? {} : { strona: id }); setQuery(""); window.scrollTo({ top: 0 }); };
    const touch = (id: string, patch: Partial<NoteMeta> = {}) => setNotes((list) => (list.some((note) => note.id === id) ? list.map((note) => note.id === id ? { ...note, ...patch, updatedAt: new Date().toISOString() } : note) : [{ ...rootPage, ...patch, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...list]));
    const add = (parentId: string) => { const now = new Date().toISOString(); const note: NoteMeta = { id: newId(), title: "", createdAt: now, updatedAt: now, parentId, order: Math.max(0, ...childrenOf(parentId).map((page) => page.order ?? 0)) + 10 }; setNotes((list) => [...list, note]); go(note.id); };
    const move = (id: string, parentId: string) => { if (id === ROOT || id === parentId || inside(parentId, id))
        return; setNotes((list) => list.map((note) => note.id === id ? { ...note, parentId, order: Date.now() } : note)); };
    const place = (id: string, targetId: string, where: "before" | "after") => {
        const target = byId.get(targetId);
        if (!target || id === targetId || id === ROOT)
            return;
        const parentId = parentOf(target) ?? ROOT;
        if (inside(parentId, id))
            return;
        const siblings = childrenOf(parentId).filter((page) => page.id !== id);
        const at = siblings.findIndex((page) => page.id === targetId) + (where === "after" ? 1 : 0);
        const ordered = [...siblings.slice(0, at).map((page) => page.id), id, ...siblings.slice(at).map((page) => page.id)];
        setNotes((list) => list.map((note) => { const index = ordered.indexOf(note.id); return index < 0 ? note : { ...note, order: (index + 1) * 10, ...(note.id === id ? { parentId } : {}) }; }));
    };
    const rowDrop = (target: string) => ({
        onDragOver: (event: React.DragEvent) => {
            if (!dragging || dragging === target)
                return;
            const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
            const y = (event.clientY - box.top) / box.height;
            const where = y < 0.3 ? "before" : y > 0.7 ? "after" : "inside";
            if (where === "inside" && inside(target, dragging))
                return;
            event.preventDefault();
            event.stopPropagation();
            setDropOn(target);
            setDropAt(where);
        },
        onDragLeave: () => setDropOn((value) => (value === target ? null : value)),
        onDrop: (event: React.DragEvent) => { event.preventDefault(); event.stopPropagation(); if (dragging) {
            if (dropAt === "inside")
                move(dragging, target);
            else
                place(dragging, target, dropAt);
        } setDragging(null); setDropOn(null); },
    });
    const remove = (page: NoteMeta) => {
        if (page.id === ROOT || !window.confirm(`Usunąć stronę „${page.title || "Bez tytułu"}”? Jej podstrony przejdą piętro wyżej.`))
            return;
        const up = parentOf(page) ?? ROOT;
        void saveBlob(`${prefix}notatki:doc:${page.id}`, null).catch(() => undefined);
        setNotes((list) => list.filter((item) => item.id !== page.id).map((item) => item.parentId === page.id ? { ...item, parentId: up } : item));
        if (current.id === page.id)
            go(up);
    };
    const dropProps = (target: string) => ({
        onDragOver: (event: React.DragEvent) => { if (!dragging || dragging === target || inside(target, dragging))
            return; event.preventDefault(); event.stopPropagation(); setDropOn(target); },
        onDragLeave: () => setDropOn((value) => (value === target ? null : value)),
        onDrop: (event: React.DragEvent) => { event.preventDefault(); event.stopPropagation(); if (dragging)
            move(dragging, target); setDragging(null); setDropOn(null); },
    });
    const options = (parentId: string, depth: number): React.ReactNode[] => childrenOf(parentId).filter((page) => page.id !== current.id).flatMap((page) => [<option key={page.id} value={page.id}>{"  ".repeat(depth)}{page.title || "Bez tytułu"}</option>, ...options(page.id, depth + 1)]);
    const count = (id: string): number => childrenOf(id).reduce((sum, child) => sum + 1 + count(child.id), 0);
    const found = query ? notes.filter((note) => (note.title || "Bez tytułu").toLowerCase().includes(query.toLowerCase())).slice(0, 12) : [];
    const children = childrenOf(current.id);
    const toolbarOn = current.toolbar ?? current.id !== ROOT;
    const crumbs = path(current.id);
    return <div className="page workspace-page np-page">
    <div className="np-top">
      <nav className="np-crumbs">{crumbs.map((page, index) => <span key={page.id}>{index > 0 && <ChevronRight size={13}/>}<button type="button" className={`${page.id === current.id ? "is-on" : ""} ${dropOn === page.id ? "is-drop" : ""}`} onClick={() => go(page.id)} {...dropProps(page.id)}><PageIcon page={page} size={14}/>{page.title || "Bez tytułu"}</button></span>)}</nav>
      <label className="np-search"><Search size={13}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj strony…"/>
        {query && <div className="np-found">{found.length ? found.map((page) => <button key={page.id} type="button" onClick={() => go(page.id)}><PageIcon page={page} size={14}/><strong>{page.title || "Bez tytułu"}</strong><small>{path(page.id).slice(0, -1).map((item) => item.title || "Bez tytułu").join(" / ")}</small></button>) : <p className="tiny-note">Nic nie znaleziono.</p>}</div>}</label>
    </div>
    
    <NoteEditor key={current.id} toolbar={toolbarOn} note={current} slashExtra={[{ label: "Strona", hint: "Nowa podstrona w tej stronie", keys: "strona page podstrona", icon: FileText, run: () => add(current.id) },
            { label: toolbarOn ? "Ukryj pasek narzędzi" : "Pokaż pasek narzędzi", hint: "Pasek formatowania na tej stronie", keys: "pasek narzedzi toolbar", icon: PanelTop, run: () => touch(current.id, { toolbar: !toolbarOn }) }]} storageKey={`${prefix}notatki:doc:${current.id}`} onTitle={(title) => touch(current.id, { title })} onTouched={() => touch(current.id)} top={<IconPicker page={current} onPick={(icon, iconColor) => touch(current.id, { icon, iconColor })}/>} extra={<>
        {current.id !== ROOT && <div className="np-tools"><label>Przenieś do<select value={parentOf(current) ?? ROOT} onChange={(event) => move(current.id, event.target.value)}><option value={ROOT}>{rootPage.title || "Centrum notatek"}</option>{options(ROOT, 1)}</select></label><button type="button" className="mini-link danger-link" onClick={() => remove(current)}><Trash2 size={12}/>Usuń stronę</button></div>}
        <div className="np-pages">
          {children.map((page) => <div key={page.id} role="button" tabIndex={0} className={`np-row ${dropOn === page.id ? `is-drop-${dropAt}` : ""} ${dragging === page.id ? "is-dragging" : ""}`} onClick={() => go(page.id)} onKeyDown={(event) => { if (event.key === "Enter")
                go(page.id); }} draggable onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; setDragging(page.id); }} onDragEnd={() => { setDragging(null); setDropOn(null); }} {...rowDrop(page.id)}>
            <PageIcon page={page} size={17}/><strong>{page.title || "Bez tytułu"}</strong>{count(page.id) > 0 && <small>{count(page.id)} {count(page.id) === 1 ? "strona" : "stron"}</small>}<em>{when(page.updatedAt)}</em>
            <button type="button" className="icon-button" onClick={(event) => { event.stopPropagation(); remove(page); }} aria-label="Usuń stronę"><Trash2 size={13}/></button>
          </div>)}
          
        </div></>}/>
  </div>;
}
