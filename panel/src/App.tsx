import { lazy, Suspense, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { FileSpreadsheet, Handshake, Workflow, Boxes, ShoppingBag, Bell, Moon, Sun, BookOpen, CarFront, CalendarCheck, CalendarDays, Check, Briefcase, HeartPulse, ClipboardList, Library, ListTodo, Pencil, RefreshCw, NotebookPen, StickyNote, Store, ChevronLeft, ChevronRight, CircleDollarSign, Clapperboard, FilePenLine, FileText, FolderKanban, Gauge, Film, Grid2X2, LogOut, Mail, Menu, MonitorCog, PanelLeftClose, PanelLeftOpen, PenSquare, PlaySquare, Presentation, Search, Settings2, ShieldCheck, Sparkles, Target, Trophy, Users, Wallet, X, type LucideIcon, PartyPopper, Bot, Ghost, Repeat, } from "lucide-react";
import { contentItems, type ContentItem, type ContentStatus } from "./data";
import CalendarPage from "./CalendarPage";
import { BudgetPage, GlovoPage, GoalsPage, TeamPage } from "./WorkspacePages";
import { DataScopeContext, useStoredState } from "./store";
import { applyTheme, readTheme, type Theme } from "./theme";
import { BooksPage } from "./BooksPage";
import { FirmaWorkPage } from "./FirmaWorkPage";
import { SubscriptionsPage } from "./SubscriptionsPage";
import { FirmaProjectPage } from "./FirmaProjectsPage";
import { CarPage } from "./CarPage";
import { ReportsPage } from "./ReportsPage";
import { HeroGalaxy } from "./HeroGalaxy";
import { QuickActions, QuickNotesPage } from "./QuickNotes";
import { CustomPage } from "./CustomPage";
import { SidebarNav } from "./SidebarNav";
import { HealthPage } from "./HealthPage";
import { AgentBokPage, AgentStanyPage, AmazonPage, EbayPage, Sklep24DePage, Sklep24PlPage, FirmaHubPage, KauflandPage, WorkflowyAmazonPage } from "./MarketplaceHub";
import { CasePage } from "./AmazonCases";
import { ShoperStorefrontPage } from "./ShoperStorefrontPage";
import { DsPage, FirmaYouTubePage, NotJustUsPage, PostsBlogPage, YouTubePage } from "./MergedPages";
import SettingsPage from "./SettingsPage";
import { DsHeatmap, FirmaHeatmap } from "./ActivityHeatmap";
import { dayLabel, freshText, useFreshness } from "./freshness";
import { customPath, emptyNavLayout, resolveNav, type NavGroup, type NavLayout, type NavStatus, type ResolvedGroup } from "./navLayout";
import { NewsletterPage, PresentationsPage } from "./MediaPages";
import { CollectionsPage, TrainingPage } from "./OperationsPages";
import { FirmaTasksPage, PrivateTasksPage } from "./FirmaTasks";
import { ClientsPage } from "./ClientsPage";
import { DsFilesPage } from "./DsFilesPage";
const NotesPage = lazy(() => import("./NotesPage").then((module) => ({ default: module.NotesPage })));
const VideosPage = lazy(() => import("./VideosPage").then((module) => ({ default: module.VideosPage })));
const BazaPage = lazy(() => import("./baza/BazaPage"));
const ContentStudioPage = lazy(() => import("./ContentStudio").then((module) => ({ default: module.ContentStudioPage })));
const navGroups: NavGroup[] = [
    {
        items: [
            { label: "Pulpit", path: "/", icon: Grid2X2 },
            { label: "Kalendarz", path: "/kalendarz", icon: CalendarDays },
            { label: "Baza wiedzy", path: "/wiedza", icon: BookOpen },
            { label: "Notatki", path: "/notatnik", icon: NotebookPen },
            { label: "Filmy do obejrzenia", path: "/filmy-do-obejrzenia", icon: Clapperboard },
            { label: "Szybkie notatki", path: "/notatki", icon: StickyNote },
            { label: "Zespół", path: "/zespol", icon: Users },
        ],
    },
    {
        label: "DS",
        items: [
            { label: "DS · projekty", path: "/ds", icon: Sparkles },
            { label: "To Do DS", path: "/todo-ds", icon: ListTodo },
            { label: "Ośmiornica", path: "/tresci", icon: Film },
            { label: "YouTube", path: "/youtube", icon: PlaySquare },
            { label: "Posty i blog", path: "/posty", icon: FileText },
            { label: "Newsletter", path: "/newsletter", icon: Mail },
            { label: "Prezentacje", path: "/prezentacje", icon: Presentation },
            { label: "Pliki", path: "/ds-pliki", icon: FileSpreadsheet },
        ],
    },
    {
        label: "Kanały faceless",
        items: [
            { label: "Not Just Us", path: "/not-just-us", icon: Ghost },
        ],
    },
    {
        label: "Praca",
        items: [
            { label: "Panel firmy", path: "/firma", icon: FolderKanban },
            { label: "Sklep (Shoper)", path: "/firma-storefront", icon: Store },
            { label: "Sklep PL (Shopify)", path: "/sklep24-pl", icon: ShoppingBag },
            { label: "Sklep DE (Shopify)", path: "/sklep24-de", icon: ShoppingBag },
            { label: "YouTube firmy", path: "/firma-youtube", icon: PlaySquare },
            { label: "Amazon", path: "/firma-amazon", icon: Store },
            { label: "Kaufland", path: "/firma-kaufland", icon: Store },
            { label: "eBay", path: "/firma-ebay", icon: Store },
            { label: "To Do Praca", path: "/todo-firma", icon: ListTodo },
        ],
    },
    {
        label: "Automatyzacje",
        items: [
            { label: "Agent BOK", path: "/automatyzacje-agent-bok", icon: Bot },
            { label: "Agent Stanów Magazynowych", path: "/automatyzacje-stany", icon: Boxes },
            { label: "Workflowy Amazon", path: "/automatyzacje-amazon", icon: Workflow },
        ],
    },
    {
        label: "Prywatne",
        items: [
            { label: "Raporty", path: "/raporty", icon: ClipboardList },
            { label: "Zdrowie", path: "/zdrowie", icon: HeartPulse },
            { label: "Budżet", path: "/budzet", icon: Wallet },
            { label: "Cele", path: "/cele", icon: Target },
            { label: "Samochód", path: "/samochod", icon: CarFront },
            { label: "Praca dorywcza", path: "/glovo", icon: CircleDollarSign },
            { label: "Godziny pracy", path: "/firma-praca", icon: Briefcase },
            { label: "Subskrypcje", path: "/subskrypcje", icon: Repeat },
            { label: "Klienci", path: "/klienci", icon: Handshake },
            { label: "Książki", path: "/ksiazki", icon: Library },
            { label: "Kolekcje", path: "/kolekcje", icon: BookOpen },
            { label: "Trening", path: "/trening", icon: Trophy },
        ],
    },
    {
        label: "Narzędzia",
        items: [
            { label: "Ustawienia", path: "/system", icon: Settings2 },
        ],
    },
];
function ThemeButton() {
    const [theme, setTheme] = useState<Theme>(readTheme);
    const next: Theme = theme === "jasny" ? "ciemny" : "jasny";
    return <button className="icon-button" onClick={() => { applyTheme(next); setTheme(next); }} aria-label={next === "jasny" ? "Włącz jasny motyw" : "Włącz ciemny motyw"} title={next === "jasny" ? "Jasny motyw" : "Ciemny motyw"}>{theme === "jasny" ? <Moon size={17}/> : <Sun size={17}/>}</button>;
}
function BrandMark() {
    return (<svg className="brand-mark" viewBox="0 0 176 238" aria-hidden="true" focusable="false">
      <rect x="0" y="0" width="52" height="52" rx="12" fill="#8eaaff"/><rect x="62" y="0" width="52" height="52" rx="12" fill="#a29efb"/>
      <rect x="0" y="62" width="52" height="52" rx="12" fill="#a29efb"/><rect x="124" y="62" width="52" height="52" rx="12" fill="#b592f7"/>
      <rect x="0" y="124" width="52" height="52" rx="12" fill="#b592f7"/><rect x="124" y="124" width="52" height="52" rx="12" fill="#f29dbb"/>
      <rect x="0" y="186" width="52" height="52" rx="12" fill="#f29dbb"/><rect x="62" y="186" width="52" height="52" rx="12" fill="#ffb48f"/>
      <polygon points="130.00,14.49 130.00,46.00 161.51,46.00" fill="#ab98f9" stroke="#ab98f9" strokeWidth="12" strokeLinejoin="round"/>
      <polygon points="130.00,192.00 161.51,192.00 130.00,223.51" fill="#f8a8a5" stroke="#f8a8a5" strokeWidth="12" strokeLinejoin="round"/>
    </svg>);
}
const inProgress = new Set(["/budzet", "/cele", "/wiedza", "/tresci", "/ksiazki", "/firma-praca", "/raporty", "/zdrowie", "/firma", "/firma-storefront", "/firma-agent-bok", "/firma-kalkulator"]);
const done = new Set(["/glovo", "/automatyzacja"]);
const recordingHidden = new Set(["/subskrypcje", "/firma-youtube", "/not-just-us", "/sklep24-pl", "/sklep24-de", "/automatyzacje-agent-bok", "/automatyzacje-stany", "/automatyzacje-amazon", "/ds-pliki", "/klienci", "/firma-kalkulator", "/firma-agent-bok", "/notatki", "/zdrowie", "/glovo", "/samochod", "/firma-praca", "/ksiazki", "/kolekcje", "/api-ai", "/todo-ds", "/todo-firma"]);
const builtTabs: Record<string, string> = { "firma praca": "/firma-praca", raporty: "/raporty", zdrowie: "/zdrowie" };
const defaultStatus = (path: string): NavStatus => (done.has(path) ? "green" : inProgress.has(path) ? "orange" : "red");
function Sidebar({ open, collapsed, onClose, onToggle, groups, setLayout }: {
    open: boolean;
    collapsed: boolean;
    onClose: () => void;
    onToggle: () => void;
    groups: ResolvedGroup[];
    setLayout: (next: (current: NavLayout) => NavLayout) => void;
}) {
    const [editing, setEditing] = useState(false);
    return (<>
      {open && <button className="sidebar-backdrop" onClick={onClose} aria-label="Zamknij menu"/>}
      <aside className={`sidebar ${open ? "is-open" : ""} ${collapsed ? "is-collapsed" : ""}`}>
        
        <Link to="/" className="brand brand-link" aria-label="Pulpit" onClick={(event) => { const aside = event.currentTarget.closest("aside"); aside?.scrollTo({ top: 0, behavior: "smooth" }); aside?.querySelectorAll("nav").forEach((nav) => nav.scrollTo({ top: 0, behavior: "smooth" })); window.scrollTo({ top: 0, behavior: "smooth" }); onClose(); }}>
          <BrandMark />
          <div><strong>Dawid Szolc</strong><small>panel</small></div>
        </Link>
        <SidebarNav groups={groups} setLayout={setLayout} editing={editing} collapsed={collapsed} onClose={onClose}/>
        <div className="sidebar-footer">
          {!collapsed && <button className={`sidebar-collapse sidebar-edit ${editing ? "is-on" : ""}`} onClick={() => setEditing((value) => !value)}>{editing ? <Check size={16}/> : <Pencil size={16}/>}<span>{editing ? "Gotowe" : "Edytuj menu"}</span></button>}
          <button className="sidebar-collapse" onClick={onToggle} aria-label={collapsed ? "Rozwiń menu" : "Zwiń menu"}>{collapsed ? <PanelLeftOpen size={16}/> : <PanelLeftClose size={16}/>}<span>{collapsed ? "Rozwiń" : "Zwiń"}</span></button>
        </div>
      </aside>
    </>);
}
const pageLabels = Object.fromEntries(navGroups.flatMap((group) => group.items).map((item) => [item.path, item.label]));
function RefreshButton() {
    const [busy, setBusy] = useState(false);
    const refresh = async () => {
        setBusy(true);
        try {
            await fetch("/", { cache: "reload" });
            if ("caches" in window)
                await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
        }
        catch { }
        window.location.reload();
    };
    return <button className={`icon-button refresh-button ${busy ? "is-busy" : ""}`} onClick={refresh} disabled={busy} aria-label="Odśwież panel" title="Odśwież panel"><RefreshCw size={16}/></button>;
}
const crumbAliases: Record<string, [
    string,
    string
]> = { "/automatyzacja": ["/ds", "Automatyzacje"], "/komentarze": ["/youtube", "Komentarze"], "/youtube-kanal": ["/youtube", "Kanał"], "/rss": ["/posty", "Kanał RSS"], "/blog": ["/posty", "Artykuły"] };
function Topbar({ onMenu, onSearch, groups, recording }: {
    onMenu: () => void;
    onSearch: () => void;
    groups: ResolvedGroup[];
    recording: boolean;
}) {
    const location = useLocation();
    const parts = location.pathname.split("/").filter(Boolean);
    const base = `/${parts[0] ?? ""}`;
    const alias = crumbAliases[base];
    const current = groups.flatMap((group) => group.items).find((item) => item.path === (base === "/karta" ? location.pathname : alias?.[0] ?? base));
    const title = current?.label ?? (base === "/projekt" ? "Plan projektu" : "DOS OS");
    const crumbs: {
        label: string;
        to?: string;
    }[] = location.pathname === "/" ? [{ label: "Pulpit" }] : [{ label: "Pulpit", to: "/" }];
    if (location.pathname !== "/") {
        const sub = alias ? alias[1] : parts.length > 1 && base !== "/karta" ? "Szczegóły" : "";
        crumbs.push(sub && current ? { label: title, to: current.path } : { label: title });
        if (sub)
            crumbs.push({ label: sub });
    }
    const Icon = current?.icon ?? (base === "/projekt" ? FileText : Grid2X2);
    return (<header className="topbar">
      <div className="page-title">
        <button className="icon-button mobile-menu" onClick={onMenu} aria-label="Otwórz menu"><Menu size={20}/></button>
        <span className="page-title-icon"><Icon size={20}/></span>
        <div><h1>{title}</h1><nav className="crumbs" aria-label="Okruszki">{crumbs.map((crumb, index) => <span key={index}>{index > 0 && <i>/</i>}{crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : <b>{crumb.label}</b>}</span>)}</nav></div>
      </div>
      <div className="topbar-actions">
        {recording && <span className="recording-badge"><span />Tryb nagrywania</span>}
        <button className="command-search" onClick={onSearch}><Search size={15}/><span>Szukaj, uruchom, przejdź...</span><kbd>Ctrl K</kbd></button>
        <span className="online-dot" title="Interfejs dostępny"/>
        <RefreshButton />
        <ThemeButton />
        <Link className="icon-button" to="/kalendarz" aria-label="Zobacz nadchodzące wydarzenia"><Bell size={17}/></Link>
        {!import.meta.env.DEV && <button className="icon-button" onClick={() => window.dispatchEvent(new Event("dos-os:logout"))} aria-label="Wyloguj się"><LogOut size={17}/></button>}
      </div>
    </header>);
}
function CommandPalette({ open, onClose, groups }: {
    open: boolean;
    onClose: () => void;
    groups: ResolvedGroup[];
}) {
    const navigate = useNavigate();
    const [query, setQuery] = useState("");
    const choices = useMemo(() => {
        const modules = groups.flatMap((group) => group.items).map((item) => ({ ...item, commandLabel: item.label }));
        const create = groups.flatMap((group) => group.items).filter((item) => !["/", "/system", "/polaczenia"].includes(item.path)).map((item) => ({ ...item, commandLabel: `Dodaj w: ${item.label}` }));
        return [...modules, ...create].filter((item) => item.commandLabel.toLowerCase().includes(query.toLowerCase())).slice(0, 18);
    }, [groups, query]);
    if (!open)
        return null;
    return (<div className="modal-layer" onMouseDown={onClose}>
      <div className="command-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="command-input"><Search size={18}/><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Wpisz nazwę modułu..."/><button onClick={onClose}><X size={18}/></button></div>
        <div className="command-results">
          {choices.map((item, index) => { const Icon = item.icon; return <button key={`${item.path}-${index}`} onClick={() => { navigate(item.path); onClose(); }}><Icon size={17}/><span>{item.commandLabel}</span><ChevronRight size={15}/></button>; })}
        </div>
      </div>
    </div>);
}
function Card({ children, className = "" }: {
    children: ReactNode;
    className?: string;
}) {
    return <section className={`card ${className}`}>{children}</section>;
}
function SectionHeading({ icon: Icon, title, action }: {
    icon: LucideIcon;
    title: string;
    action?: ReactNode;
}) {
    return <div className="section-heading"><div><span><Icon size={15}/></span><h2>{title}</h2></div>{action}</div>;
}
function FreshnessCard() {
    const { items, skip } = useFreshness();
    return <Card className="fresh-card">
    <SectionHeading icon={CalendarCheck} title="Wpisy na bieżąco" action={<span className="counter">{items.every((item) => item.state === "ok") ? "WSZYSTKO OK" : `${items.filter((item) => item.state !== "ok").length} DO UZUPEŁNIENIA`}</span>}/>
    <div className="fresh-grid">{items.map((item) => <div key={item.id} className={`fresh-tile is-${item.state}`}>
      <Link to={item.to} className="fresh-head"><i /><strong>{item.label}</strong><ChevronRight size={15}/></Link>
      <p className="fresh-text">{item.state === "ok" && <span className="fresh-badge" aria-hidden="true"><PartyPopper size={14}/></span>}{freshText(item)}</p>
      {item.missing.length > 0 && <div className="fresh-days">{item.missing.map((day) => <button key={day} onClick={() => skip(item.id, day)} title="Dodaje pusty wpis na ten dzień: 0 zł w Budżecie, 0 h w Godzinach pracy, „Nic” w Raportach">{dayLabel(day)} · nic nie było</button>)}</div>}
    </div>)}
    </div>
  </Card>;
}
function Dashboard() {
    const recording = useContext(DataScopeContext) === "demo";
    const [crumbNote, setCrumbNote] = useStoredState("pulpit:okruszek", "");
    const [lastPage] = useState(() => {
        try {
            return JSON.parse(window.localStorage.getItem("dos-os:last-page") || "null") as {
                path: string;
                label: string;
            } | null;
        }
        catch {
            return null;
        }
    });
    const today = new Date();
    const dateText = new Intl.DateTimeFormat("pl-PL", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(today);
    return (<div className="page dashboard-page">
      <Card className="hero-card">
        <div><p>{dateText}</p><h2>Dzień dobry, Dawid. <span>✦</span></h2><small>Twoje sprawy w jednym miejscu.</small></div>
        <HeroGalaxy />
      </Card>
      {!recording && <QuickActions />}
      {!recording && <div className="dashboard-shortcuts" aria-label="Skróty"><Link to="/budzet"><Wallet size={17}/><span><strong>Budżet</strong><small>Bilans i pule</small></span><ChevronRight size={15}/></Link><Link to="/glovo"><CircleDollarSign size={17}/><span><strong>Praca dorywcza</strong><small>Sesje i zarobek</small></span><ChevronRight size={15}/></Link><Link to="/firma-praca"><Briefcase size={17}/><span><strong>Godziny pracy</strong><small>Godziny i wypłata</small></span><ChevronRight size={15}/></Link><Link to="/todo-firma"><ListTodo size={17}/><span><strong>To Do Praca</strong><small>Lista zadań</small></span><ChevronRight size={15}/></Link><Link to="/todo-ds"><ListTodo size={17}/><span><strong>To Do DS</strong><small>Lista zadań</small></span><ChevronRight size={15}/></Link></div>}
      <div className="breadcrumb-card is-editable"><span className="breadcrumb-icon"><Sparkles size={18}/></span><span><small>OKRUSZEK · NA CZYM SKOŃCZYŁEM</small><textarea className="breadcrumb-input" rows={1} value={crumbNote} onChange={(event) => setCrumbNote(event.target.value)} placeholder="Wpisz, na czym skończyłeś i od czego zaczniesz następnym razem…" aria-label="Okruszek — notatka"/><em>Ostatnio otwarte: {!recording && lastPage?.label && lastPage.path !== "/" ? lastPage.label : "DOS OS — sprawy projektu"}</em></span><Link to={!recording && lastPage?.path && lastPage.path !== "/" ? lastPage.path : "/ds"} className="breadcrumb-go" aria-label="Wróć do ostatniego miejsca" title="Wróć do ostatniego miejsca"><ChevronRight size={19}/></Link></div>
      {!recording && <FreshnessCard />}
      {!recording && <div className="heat-pair"><FirmaHeatmap /><DsHeatmap /></div>}
    </div>);
}
function StatusPill({ status }: {
    status: ContentStatus;
}) {
    const slug = status.toLowerCase().replace("ó", "o").replace("ż", "z");
    return <span className={`status-pill ${slug}`}>{status}</span>;
}
function contentDateToIso(value: string): string {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value))
        return value;
    const old = value.match(/^(\d{1,2}) września (\d{4})$/);
    return old ? `${old[2]}-09-${old[1].padStart(2, "0")}` : "";
}
function TypeIcon({ type }: {
    type: ContentItem["type"];
}) {
    const icons: Record<ContentItem["type"], LucideIcon> = { Video: Film, Blog: FileText, Post: PenSquare, Shorts: Clapperboard, Newsletter: Mail, Prezentacja: Presentation };
    const Icon = icons[type];
    return <Icon size={15}/>;
}
const contentConfig: Record<string, {
    title: string;
    type: ContentItem["type"];
}> = {
    youtube: { title: "YouTube Studio", type: "Video" }, posty: { title: "Posty", type: "Post" }, newsletter: { title: "Newsletter", type: "Newsletter" }, blog: { title: "Blog", type: "Blog" }, shorts: { title: "Shorts", type: "Shorts" }, prezentacje: { title: "Prezentacje", type: "Prezentacja" },
};
function BlogDetail() {
    const { id } = useParams();
    const [allItems, setAllItems] = useStoredState<ContentItem[]>("content", import.meta.env.DEV ? contentItems : []);
    const item = allItems.find((entry) => entry.id === id);
    const [editing, setEditing] = useState(false);
    const [message, setMessage] = useState("");
    if (!item)
        return <div className="page"><div className="empty-state"><FileText size={28}/><strong>Nie znaleziono wpisu</strong><Link to="/blog" className="primary-button">Wróć do bloga</Link></div></div>;
    const save = (field: keyof ContentItem, value: string) => setAllItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, [field]: value } : entry));
    return (<div className="page editor-page">
      <div className="editor-toolbar"><Link to="/blog" className="icon-button" aria-label="Wróć do bloga"><ChevronLeft size={18}/></Link><StatusPill status={item.status}/><strong>{item.title}</strong><span>{item.body?.split(/\s+/).filter(Boolean).length ?? 0} sł.</span><div className="spacer"/><button className="secondary-button" onClick={() => setEditing(false)}>Podgląd</button><button className="warning-button" onClick={() => setEditing(true)}><FilePenLine size={15}/>Edytuj</button><button className="primary-button" onClick={() => { setAllItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "Gotowy" } : entry)); setMessage("Wpis oznaczono jako gotowy. Publikacja WordPress wymaga połączenia w Panelu systemowym."); }}>Oznacz jako gotowy</button></div>
      {message && <div className="content-connection"><ShieldCheck size={17}/><span>{message}</span><button className="icon-button" onClick={() => setMessage("")} aria-label="Zamknij komunikat"><X size={14}/></button></div>}
      <div className="editor-grid">
        <Card className="article-preview">{editing ? <div className="article-edit"><label>Tytuł wpisu<input value={item.title} onChange={(event) => save("title", event.target.value)}/></label><label>Treść wpisu<textarea value={item.body ?? ""} onChange={(event) => save("body", event.target.value)} rows={20} placeholder="Napisz treść artykułu..."/></label><button className="primary-button" onClick={() => setEditing(false)}><Check size={15}/>Zapisane · pokaż podgląd</button></div> : <><h1>{item.title}</h1><div className="article-cover"><div className="cover-symbol"><Sparkles size={48}/></div><div><strong>DOS OS</strong><span>Automatyzacja firmy krok po kroku</span></div></div>{item.body ? item.body.split("\n").filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>) : <div className="article-draft-hint"><FilePenLine size={25}/><strong>Wpis czeka na treść</strong><p>Kliknij „Edytuj”, aby przygotować artykuł. Tytuł jest na razie przykładowy.</p></div>}</>}</Card>
        <aside className="editor-side"><Card><div className="thumbnail-preview"><Sparkles size={28}/><strong>DOS OS</strong></div><small>Miejsce na miniaturę wpisu</small></Card><Card><SectionHeading icon={Search} title="SEO"/><label>Meta Title <span>{(item.metaTitle || item.title).length}/60</span><input value={item.metaTitle ?? item.title} onChange={(event) => save("metaTitle", event.target.value)}/></label><label>Meta Description <span>{(item.metaDescription || "").length}/160</span><textarea value={item.metaDescription ?? ""} onChange={(event) => save("metaDescription", event.target.value)} placeholder="Opis widoczny w wyszukiwarce"/></label><div className="seo-score"><span>Stan opisu</span><strong>{item.metaDescription ? "Wpisany" : "Brak"}</strong></div></Card><Card><SectionHeading icon={MonitorCog} title="Publikacja"/><div className="integration-row"><span className="integration-dot"/>WordPress · dawidszolc.pl <b>niepołączono</b></div><Link to="/polaczenia" className="secondary-button wide">Przygotuj połączenie</Link></Card></aside>
      </div>
    </div>);
}
function ContentDetail() {
    const { id } = useParams();
    const [allItems, setAllItems] = useStoredState<ContentItem[]>("content", import.meta.env.DEV ? contentItems : []);
    const item = allItems.find((entry) => entry.id === id);
    if (!item)
        return <NotFound />;
    const back = Object.entries(contentConfig).find(([, config]) => config.type === item.type)?.[0] ?? "ds";
    const save = (field: keyof ContentItem, value: string) => setAllItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, [field]: value } : entry));
    return <div className="page workspace-page"><div className="editor-toolbar"><Link to={`/${back}`} className="icon-button" aria-label="Wróć do listy"><ChevronLeft size={18}/></Link><span className="soft-tag">{item.type}</span><strong>{item.title}</strong></div><div className="workspace-header"><div className="workspace-icon"><TypeIcon type={item.type}/></div><div><h2>Plan projektu</h2><p>Uzupełnij szczegóły, aby łatwo wrócić do pracy i przekazać ją zespołowi.</p></div></div><section className="workspace-card content-detail-form"><label>Tytuł<input value={item.title} onChange={(event) => save("title", event.target.value)}/></label><div className="form-row"><label>Planowana data<input type="date" value={contentDateToIso(item.date)} onChange={(event) => save("date", event.target.value)}/></label><label>Cel<input value={item.goal} onChange={(event) => save("goal", event.target.value)}/></label></div><label>Etap<select value={item.status} onChange={(event) => save("status", event.target.value)}>{["Pomysł", "Przygotowanie", "Montaż", "Szkic", "Recenzja", "Gotowy", "Opublikowany"].map((status) => <option key={status}>{status}</option>)}</select></label><label>Opis, scenariusz lub lista kroków<textarea rows={14} value={item.body ?? ""} onChange={(event) => save("body", event.target.value)} placeholder="Zapisz pomysł, materiały, kroki i linki potrzebne do projektu..."/></label><p className="module-help">Zmiany zapisują się automatycznie. Status „Opublikowany” jest ręczną informacją; panel sam niczego nie wysyła.</p></section></div>;
}
function NotFound() {
    return <div className="page"><div className="empty-state"><Gauge size={34}/><strong>Nie znaleziono strony</strong><Link to="/" className="primary-button">Wróć na pulpit</Link></div></div>;
}
export default function App() {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.localStorage.getItem("dos-os:sidebar-collapsed") === "true");
    const [commandOpen, setCommandOpen] = useState(false);
    const [syncError, setSyncError] = useState(false);
    const [recordingMode, setRecordingMode] = useStoredState("system:recording-mode", () => new URLSearchParams(window.location.search).get("recording") === "1", { scoped: false });
    const [liveLayout, setLiveLayout, liveLayoutReady] = useStoredState<NavLayout>("nav:layout", emptyNavLayout, { scoped: false });
    const [demoLayout, setDemoLayout, demoLayoutReady] = useStoredState<NavLayout>("demo:nav:layout", emptyNavLayout, { scoped: false });
    const navLayout = recordingMode ? demoLayout : liveLayout;
    const setNavLayout = recordingMode ? setDemoLayout : setLiveLayout;
    const navReady = recordingMode ? demoLayoutReady : liveLayoutReady;
    const groups = useMemo(() => {
        const resolved = resolveNav(navGroups, navLayout, defaultStatus, StickyNote, "Prywatne");
        if (!recordingMode)
            return resolved;
        return resolved.filter((group) => group.label !== "Firma").map((group) => ({ ...group, items: group.items.filter((item) => !recordingHidden.has(item.path)) })).filter((group) => group.items.length > 0);
    }, [navLayout, recordingMode]);
    const location = useLocation();
    useEffect(() => {
        if (!navReady || navLayout.labels?.["/firma"] !== "Firma Projekty")
            return;
        setNavLayout((current) => { const labels = { ...(current.labels ?? {}) }; delete labels["/firma"]; return { ...current, labels }; });
    }, [navReady, navLayout.labels, setNavLayout]);
    useEffect(() => {
        if (!navReady)
            return;
        const built = (navLayout.custom ?? []).map((tab) => ({ tab, path: builtTabs[tab.label.trim().toLowerCase().replace(/\s+/g, " ")] })).filter((item) => item.path);
        if (!built.length)
            return;
        setNavLayout((current) => {
            let order = current.order;
            const status = { ...current.status };
            built.forEach(({ tab, path }) => { const old = customPath(tab.id); order = order.some((entry) => entry.path === path) ? order.filter((entry) => entry.path !== old) : order.map((entry) => (entry.path === old ? { ...entry, path } : entry)); status[path] ??= "orange"; delete status[old]; });
            const moved = { ...current.moved, ...Object.fromEntries(built.map(({ tab, path }) => [tab.id, path])) };
            return { ...current, custom: current.custom.filter((tab) => !built.some((item) => item.tab.id === tab.id)), order, status, moved };
        });
    }, [navReady, navLayout.custom, setNavLayout]);
    useEffect(() => { const show = () => setSyncError(true); window.addEventListener("dos-os:sync-error", show); return () => window.removeEventListener("dos-os:sync-error", show); }, []);
    useEffect(() => { window.localStorage.setItem("dos-os:sidebar-collapsed", String(sidebarCollapsed)); }, [sidebarCollapsed]);
    useEffect(() => {
        const base = `/${location.pathname.split("/").filter(Boolean)[0] ?? ""}`;
        if (base !== "/")
            window.localStorage.setItem("dos-os:last-page", JSON.stringify({ path: location.pathname, label: pageLabels[base] ?? "Ostatnia strona" }));
    }, [location.pathname]);
    useEffect(() => {
        const handleKey = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
                event.preventDefault();
                setCommandOpen(true);
            }
            if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "m") {
                event.preventDefault();
                setRecordingMode((value) => !value);
            }
            if (event.key === "Escape")
                setCommandOpen(false);
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, []);
    return (<DataScopeContext.Provider value={recordingMode ? "demo" : "live"}><div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""} ${recordingMode ? "recording-mode" : ""}`}>
      <Sidebar open={sidebarOpen} collapsed={sidebarCollapsed} onClose={() => setSidebarOpen(false)} onToggle={() => { if (window.matchMedia("(max-width: 1050px)").matches)
        setSidebarOpen(false);
    else
        setSidebarCollapsed((value) => !value); }} groups={groups} setLayout={setNavLayout}/>
      <main className="main-shell">
        <Topbar onMenu={() => setSidebarOpen(true)} onSearch={() => setCommandOpen(true)} groups={groups} recording={recordingMode}/>
        {syncError && <div className="sync-warning"><ShieldCheck size={16}/><span>Nie udało się zapisać lub odczytać danych z serwera. Odśwież stronę po sprawdzeniu połączenia.</span><button onClick={() => setSyncError(false)} aria-label="Zamknij"><X size={15}/></button></div>}
        <Routes key={recordingMode ? "demo" : "live"}>
          <Route path="/" element={<Dashboard />}/>
          <Route path="/kalendarz" element={<CalendarPage />}/>
          <Route path="/notatnik" element={<Suspense fallback={<div className="page">Ładowanie…</div>}><NotesPage /></Suspense>}/>
          <Route path="/filmy-do-obejrzenia" element={<Suspense fallback={<div className="page">Ładowanie…</div>}><VideosPage /></Suspense>}/>
          <Route path="/notatki" element={<QuickNotesPage />}/>
          <Route path="/tresci" element={<Suspense fallback={<div className="page">Ładowanie…</div>}><ContentStudioPage /></Suspense>}/>
          <Route path="/youtube" element={<YouTubePage />}/>
          <Route path="/not-just-us" element={<NotJustUsPage />}/>
          <Route path="/youtube-kanal" element={<YouTubePage />}/>
          <Route path="/posty" element={<PostsBlogPage />}/>
          <Route path="/newsletter" element={<NewsletterPage />}/>
          <Route path="/blog" element={<PostsBlogPage />}/>
          <Route path="/blog/:id" element={<BlogDetail />}/>
          <Route path="/projekt/:id" element={<ContentDetail />}/>
          <Route path="/shorts" element={<Navigate to="/tresci" replace/>}/>
          <Route path="/prezentacje" element={<PresentationsPage />}/>
          <Route path="/finanse" element={<Navigate to="/firma" replace/>}/>
          <Route path="/produkty" element={<Navigate to="/todo-firma" replace/>}/>
          <Route path="/reklamy" element={<Navigate to="/firma" replace/>}/>
          <Route path="/afiliacja" element={<Navigate to="/firma" replace/>}/>
          <Route path="/komentarze" element={<YouTubePage initial="komentarze"/>}/>
          <Route path="/tier-lists" element={<Navigate to="/" replace/>}/>
          <Route path="/rss" element={<PostsBlogPage initial="rss"/>}/>
          <Route path="/wiedza" element={<Suspense fallback={<div className="page">Ładowanie…</div>}><BazaPage /></Suspense>}/>
          <Route path="/coaching" element={<Navigate to="/" replace/>}/>
          <Route path="/trening" element={<TrainingPage />}/>
          <Route path="/ds-pliki" element={recordingMode ? <Navigate to="/" replace/> : <DsFilesPage />}/>
          <Route path="/klienci" element={recordingMode ? <Navigate to="/" replace/> : <ClientsPage />}/>
          <Route path="/kolekcje" element={recordingMode ? <Navigate to="/" replace/> : <CollectionsPage />}/>
          <Route path="/budzet" element={<BudgetPage />}/>
          <Route path="/cele" element={<GoalsPage />}/>
          <Route path="/glovo" element={recordingMode ? <Navigate to="/" replace/> : <GlovoPage />}/>
          <Route path="/ksiazki" element={recordingMode ? <Navigate to="/" replace/> : <BooksPage />}/>
          <Route path="/firma-praca" element={recordingMode ? <Navigate to="/" replace/> : <FirmaWorkPage />}/>
          <Route path="/subskrypcje" element={recordingMode ? <Navigate to="/" replace/> : <SubscriptionsPage />}/>
          <Route path="/raporty" element={<ReportsPage />}/>
          <Route path="/zdrowie" element={recordingMode ? <Navigate to="/" replace/> : <HealthPage />}/>
          <Route path="/api-ai" element={<Navigate to="/system" replace/>}/>
          <Route path="/karta/:id" element={<CustomPage layout={navLayout} setLayout={setNavLayout}/>}/>
          <Route path="/samochod" element={recordingMode ? <Navigate to="/" replace/> : <CarPage />}/>
          <Route path="/zespol" element={<TeamPage />}/>
          <Route path="/ds" element={<DsPage />}/>
          <Route path="/todo-ds" element={recordingMode ? <Navigate to="/" replace/> : <PrivateTasksPage />}/>
          <Route path="/automatyzacja" element={<DsPage initial="automatyzacje"/>}/>
          <Route path="/firma" element={recordingMode ? <Navigate to="/" replace/> : <FirmaHubPage />}/>
          <Route path="/firma-projekty" element={<Navigate to="/firma" replace/>}/>
          <Route path="/firma-projekty/:id" element={recordingMode ? <Navigate to="/" replace/> : <FirmaProjectPage />}/>
          <Route path="/firma-storefront" element={recordingMode ? <Navigate to="/" replace/> : <ShoperStorefrontPage />}/>
          <Route path="/firma-agent-bok" element={<Navigate to="/automatyzacje-agent-bok" replace/>}/>
          <Route path="/firma-kalkulator" element={<Navigate to="/firma-storefront" replace state={{ view: "kalkulator" }}/>}/>
          <Route path="/sklep24-pl" element={recordingMode ? <Navigate to="/" replace/> : <Sklep24PlPage />}/>
          <Route path="/sklep24-de" element={recordingMode ? <Navigate to="/" replace/> : <Sklep24DePage />}/>
          <Route path="/firma-youtube" element={recordingMode ? <Navigate to="/" replace/> : <FirmaYouTubePage />}/>
          <Route path="/automatyzacje-agent-bok" element={recordingMode ? <Navigate to="/" replace/> : <AgentBokPage />}/>
          <Route path="/automatyzacje-stany" element={recordingMode ? <Navigate to="/" replace/> : <AgentStanyPage />}/>
          <Route path="/automatyzacje-amazon" element={recordingMode ? <Navigate to="/" replace/> : <WorkflowyAmazonPage />}/>
          <Route path="/firma-amazon" element={recordingMode ? <Navigate to="/" replace/> : <AmazonPage />}/>
          <Route path="/firma-amazon/case/:id" element={recordingMode ? <Navigate to="/" replace/> : <CasePage marketId="amazon"/>}/>
          <Route path="/firma-kaufland/case/:id" element={recordingMode ? <Navigate to="/" replace/> : <CasePage marketId="kaufland"/>}/>
          <Route path="/firma-ebay/case/:id" element={recordingMode ? <Navigate to="/" replace/> : <CasePage marketId="ebay"/>}/>
          <Route path="/firma-kaufland" element={recordingMode ? <Navigate to="/" replace/> : <KauflandPage />}/>
          <Route path="/firma-ebay" element={recordingMode ? <Navigate to="/" replace/> : <EbayPage />}/>
          <Route path="/todo-firma" element={recordingMode ? <Navigate to="/" replace/> : <FirmaTasksPage />}/>
          <Route path="/polaczenia" element={<Navigate to="/system" replace/>}/>
          <Route path="/kanban" element={<Navigate to="/" replace/>}/>
          <Route path="/system" element={<SettingsPage recording={recordingMode} onRecordingChange={setRecordingMode}/>}/>
          <Route path="*" element={<NotFound />}/>
        </Routes>
      </main>
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} groups={groups}/>
    </div></DataScopeContext.Provider>);
}
