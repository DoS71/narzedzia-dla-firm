import { lazy, Suspense, useMemo, useState, type FormEvent } from "react";
import { BookOpenText, Check, ClipboardCopy, Library, Settings2, Pencil, Plus, Search, Sparkles, Star, Trash2, X } from "lucide-react";
import { Empty, Header } from "./WorkspacePages";
import { BookCoverImage, CoverPicker } from "./BookCover";
import { isoDate, newId, useStoredState } from "./store";
const KnowledgeMap = lazy(() => import("./KnowledgeMap"));
type BookStatus = "czytam" | "przeczytane" | "chcę przeczytać" | "porzucone";
type BookFormat = "książka" | "audiobook" | "e-book";
type Book = {
    id: string;
    title: string;
    author: string;
    status: BookStatus;
    format: BookFormat;
    topics: string[];
    progress: number;
    rating: number;
    started?: string;
    finished?: string;
    description?: string;
};
type BookNote = {
    id: string;
    bookId: string;
    title: string;
    text: string;
    topics?: string[];
    source: "AI" | "ja";
    date: string;
};
const shelves: {
    status: BookStatus;
    label: string;
    empty: string;
}[] = [
    { status: "czytam", label: "Czytam teraz", empty: "Nic nie czytasz — wybierz coś z listy „Chcę przeczytać”." },
    { status: "przeczytane", label: "Przeczytane", empty: "Tu trafią skończone książki." },
    { status: "chcę przeczytać", label: "Chcę przeczytać", empty: "Dopisz książki, które chcesz przeczytać." },
    { status: "porzucone", label: "Porzucone", empty: "" },
];
const defaultTopics = ["Biznes", "Psychologia", "Rozwój osobisty", "Finanse", "Technologia", "Duchowość", "Historia", "Inne"];
const aiPrompt = (book: Book) => `Przeanalizuj książkę „${book.title}”${book.author ? ` (${book.author})` : ""} i wyciągnij z niej najważniejsze rzeczy.
Odpowiedz w Markdown, bez wstępu. Każda myśl osobno:

## Krótki tytuł myśli
2–5 zdań: o co chodzi i jak to zastosować w praktyce.
Tematy: ${book.topics.join(", ") || "temat1, temat2"}

Wypisz 10–20 takich myśli, od najważniejszej.`;
function parseNotes(source: string, book: Book): BookNote[] {
    const text = source.replace(/\r\n/g, "\n").trim();
    const date = isoDate();
    const blocks = text.split(/^#{2,3}\s+/m).slice(1);
    const make = (title: string, body: string): BookNote => {
        const topicLine = body.match(/^\s*Tematy?:\s*(.+)$/im);
        const topics = topicLine ? topicLine[1].split(/[,;]/).map((item) => item.trim()).filter(Boolean) : undefined;
        return { id: newId(), bookId: book.id, title: title.trim().replace(/^\d+[.)]\s*/, "").replace(/\*\*/g, ""), text: body.replace(/^\s*Tematy?:.*$/gim, "").trim(), topics, source: "AI", date };
    };
    if (blocks.length)
        return blocks.map((block) => { const [first, ...rest] = block.split("\n"); return make(first, rest.join("\n")); }).filter((note) => note.title);
    return text.split("\n").map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean).map((line) => { const words = line.split(/\s+/); return make(words.slice(0, 7).join(" ") + (words.length > 7 ? "…" : ""), line); });
}
export function BooksPage() {
    const [books, setBooks] = useStoredState<Book[]>("books", []);
    const [notes, setNotes] = useStoredState<BookNote[]>("books:notes", []);
    const [topics, setTopics] = useStoredState<string[]>("books:topics", defaultTopics);
    const [view, setView] = useState<"polka" | "mapa" | "notatki">("polka");
    const [editing, setEditing] = useState<Book | "new" | null>(null);
    const [opened, setOpened] = useState<string | null>(null);
    const [topicFilter, setTopicFilter] = useState("Wszystkie");
    const [query, setQuery] = useState("");
    const year = isoDate().slice(0, 4);
    const book = books.find((item) => item.id === opened) ?? null;
    const matches = (item: Book) => (topicFilter === "Wszystkie" || item.topics.includes(topicFilter)) && (!query || `${item.title} ${item.author}`.toLowerCase().includes(query.toLowerCase()));
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const title = String(form.get("title") ?? "").trim();
        if (!title)
            return;
        const status = String(form.get("status")) as BookStatus;
        const previous = editing && editing !== "new" ? editing : null;
        const fields = { title, author: String(form.get("author") ?? "").trim(), status, format: String(form.get("format")) as BookFormat, topics: form.getAll("topics").map(String), progress: status === "przeczytane" ? 100 : Math.min(100, Math.max(0, Number(form.get("progress") || 0))), rating: Number(form.get("rating") || 0), description: String(form.get("description") ?? "").trim() || undefined,
            started: status === "czytam" && !previous?.started ? isoDate() : previous?.started, finished: status === "przeczytane" ? previous?.finished ?? isoDate() : undefined };
        if (previous)
            setBooks((current) => current.map((item) => (item.id === previous.id ? { ...item, ...fields } : item)));
        else
            setBooks((current) => [...current, { id: newId(), ...fields }]);
        setEditing(null);
    };
    const removeBook = (target: Book) => { if (!window.confirm(`Usunąć „${target.title}” razem z notatkami?`))
        return; setBooks((current) => current.filter((item) => item.id !== target.id)); setNotes((current) => current.filter((note) => note.bookId !== target.id)); setOpened(null); };
    const [managing, setManaging] = useState(false);
    const renameTopic = (from: string, to: string) => {
        const name = to.trim();
        if (!name || name === from)
            return;
        if (topics.includes(name) && !window.confirm(`Temat „${name}” już jest. Połączyć z nim „${from}”?`))
            return;
        const swap = (list: string[]) => [...new Set(list.map((topic) => (topic === from ? name : topic)))];
        setTopics((current) => swap(current));
        setBooks((current) => current.map((item) => ({ ...item, topics: swap(item.topics) })));
        setNotes((current) => current.map((note) => (note.topics ? { ...note, topics: swap(note.topics) } : note)));
        if (topicFilter === from)
            setTopicFilter(name);
    };
    const removeTopic = (topic: string) => {
        const used = books.filter((item) => item.topics.includes(topic)).length;
        if (!window.confirm(`Usunąć temat „${topic}”?${used ? ` Zniknie z ${used} książek (książki zostają).` : ""}`))
            return;
        setTopics((current) => current.filter((item) => item !== topic));
        setBooks((current) => current.map((item) => ({ ...item, topics: item.topics.filter((name) => name !== topic) })));
        setNotes((current) => current.map((note) => (note.topics ? { ...note, topics: note.topics.filter((name) => name !== topic) } : note)));
        if (topicFilter === topic)
            setTopicFilter("Wszystkie");
    };
    const toggleBookTopic = (bookId: string, topic: string) => setBooks((current) => current.map((item) => (item.id === bookId ? { ...item, topics: item.topics.includes(topic) ? item.topics.filter((name) => name !== topic) : [...item.topics, topic] } : item)));
    const mapNotes = useMemo(() => [
        ...books.map((item) => ({ id: item.id, date: item.finished ?? item.started ?? "", title: item.title, category: item.topics[0] ?? "Inne", categories: item.topics.length ? item.topics : ["Inne"], note: `${item.author ? `${item.author}. ` : ""}${item.status}${item.rating ? ` · ${"★".repeat(item.rating)}` : ""}${item.description ? `\n${item.description}` : ""}` })),
        ...notes.map((note) => {
            const owner = books.find((item) => item.id === note.bookId);
            const noteTopics = note.topics?.filter((topic) => topics.includes(topic));
            const cats = noteTopics?.length ? noteTopics : owner?.topics.length ? owner.topics : ["Inne"];
            return { id: note.id, date: note.date, title: note.title, category: cats[0], categories: cats, note: `${note.text}\n\nZ książki: [[${owner?.title ?? "?"}]]` };
        }),
    ], [books, notes, topics]);
    const mapVisible = mapNotes.filter((item) => topicFilter === "Wszystkie" || item.categories.includes(topicFilter));
    const reading = books.filter((item) => item.status === "czytam");
    return <div className="page workspace-page books-page">
    <Header icon={Library} title="Książki" subtitle="Co przeczytane, co w trakcie i najważniejsze myśli z każdej książki." action={<button className="primary-button" onClick={() => setEditing("new")}><Plus size={15}/>Dodaj książkę</button>}/>
    <div className="stats-strip">
      <div><span>Przeczytane w {year}</span><strong>{books.filter((item) => item.finished?.startsWith(year)).length}</strong></div>
      <div><span>Czytam teraz</span><strong>{reading.length}</strong></div>
      <div><span>Na liście</span><strong>{books.filter((item) => item.status === "chcę przeczytać").length}</strong></div>
      <div><span>Notatek z książek</span><strong>{notes.length}</strong></div>
    </div>
    <div className="workspace-toolbar books-toolbar">
      <div className="pill-row"><button className={view === "polka" ? "selected" : ""} onClick={() => setView("polka")}>Półka</button><button className={view === "mapa" ? "selected" : ""} onClick={() => setView("mapa")}>Mapa tematów</button><button className={view === "notatki" ? "selected" : ""} onClick={() => setView("notatki")}>Notatki</button></div>
      <div className="pill-row books-topics"><button className={topicFilter === "Wszystkie" ? "selected" : ""} onClick={() => setTopicFilter("Wszystkie")}>Wszystkie</button>{topics.map((topic) => <button key={topic} className={topicFilter === topic ? "selected" : ""} onClick={() => setTopicFilter((current) => (current === topic ? "Wszystkie" : topic))}>{topic}</button>)}<button onClick={() => setManaging(true)} title="Dodaj, zmień nazwę albo usuń temat"><Settings2 size={11}/>tematy</button></div>
      <label className="books-search"><Search size={13}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj tytułu, autora, notatki"/></label>
    </div>

    {view === "polka" && shelves.map((shelf) => {
            const list = books.filter((item) => item.status === shelf.status && matches(item));
            if (shelf.status === "porzucone" && !list.length)
                return null;
            return <section key={shelf.status} className="workspace-card books-shelf"><div className="workspace-toolbar"><h3>{shelf.label}</h3><span className="tiny-note">{list.length}</span></div>
        {list.length ? <div className={`books-grid ${shelf.status === "czytam" ? "is-reading" : ""}`}>{list.map((item) => <BookCard key={item.id} book={item} notes={notes.filter((note) => note.bookId === item.id).length} onOpen={() => setOpened(item.id)} onProgress={(progress) => setBooks((current) => current.map((entry) => (entry.id === item.id ? { ...entry, progress } : entry)))}/>)}</div> : <p className="tiny-note books-empty">{shelf.empty}</p>}
      </section>;
        })}

    {view === "mapa" && (mapNotes.length ? <Suspense fallback={<Empty title="Ładowanie mapy..."/>}><KnowledgeMap notes={mapNotes} visible={mapVisible} categories={topics} layoutKey="map:ksiazki" editLabel="Otwórz książkę" onPickCategory={(topic) => setTopicFilter((current) => (current === topic ? "Wszystkie" : topic))} onEdit={(id) => setOpened(books.some((item) => item.id === id) ? id : notes.find((note) => note.id === id)?.bookId ?? null)}/></Suspense> : <div className="workspace-card"><Empty title="Mapa jest pusta">Dodaj książkę i przypisz jej tematy — pojawi się przy ich słońcach, a jej notatki wokół niej.</Empty></div>)}

    {view === "notatki" && <NotesList notes={notes.filter((note) => { const owner = books.find((item) => item.id === note.bookId); return owner && (topicFilter === "Wszystkie" || (note.topics?.length ? note.topics : owner.topics).includes(topicFilter)) && (!query || `${note.title} ${note.text} ${owner.title}`.toLowerCase().includes(query.toLowerCase())); })} books={books} onOpen={setOpened}/>}

    {book && <BookDrawer book={book} notes={notes.filter((note) => note.bookId === book.id)} topics={topics} onClose={() => setOpened(null)} onEdit={() => setEditing(book)} onRemove={() => removeBook(book)} setNotes={setNotes} onToggleTopic={(topic) => toggleBookTopic(book.id, topic)}/>}
    {managing && <div className="modal-layer" onMouseDown={() => setManaging(false)}><div className="form-modal" onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>Tematy książek</h3><button type="button" onClick={() => setManaging(false)} aria-label="Zamknij"><X size={18}/></button></div>
      <p className="tiny-note">Tematy to słońca na mapie. Zmiana nazwy poprawia wszystkie książki i notatki.</p>
      <div className="topic-manager">{topics.map((topic) => <div key={topic} className="topic-manager-row">
        <input defaultValue={topic} onBlur={(event) => renameTopic(topic, event.target.value)} onKeyDown={(event) => { if (event.key === "Enter")
                (event.target as HTMLInputElement).blur(); }} aria-label={`Nazwa tematu ${topic}`}/>
        <small>{books.filter((item) => item.topics.includes(topic)).length} ks.</small>
        <button className="icon-button" onClick={() => removeTopic(topic)} aria-label={`Usuń temat ${topic}`}><Trash2 size={13}/></button></div>)}</div>
      <form className="topic-manager-add" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const name = String(new FormData(form).get("topic") ?? "").trim(); if (name && !topics.includes(name))
            setTopics((current) => [...current, name]); form.reset(); }}><input name="topic" placeholder="Nowy temat"/><button className="primary-button compact-button" type="submit"><Plus size={13}/>Dodaj</button></form>
    </div></div>}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={editing === "new" ? "new" : editing.id} className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{editing === "new" ? "Nowa książka" : "Edycja książki"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Tytuł<input name="title" autoFocus required defaultValue={editing === "new" ? "" : editing.title}/></label>
      <div className="form-row"><label>Autor<input name="author" defaultValue={editing === "new" ? "" : editing.author}/></label><label>Forma<select name="format" defaultValue={editing === "new" ? "audiobook" : editing.format}><option>audiobook</option><option>książka</option><option>e-book</option></select></label></div>
      <div className="form-row"><label>Status<select name="status" defaultValue={editing === "new" ? "chcę przeczytać" : editing.status}>{shelves.map((shelf) => <option key={shelf.status} value={shelf.status}>{shelf.label}</option>)}</select></label><label>Postęp (%)<input name="progress" type="number" min="0" max="100" defaultValue={editing === "new" ? 0 : editing.progress}/></label></div>
      <label>Ocena<select name="rating" defaultValue={editing === "new" ? 0 : editing.rating}><option value={0}>bez oceny</option>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{"★".repeat(value)}</option>)}</select></label>
      <div className="category-picker"><span>Tematy (słońca na mapie)</span>{topics.map((topic) => <label key={topic}><input type="checkbox" name="topics" value={topic} defaultChecked={editing !== "new" && editing.topics.includes(topic)}/>{topic}</label>)}</div>
      <label>O czym jest / dlaczego ją czytam<textarea name="description" rows={3} defaultValue={editing === "new" ? "" : editing.description}/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </div>;
}
function BookCard({ book, notes, onOpen, onProgress }: {
    book: Book;
    notes: number;
    onOpen: () => void;
    onProgress: (progress: number) => void;
}) {
    return <article className="book-card">
    <BookCoverImage bookId={book.id} title={book.title} audiobook={book.format === "audiobook"} onClick={onOpen}/>
    <div className="book-meta">
      <button className="book-title" onClick={onOpen}>{book.title}</button>
      <small>{book.author || "autor nieznany"}</small>
      <div className="book-tags">{book.topics.map((topic) => <span key={topic} className="soft-tag">{topic}</span>)}</div>
      {book.status === "czytam" && <label className="book-progress"><input type="range" min="0" max="100" step="5" value={book.progress} onChange={(event) => onProgress(Number(event.target.value))}/><b>{book.progress}%</b></label>}
      {book.status === "przeczytane" && <span className="book-stars">{[1, 2, 3, 4, 5].map((value) => <Star key={value} size={12} className={value <= book.rating ? "is-on" : ""}/>)}{book.finished && <small>{book.finished}</small>}</span>}
      {notes > 0 && <small className="book-notes-count"><BookOpenText size={12}/>{notes} notatek</small>}
    </div>
  </article>;
}
function NotesList({ notes, books, onOpen }: {
    notes: BookNote[];
    books: Book[];
    onOpen: (id: string) => void;
}) {
    if (!notes.length)
        return <div className="workspace-card"><Empty title="Brak notatek">Otwórz książkę i dodaj notatkę albo wklej najważniejsze myśli wyciągnięte przez AI.</Empty></div>;
    return <div className="book-notes-grid">{notes.map((note) => { const owner = books.find((item) => item.id === note.bookId); return <article key={note.id} className="book-note"><header><strong>{note.title}</strong>{note.source === "AI" && <span className="soft-tag"><Sparkles size={10}/>AI</span>}</header><p>{note.text}</p><button className="mini-link" onClick={() => owner && onOpen(owner.id)}>{owner?.title}</button></article>; })}</div>;
}
function BookDrawer({ book, notes, topics, onClose, onEdit, onRemove, setNotes, onToggleTopic }: {
    book: Book;
    notes: BookNote[];
    topics: string[];
    onClose: () => void;
    onEdit: () => void;
    onRemove: () => void;
    setNotes: (next: (current: BookNote[]) => BookNote[]) => void;
    onToggleTopic: (topic: string) => void;
}) {
    const [adding, setAdding] = useState(false);
    const [pasting, setPasting] = useState(false);
    const [pasted, setPasted] = useState("");
    const [copied, setCopied] = useState(false);
    const [editingNote, setEditingNote] = useState<BookNote | null>(null);
    const preview = pasting ? parseNotes(pasted, book) : [];
    const saveNote = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const title = String(form.get("title") ?? "").trim();
        if (!title)
            return;
        const fields = { title, text: String(form.get("text") ?? "").trim(), topics: form.getAll("topics").map(String) };
        if (editingNote)
            setNotes((current) => current.map((note) => (note.id === editingNote.id ? { ...note, ...fields } : note)));
        else
            setNotes((current) => [...current, { id: newId(), bookId: book.id, source: "ja", date: isoDate(), ...fields }]);
        setAdding(false);
        setEditingNote(null);
    };
    const noteForm = adding || editingNote;
    return <div className="modal-layer book-drawer-layer" onMouseDown={onClose}><aside className="book-drawer" onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>{book.title}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    <div className="book-drawer-top">
      <BookCoverImage bookId={book.id} title={book.title} audiobook={book.format === "audiobook"} className="book-cover book-cover-large"/>
      <div>
        <p className="tiny-note">{book.author || "autor nieznany"} · {book.format} · {book.status}{book.status === "czytam" ? ` · ${book.progress}%` : ""}{book.finished ? ` · skończona ${book.finished}` : ""}</p>
        <div className="book-cover-actions"><CoverPicker bookId={book.id}/></div>
        <div className="book-topic-toggle"><small>Tematy (klik = dodaj / usuń):</small>{topics.map((topic) => <button key={topic} type="button" className={book.topics.includes(topic) ? "selected" : ""} onClick={() => onToggleTopic(topic)}>{topic}</button>)}</div>
      </div>
    </div>
    {book.description && <p className="book-description">{book.description}</p>}
    <div className="row-actions book-drawer-actions"><button className="secondary-button compact-button" onClick={onEdit}><Pencil size={13}/>Edytuj</button><button className="secondary-button compact-button" onClick={() => { setAdding(true); setEditingNote(null); }}><Plus size={13}/>Notatka</button><button className="primary-button compact-button" onClick={() => setPasting(true)}><Sparkles size={13}/>Wklej notatki z AI</button><button className="icon-button" onClick={onRemove} aria-label="Usuń książkę"><Trash2 size={14}/></button></div>

    {pasting && <div className="book-ai">
      <p className="tiny-note">1. Skopiuj polecenie i daj je AI razem z audiobookiem albo tekstem. 2. Wklej odpowiedź poniżej — każda myśl stanie się notatką i gwiazdą na mapie.</p>
      <pre className="mono-area">{aiPrompt(book)}</pre>
      <button className="secondary-button compact-button" onClick={async () => { await navigator.clipboard?.writeText(aiPrompt(book)); setCopied(true); setTimeout(() => setCopied(false), 1500); }}><ClipboardCopy size={13}/>{copied ? "Skopiowano" : "Kopiuj polecenie"}</button>
      <textarea className="mono-area" rows={8} value={pasted} onChange={(event) => setPasted(event.target.value)} placeholder={"## Tytuł myśli\nOpis...\nTematy: Biznes"}/>
      <div className="form-actions"><span className="tiny-note">{preview.length ? `Rozpoznane notatki: ${preview.length}` : "Wklej odpowiedź AI"}</span><button className="secondary-button" onClick={() => { setPasting(false); setPasted(""); }}>Anuluj</button><button className="primary-button" disabled={!preview.length} onClick={() => { setNotes((current) => [...current, ...preview]); setPasting(false); setPasted(""); }}><Check size={14}/>Dodaj {preview.length || ""} notatek</button></div>
    </div>}

    {noteForm && <form className="book-note-form" onSubmit={saveNote} key={editingNote?.id ?? "new"}>
      <label>Tytuł myśli<input name="title" autoFocus required defaultValue={editingNote?.title}/></label>
      <label>Treść<textarea name="text" rows={4} defaultValue={editingNote?.text}/></label>
      <div className="category-picker"><span>Tematy (puste = tematy książki)</span>{topics.map((topic) => <label key={topic}><input type="checkbox" name="topics" value={topic} defaultChecked={editingNote?.topics?.includes(topic)}/>{topic}</label>)}</div>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => { setAdding(false); setEditingNote(null); }}>Anuluj</button><button type="submit" className="primary-button"><Check size={14}/>Zapisz notatkę</button></div>
    </form>}

    <h4 className="book-notes-head">Najważniejsze myśli ({notes.length})</h4>
    {notes.length ? <ol className="book-note-list">{notes.map((note) => <li key={note.id}><div><strong>{note.title}</strong>{note.source === "AI" && <span className="soft-tag"><Sparkles size={10}/>AI</span>}<span className="row-actions"><button className="mini-link" onClick={() => { setEditingNote(note); setAdding(false); }} aria-label="Edytuj notatkę"><Pencil size={11}/></button><button className="mini-link" onClick={() => setNotes((current) => current.filter((item) => item.id !== note.id))} aria-label="Usuń notatkę"><Trash2 size={11}/></button></span></div>{note.text && <p>{note.text}</p>}{note.topics?.length ? <small>{note.topics.join(" · ")}</small> : null}</li>)}</ol> : <p className="tiny-note">Brak notatek. Dodaj własną albo wklej myśli wyciągnięte przez AI.</p>}
  </aside></div>;
}
