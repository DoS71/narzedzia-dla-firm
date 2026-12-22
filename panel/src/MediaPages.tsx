import { lazy, Suspense, useContext, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { CalendarDays, Check, Copy, Eye, FileText, Film, LayoutList, Link as LinkIcon, Mail, Newspaper, Pencil, Play, PlaySquare, Plus, Presentation, Search, Send, Smartphone, Trash2, Upload, X, type LucideIcon, } from "lucide-react";
import { ChannelContext, isoDate, newId, useStoredState } from "./store";
import "./media-pages.css";
import { deleteDeckFile, MAX_DECK_BYTES, saveDeckFile, type DeckFile } from "./deckFiles";
const PresentationViewer = lazy(() => import("./PresentationViewer"));
type ModalProps = {
    title: string;
    children: ReactNode;
    onClose: () => void;
};
const youtubeStatuses = ["Pomysł", "Scenariusz", "Nagranie", "Montaż", "Zaplanowany", "Opublikowany"] as const;
const publishingStatuses = ["Pomysł", "W przygotowaniu", "Do sprawdzenia", "Zaplanowany", "Opublikowany"] as const;
const presentationStatuses = ["Pomysł", "Konspekt", "Projektowanie", "Gotowa", "Wygłoszona"] as const;
const socialPlatforms = ["LinkedIn", "Facebook", "Instagram", "X"] as const;
const shortPlatforms = ["YouTube Shorts", "Instagram", "TikTok"] as const;
function Modal({ title, children, onClose }: ModalProps) {
    return (<div className="modal-layer" onMouseDown={onClose}>
      <div className="form-modal media-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="form-modal-head"><h3>{title}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
        {children}
      </div>
    </div>);
}
function PageHeader({ icon: Icon, title, description, addLabel, onAdd }: {
    icon: LucideIcon;
    title: string;
    description: string;
    addLabel: string;
    onAdd: () => void;
}) {
    return (<div className="workspace-header media-header">
      <div className="workspace-icon"><Icon size={21}/></div>
      <div><h2>{title}</h2><p>{description}</p></div>
      <button className="primary-button workspace-header-action" onClick={onAdd}><Plus size={15}/>{addLabel}</button>
    </div>);
}
function Toolbar({ search, onSearch, filter, onFilter, filters, sort, onSort, sorts, count }: {
    search: string;
    onSearch: (value: string) => void;
    filter: string;
    onFilter: (value: string) => void;
    filters: string[];
    sort: string;
    onSort: (value: string) => void;
    sorts: {
        value: string;
        label: string;
    }[];
    count: number;
}) {
    return (<div className="media-toolbar">
      <label className="media-search"><Search size={15}/><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Szukaj…" aria-label="Szukaj"/></label>
      <label><span>Filtr</span><select value={filter} onChange={(event) => onFilter(event.target.value)}>{filters.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label><span>Sortowanie</span><select value={sort} onChange={(event) => onSort(event.target.value)}>{sorts.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      <span className="media-count">{count} {count === 1 ? "pozycja" : "pozycji"}</span>
    </div>);
}
function Status({ children }: {
    children: string;
}) {
    const slug = children.toLowerCase().replaceAll("ą", "a").replaceAll("ś", "s").replaceAll("ó", "o").replaceAll(" ", "-");
    return <span className={`media-status status-${slug}`}>{children}</span>;
}
function Empty({ noun, onAdd }: {
    noun: string;
    onAdd: () => void;
}) {
    return <div className="workspace-empty media-empty"><FileText size={28}/><strong>Tu jeszcze nic nie ma</strong><p>Dodaj pierwszą pozycję, żeby rozpocząć pracę w tym module.</p><button className="primary-button" onClick={onAdd}><Plus size={15}/>Dodaj pierwszy {noun}</button></div>;
}
function Actions({ title, onEdit, onDelete }: {
    title: string;
    onEdit: () => void;
    onDelete: () => void;
}) {
    return <div className="media-actions"><button className="icon-button" onClick={onEdit} aria-label={`Edytuj: ${title}`}><Pencil size={14}/></button><button className="icon-button danger-icon" onClick={onDelete} aria-label={`Usuń: ${title}`}><Trash2 size={14}/></button></div>;
}
function confirmDelete(title: string, remove: () => void) {
    if (window.confirm(`Usunąć „${title}”? Tej operacji nie można cofnąć.`))
        remove();
}
function FormActions({ editing, onClose }: {
    editing: boolean;
    onClose: () => void;
}) {
    return <div className="form-actions"><button type="button" className="secondary-button" onClick={onClose}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>{editing ? "Zapisz zmiany" : "Dodaj"}</button></div>;
}
function dateLabel(value: string) {
    if (!value)
        return "Bez terminu";
    return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}
function PublicationCalendar({ items }: {
    items: {
        id: string;
        title: string;
        date: string;
        status: string;
    }[];
}) {
    const scheduled = [...items].filter((item) => item.date).sort((a, b) => a.date.localeCompare(b.date));
    return (<section className="workspace-card publication-calendar">
      <div className="workspace-toolbar"><h3><CalendarDays size={16}/> Kalendarz publikacji</h3><span className="tiny-note">{scheduled.length} terminów</span></div>
      {scheduled.length ? <div className="calendar-timeline">{scheduled.map((item) => <article key={item.id}><time dateTime={item.date}>{dateLabel(item.date)}</time><div><strong>{item.title}</strong><Status>{item.status}</Status></div></article>)}</div> : <div className="media-inline-empty">Brak zaplanowanych terminów.</div>}
    </section>);
}
type YouTubeVideo = {
    id: string;
    title: string;
    status: typeof youtubeStatuses[number];
    publishDate: string;
    link: string;
    views: number;
    likes: number;
    comments: number;
    episodeCard: string;
};
const youtubeSamples: YouTubeVideo[] = [
    { id: "yt-demo-1", title: "Panel operacyjny małej firmy", status: "Zaplanowany", publishDate: "2026-10-02", link: "", views: 0, likes: 0, comments: 0, episodeCard: "Prezentacja panelu OS" },
    { id: "yt-demo-2", title: "Automatyzacja powtarzalnych wiadomości", status: "Montaż", publishDate: "2026-10-09", link: "", views: 0, likes: 0, comments: 0, episodeCard: "Automaty w obsłudze klienta" },
    { id: "yt-demo-3", title: "Jak zaplanować integrację sklepu", status: "Nagranie", publishDate: "2026-10-16", link: "", views: 0, likes: 0, comments: 0, episodeCard: "Integracje bez chaosu" },
    { id: "yt-demo-4", title: "Pięć procesów dobrych na start", status: "Scenariusz", publishDate: "2026-10-23", link: "", views: 0, likes: 0, comments: 0, episodeCard: "Pierwsza automatyzacja" },
    { id: "yt-demo-5", title: "Arkusz jako centrum sterowania", status: "Pomysł", publishDate: "2026-10-30", link: "", views: 0, likes: 0, comments: 0, episodeCard: "Arkusz i n8n" },
    { id: "yt-demo-6", title: "Co mierzyć po wdrożeniu automatu", status: "Opublikowany", publishDate: "2026-09-25", link: "https://www.youtube.com/", views: 1840, likes: 126, comments: 18, episodeCard: "Metryki automatyzacji" },
];
const emptyYoutube = (): YouTubeVideo => ({ id: "", title: "", status: "Pomysł", publishDate: isoDate(), link: "", views: 0, likes: 0, comments: 0, episodeCard: "" });
export function YouTubeStudioPage({ storageKey, title, addLabel = "Dodaj film", embedded }: {
    storageKey?: string;
    title?: string;
    addLabel?: string;
    embedded?: boolean;
} = {}) {
    const channel = useContext(ChannelContext);
    const [items, setItems] = useStoredState<YouTubeVideo[]>(storageKey ?? "media:youtube:v1", channel || storageKey ? [] : youtubeSamples);
    const [draft, setDraft] = useState<YouTubeVideo | null>(null);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const [sort, setSort] = useState("date-desc");
    const shown = useMemo(() => [...items].filter((item) => (filter === "Wszystkie" || item.status === filter) && `${item.title} ${item.episodeCard}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title, "pl") : sort === "views" ? b.views - a.views : sort === "date-asc" ? a.publishDate.localeCompare(b.publishDate) : b.publishDate.localeCompare(a.publishDate)), [items, filter, search, sort]);
    const save = (event: FormEvent) => { event.preventDefault(); if (!draft?.title.trim())
        return; setItems((current) => draft.id ? current.map((item) => item.id === draft.id ? draft : item) : [...current, { ...draft, id: newId() }]); setDraft(null); };
    return <div className={embedded ? "media-page" : "page workspace-page media-page"}>
    <PageHeader icon={PlaySquare} title={title ?? (channel ? "Planer filmów" : "YouTube Studio")} description="Plan filmów, ręczne wyniki i terminy publikacji w jednym miejscu." addLabel={addLabel} onAdd={() => setDraft(emptyYoutube())}/>
    <div className="media-metrics"><article><Film size={17}/><span>Wszystkie filmy</span><strong>{items.length}</strong></article><article><Eye size={17}/><span>Wyświetlenia</span><strong>{items.reduce((sum, item) => sum + item.views, 0).toLocaleString("pl-PL")}</strong></article><article><CalendarDays size={17}/><span>Zaplanowane</span><strong>{items.filter((item) => item.status === "Zaplanowany").length}</strong></article></div>
    <PublicationCalendar items={items.map((item) => ({ id: item.id, title: item.title, date: item.publishDate, status: item.status }))}/>
    <section className="workspace-card"><Toolbar search={search} onSearch={setSearch} filter={filter} onFilter={setFilter} filters={["Wszystkie", ...youtubeStatuses]} sort={sort} onSort={setSort} sorts={[{ value: "date-desc", label: "Najnowsza data" }, { value: "date-asc", label: "Najbliższa data" }, { value: "views", label: "Najwięcej wyświetleń" }, { value: "title", label: "Tytuł A–Z" }]} count={shown.length}/>
      {shown.length ? <div className="media-list">{shown.map((item) => <article className="media-row youtube-row" key={item.id}><div className="media-row-main"><span className="media-item-icon"><PlaySquare size={17}/></span><div><strong>{item.title}</strong><small>Karta odcinka: {item.episodeCard || "niepowiązana"}</small></div></div><Status>{item.status}</Status><time>{dateLabel(item.publishDate)}</time><div className="youtube-numbers"><span>{item.views.toLocaleString("pl-PL")} wyśw.</span><span>{item.likes} pol.</span><span>{item.comments} kom.</span></div>{item.link ? <a className="icon-button" href={item.link} target="_blank" rel="noreferrer" aria-label="Otwórz film"><LinkIcon size={14}/></a> : <span />}<Actions title={item.title} onEdit={() => setDraft(item)} onDelete={() => confirmDelete(item.title, () => setItems((current) => current.filter((entry) => entry.id !== item.id)))}/></article>)}</div> : <Empty noun="film" onAdd={() => setDraft(emptyYoutube())}/>}
    </section>
    {draft && <Modal title={draft.id ? "Edytuj film" : "Nowy film"} onClose={() => setDraft(null)}><form onSubmit={save}><label>Tytuł<input autoFocus required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })}/></label><div className="form-row"><label>Status<select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as YouTubeVideo["status"] })}>{youtubeStatuses.map((status) => <option key={status}>{status}</option>)}</select></label><label>Data publikacji<input type="date" value={draft.publishDate} onChange={(event) => setDraft({ ...draft, publishDate: event.target.value })}/></label></div><label>Powiązana karta odcinka<input value={draft.episodeCard} onChange={(event) => setDraft({ ...draft, episodeCard: event.target.value })} placeholder="Nazwa karty w Treściach · filmy"/></label><label>Link do filmu<input type="url" value={draft.link} onChange={(event) => setDraft({ ...draft, link: event.target.value })} placeholder="https://…"/></label><div className="form-row"><label>Wyświetlenia<input type="number" min="0" value={draft.views} onChange={(event) => setDraft({ ...draft, views: Number(event.target.value) })}/></label><label>Polubienia<input type="number" min="0" value={draft.likes} onChange={(event) => setDraft({ ...draft, likes: Number(event.target.value) })}/></label></div><label>Komentarze<input type="number" min="0" value={draft.comments} onChange={(event) => setDraft({ ...draft, comments: Number(event.target.value) })}/></label><FormActions editing={Boolean(draft.id)} onClose={() => setDraft(null)}/></form></Modal>}
  </div>;
}
type SocialPost = {
    id: string;
    platform: typeof socialPlatforms[number];
    content: string;
    graphic: string;
    status: typeof publishingStatuses[number];
    publishDate: string;
    relatedFilm: string;
};
const postSamples: SocialPost[] = [
    { id: "post-demo-1", platform: "LinkedIn", content: "Najlepszy proces do automatyzacji to ten, który zespół wykonuje codziennie według tych samych kroków.", graphic: "Karuzela: proces w 4 krokach", status: "Zaplanowany", publishDate: "2026-10-01", relatedFilm: "Panel operacyjny małej firmy" },
    { id: "post-demo-2", platform: "Instagram", content: "Trzy sygnały, że ręczna praca zaczyna hamować rozwój firmy.", graphic: "Plansza z trzema punktami", status: "W przygotowaniu", publishDate: "2026-10-05", relatedFilm: "Automatyzacja wiadomości" },
    { id: "post-demo-3", platform: "Facebook", content: "Automatyzacja nie musi zaczynać się od dużego systemu. Zacznij od jednego powtarzalnego zadania.", graphic: "Prosta grafika tekstowa", status: "Do sprawdzenia", publishDate: "2026-10-08", relatedFilm: "Pięć procesów dobrych na start" },
    { id: "post-demo-4", platform: "X", content: "Dobra integracja usuwa kopiowanie danych między narzędziami i zostawia człowiekowi decyzje.", graphic: "", status: "Pomysł", publishDate: "2026-10-12", relatedFilm: "Jak zaplanować integrację sklepu" },
    { id: "post-demo-5", platform: "LinkedIn", content: "Co mierzyć po uruchomieniu automatu: czas, liczbę wyjątków i jakość wyniku.", graphic: "Wykres przed i po", status: "Opublikowany", publishDate: "2026-09-25", relatedFilm: "Co mierzyć po wdrożeniu automatu" },
    { id: "post-demo-6", platform: "Instagram", content: "Arkusz może być czytelnym pulpitem dla automatyzacji, jeśli pokazuje stan i następny krok.", graphic: "Makieta arkusza", status: "Zaplanowany", publishDate: "2026-10-19", relatedFilm: "Arkusz jako centrum sterowania" },
];
const emptyPost = (): SocialPost => ({ id: "", platform: "LinkedIn", content: "", graphic: "", status: "Pomysł", publishDate: isoDate(), relatedFilm: "" });
export function PostsPage() {
    const [items, setItems] = useStoredState<SocialPost[]>("media:posts:v1", postSamples);
    const [draft, setDraft] = useState<SocialPost | null>(null);
    const [copied, setCopied] = useState("");
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const [sort, setSort] = useState("date-asc");
    const shown = useMemo(() => [...items].filter((item) => (filter === "Wszystkie" || item.platform === filter) && `${item.content} ${item.relatedFilm}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === "date-desc" ? b.publishDate.localeCompare(a.publishDate) : sort === "platform" ? a.platform.localeCompare(b.platform) : a.publishDate.localeCompare(b.publishDate)), [items, search, filter, sort]);
    const save = (event: FormEvent) => { event.preventDefault(); if (!draft?.content.trim())
        return; setItems((current) => draft.id ? current.map((item) => item.id === draft.id ? draft : item) : [...current, { ...draft, id: newId() }]); setDraft(null); };
    const copy = async (item: SocialPost) => { try {
        await navigator.clipboard.writeText(item.content);
        setCopied(item.id);
        window.setTimeout(() => setCopied(""), 1600);
    }
    catch {
        window.prompt("Skopiuj treść:", item.content);
    } };
    return <div className="page workspace-page media-page"><PageHeader icon={FileText} title="Posty" description="Przygotuj treści do social mediów i rozłóż je w kalendarzu publikacji." addLabel="Dodaj post" onAdd={() => setDraft(emptyPost())}/><PublicationCalendar items={items.map((item) => ({ id: item.id, title: `${item.platform}: ${item.content.slice(0, 54)}`, date: item.publishDate, status: item.status }))}/><section className="workspace-card"><Toolbar search={search} onSearch={setSearch} filter={filter} onFilter={setFilter} filters={["Wszystkie", ...socialPlatforms]} sort={sort} onSort={setSort} sorts={[{ value: "date-asc", label: "Najbliższa publikacja" }, { value: "date-desc", label: "Najnowsza publikacja" }, { value: "platform", label: "Platforma A–Z" }]} count={shown.length}/>{shown.length ? <div className="media-card-grid">{shown.map((item) => <article className="media-content-card" key={item.id}><header><span className="soft-tag">{item.platform}</span><Status>{item.status}</Status><Actions title={item.content.slice(0, 40)} onEdit={() => setDraft(item)} onDelete={() => confirmDelete(item.content.slice(0, 50), () => setItems((current) => current.filter((entry) => entry.id !== item.id)))}/></header><p>{item.content}</p><dl><div><dt>Publikacja</dt><dd>{dateLabel(item.publishDate)}</dd></div><div><dt>Grafika</dt><dd>{item.graphic || "Bez grafiki"}</dd></div><div><dt>Powiązany film</dt><dd>{item.relatedFilm || "—"}</dd></div></dl><button className="secondary-button copy-button" onClick={() => copy(item)}>{copied === item.id ? <Check size={14}/> : <Copy size={14}/>}{copied === item.id ? "Skopiowano" : "Kopiuj treść"}</button></article>)}</div> : <Empty noun="post" onAdd={() => setDraft(emptyPost())}/>}</section>{draft && <Modal title={draft.id ? "Edytuj post" : "Nowy post"} onClose={() => setDraft(null)}><form onSubmit={save}><label>Platforma<select value={draft.platform} onChange={(event) => setDraft({ ...draft, platform: event.target.value as SocialPost["platform"] })}>{socialPlatforms.map((platform) => <option key={platform}>{platform}</option>)}</select></label><label>Treść<textarea autoFocus required rows={7} value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })}/></label><label>Grafika lub opis materiału<input value={draft.graphic} onChange={(event) => setDraft({ ...draft, graphic: event.target.value })}/></label><div className="form-row"><label>Status<select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as SocialPost["status"] })}>{publishingStatuses.map((status) => <option key={status}>{status}</option>)}</select></label><label>Data publikacji<input type="date" value={draft.publishDate} onChange={(event) => setDraft({ ...draft, publishDate: event.target.value })}/></label></div><label>Powiązany film<input value={draft.relatedFilm} onChange={(event) => setDraft({ ...draft, relatedFilm: event.target.value })}/></label><FormActions editing={Boolean(draft.id)} onClose={() => setDraft(null)}/></form></Modal>}</div>;
}
type NewsletterIssue = {
    id: string;
    subject: string;
    body: string;
    status: typeof publishingStatuses[number];
    sendDate: string;
    related: string;
};
const newsletterSamples: NewsletterIssue[] = [
    { id: "nl-demo-1", subject: "Jeden proces mniej do ręcznego pilnowania", body: "Cześć!\n\nW tym wydaniu pokazuję, jak wybrać pierwsze zadanie do automatyzacji i opisać je w prostych krokach.\n\nNa końcu znajdziesz krótką listę kontrolną.", status: "Zaplanowany", sendDate: "2026-10-04", related: "Film: Pięć procesów dobrych na start" },
    { id: "nl-demo-2", subject: "Jak odzyskać godzinę w tygodniu", body: "Małe usprawnienie potrafi dać zauważalny efekt. Zacznij od sprawdzenia, które czynności regularnie się powtarzają.", status: "W przygotowaniu", sendDate: "2026-10-11", related: "Artykuł: Audyt powtarzalnej pracy" },
    { id: "nl-demo-3", subject: "Integracja bez technicznego chaosu", body: "Dobra integracja ma jasno określone źródło danych, moment uruchomienia i reakcję na wyjątek.", status: "Pomysł", sendDate: "2026-10-18", related: "Film: Jak zaplanować integrację sklepu" },
    { id: "nl-demo-4", subject: "Człowiek nadal podejmuje decyzję", body: "Automat może przygotować odpowiedź, ale ważne wiadomości nadal może zatwierdzać człowiek. To dobry pierwszy etap wdrożenia.", status: "Do sprawdzenia", sendDate: "2026-10-25", related: "Post: Człowiek w pętli" },
    { id: "nl-demo-5", subject: "Trzy metryki dobrego automatu", body: "Sprawdzaj czas realizacji, liczbę wyjątków i jakość wyniku. Te trzy liczby szybko pokażą, czy proces działa.", status: "Opublikowany", sendDate: "2026-09-20", related: "Film: Metryki automatyzacji" },
    { id: "nl-demo-6", subject: "Arkusz, który pilnuje następnego kroku", body: "Prosty arkusz może pokazywać stan sprawy, właściciela i następne działanie bez budowania dużej aplikacji.", status: "Zaplanowany", sendDate: "2026-11-01", related: "Film: Arkusz jako centrum sterowania" },
];
const emptyNewsletter = (): NewsletterIssue => ({ id: "", subject: "", body: "", status: "Pomysł", sendDate: isoDate(), related: "" });
export function NewsletterPage() {
    const [items, setItems] = useStoredState<NewsletterIssue[]>("media:newsletter:v1", newsletterSamples);
    const [draft, setDraft] = useState<NewsletterIssue | null>(null);
    const [preview, setPreview] = useState<NewsletterIssue | null>(null);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const [sort, setSort] = useState("date-desc");
    const shown = useMemo(() => [...items].filter((item) => (filter === "Wszystkie" || item.status === filter) && `${item.subject} ${item.body} ${item.related}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === "title" ? a.subject.localeCompare(b.subject, "pl") : sort === "date-asc" ? a.sendDate.localeCompare(b.sendDate) : b.sendDate.localeCompare(a.sendDate)), [items, search, filter, sort]);
    const save = (event: FormEvent) => { event.preventDefault(); if (!draft?.subject.trim())
        return; setItems((current) => draft.id ? current.map((item) => item.id === draft.id ? draft : item) : [...current, { ...draft, id: newId() }]); setDraft(null); };
    return <div className="page workspace-page media-page"><PageHeader icon={Mail} title="Newsletter" description="Wydania newslettera, terminy wysyłki i podgląd treści przed publikacją." addLabel="Dodaj wydanie" onAdd={() => setDraft(emptyNewsletter())}/><section className="workspace-card"><Toolbar search={search} onSearch={setSearch} filter={filter} onFilter={setFilter} filters={["Wszystkie", ...publishingStatuses]} sort={sort} onSort={setSort} sorts={[{ value: "date-desc", label: "Najnowsza wysyłka" }, { value: "date-asc", label: "Najbliższa wysyłka" }, { value: "title", label: "Temat A–Z" }]} count={shown.length}/>{shown.length ? <div className="media-list">{shown.map((item) => <article className="media-row newsletter-row" key={item.id}><div className="media-row-main"><span className="media-item-icon"><Mail size={17}/></span><div><strong>{item.subject}</strong><small>{item.related || "Bez powiązanej treści"}</small></div></div><Status>{item.status}</Status><time>{dateLabel(item.sendDate)}</time><button className="secondary-button compact-button" onClick={() => setPreview(item)}><Eye size={14}/>Podgląd</button><Actions title={item.subject} onEdit={() => setDraft(item)} onDelete={() => confirmDelete(item.subject, () => setItems((current) => current.filter((entry) => entry.id !== item.id)))}/></article>)}</div> : <Empty noun="newsletter" onAdd={() => setDraft(emptyNewsletter())}/>}</section>{preview && <Modal title="Podgląd newslettera" onClose={() => setPreview(null)}><article className="newsletter-preview"><span className="soft-tag">Wiadomość testowa</span><h2>{preview.subject}</h2><div>{preview.body}</div><footer><Send size={14}/> Planowana wysyłka: {dateLabel(preview.sendDate)}</footer></article></Modal>}{draft && <Modal title={draft.id ? "Edytuj wydanie" : "Nowe wydanie"} onClose={() => setDraft(null)}><form onSubmit={save}><label>Temat<input autoFocus required value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })}/></label><label>Treść<textarea required rows={12} value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} placeholder="Napisz treść newslettera…"/></label><div className="form-row"><label>Status<select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as NewsletterIssue["status"] })}>{publishingStatuses.map((status) => <option key={status}>{status}</option>)}</select></label><label>Data wysyłki<input type="date" value={draft.sendDate} onChange={(event) => setDraft({ ...draft, sendDate: event.target.value })}/></label></div><label>Powiązane treści<input value={draft.related} onChange={(event) => setDraft({ ...draft, related: event.target.value })}/></label><FormActions editing={Boolean(draft.id)} onClose={() => setDraft(null)}/></form></Modal>}</div>;
}
type BlogPost = {
    id: string;
    title: string;
    url: string;
    category: string;
    status: typeof publishingStatuses[number];
    publishDate: string;
    seoDescription: string;
    body: string;
};
const blogSamples: BlogPost[] = [
    { id: "blog-demo-1", title: "Jak wybrać pierwszy proces do automatyzacji", url: "/jak-wybrac-proces-do-automatyzacji", category: "Automatyzacje", status: "Do sprawdzenia", publishDate: "2026-10-03", seoDescription: "Prosta metoda wyboru procesu, który warto zautomatyzować jako pierwszy.", body: "Zacznij od procesu, który często się powtarza i ma jasne zasady.\n\nZapisz kolejne kroki, wyjątki i oczekiwany wynik. Dopiero później wybierz narzędzie." },
    { id: "blog-demo-2", title: "Sklep internetowy bez ręcznego przepisywania danych", url: "/sklep-bez-przepisywania-danych", category: "Sklepy", status: "W przygotowaniu", publishDate: "2026-10-10", seoDescription: "Przykłady integracji ograniczających ręczne kopiowanie informacji.", body: "Dane powinny mieć jedno źródło i przewidywalną drogę między systemami. To ogranicza pomyłki i ułatwia kontrolę." },
    { id: "blog-demo-3", title: "Człowiek w pętli automatyzacji", url: "/czlowiek-w-petli", category: "AI", status: "Zaplanowany", publishDate: "2026-10-17", seoDescription: "Jak bezpiecznie wdrażać automaty, zachowując decyzję po stronie człowieka.", body: "Nie każda automatyzacja musi od razu działać samodzielnie. Na początku może przygotowywać propozycję do zatwierdzenia." },
    { id: "blog-demo-4", title: "Pięć pytań przed integracją narzędzi", url: "/pytania-przed-integracja", category: "Integracje", status: "Pomysł", publishDate: "2026-10-24", seoDescription: "Lista pytań, które porządkują plan każdej integracji.", body: "Ustal źródło danych, moment uruchomienia, właściciela procesu, reakcję na błąd i sposób pomiaru wyniku." },
    { id: "blog-demo-5", title: "Co mierzyć po wdrożeniu automatu", url: "/metryki-automatyzacji", category: "Automatyzacje", status: "Opublikowany", publishDate: "2026-09-19", seoDescription: "Najważniejsze metryki pokazujące, czy automatyzacja naprawdę pomaga.", body: "Mierz czas, liczbę wyjątków i jakość wyniku. Porównuj je z okresem sprzed wdrożenia." },
    { id: "blog-demo-6", title: "Arkusz jako prosty panel procesu", url: "/arkusz-jako-panel", category: "Narzędzia", status: "W przygotowaniu", publishDate: "2026-10-31", seoDescription: "Jak zaprojektować czytelny arkusz do sterowania procesem.", body: "Dobry panel pokazuje stan, właściciela, ostatnią zmianę i następny krok. Nie potrzebuje dziesiątek kolumn." },
];
const emptyBlog = (): BlogPost => ({ id: "", title: "", url: "/", category: "Automatyzacje", status: "Pomysł", publishDate: isoDate(), seoDescription: "", body: "" });
export function BlogPage() {
    const [items, setItems] = useStoredState<BlogPost[]>("media:blog:v1", blogSamples);
    const [draft, setDraft] = useState<BlogPost | null>(null);
    const [preview, setPreview] = useState<BlogPost | null>(null);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const [sort, setSort] = useState("date-desc");
    const categories = [...new Set(items.map((item) => item.category))].sort((a, b) => a.localeCompare(b, "pl"));
    const shown = useMemo(() => [...items].filter((item) => (filter === "Wszystkie" || item.category === filter) && `${item.title} ${item.seoDescription} ${item.body}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title, "pl") : sort === "date-asc" ? a.publishDate.localeCompare(b.publishDate) : b.publishDate.localeCompare(a.publishDate)), [items, search, filter, sort]);
    const save = (event: FormEvent) => { event.preventDefault(); if (!draft?.title.trim())
        return; setItems((current) => draft.id ? current.map((item) => item.id === draft.id ? draft : item) : [...current, { ...draft, id: newId() }]); setDraft(null); };
    return <div className="page workspace-page media-page"><PageHeader icon={Newspaper} title="Blog" description="Artykuły, SEO i treść gotowa do późniejszej publikacji w WordPressie." addLabel="Dodaj wpis" onAdd={() => setDraft(emptyBlog())}/><section className="workspace-card"><Toolbar search={search} onSearch={setSearch} filter={filter} onFilter={setFilter} filters={["Wszystkie", ...categories]} sort={sort} onSort={setSort} sorts={[{ value: "date-desc", label: "Najnowsza data" }, { value: "date-asc", label: "Najbliższa data" }, { value: "title", label: "Tytuł A–Z" }]} count={shown.length}/>{shown.length ? <div className="media-list">{shown.map((item) => <article className="media-row blog-row" key={item.id}><div className="media-row-main"><span className="media-item-icon"><Newspaper size={17}/></span><div><strong>{item.title}</strong><small>{item.url} · {item.category}</small></div></div><Status>{item.status}</Status><time>{dateLabel(item.publishDate)}</time><span className="seo-snippet">{item.seoDescription || "Brak opisu SEO"}</span><button className="secondary-button compact-button" onClick={() => setPreview(item)}><Eye size={14}/>Podgląd</button><Actions title={item.title} onEdit={() => setDraft(item)} onDelete={() => confirmDelete(item.title, () => setItems((current) => current.filter((entry) => entry.id !== item.id)))}/></article>)}</div> : <Empty noun="wpis" onAdd={() => setDraft(emptyBlog())}/>}</section><div className="media-integration"><Newspaper size={18}/><div><strong>Publikacja w WordPressie</strong><span>Wpisy są gotowe do pracy w panelu. Wysyłka będzie dostępna po bezpiecznym połączeniu integracji.</span></div><button className="secondary-button" disabled>Wyślij do WordPressa</button></div>{preview && <Modal title="Podgląd wpisu" onClose={() => setPreview(null)}><article className="blog-preview"><span className="soft-tag">{preview.category}</span><h1>{preview.title}</h1><p className="blog-lead">{preview.seoDescription}</p><div>{preview.body}</div><footer>{preview.url}</footer></article></Modal>}{draft && <Modal title={draft.id ? "Edytuj wpis" : "Nowy wpis"} onClose={() => setDraft(null)}><form onSubmit={save}><label>Tytuł<input autoFocus required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })}/></label><div className="form-row"><label>Adres wpisu<input required value={draft.url} onChange={(event) => setDraft({ ...draft, url: event.target.value })}/></label><label>Kategoria<input required value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}/></label></div><div className="form-row"><label>Status<select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as BlogPost["status"] })}>{publishingStatuses.map((status) => <option key={status}>{status}</option>)}</select></label><label>Data publikacji<input type="date" value={draft.publishDate} onChange={(event) => setDraft({ ...draft, publishDate: event.target.value })}/></label></div><label>Opis SEO<textarea rows={3} maxLength={180} value={draft.seoDescription} onChange={(event) => setDraft({ ...draft, seoDescription: event.target.value })}/><small className="field-counter">{draft.seoDescription.length}/180</small></label><label>Treść<textarea required rows={12} value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })}/></label><FormActions editing={Boolean(draft.id)} onClose={() => setDraft(null)}/></form></Modal>}</div>;
}
type ShortItem = {
    id: string;
    sourceFilm: string;
    start: string;
    end: string;
    hook: string;
    caption: string;
    status: typeof publishingStatuses[number];
    platforms: string[];
};
const shortSamples: ShortItem[] = [
    { id: "short-demo-1", sourceFilm: "Panel operacyjny małej firmy", start: "00:24", end: "00:48", hook: "Jedno miejsce zamiast pięciu notatników", caption: "Panel pokazuje następny krok bez szukania po aplikacjach.", status: "Zaplanowany", platforms: ["YouTube Shorts", "Instagram"] },
    { id: "short-demo-2", sourceFilm: "Automatyzacja powtarzalnych wiadomości", start: "02:10", end: "02:42", hook: "Automat nie musi sam wysyłać", caption: "Najpierw niech przygotuje odpowiedź do akceptacji.", status: "W przygotowaniu", platforms: ["YouTube Shorts", "TikTok"] },
    { id: "short-demo-3", sourceFilm: "Jak zaplanować integrację sklepu", start: "01:05", end: "01:31", hook: "Najpierw określ źródło danych", caption: "Bez tego integracja szybko staje się trudna do utrzymania.", status: "Do sprawdzenia", platforms: ["Instagram"] },
    { id: "short-demo-4", sourceFilm: "Pięć procesów dobrych na start", start: "03:14", end: "03:49", hook: "Szukaj zadań z jasnymi zasadami", caption: "Powtarzalność i przewidywalny wynik to dobry początek.", status: "Pomysł", platforms: ["YouTube Shorts", "Instagram", "TikTok"] },
    { id: "short-demo-5", sourceFilm: "Co mierzyć po wdrożeniu automatu", start: "04:02", end: "04:30", hook: "Trzy liczby powiedzą, czy automat działa", caption: "Czas, wyjątki i jakość wyniku.", status: "Opublikowany", platforms: ["YouTube Shorts"] },
    { id: "short-demo-6", sourceFilm: "Arkusz jako centrum sterowania", start: "00:52", end: "01:20", hook: "Arkusz może być panelem procesu", caption: "Wystarczą stan, właściciel i następny krok.", status: "Zaplanowany", platforms: ["Instagram", "TikTok"] },
];
const emptyShort = (): ShortItem => ({ id: "", sourceFilm: "", start: "00:00", end: "00:30", hook: "", caption: "", status: "Pomysł", platforms: ["YouTube Shorts"] });
export function ShortsPage() {
    const [items, setItems] = useStoredState<ShortItem[]>("media:shorts:v1", shortSamples);
    const [draft, setDraft] = useState<ShortItem | null>(null);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const [sort, setSort] = useState("source");
    const shown = useMemo(() => [...items].filter((item) => (filter === "Wszystkie" || item.platforms.includes(filter)) && `${item.sourceFilm} ${item.hook} ${item.caption}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === "status" ? a.status.localeCompare(b.status, "pl") : sort === "start" ? a.start.localeCompare(b.start) : a.sourceFilm.localeCompare(b.sourceFilm, "pl")), [items, search, filter, sort]);
    const save = (event: FormEvent) => { event.preventDefault(); if (!draft?.hook.trim() || !draft.sourceFilm.trim())
        return; setItems((current) => draft.id ? current.map((item) => item.id === draft.id ? draft : item) : [...current, { ...draft, id: newId() }]); setDraft(null); };
    return <div className="page workspace-page media-page"><PageHeader icon={Smartphone} title="Shorts" description="Wycinaj najlepsze fragmenty filmów i planuj publikację na kilku platformach." addLabel="Dodaj short" onAdd={() => setDraft(emptyShort())}/><section className="workspace-card"><Toolbar search={search} onSearch={setSearch} filter={filter} onFilter={setFilter} filters={["Wszystkie", ...shortPlatforms]} sort={sort} onSort={setSort} sorts={[{ value: "source", label: "Film źródłowy A–Z" }, { value: "start", label: "Fragment od" }, { value: "status", label: "Status" }]} count={shown.length}/>{shown.length ? <div className="media-card-grid short-grid">{shown.map((item) => <article className="media-content-card short-card" key={item.id}><header><span className="clip-time">{item.start}–{item.end}</span><Status>{item.status}</Status><Actions title={item.hook} onEdit={() => setDraft(item)} onDelete={() => confirmDelete(item.hook, () => setItems((current) => current.filter((entry) => entry.id !== item.id)))}/></header><small>{item.sourceFilm}</small><h3>{item.hook}</h3><p>{item.caption}</p><div className="platform-list">{item.platforms.map((platform) => <span key={platform}>{platform}</span>)}</div></article>)}</div> : <Empty noun="short" onAdd={() => setDraft(emptyShort())}/>}</section>{draft && <Modal title={draft.id ? "Edytuj short" : "Nowy short"} onClose={() => setDraft(null)}><form onSubmit={save}><label>Film źródłowy<input autoFocus required value={draft.sourceFilm} onChange={(event) => setDraft({ ...draft, sourceFilm: event.target.value })}/></label><div className="form-row"><label>Fragment od<input required pattern="[0-9]{2}:[0-9]{2}" value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} placeholder="00:00"/></label><label>Fragment do<input required pattern="[0-9]{2}:[0-9]{2}" value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} placeholder="00:30"/></label></div><label>Hak<input required value={draft.hook} onChange={(event) => setDraft({ ...draft, hook: event.target.value })}/></label><label>Napis na ekranie<textarea rows={4} value={draft.caption} onChange={(event) => setDraft({ ...draft, caption: event.target.value })}/></label><label>Status<select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as ShortItem["status"] })}>{publishingStatuses.map((status) => <option key={status}>{status}</option>)}</select></label><fieldset className="platform-fieldset"><legend>Platformy</legend>{shortPlatforms.map((platform) => <label key={platform}><input type="checkbox" checked={draft.platforms.includes(platform)} onChange={(event) => setDraft({ ...draft, platforms: event.target.checked ? [...draft.platforms, platform] : draft.platforms.filter((item) => item !== platform) })}/>{platform}</label>)}</fieldset><FormActions editing={Boolean(draft.id)} onClose={() => setDraft(null)}/></form></Modal>}</div>;
}
type PresentationItem = {
    id: string;
    title: string;
    goal: string;
    status: typeof presentationStatuses[number];
    slides: string[];
    link: string;
    file?: DeckFile;
    sampleUrl?: string;
};
const presentationSamples: PresentationItem[] = [
    { id: "deck-przyklad", title: "Przykład: panel w 5 slajdach", goal: "Pokazać, jak działa pokaz — kliknij „Prezentuj”, strzałki zmieniają slajdy.", status: "Gotowa", slides: ["Wszystko w jednym miejscu", "Dzień w jednym rzucie oka", "Treści od pomysłu do publikacji", "Pieniądze bez arkuszy", "Twoje dane u Ciebie"], link: "", sampleUrl: "/prezentacje/przyklad.pdf" },
];
const emptyPresentation = (): PresentationItem => ({ id: "", title: "", goal: "", status: "Pomysł", slides: [""], link: "" });
export function PresentationsPage() {
    const [items, setItems] = useStoredState<PresentationItem[]>("media:presentations:v2", presentationSamples);
    const [draft, setDraft] = useState<PresentationItem | null>(null);
    const [showing, setShowing] = useState<PresentationItem | null>(null);
    const [uploading, setUploading] = useState("");
    const [uploadError, setUploadError] = useState("");
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const [sort, setSort] = useState("title");
    const shown = useMemo(() => [...items].filter((item) => (filter === "Wszystkie" || item.status === filter) && `${item.title} ${item.goal} ${item.slides.join(" ")}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === "slides" ? b.slides.length - a.slides.length : sort === "status" ? a.status.localeCompare(b.status, "pl") : a.title.localeCompare(b.title, "pl")), [items, search, filter, sort]);
    const save = (event: FormEvent) => { event.preventDefault(); if (!draft?.title.trim())
        return; const clean = { ...draft, slides: draft.slides.map((slide) => slide.trim()).filter(Boolean) }; setItems((current) => clean.id ? current.map((item) => item.id === clean.id ? clean : item) : [...current, { ...clean, id: newId() }]); setDraft(null); };
    const upload = async (item: PresentationItem, file?: File) => {
        if (!file)
            return;
        setUploadError("");
        if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
            setUploadError("Wgraj plik PDF. PowerPoint i Keynote: Plik → Zapisz jako / Eksportuj → PDF.");
            return;
        }
        if (file.size > MAX_DECK_BYTES) {
            setUploadError("Plik ma ponad 25 MB. Zapisz PDF w mniejszej jakości i wgraj jeszcze raz.");
            return;
        }
        setUploading(item.id);
        try {
            const saved = await saveDeckFile(`prezentacje:plik:${newId()}`, file);
            if (item.file)
                void deleteDeckFile(item.file);
            setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, file: saved, sampleUrl: undefined } : entry));
        }
        catch {
            setUploadError("Nie udało się zapisać pliku. Sprawdź połączenie i spróbuj jeszcze raz.");
        }
        setUploading("");
    };
    return <div className="page workspace-page media-page"><PageHeader icon={Presentation} title="Prezentacje" description="Konspekty, gotowe pliki PDF i pokaz na pełnym ekranie prosto z panelu." addLabel="Dodaj prezentację" onAdd={() => setDraft(emptyPresentation())}/>{uploadError && <p className="deck-error">{uploadError}</p>}<section className="workspace-card"><Toolbar search={search} onSearch={setSearch} filter={filter} onFilter={setFilter} filters={["Wszystkie", ...presentationStatuses]} sort={sort} onSort={setSort} sorts={[{ value: "title", label: "Tytuł A–Z" }, { value: "slides", label: "Najwięcej slajdów" }, { value: "status", label: "Status" }]} count={shown.length}/>{shown.length ? <div className="presentation-grid">{shown.map((item) => <article className="presentation-card" key={item.id}><header><span className="media-item-icon"><Presentation size={18}/></span><Status>{item.status}</Status><Actions title={item.title} onEdit={() => setDraft({ ...item, slides: [...item.slides] })} onDelete={() => confirmDelete(item.title, () => { if (item.file)
        void deleteDeckFile(item.file); setItems((current) => current.filter((entry) => entry.id !== item.id)); })}/></header><h3>{item.title}</h3><p>{item.goal}</p><ol>{item.slides.map((slide, index) => <li key={`${item.id}-${index}`}><span>{index + 1}</span>{slide}</li>)}</ol><div className="deck-actions">{(item.file || item.sampleUrl) ? <button className="primary-button" onClick={() => setShowing(item)}><Play size={14}/>Prezentuj</button> : <span className="deck-placeholder"><LayoutList size={14}/> Wgraj PDF, żeby prezentować</span>}<label className={`secondary-button deck-upload ${uploading === item.id ? "is-busy" : ""}`}><Upload size={14}/>{uploading === item.id ? "Wgrywam…" : item.file ? "Zmień PDF" : "Wgraj PDF"}<input type="file" accept="application/pdf,.pdf" hidden disabled={Boolean(uploading)} onChange={(event) => { void upload(item, event.target.files?.[0]); event.target.value = ""; }}/></label>{item.link && <a className="secondary-button deck-link" href={item.link} target="_blank" rel="noreferrer"><LinkIcon size={14}/>Link</a>}</div>{item.file && <small className="deck-file">{item.file.name} · {(item.file.size / 1024 / 1024).toFixed(1)} MB</small>}</article>)}</div> : <Empty noun="prezentację" onAdd={() => setDraft(emptyPresentation())}/>}</section>{draft && <Modal title={draft.id ? "Edytuj prezentację" : "Nowa prezentacja"} onClose={() => setDraft(null)}><form onSubmit={save}><label>Tytuł<input autoFocus required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })}/></label><label>Cel<textarea rows={3} value={draft.goal} onChange={(event) => setDraft({ ...draft, goal: event.target.value })}/></label><label>Status<select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as PresentationItem["status"] })}>{presentationStatuses.map((status) => <option key={status}>{status}</option>)}</select></label><fieldset className="slides-fieldset"><legend>Lista slajdów</legend>{draft.slides.map((slide, index) => <div className="slide-input" key={index}><span>{index + 1}</span><input value={slide} onChange={(event) => setDraft({ ...draft, slides: draft.slides.map((entry, slideIndex) => slideIndex === index ? event.target.value : entry) })} placeholder="Tytuł lub opis slajdu"/><button type="button" className="icon-button" onClick={() => setDraft({ ...draft, slides: draft.slides.filter((_, slideIndex) => slideIndex !== index) })} aria-label={`Usuń slajd ${index + 1}`}><X size={14}/></button></div>)}<button type="button" className="secondary-button add-slide" onClick={() => setDraft({ ...draft, slides: [...draft.slides, ""] })}><Plus size={14}/>Dodaj slajd</button></fieldset><label>Link (opcjonalnie, np. Canva)<input type="url" value={draft.link} onChange={(event) => setDraft({ ...draft, link: event.target.value })} placeholder="https://…"/></label><FormActions editing={Boolean(draft.id)} onClose={() => setDraft(null)}/></form></Modal>}{showing && <Suspense fallback={null}><PresentationViewer title={showing.title} source={showing.file ?? showing.sampleUrl ?? ""} onClose={() => setShowing(null)}/></Suspense>}</div>;
}
export const PostyPage = PostsPage;
export const PrezentacjePage = PresentationsPage;
