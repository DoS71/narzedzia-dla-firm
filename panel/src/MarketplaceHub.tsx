import { createContext, Fragment, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { LifeBuoy, BarChart3, FileDown, FolderKanban, Factory, Building2, Calculator, Wallet, AlertTriangle, Bot, CalendarDays, ClipboardCheck, Gavel, LayoutDashboard, Link2, Repeat, UserRound, BookOpen, CalendarClock, CalendarRange, CheckSquare, ExternalLink, FileSpreadsheet, Upload, Check, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, ImageIcon, ListCollapse, Network, ClipboardList, List, ListTodo, Orbit, Package, Pencil, Plus, RotateCcw, Search, ShoppingBag, Trash2, Users, X, type LucideIcon, Gauge, Bell, GraduationCap, Truck, Tag, Megaphone, Activity, Crown, Workflow, GitCommitHorizontal, FlaskConical, KeyRound, Lightbulb, Puzzle, Percent, Headphones } from "lucide-react";
import { DataScopeContext, isoDate, loadBlob, newId, saveBlob, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
import { MarketplacePage } from "./OperationsPages";
import { RichNoteEditor } from "./NotesPage";
import { PriceCalendar } from "./PriceCalendar";
import { amazonCadence, CadenceView, ebayCadence, kauflandCadence, type CadenceItem } from "./CadenceView";
import { AccessView, AutomationOverview, AutomationStats, ChangesView, IdeasView, IncidentsView, TestsView, WorkflowsView, type AutoWorkflow } from "./AutomationTools";
import { AutomationPage } from "./AutomationPage";
import { ClaudeConnector } from "./ClaudeConnector";
import { amazonProcedures, ProceduresView } from "./ProceduresView";
import { amazonDecisions, DecisionsView } from "./DecisionsView";
import { AmazonDashboard, MarketDashboard } from "./AmazonDashboard";
import { AmazonReportTool } from "./AmazonReportTool";
import { OrdersTable, RatingTable } from "./OrdersTable";
import { meetingSeeds } from "./hubSeeds";
import { hubTaskScope, TaskBoard, useFirmaTasks, WeekPlan } from "./FirmaTasks";
import { firmaProcedures } from "./firmaProcedures";
import { amazonBokProcedures } from "./amazonBok";
import { HolidayCalendar } from "./HolidayCalendar";
import { ProducerPricesView, RemanentView } from "./RemanentView";
import { InvoicesView } from "./InvoicesView";
import { ItRechtView } from "./ItRechtView";
import { PlannedView } from "./PlannedView";
import { AppsView, DiscountsView } from "./ShopTools";
import { PrimeView } from "./PrimeView";
import { CasesView } from "./AmazonCases";
import { AiChatsView } from "./AiChats";
import { FirmaProjectsPage } from "./FirmaProjectsPage";
import { KauflandDashboard, useKauflandWeek } from "./KauflandDashboard";
import { amazonPayouts, PayoutsView } from "./PayoutsView";
import { needsNotion, nextSource, SourceBadge, touchedSource } from "./SourceBadge";
import { amazonKnowledge, amazonKnowledgeCategories } from "./knowledgeSeeds";
import type { MapNote } from "./KnowledgeMap";
import { diffPriceLists, issuesOf, parsePriceList, statusInfo, type PriceDiff, type PriceList, type PriceStatus } from "./priceList";
import { baseSku } from "./amazonReports";
const KnowledgeMap = lazy(() => import("./KnowledgeMap"));
type View = "pulpit" | "kalendarz" | "cennik" | "ceny" | "wiedza" | "todo" | "spotkania" | "asortyment" | "linki" | "regularne" | "zespol" | "procedury" | "ustalenia" | "zamowienia";
export type ExtraView = {
    id: string;
    label: string;
    icon: LucideIcon;
    after: View;
    render: (go: (view: string) => void) => ReactNode;
};
export type Meeting = {
    id: string;
    date: string;
    kind: "Spotkanie" | "Konsultacja";
    with: string;
    topic: string;
    notes: string;
    actions?: string;
    rich?: boolean;
};
type ProductStatus = "Do dodania" | "W trakcie" | "Dodane";
type TaskStatus = "done" | "inprog" | "no";
type ProductTask = {
    id: string;
    text: string;
    status?: TaskStatus;
    done?: boolean;
    skip?: boolean;
    list?: string;
    note?: string;
    kids?: Record<string, TaskStatus | "skip">;
    kidSkus?: string[];
    extraKids?: string[];
    kidNotes?: Record<string, string>;
};
type KidSku = {
    sku: string;
    variant?: string;
    status?: PriceStatus;
};
type SkuCatalog = {
    family: (sku: string) => KidSku[];
    info: (sku: string) => KidSku | undefined;
};
const taskStatus = (task: ProductTask): TaskStatus => task.status ?? (task.done ? "done" : task.skip ? "no" : "inprog");
const kidStatus = (value?: TaskStatus | "skip"): TaskStatus => (value === "skip" ? "no" : value ?? "inprog");
const kidsFor = (task: ProductTask, catalog: SkuCatalog): KidSku[] => {
    if (task.list)
        return [];
    const own = task.kidSkus ? task.kidSkus.map((sku) => catalog.info(sku) ?? { sku }) : catalog.family(task.text);
    const kids = [...own, ...(task.extraKids ?? []).filter((sku) => !own.some((kid) => kid.sku === sku)).map((sku) => catalog.info(sku) ?? { sku })];
    return !kids.length || kids.some((kid) => kid.sku === task.text) ? kids : [catalog.info(task.text) ?? { sku: task.text }, ...kids];
};
const kidValue = (task: ProductTask, sku: string): TaskStatus => kidStatus(task.kids?.[sku]);
const progressOf = (tasks: ProductTask[], catalog: SkuCatalog) => {
    const counts: Record<TaskStatus, number> = { done: 0, inprog: 0, no: 0 };
    tasks.forEach((task) => { const kids = kidsFor(task, catalog); if (!kids.length)
        counts[taskStatus(task)] += 1; kids.forEach((kid) => { counts[kidValue(task, kid.sku)] += 1; }); });
    const total = counts.done + counts.inprog + counts.no;
    return { ...counts, total, closed: total - counts.inprog };
};
const variantLabel = (parent: string, sku: string) => { if (!sku.startsWith(parent))
    return undefined; const rest = sku.slice(parent.length); return !rest || rest === "1" ? "1szt" : rest; };
const nextStatus: Record<TaskStatus, TaskStatus> = { inprog: "done", done: "no", no: "inprog" };
const taskStatusInfo: Record<TaskStatus, {
    label: string;
    color: string;
}> = { done: { label: "Dodane", color: "#66d39a" }, inprog: { label: "W trakcie", color: "#5aa9ff" }, no: { label: "No", color: "#7c8598" } };
function StatusPill({ status, onClick }: {
    status: TaskStatus;
    onClick: () => void;
}) {
    return <button type="button" className={`task-pill is-${status}`} onClick={onClick} title="Kliknij, żeby zmienić status">{taskStatusInfo[status].label}</button>;
}
type Priority = "Wysoki" | "Średni" | "Niski";
const priorities: {
    id: Priority;
    color: string;
}[] = [{ id: "Wysoki", color: "#ff7a6b" }, { id: "Średni", color: "#ffc061" }, { id: "Niski", color: "#8fb4ff" }];
type Product = {
    id: string;
    name: string;
    status: ProductStatus;
    sku?: string;
    asin?: string;
    link?: string;
    note?: string;
    updated?: string;
    priority?: Priority;
    tasks?: ProductTask[];
    order?: number;
    muted?: boolean;
};
const views: {
    id: View;
    label: string;
    icon: LucideIcon;
}[] = [
    { id: "pulpit", label: "Pulpit", icon: LayoutDashboard }, { id: "kalendarz", label: "Kalendarz", icon: CalendarDays }, { id: "cennik", label: "Cennik", icon: FileSpreadsheet }, { id: "ceny", label: "Zmiany cen", icon: CalendarRange }, { id: "wiedza", label: "Baza wiedzy", icon: BookOpen }, { id: "todo", label: "To do", icon: ListTodo }, { id: "spotkania", label: "Spotkania", icon: Users },
    { id: "asortyment", label: "Asortyment", icon: Package }, { id: "linki", label: "Ważne linki", icon: Link2 }, { id: "regularne", label: "Regularne", icon: Repeat }, { id: "zespol", label: "Zespół", icon: UserRound }, { id: "procedury", label: "Procedury", icon: ClipboardCheck }, { id: "ustalenia", label: "Ustalenia", icon: Gavel }, { id: "zamowienia", label: "Zamówienia", icon: ShoppingBag },
];
const columnsFor = (market: Market): {
    id: ProductStatus;
    label: string;
    color: string;
    hint: string;
}[] => [
    { id: "Do dodania", label: "Do dodania", color: "#9aa3b8", hint: `Produkty, które mają trafić na ${market.name}` },
    { id: "W trakcie", label: "W trakcie", color: market.accent, hint: "Grafiki, opisy, oferta w przygotowaniu" },
    { id: "Dodane", label: `Dodane na ${market.name}`, color: "#66d39a", hint: `Oferta jest na ${market.locative}` },
];
const productImports: ImportBatch<Product>[] = [];
const priorityRank = (product: Product) => (product.priority ? priorities.findIndex((item) => item.id === product.priority) : 3);
const plDate = (date?: string) => (date ? date.split("-").reverse().join(".") : "—");
function AmazonLogo() {
    return <img className="amazon-logo amazon-logo-img" src="/amazon-logo.png" alt="Amazon"/>;
}
function KauflandLogo() {
    return <svg className="amazon-logo kaufland-logo" viewBox="0 0 100 100" role="img" aria-label="Kaufland">
    <rect x="7.5" y="7.5" width="85" height="85" fill="#fff" stroke="#e41f26" strokeWidth="5"/>
    <g fill="#e41f26"><rect x="33.3" y="21.3" width="16.4" height="16.5"/><rect x="33.3" y="40.3" width="16.4" height="16.4"/>
      <path d="M52.2 21.3 H68.7 L52.2 37.8 Z"/><path d="M52.2 40.3 L68.7 56.7 H52.2 Z"/></g>
    <text x="50" y="78" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="15.5" fontWeight="700" fill="#e41f26">Kaufland</text>
  </svg>;
}
function EbayLogo() {
    return <svg className="amazon-logo" viewBox="12 3 66 33" role="img" aria-label="eBay">
    <text x="14" y="27" fontFamily="Helvetica, Arial, sans-serif" fontSize="32" fontWeight="500" letterSpacing="-2.4"><tspan fill="#e53238">e</tspan><tspan fill="#0064d2">b</tspan><tspan fill="#f5af02">a</tspan><tspan fill="#86b817">y</tspan></text>
  </svg>;
}
function AgentLogo() {
    return <span className="amazon-logo agent-logo"><Bot size={34} color="#14b8a6" strokeWidth={1.8}/></span>;
}
function CalcLogo() {
    return <span className="amazon-logo agent-logo"><Calculator size={34} color="#f59e0b" strokeWidth={1.8}/></span>;
}
function AutoLogo({ color, icon: Icon }: {
    color: string;
    icon: LucideIcon;
}) {
    return <span className="amazon-logo agent-logo"><Icon size={34} color={color} strokeWidth={1.8}/></span>;
}
function ShopifyLogo({ domain }: {
    domain: string;
}) {
    return <span className="amazon-logo agent-logo shopify-logo"><ShoppingBag size={26} color="#95bf47" strokeWidth={2}/><b>{domain}</b></span>;
}
function FirmaLogo() {
    return <span className="amazon-logo agent-logo"><Building2 size={34} color="#a78bfa" strokeWidth={1.8}/></span>;
}
function ShoperLogo() {
    return <img className="amazon-logo shoper-logo" src="/shoper-logo.png" alt="Shoper"/>;
}
export type Market = {
    id: "amazon" | "kaufland" | "ebay" | "shoper" | "agentbok" | "kalkulator" | "firma" | "agentstany" | "workflowyamazon" | "sklep24pl" | "sklep24de";
    heading?: string;
    intro?: string;
    name: string;
    locative: string;
    about: string;
    accent: string;
    logo: ReactNode;
    logoBg: string;
    idLabel: string;
    checkId: boolean;
    link: (item: {
        asin?: string;
        ean?: string;
        sku?: string;
    }) => string | null;
    categories: string[];
    seeds: ImportBatch<Product>[];
    example: string;
};
const markets: Record<Market["id"], Market> = {
    amazon: { id: "amazon", name: "Amazon", locative: "Amazonie", about: "o Amazonie", accent: "#ff9900", logo: <AmazonLogo />, logoBg: "#ffffff", idLabel: "ASIN", checkId: true,
        link: (item) => (item.asin ? `https://www.amazon.de/dp/${item.asin}` : null), categories: ["Listing i SEO", "Grafiki", "Reklamy (PPC)", "Wysyłka / FBA", "Opłaty i ceny", "Inne"], seeds: productImports, example: "Cennik_AmazonDE.xlsx" },
    kaufland: { id: "kaufland", name: "Kaufland", locative: "Kauflandzie", about: "o Kauflandzie", accent: "#e10a14", logo: <KauflandLogo />, logoBg: "#ffffff", idLabel: "ID Kaufland", checkId: false,
        link: (item) => (item.asin ? `https://www.kaufland.de/product/${item.asin}/` : item.ean ? `https://www.kaufland.de/s/?search_value=${item.ean}` : null), categories: ["Oferta i opis", "Grafiki", "Reklamy", "Wysyłka", "Opłaty i ceny", "Inne"], seeds: [], example: "Cennik_KauflandDE.xlsx" },
    ebay: { id: "ebay", name: "eBay", locative: "eBayu", about: "o eBayu", accent: "#3d8bfd", logo: <EbayLogo />, logoBg: "#ffffff", idLabel: "ID eBay", checkId: false,
        link: (item) => (item.asin ? `https://www.ebay.de/itm/${item.asin}` : item.ean ? `https://www.ebay.de/sch/i.html?_nkw=${item.ean}` : null), categories: ["Oferta i opis", "Grafiki", "Promocje", "Wysyłka", "Opłaty i ceny", "Inne"], seeds: [], example: "Cennik_eBayDE.xlsx" },
    shoper: { id: "shoper", heading: "twojsklep.pl · Shoper Storefront", intro: "Sklep twojsklep.pl na Shoperze: migracja na Storefront, potem bieżące zarządzanie — zamówienia, aplikacje, rabaty, kalkulator kartonów, cennik, zadania, wiedza i spotkania w jednym miejscu.",
        name: "Shoper", locative: "Shoperze", about: "o Shoperze i Storefroncie", accent: "#0032ff", logo: <ShoperLogo />, logoBg: "#ffffff", idLabel: "ID Shoper", checkId: false,
        link: () => null, categories: ["Ustalenia", "Instrukcja", "Szablon i wygląd", "Aplikacje i integracje", "SEO i przekierowania", "Problem", "Rozwiązanie"], seeds: [], example: "Cennik_Shoper.xlsx" },
    agentbok: { id: "agentbok", heading: "Agent BOK", intro: "Automatyzacja obsługi klienta w n8n — agent, który odpisuje klientom (SellAsist i marketplace’y). Zadania, wiedza, spotkania, procedury i ustalenia projektu w jednym miejscu.",
        name: "Agent BOK", locative: "Agencie BOK", about: "o Agencie BOK", accent: "#14b8a6", logo: <AgentLogo />, logoBg: "#0f1f22", idLabel: "ID", checkId: false,
        link: () => null, categories: ["Prompt i zachowanie agenta", "n8n — przepływy", "Integracje (SellAsist, marketplace’y)", "Problem", "Rozwiązanie", "Inne"], seeds: [], example: "" },
    kalkulator: { id: "kalkulator", heading: "Kalkulator Firma", intro: "kalkulator.twojsklep.pl — kalkulator z automatyzacją w n8n (agent BOK): spotkania, zadania, wiedza, procedury i ustalenia projektu w jednym miejscu.",
        name: "Kalkulator Firma", locative: "Kalkulatorze", about: "o Kalkulatorze Firma", accent: "#f59e0b", logo: <CalcLogo />, logoBg: "#1f1a10", idLabel: "ID", checkId: false,
        link: () => null, categories: ["Strona i UX", "n8n — przepływy", "Lead magnet i maile", "Problem", "Rozwiązanie", "Inne"], seeds: [], example: "" },
    agentstany: { id: "agentstany", heading: "Agent Stanów Magazynowych", intro: "Automatyzacja stanów magazynowych w n8n: workflowy, błędy i naprawy, zmiany, testy, dostępy i pomysły — razem z zadaniami, wiedzą i spotkaniami.",
        name: "Agent Stanów", locative: "Agencie Stanów", about: "o Agencie Stanów Magazynowych", accent: "#22c55e", logo: <AutoLogo color="#22c55e" icon={Package}/>, logoBg: "#0f2016", idLabel: "ID", checkId: false,
        link: () => null, categories: ["n8n — przepływy", "Integracje (SellAsist, marketplace’y)", "Dane i arkusze", "Problem", "Rozwiązanie", "Inne"], seeds: [], example: "" },
    workflowyamazon: { id: "workflowyamazon", heading: "Workflowy Amazon", intro: "Automatyzacje Amazona w n8n (folder Personal / Amazon): stany magazynowe, wysyłka prawnych dokumentów, anulacje i zwroty — status, naprawy, zmiany i testy.",
        name: "Workflowy Amazon", locative: "Workflowach Amazon", about: "o Workflowach Amazon", accent: "#ff9900", logo: <AutoLogo color="#ff9900" icon={Workflow}/>, logoBg: "#221a0c", idLabel: "ID", checkId: false,
        link: () => null, categories: ["n8n — przepływy", "SP-API i role", "Sellasist", "Problem", "Rozwiązanie", "Inne"], seeds: [], example: "" },
    sklep24pl: { id: "sklep24pl", heading: "sklep24.pl · Shopify", intro: "Sklep sklep24.pl na Shopify (Polska, PLN): zamówienia, wypłaty Shopify Payments, aplikacje, rabaty, cennik, asortyment, wiedza i zadania w jednym miejscu.",
        name: "sklep24.pl", locative: "sklep24.pl", about: "o sklepie sklep24.pl", accent: "#95bf47", logo: <ShopifyLogo domain="sklep24.pl"/>, logoBg: "#11180b", idLabel: "ID Shopify", checkId: false,
        link: (item) => (item.ean || item.sku ? `https://sklep24.pl/search?q=${encodeURIComponent(item.ean ?? item.sku ?? "")}` : null), categories: ["Motyw i wygląd", "Produkty i kolekcje", "Aplikacje Shopify", "Płatności i wysyłka", "SEO i marketing", "Problem", "Rozwiązanie", "Inne"], seeds: [], example: "Cennik_sklep24pl.xlsx" },
    sklep24de: { id: "sklep24de", heading: "sklep24.de · Shopify", intro: "Sklep sklep24.de na Shopify (Niemcy, EUR): zamówienia, wypłaty Shopify Payments, aplikacje, rabaty, cennik, asortyment, wiedza i zadania w jednym miejscu.",
        name: "sklep24.de", locative: "sklep24.de", about: "o sklepie sklep24.de", accent: "#95bf47", logo: <ShopifyLogo domain="sklep24.de"/>, logoBg: "#11180b", idLabel: "ID Shopify", checkId: false,
        link: (item) => (item.ean || item.sku ? `https://sklep24.de/search?q=${encodeURIComponent(item.ean ?? item.sku ?? "")}` : null), categories: ["Motyw i wygląd", "Produkty i kolekcje", "Aplikacje Shopify", "Płatności i wysyłka", "SEO i marketing", "Problem", "Rozwiązanie", "Inne"], seeds: [], example: "Cennik_sklep24de.xlsx" },
    firma: { id: "firma", heading: "Panel Firma", intro: "Tydzień pracy, projekty, zadania, remanenty, ceny producentów, procedury i ustalenia — wszystko o Firma w jednym miejscu.",
        name: "Firma", locative: "Firma", about: "o Firma", accent: "#8b5cf6", logo: <FirmaLogo />, logoBg: "#1b1530", idLabel: "ID", checkId: false,
        link: () => null, categories: ["Firma i zespół", "Magazyn i remanenty", "Producenci i ceny", "Sprzedaż", "Problem", "Rozwiązanie", "Inne"], seeds: [], example: "" },
};
export const shoperMarket = markets.shoper;
const MarketContext = createContext<Market>(markets.amazon);
const useMarket = () => useContext(MarketContext);
const KauflandPayouts = () => <PayoutsView storageKey="kaufland:wyplaty" seeds={[]} title="Wypłaty z Kauflanda" service="Kaufland" countries={["Francja", "Austria", "Niemcy"]} bankEur singleDate/>;
const EbayPayouts = () => <PayoutsView storageKey="ebay:wyplaty" seeds={[]} title="Wypłaty z eBaya (Niemcy)" service="eBay"/>;
export function AmazonPage() { return <MarketplaceHub market={markets.amazon} start="pulpit" hide={["zamowienia"]} extra={[{ id: "raport", label: "Raport", icon: BarChart3, after: "pulpit", render: () => <AmazonReportTool /> }, { id: "ilosc-zamowien", label: "Zamówienia", icon: ShoppingBag, after: "regularne", render: () => <OrdersTable storageKey="amazon:regularne"/> }, { id: "health-rating", label: "Health", icon: Gauge, after: "regularne", render: () => <RatingTable storageKey="amazon:regularne"/> }, { id: "prime-sfp", label: "Prime (SFP)", icon: Crown, after: "regularne", render: () => <PrimeView /> }, { id: "wyplaty", label: "Wypłaty", icon: Wallet, after: "regularne", render: () => <><PayoutsView storageKey="amazon:wyplaty" seeds={amazonPayouts} title="Wypłaty z Amazona" service="Amazon" txFrom="amazon:regularne"/><EbayPayouts /><KauflandPayouts /></> }, { id: "zaplanowane", label: "Zaplanowane", icon: CalendarClock, after: "todo", render: () => <PlannedView storageKey="amazon:zaplanowane"/> }, { id: "case", label: "Case Amazon", icon: LifeBuoy, after: "todo", render: () => <><CasesView marketId="amazon"/><AiChatsView marketId="amazon"/></> }, { id: "bok", label: "BOK", icon: Headphones, after: "todo", render: () => <ProceduresView storageKey="amazon:bok" seeds={amazonBokProcedures}/> }, { id: "faktury", label: "Faktury", icon: FileDown, after: "regularne", render: () => <InvoicesView /> }, { id: "it-recht", label: "Aktualizacja IT-Recht", icon: Gavel, after: "regularne", render: () => <ItRechtView /> }, { id: "claude", label: "Claude", icon: Bot, after: "zespol", render: () => <ClaudeConnector /> }]}/>; }
const automationHide: View[] = ["pulpit", "kalendarz", "cennik", "ceny", "asortyment", "zamowienia"];
const automationTabs = (prefix: string, more: ExtraView[] = []): ExtraView[] => [
    { id: "przeglad", label: "Przegląd", icon: Gauge, after: "pulpit", render: (go) => <AutomationOverview prefix={prefix} go={go}/> },
    { id: "workflowy", label: "Workflowy", icon: Workflow, after: "pulpit", render: () => <WorkflowsView prefix={prefix}/> },
    ...more,
    { id: "bledy", label: "Błędy i naprawy", icon: AlertTriangle, after: "pulpit", render: () => <IncidentsView prefix={prefix}/> },
    { id: "zmiany", label: "Zmiany", icon: GitCommitHorizontal, after: "pulpit", render: () => <ChangesView prefix={prefix}/> },
    { id: "testy", label: "Testy", icon: FlaskConical, after: "pulpit", render: () => <TestsView prefix={prefix}/> },
    { id: "dostepy", label: "Dostępy", icon: KeyRound, after: "ustalenia", render: () => <AccessView prefix={prefix}/> },
    { id: "pomysly", label: "Pomysły", icon: Lightbulb, after: "ustalenia", render: () => <IdeasView prefix={prefix}/> },
];
function AutomationHub({ market, seeds = [], more }: {
    market: Market;
    seeds?: ImportBatch<AutoWorkflow>[];
    more?: ExtraView[];
}) {
    return <MarketplaceHub market={market} start="przeglad" hide={automationHide} stats={(go) => <AutomationStats prefix={market.id} seeds={seeds} go={go}/>} extra={automationTabs(market.id, more)}/>;
}
const bokWorkflows: ImportBatch<AutoWorkflow>[] = [];
export function AgentBokPage() { return <AutomationHub market={markets.agentbok} seeds={bokWorkflows} more={[{ id: "schemat", label: "Schemat n8n", icon: Network, after: "pulpit", render: () => <AutomationPage embedded/> }]}/>; }
export function AgentStanyPage() { return <AutomationHub market={markets.agentstany}/>; }
const amazonWorkflows: ImportBatch<AutoWorkflow>[] = [];
export function WorkflowyAmazonPage() { return <AutomationHub market={markets.workflowyamazon} seeds={amazonWorkflows}/>; }
export function KalkulatorPage({ embedded }: {
    embedded?: boolean;
} = {}) { return <MarketplaceHub market={markets.kalkulator} embedded={embedded} start="spotkania" hide={["pulpit", "kalendarz", "cennik", "ceny", "asortyment", "zamowienia"]}/>; }
function FirmaTodoStat({ go }: {
    go: (view: string) => void;
}) {
    const items = useFirmaTasks();
    return <button onClick={() => go("todo-firma")}><b>{items.filter((item) => !item.completedAt).length}</b><span>do zrobienia</span></button>;
}
export function FirmaHubPage() {
    return <MarketplaceHub market={markets.firma} start="plan-tygodnia" stats={(go) => <FirmaTodoStat go={go}/>} hide={["pulpit", "kalendarz", "cennik", "ceny", "asortyment", "zamowienia", "todo"]} extra={[
            { id: "plan-tygodnia", label: "Plan tygodnia", icon: CalendarRange, after: "pulpit", render: () => <WeekPlan /> },
            { id: "projekty", label: "Projekty", icon: FolderKanban, after: "pulpit", render: () => <FirmaProjectsPage embedded/> },
            { id: "todo-firma", label: "To do", icon: ListTodo, after: "pulpit", render: () => <TaskBoard /> },
            { id: "remanenty", label: "Remanenty", icon: ClipboardList, after: "pulpit", render: () => <RemanentView /> },
            { id: "ceny-producentow", label: "Ceny producentów", icon: Factory, after: "pulpit", render: () => <ProducerPricesView /> },
            { id: "faktury", label: "Faktury", icon: FileDown, after: "pulpit", render: () => <InvoicesView /> },
        ]}/>;
}
const sameAsAmazon = (id: string, caseLabel: string): ExtraView[] => [
    { id: "case", label: caseLabel, icon: LifeBuoy, after: "todo", render: () => <><CasesView marketId={id}/><AiChatsView marketId={id}/></> },
    { id: "faktury", label: "Faktury", icon: FileDown, after: "regularne", render: () => <InvoicesView /> },
];
function KauflandPulpit({ priceList, onNavigate }: {
    priceList: PriceList | null;
    onNavigate: (view: string) => void;
}) {
    const ownWeek = useKauflandWeek("kaufland:sprzedaz");
    return <MarketDashboard storageKey="kaufland:regularne" marketKey="kaufland" priceList={priceList} onNavigate={onNavigate} ownWeek={ownWeek}><KauflandDashboard storageKey="kaufland:sprzedaz"/></MarketDashboard>;
}
export function KauflandPage() {
    return <MarketplaceHub market={markets.kaufland} start="pulpit" hide={["zamowienia"]} extra={[
            ...sameAsAmazon("kaufland", "Case Kaufland"),
            { id: "ilosc-zamowien", label: "Zamówienia", icon: ShoppingBag, after: "regularne", render: () => <OrdersTable storageKey="kaufland:regularne"/> },
            { id: "wyplaty", label: "Wypłaty", icon: Wallet, after: "regularne", render: () => <KauflandPayouts /> },
            { id: "zaplanowane", label: "Zaplanowane", icon: CalendarClock, after: "regularne", render: () => <PlannedView storageKey="kaufland:zaplanowane"/> },
        ]}/>;
}
export function EbayPage() {
    return <MarketplaceHub market={markets.ebay} start="pulpit" hide={["zamowienia"]} extra={[
            ...sameAsAmazon("ebay", "Case eBay"),
            { id: "ilosc-zamowien", label: "Zamówienia", icon: ShoppingBag, after: "regularne", render: () => <OrdersTable storageKey="ebay:regularne"/> },
            { id: "wyplaty", label: "Wypłaty", icon: Wallet, after: "regularne", render: () => <EbayPayouts /> },
            { id: "zaplanowane", label: "Zaplanowane", icon: CalendarClock, after: "regularne", render: () => <PlannedView storageKey="ebay:zaplanowane"/> },
        ]}/>;
}
function ShopifyHub({ market, currency }: {
    market: Market;
    currency: "PLN" | "EUR";
}) {
    return <MarketplaceHub market={market} start="regularne" hide={["pulpit", "kalendarz", "zamowienia"]} extra={[
            { id: "ilosc-zamowien", label: "Zamówienia", icon: ShoppingBag, after: "regularne", render: () => <OrdersTable storageKey={`${market.id}:regularne`}/> },
            ...(currency === "EUR" ? [{ id: "wyplaty", label: "Wypłaty", icon: Wallet, after: "regularne" as View, render: () => <PayoutsView storageKey={`${market.id}:wyplaty`} seeds={[]} title={`Wypłaty Shopify Payments — ${market.name}`} service="Shopify Payments" bankEur/> }] : []),
            { id: "rabaty", label: "Rabaty i kampanie", icon: Percent, after: "regularne", render: () => <DiscountsView prefix={market.id}/> },
            { id: "zaplanowane", label: "Zaplanowane", icon: CalendarClock, after: "regularne", render: () => <PlannedView storageKey={`${market.id}:zaplanowane`}/> },
            { id: "aplikacje", label: "Aplikacje", icon: Puzzle, after: "linki", render: () => <AppsView prefix={market.id} platform="Shopify" currency={currency}/> },
        ]}/>;
}
export function Sklep24PlPage() { return <ShopifyHub market={markets.sklep24pl} currency="PLN"/>; }
export function Sklep24DePage() { return <ShopifyHub market={markets.sklep24de} currency="EUR"/>; }
const shopRegular = (id: string, name: string, orders: string): ImportBatch<CadenceItem>[] => [{ id: `regularne-${id}-2026-11-17`, entries: [
            { id: "rg-ilosc-dzien", cadence: "dzien", since: "2026-11-17", number: "zamówień", title: `Ilość zamówień ${name}`, check: "za dzień poprzedni — wpisz w zakładce Zamówienia", look: `Liczba zamówień z poprzedniego dnia w panelu sklepu ${name}`, about: "Porównanie dni tygodnia w zakładce Zamówienia", links: [{ label: `${name} — zamówienia`, url: orders }] },
            { id: "rg-wysylka-14", cadence: "dzien", since: "2026-11-17", title: `Przed 14:00: zamówienia ${name} do wysłania`, check: "czy nic nie wisi", look: "Zamówienia opłacone, a niewysłane — żeby wyszły dziś", about: "Wysyłka na czas", links: [{ label: `${name} — zamówienia`, url: orders }] },
        ] }];
const shopCadence: Record<string, ImportBatch<CadenceItem>[]> = {
    shoper: shopRegular("shoper", "twojsklep.pl", "https://twojsklep.pl/admin"),
    sklep24pl: shopRegular("sklep24pl", "sklep24.pl", "https://admin.shopify.com/"),
    sklep24de: shopRegular("sklep24de", "sklep24.de", "https://admin.shopify.com/"),
};
type HubOptions = {
    extra?: ExtraView[];
    hide?: View[];
    start?: string;
    stats?: (go: (view: string) => void) => ReactNode;
    embedded?: boolean;
};
export function MarketplaceHub({ market, ...options }: {
    market: Market;
} & HubOptions) { return <MarketContext.Provider value={market}><MarketHubBody key={market.id} market={market} {...options}/></MarketContext.Provider>; }
function MarketHubBody({ market, extra = [], hide = [], start, stats, embedded }: {
    market: Market;
} & HubOptions) {
    const key = (name: string) => `${market.id}:${name}`;
    const location = useLocation();
    const [view, setView] = useState<string>((embedded ? undefined : (location.state as {
        view?: string;
    } | null)?.view) ?? start ?? "cennik");
    const tabs = views.flatMap((item) => [...(hide.includes(item.id) ? [] : [item]), ...extra.filter((entry) => entry.after === item.id)]);
    const extraView = extra.find((item) => item.id === view);
    const [priceList, setPriceList] = useStoredState<PriceList | null>(key("cennik"), null);
    const [priceDiffs, setPriceDiffs] = useStoredState<PriceDiff[]>(key("cennik:zmiany"), []);
    const priceCount = (status: PriceStatus) => priceList?.items.filter((item) => item.status === status).length ?? 0;
    const [notes, setNotes, notesReady] = useStoredState<MapNote[]>(key("wiedza"), []);
    const [categories, setCategories] = useStoredState<string[]>(key("wiedza:kategorie"), market.categories);
    useImports(key("wiedza"), market.id === "amazon" ? amazonKnowledge : [], notes, setNotes, notesReady, ({ added, changed }) => {
        const untouched = notes.filter((note) => !changed.some((item) => item.after.id === note.id));
        const used = new Set([...untouched.map((note) => note.category), ...added.map((note) => note.category), ...changed.map((item) => item.after.category)]);
        const fresh = market.id === "amazon" && added.some((note) => note.id.startsWith("kb-amz-")) ? amazonKnowledgeCategories : [];
        setCategories((current) => [...new Set([...fresh, ...current.filter((category) => !fresh.length || !market.categories.includes(category) || untouched.some((note) => note.category === category)), ...used])]);
    });
    const scopeTasks = hubTaskScope[market.id];
    const todos = useFirmaTasks(scopeTasks?.area, scopeTasks?.sub);
    const [meetings, setMeetings, meetingsReady] = useStoredState<Meeting[]>(key("spotkania"), []);
    const [seededMeetings, setSeededMeetings, seededMeetingsReady] = useStoredState<string[]>(`${key("spotkania")}:wpisane`, []);
    const meetingScope = useContext(DataScopeContext);
    const meetingsHandled = useRef(new Set<string>());
    useEffect(() => {
        if (meetingScope === "demo" || !meetingsReady || !seededMeetingsReady)
            return;
        const pending = (meetingSeeds[market.id] ?? []).filter((seed) => !seededMeetings.includes(seed.id) && !meetingsHandled.current.has(seed.id));
        if (!pending.length)
            return;
        pending.forEach((seed) => meetingsHandled.current.add(seed.id));
        const excerpt = (html: string) => html.replace(/<\/(p|h[1-6]|li)>/g, "\n").replace(/<[^>]+>/g, "").replace(/\n{2,}/g, "\n").trim().slice(0, 600);
        void (async () => {
            for (const seed of pending) {
                const found = seed.match ? meetings.find((meeting) => seed.match!.test(`${meeting.topic} ${meeting.notes}`)) : undefined;
                const id = found?.id ?? seed.id;
                const blobKey = `spotkania:${market.id}:${id}`;
                const before = found ? (await loadBlob(blobKey).catch(() => null)) ?? found.notes.split("\n").map((line) => `<p>${line}</p>`).join("") : "";
                const html = `${before}${seed.html}`;
                await saveBlob(blobKey, html).catch(() => undefined);
                setMeetings((list) => (list.some((meeting) => meeting.id === id)
                    ? list.map((meeting) => (meeting.id === id ? { ...meeting, topic: seed.topic, with: seed.with, notes: excerpt(html), rich: true } : meeting))
                    : [...list, { id, date: seed.date, kind: "Spotkanie", with: seed.with, topic: seed.topic, notes: excerpt(html), rich: true, actions: seed.actions }]));
            }
            setSeededMeetings((list) => [...list, ...pending.map((seed) => seed.id)]);
        })();
    }, [meetingScope, meetingsReady, seededMeetingsReady, seededMeetings, meetings, market.id, setMeetings, setSeededMeetings]);
    const [products, setProducts, productsReady] = useStoredState<Product[]>(key("asortyment"), []);
    useImports(key("asortyment"), market.seeds, products, setProducts, productsReady);
    const [amazonProducts, , amazonReady] = useStoredState<Product[]>("amazon:asortyment", []);
    const [copied, setCopied, copiedReady] = useStoredState<boolean>(`${key("asortyment")}:z-amazona-2026-10-23`, false);
    useEffect(() => {
        if ((market.id !== "kaufland" && market.id !== "ebay") || !productsReady || !amazonReady || !copiedReady || copied || !amazonProducts.length)
            return;
        const fresh = amazonProducts.filter((card) => !products.some((own) => own.id === card.id)).map((card): Product => ({ id: card.id, name: card.name, status: "Do dodania", muted: card.muted, order: card.order, updated: isoDate(),
            tasks: card.tasks?.map((task) => ({ id: task.id, text: market.id === "ebay" && task.text === "Amazon Ads" ? "eBay Ads (Promoted Listings)" : task.text, list: task.list, kidSkus: task.kidSkus, extraKids: task.extraKids })) }));
        setProducts((list) => [...list, ...fresh.filter((card) => !list.some((own) => own.id === card.id))]);
        setCopied(true);
    }, [market.id, productsReady, amazonReady, copiedReady, copied, amazonProducts, products, setProducts, setCopied]);
    const [handleCakes, setHandleCakes, handleCakesReady] = useStoredState<boolean>(`${key("asortyment")}:torty-raczka-2026-11-22`, false);
    useEffect(() => {
        if (market.id !== "ebay" || !productsReady || !amazonReady || !handleCakesReady || handleCakes || !amazonProducts.length)
            return;
        const wanted = amazonProducts.filter((card) => card.id === "amz-torty-raczka" || card.id === "amz-torty-raczka-kolor");
        if (!wanted.length)
            return;
        setProducts((list) => {
            const present = list.map((card) => {
                const source = wanted.find((one) => one.id === card.id);
                if (!source)
                    return card;
                const extra = (source.tasks ?? []).filter((task) => !(card.tasks ?? []).some((own) => own.id === task.id)).map((task) => ({ id: task.id, text: task.text === "Amazon Ads" ? "eBay Ads (Promoted Listings)" : task.text, list: task.list, kidSkus: task.kidSkus, extraKids: task.extraKids }));
                return { ...card, status: card.status === "Do dodania" ? "W trakcie" as const : card.status, tasks: [...(card.tasks ?? []), ...extra], updated: isoDate() };
            });
            const missing = wanted.filter((card) => !list.some((own) => own.id === card.id)).map((card): Product => ({ id: card.id, name: card.name, status: "W trakcie", order: card.order, updated: isoDate(),
                tasks: card.tasks?.map((task) => ({ id: task.id, text: task.text === "Amazon Ads" ? "eBay Ads (Promoted Listings)" : task.text, list: task.list, kidSkus: task.kidSkus, extraKids: task.extraKids })) }));
            return [...present, ...missing];
        });
        setHandleCakes(true);
    }, [market.id, productsReady, amazonReady, handleCakesReady, handleCakes, amazonProducts, setProducts, setHandleCakes]);
    const [repeatSet, setRepeatSet, repeatReady] = useStoredState<boolean>(`${key("asortyment")}:powtarzalne-2026-10-23`, false);
    useEffect(() => {
        if (market.id !== "kaufland" || !productsReady || !copiedReady || !copied || !repeatReady || repeatSet)
            return;
        const kauflandRepeat = ["Zdjęcia", "Plik importowy — dane produktowe", "Plik importowy — oferty", "Plik importowy — warianty", "Multibuy", "Kaufland Ads", "Powiązania sellasist"];
        setProducts((list) => list.map((card) => (card.tasks?.some((task) => task.list === "Powtarzalne")
            ? { ...card, tasks: [...card.tasks.filter((task) => task.list !== "Powtarzalne"), ...kauflandRepeat.map((text, index) => ({ id: `${card.id}-kl-powt-${index + 1}`, text, list: "Powtarzalne" }))] } : card)));
        setRepeatSet(true);
    }, [market.id, productsReady, copiedReady, copied, repeatReady, repeatSet, setProducts, setRepeatSet]);
    const count = (status: ProductStatus) => products.filter((product) => product.status === status && !product.muted).length;
    const openTodos = todos.filter((todo) => !todo.completedAt).length;
    const nextMeeting = [...meetings].filter((meeting) => meeting.date >= isoDate()).sort((a, b) => a.date.localeCompare(b.date))[0];
    return <div className={`${embedded ? "market-embedded" : "page workspace-page"} amazon-page market-${market.id}`} style={{ "--mk": market.accent } as React.CSSProperties}>
    {!embedded && <header className="amazon-hero">
      <div className="amazon-hero-brand"><span className="amazon-logo-box" style={{ background: market.logoBg }}>{market.logo}</span><div><small>Firma</small><h2>{market.heading ?? `Sprzedaż na ${market.locative}`}</h2><p>{market.intro ?? `Cennik, zmiany cen, wiedza, zadania, spotkania, asortyment, ważne linki i zadania regularne${hide.includes("zamowienia") ? "" : ", zamówienia"} — wszystko ${market.about} w jednym miejscu.`}</p></div></div>
      <div className="amazon-hero-stats">
        {priceList ? <>
          <button onClick={() => setView("cennik")}><b className="is-green">{priceCount("done")}</b><span>na {market.locative}</span></button>
          <button onClick={() => setView("cennik")}><b className="is-orange">{priceCount("inprog")}</b><span>w trakcie</span></button>
          <button onClick={() => setView("cennik")}><b>{priceCount("no")}</b><span>nie wystawiamy</span></button>
        </> : hide.includes("asortyment") ? null : <>
          <button onClick={() => setView("asortyment")}><b>{count("Dodane")}</b><span>dodane</span></button>
          <button onClick={() => setView("asortyment")}><b className="is-orange">{count("W trakcie")}</b><span>w trakcie</span></button>
          <button onClick={() => setView("asortyment")}><b>{count("Do dodania")}</b><span>do dodania</span></button>
        </>}
        {stats ? stats(setView) : <button onClick={() => setView("todo")}><b>{openTodos}</b><span>do zrobienia</span></button>}
        <button onClick={() => setView("spotkania")}><b>{nextMeeting ? plDate(nextMeeting.date).slice(0, 5) : "—"}</b><span>najbliższe spotkanie</span></button>
      </div>
    </header>}
    
    {(() => {
            const tabButton = (item: (typeof tabs)[number]) => { const Icon = item.icon; return <button key={item.id} className={view === item.id ? "selected" : ""} onClick={() => setView(item.id)}><Icon size={13}/>{item.label}</button>; };
            const rows = [tabs.filter((item) => !secondRow.has(item.id)), tabs.filter((item) => secondRow.has(item.id))].filter((row) => row.length);
            return <div className="tab-rows">{rows.map((row, index) => <div key={index} className="tab-row"><small>{rows.length > 1 ? (index ? "Produkty i wiedza" : "Praca i wyniki") : ""}</small><TabStrip active={view}>{row.map(tabButton)}</TabStrip></div>)}</div>;
        })()}
    {view === "pulpit" && (market.id === "kaufland" ? <KauflandPulpit priceList={priceList} onNavigate={setView}/> : market.id === "ebay" ? <MarketDashboard storageKey={key("regularne")} marketKey={market.id} priceList={priceList} onNavigate={setView}/> : <AmazonDashboard storageKey={key("regularne")} marketKey={market.id} priceList={priceList} onNavigate={setView}/>)}
    {view === "kalendarz" && (["amazon", "kaufland", "ebay"].includes(market.id) ? <HolidayCalendar current={market.id}/> : <div className="workspace-card"><p className="amazon-empty">Kalendarz {market.name} — w przygotowaniu.</p></div>)}
    {view === "cennik" && <PriceListView list={priceList} diffs={priceDiffs} onImport={(next) => { setPriceDiffs((current) => [diffPriceLists(priceList, next), ...current].slice(0, 10)); setPriceList(next); }}/>}
    {view === "ceny" && <PriceCalendar marketKey={market.id} seed={market.id === "amazon"}/>}
    {view === "wiedza" && <KnowledgeView notes={notes} setNotes={setNotes} categories={categories} setCategories={setCategories}/>}
    {view === "todo" && <TaskBoard area={scopeTasks?.area} sub={scopeTasks?.sub}/>}
    {view === "spotkania" && <MeetingsView meetings={meetings} setMeetings={setMeetings}/>}
    {view === "asortyment" && <ProductsBoard products={products} setProducts={setProducts} priceList={priceList}/>}
    {view === "linki" && <LinksView storageKey={key("linki")} seeds={market.id === "kaufland" ? kauflandLinks : market.id === "ebay" ? ebayLinks : []}/>}
    {view === "regularne" && <><CadenceView storageKey={key("regularne")} onNavigate={setView} seeds={market.id === "amazon" ? amazonCadence : market.id === "kaufland" ? kauflandCadence : market.id === "ebay" ? ebayCadence : shopCadence[market.id] ?? []}/><h3 className="amazon-subhead">Inne zadania regularne</h3><RegularView storageKey={key("regularne")}/></>}
    {view === "zespol" && <TeamView storageKey={key("zespol")} seeds={market.id === "amazon" ? amazonTeam : []}/>}
    {view === "ustalenia" && <DecisionsView storageKey={key("ustalenia")} seeds={market.id === "amazon" ? amazonDecisions : []}/>}
    {view === "procedury" && <ProceduresView storageKey={key("procedury")} seeds={market.id === "amazon" ? amazonProcedures : market.id === "firma" ? firmaProcedures : []}/>}
    {view === "zamowienia" && (market.id === "amazon" || market.id === "kaufland" || market.id === "ebay") && <div className="amazon-orders"><MarketplacePage kind={market.id}/></div>}
    {extraView?.render(setView)}
  </div>;
}
type ImportantLink = {
    id: string;
    name: string;
    url: string;
    description: string;
};
const kauflandLinks: ImportBatch<ImportantLink>[] = [];
const ebayLinks: ImportBatch<ImportantLink>[] = [];
const linkIcons: [
    RegExp,
    typeof Link2
][] = [[/powiadom|notification/, Bell], [/academy|kurs|learn|szkoleni/, GraduationCap], [/shipping|wysyłk|wysylk|dhl|dostaw/, Truck], [/cen|pricing|price/, Tag], [/wypłat|wyplat|payment|płatno/, Wallet], [/ads|advertis|reklam/, Megaphone], [/raport|report|business/, BarChart3], [/health|performance|kondycj/, Activity], [/prime/, Crown]];
const linkIcon = (link: {
    name: string;
    url?: string;
}) => { const text = `${link.name} ${link.url ?? ""}`.toLowerCase(); return linkIcons.find(([pattern]) => pattern.test(text))?.[1] ?? Link2; };
function LinksView({ storageKey, seeds }: {
    storageKey: string;
    seeds: ImportBatch<ImportantLink>[];
}) {
    const [links, setLinks, ready] = useStoredState<ImportantLink[]>(storageKey, []);
    useImports(storageKey, seeds, links, setLinks, ready);
    const [editing, setEditing] = useState<ImportantLink | "new" | null>(null);
    const [query, setQuery] = useState("");
    const current = editing && editing !== "new" ? editing : null;
    const shown = links.filter((link) => !query || `${link.name} ${link.url} ${link.description}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name, "pl"));
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const text = (name: string) => String(form.get(name) ?? "").trim();
        let url = text("url");
        if (url && !/^[a-z]+:\/\//i.test(url))
            url = `https://${url}`;
        if (!text("name") && !url)
            return;
        const link: ImportantLink = { id: current?.id ?? newId(), name: text("name") || url.replace(/^https?:\/\//, ""), url, description: text("description") };
        setLinks((list) => (current ? list.map((item) => (item.id === link.id ? link : item)) : [...list, link]));
        setEditing(null);
    };
    return <section className="workspace-card">
    <div className="workspace-toolbar"><label className="books-search"><Search size={13}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj linku…"/></label><button className="primary-button" onClick={() => setEditing("new")}><Plus size={15}/>Dodaj link</button></div>
    {shown.length ? <div className="workspace-table-wrap"><table className="workspace-table links-table"><thead><tr><th>Nazwa</th><th>Link</th><th>Opis</th><th /></tr></thead>
      <tbody>{shown.map((link) => <tr key={link.id}><td><strong className="link-name">{(() => { const Icon = linkIcon(link); return <span className="link-icon"><Icon size={14}/></span>; })()}{link.name}</strong></td><td>{link.url ? <a className="mini-link strong" href={link.url} target="_blank" rel="noreferrer">{link.url.replace(/^https?:\/\//, "").slice(0, 60)}<ExternalLink size={11}/></a> : "—"}</td><td className="links-desc">{link.description || "—"}</td>
        <td><span className="row-actions"><button className="icon-button" onClick={() => setEditing(link)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => { if (window.confirm(`Usunąć link „${link.name}”?`))
                setLinks((list) => list.filter((item) => item.id !== link.id)); }} aria-label="Usuń"><Trash2 size={14}/></button></span></td></tr>)}</tbody></table></div>
            : <p className="amazon-empty">{links.length ? "Nic nie pasuje do wyszukiwania." : "Zapisuj tu ważne linki: panel sprzedawcy, raporty, narzędzia, instrukcje."}</p>}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? "new"} className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? "Edytuj link" : "Nowy link"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Nazwa<input name="name" autoFocus defaultValue={current?.name} placeholder="Np. Seller Central — raport zamówień"/></label>
      <label>Link<input name="url" defaultValue={current?.url} placeholder="https://…"/></label>
      <label>Opis<textarea name="description" rows={3} defaultValue={current?.description} placeholder="Do czego służy, kiedy z niego korzystać"/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
const frequencies = [["codziennie", 1], ["co tydzień", 7], ["co 2 tygodnie", 14], ["co miesiąc", 30], ["co kwartał", 91], ["w razie potrzeby", 0]] as const;
type Frequency = (typeof frequencies)[number][0];
type RegularTask = {
    id: string;
    title: string;
    frequency: Frequency;
    description: string;
    history: string[];
};
const nextRegular = (task: RegularTask) => { const days = frequencies.find(([name]) => name === task.frequency)?.[1] ?? 0; const last = [...task.history].sort().at(-1); if (!days)
    return null; if (!last)
    return isoDate(); const date = new Date(`${last}T12:00:00`); date.setDate(date.getDate() + days); return isoDate(date); };
function RegularView({ storageKey }: {
    storageKey: string;
}) {
    const [tasks, setTasks] = useStoredState<RegularTask[]>(storageKey, []);
    const [editing, setEditing] = useState<RegularTask | "new" | null>(null);
    const current = editing && editing !== "new" ? editing : null;
    const today = isoDate();
    const sorted = [...tasks].sort((a, b) => (nextRegular(a) ?? "9999").localeCompare(nextRegular(b) ?? "9999") || a.title.localeCompare(b.title, "pl"));
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const title = String(form.get("title") ?? "").trim();
        if (!title)
            return;
        const task: RegularTask = { id: current?.id ?? newId(), title, frequency: String(form.get("frequency")) as Frequency, description: String(form.get("description") ?? "").trim(), history: current?.history ?? [] };
        setTasks((list) => (current ? list.map((item) => (item.id === task.id ? task : item)) : [...list, task]));
        setEditing(null);
    };
    const toggleToday = (task: RegularTask) => setTasks((list) => list.map((item) => (item.id === task.id ? { ...item, history: item.history.includes(today) ? item.history.filter((date) => date !== today) : [...item.history, today] } : item)));
    return <section className="regular">
    <div className="workspace-toolbar"><p className="tiny-note">Zadania, które robisz regularnie — z opisem, jak je zrobić. „Zrobione dziś” zapisuje datę, a termin następnego razu liczy się sam.</p><button className="primary-button" onClick={() => setEditing("new")}><Plus size={15}/>Nowe zadanie</button></div>
    {sorted.length ? <div className="regular-grid">{sorted.map((task) => {
                const next = nextRegular(task);
                const late = next && next < today;
                const due = next === today;
                const doneToday = task.history.includes(today);
                const last = [...task.history].sort().at(-1);
                return <article key={task.id} className={`workspace-card regular-card ${doneToday ? "is-done" : late ? "is-late" : due ? "is-due" : ""}`}>
        <header><div><strong>{task.title}</strong><small>{task.frequency}{next ? ` · ${doneToday ? "zrobione dziś" : late ? `po terminie (od ${plDate(next)})` : due ? "na dziś" : `następny raz ${plDate(next)}`}` : ""}</small></div>
          <span className="row-actions"><button className="icon-button" onClick={() => setEditing(task)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => { if (window.confirm(`Usunąć „${task.title}”?`))
                    setTasks((list) => list.filter((item) => item.id !== task.id)); }} aria-label="Usuń"><Trash2 size={14}/></button></span></header>
        {task.description ? <p className="regular-desc">{task.description}</p> : <p className="tiny-note">Brak opisu — dopisz, jak to zrobić.</p>}
        <footer><button className={doneToday ? "secondary-button compact-button" : "primary-button compact-button"} onClick={() => toggleToday(task)}>{doneToday ? <><RotateCcw size={13}/>Cofnij dzisiejsze</> : <><Check size={13}/>Zrobione dziś</>}</button><small>{last ? `ostatnio ${plDate(last)} · razem ${task.history.length}×` : "jeszcze nie robione"}</small></footer>
      </article>;
            })}</div> : <div className="workspace-card"><p className="amazon-empty">Dodaj pierwsze zadanie regularne, np. „Sprawdzenie stanów magazynowych” co tydzień.</p></div>}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? "new"} className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? "Edytuj zadanie regularne" : "Nowe zadanie regularne"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Nazwa<input name="title" autoFocus defaultValue={current?.title} required placeholder="Np. Aktualizacja cen w cenniku"/></label>
      <label>Jak często<select name="frequency" defaultValue={current?.frequency ?? "co tydzień"}>{frequencies.map(([name]) => <option key={name}>{name}</option>)}</select></label>
      <label>Opis — jak to zrobić<textarea name="description" rows={7} defaultValue={current?.description} placeholder={"Krok po kroku, np.:\n1. Otworzyć raport…\n2. Sprawdzić…\n3. Zapisać…"}/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
const secondRow = new Set<string>(["cennik", "ceny", "asortyment", "wiedza", "procedury", "ustalenia", "linki", "zespol", "claude", "ceny-producentow", "dostepy", "pomysly", "aplikacje"]);
export function TabStrip({ active, children }: {
    active: string;
    children: ReactNode;
}) {
    const strip = useRef<HTMLDivElement>(null);
    const drag = useRef<{
        x: number;
        left: number;
        moved: boolean;
    } | null>(null);
    const [edges, setEdges] = useState({ left: false, right: false });
    const measure = useCallback(() => { const el = strip.current; if (el)
        setEdges({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 }); }, []);
    useEffect(() => {
        const el = strip.current;
        if (!el)
            return;
        const wheel = (event: WheelEvent) => { if (el.scrollWidth <= el.clientWidth || Math.abs(event.deltaX) > Math.abs(event.deltaY))
            return; event.preventDefault(); el.scrollLeft += event.deltaY; };
        el.addEventListener("wheel", wheel, { passive: false });
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        measure();
        return () => { el.removeEventListener("wheel", wheel); observer.disconnect(); };
    }, [measure]);
    useEffect(() => { strip.current?.querySelector<HTMLElement>("button.selected")?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [active]);
    const nudge = (direction: number) => strip.current?.scrollBy({ left: direction * 240, behavior: "smooth" });
    return <div className="tab-strip">
    {edges.left && <button type="button" className="tab-strip-arrow is-left" onClick={() => nudge(-1)} aria-label="Przewiń w lewo"><ChevronLeft size={15}/></button>}
    <div ref={strip} className="view-switch amazon-tabs" onScroll={measure} onPointerDown={(event) => { if (event.pointerType === "mouse" && strip.current)
        drag.current = { x: event.clientX, left: strip.current.scrollLeft, moved: false }; }} onPointerMove={(event) => { const state = drag.current; if (!state || !strip.current)
        return; const dx = event.clientX - state.x; if (Math.abs(dx) > 5)
        state.moved = true; if (state.moved)
        strip.current.scrollLeft = state.left - dx; }} onPointerUp={() => { window.setTimeout(() => { drag.current = null; }, 0); }} onPointerLeave={() => { if (drag.current && !drag.current.moved)
        drag.current = null; }} onClickCapture={(event) => { if (drag.current?.moved) {
        event.stopPropagation();
        event.preventDefault();
    } drag.current = null; }}>{children}</div>
    {edges.right && <button type="button" className="tab-strip-arrow is-right" onClick={() => nudge(1)} aria-label="Przewiń w prawo"><ChevronRight size={15}/></button>}
  </div>;
}
type TeamMember = {
    id: string;
    name: string;
    role?: string;
    contact?: string;
    duties?: string;
    me?: boolean;
    color?: string;
};
const amazonTeam: ImportBatch<TeamMember>[] = [];
const teamColors = ["#8b5cf6", "#ff9900", "#5ab8f0", "#66d39a", "#f06292", "#f2c94c"];
const dutiesOf = (member: TeamMember) => (member.duties ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
function TeamView({ storageKey, seeds }: {
    storageKey: string;
    seeds: ImportBatch<TeamMember>[];
}) {
    const [team, setTeam, ready] = useStoredState<TeamMember[]>(storageKey, []);
    useImports(storageKey, seeds, team, setTeam, ready);
    const [editing, setEditing] = useState<TeamMember | "new" | null>(null);
    const current = editing && editing !== "new" ? editing : null;
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const text = (name: string) => String(form.get(name) ?? "").trim() || undefined;
        const name = text("name");
        if (!name)
            return;
        const member: TeamMember = { id: current?.id ?? newId(), name, role: text("role"), contact: text("contact"), duties: text("duties"), me: current?.me, color: text("color") };
        setTeam((list) => (current ? list.map((item) => (item.id === member.id ? member : item)) : [...list, member]));
        setEditing(null);
    };
    const colorOf = (member: TeamMember, index: number) => member.color ?? teamColors[index % teamColors.length];
    const ordered = [...team].sort((a, b) => Number(!!b.me) - Number(!!a.me));
    const lookup = ordered.flatMap((member, index) => dutiesOf(member).map((duty) => ({ duty, member, color: colorOf(member, index) })));
    return <section className="team">
    <div className="workspace-toolbar"><p className="tiny-note">Kto pracuje przy sprzedaży i za co odpowiada. Kliknij osobę, żeby zmienić rolę, kolor, kontakt i zakres.</p><button className="primary-button" onClick={() => setEditing("new")}><Plus size={15}/>Dodaj osobę</button></div>
    <div className="tm-grid">{ordered.map((member, index) => {
            const color = colorOf(member, index);
            const duties = dutiesOf(member);
            return <article key={member.id} className="tm-card" style={{ "--tm": color } as React.CSSProperties} onClick={() => setEditing(member)}>
      <header><span className="tm-avatar">{member.name.slice(0, 1).toUpperCase()}</span>
        <div><strong>{member.name}{member.me && <em>ja</em>}</strong><small>{member.role || "rola do uzupełnienia"}</small></div>
        <button className="icon-button" onClick={(event) => { event.stopPropagation(); if (window.confirm(`Usunąć ${member.name} z zespołu?`))
                setTeam((list) => list.filter((item) => item.id !== member.id)); }} aria-label={`Usuń ${member.name}`}><Trash2 size={14}/></button></header>
      {duties.length ? <><span className="tm-label">Odpowiada za · {duties.length}</span><ul className="tm-duties">{duties.map((duty) => <li key={duty}>{duty}</li>)}</ul></> : <p className="tiny-note">Zakres do uzupełnienia — kliknij kartę.</p>}
      {member.contact && <footer>{member.contact}</footer>}
    </article>;
        })}{!team.length && <div className="workspace-card"><p className="amazon-empty">Dodaj osoby, które pracują przy tym serwisie.</p></div>}</div>
    {lookup.length > 0 && <div className="workspace-card tm-lookup"><h3>Kto za co odpowiada</h3><div>{lookup.map(({ duty, member, color }) => <span key={`${member.id}-${duty}`} style={{ "--tm": color } as React.CSSProperties}><i />{duty}<b>{member.name}</b></span>)}</div></div>}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? "new"} className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? current.name : "Nowa osoba"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <div className="form-row"><label>Imię<input name="name" autoFocus defaultValue={current?.name} required/></label><label>Rola<input name="role" defaultValue={current?.role} placeholder="Np. grafiki, listingi, reklamy"/></label></div>
      <div className="form-row"><label>Kontakt<input name="contact" defaultValue={current?.contact} placeholder="Telefon, e-mail albo komunikator"/></label><label>Kolor<input name="color" type="color" defaultValue={current?.color ?? teamColors[team.length % teamColors.length]}/></label></div>
      <label>Za co odpowiada (jedna rzecz w linii)<textarea name="duties" rows={7} defaultValue={current?.duties} placeholder={"Np.\nOpisy A+\nZwroty\nAmazon Ads"}/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
export type Setter<T> = (value: T | ((current: T) => T)) => void;
export type ViewScope = {
    id: string;
    name: string;
    about: string;
};
type KnowledgeMode = "lista" | "rozwijana" | "drzewo" | "mapa";
const knowledgeModes: {
    id: KnowledgeMode;
    label: string;
    icon: LucideIcon;
}[] = [{ id: "lista", label: "Lista", icon: List }, { id: "rozwijana", label: "Rozwijana", icon: ListCollapse }, { id: "drzewo", label: "Drzewo", icon: Network }, { id: "mapa", label: "Mapa", icon: Orbit }];
const htmlToText = (html: string) => { const box = document.createElement("div"); box.innerHTML = html.replace(/<\/(p|h[1-6]|li|tr)>/g, "$&\n"); return (box.textContent ?? "").replace(/\n{2,}/g, "\n").trim().slice(0, 600); };
const firstImage = (note: MapNote) => (note.rich ? undefined : note.html?.match(/<img[^>]+src="([^"]+)"/)?.[1]);
const imagesOf = (note: MapNote) => (note.rich ? 0 : note.html?.match(/<img/g)?.length ?? 0);
const plainToHtml = (text: string) => text.split("\n").map((line) => `<p>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`).join("");
function KnowledgeBody({ note, storageKey }: {
    note: MapNote;
    storageKey: string;
}) {
    const start = note.html ?? plainToHtml(note.note ?? "");
    const [html, setHtml] = useState<string | null>(note.rich ? null : start);
    useEffect(() => { if (!note.rich)
        return; let alive = true; loadBlob(storageKey).then((value) => { if (alive)
        setHtml(value ?? start); }).catch(() => { if (alive)
        setHtml(start); }); return () => { alive = false; }; }, [note.rich, start, storageKey]);
    if (html === null)
        return <p className="tiny-note">Wczytuję…</p>;
    return html.replace(/<[^>]*>/g, "").trim() || html.includes("<img") ? <div className="nt-content kv-body" onClick={(event) => { const link = (event.target as HTMLElement).closest("a"); if (link) {
        event.preventDefault();
        window.open(link.href, "_blank", "noopener");
    } }}><div className="tiptap" dangerouslySetInnerHTML={{ __html: html }}/></div> : <p className="tiny-note">Pusty wpis — kliknij „Edytuj”, żeby dopisać treść.</p>;
}
export function KnowledgeView({ notes, setNotes, categories, setCategories, scope }: {
    notes: MapNote[];
    setNotes: Setter<MapNote[]>;
    categories: string[];
    setCategories: Setter<string[]>;
    scope?: ViewScope;
}) {
    const fromContext = useMarket();
    const market = scope ?? fromContext;
    const demo = useContext(DataScopeContext) === "demo";
    const bodyKey = (id: string) => `${demo ? "demo:" : ""}wiedza:${market.id}:${id}`;
    const [mode, setMode] = useState<KnowledgeMode>(() => { try {
        return (window.localStorage.getItem(`dos-os:widok-wiedzy:${market.id}`) as KnowledgeMode) || "lista";
    }
    catch {
        return "lista";
    } });
    const pickMode = (next: KnowledgeMode) => { setMode(next); try {
        window.localStorage.setItem(`dos-os:widok-wiedzy:${market.id}`, next);
    }
    catch { } };
    const [filter, setFilter] = useState("Wszystkie");
    const [query, setQuery] = useState("");
    const [sourceFilter, setSourceFilter] = useState<"" | "notion" | "claude">("");
    const [editing, setEditing] = useState<MapNote | "new" | null>(null);
    const flipSource = (note: MapNote) => setNotes((list) => list.map((item) => (item.id === note.id ? { ...item, source: nextSource(item.source) } : item)));
    const badge = (note: MapNote) => <SourceBadge source={note.source} onToggle={() => flipSource(note)}/>;
    const [draftId, setDraftId] = useState(() => newId());
    const [excerpt, setExcerpt] = useState<string | null>(null);
    const [open, setOpen] = useState<Set<string>>(() => new Set());
    const toggle = (id: string) => setOpen((current) => { const next = new Set(current); if (next.has(id))
        next.delete(id);
    else
        next.add(id); return next; });
    const visible = notes.filter((note) => (filter === "Wszystkie" || note.category === filter) && (!sourceFilter || (sourceFilter === "claude") === needsNotion(note.source)) && `${note.title} ${note.note ?? ""}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date));
    const groups = [...categories, ...new Set(notes.map((note) => note.category).filter((category) => !categories.includes(category)))].map((category) => ({ category, items: visible.filter((note) => note.category === category) })).filter((group) => group.items.length || (filter === "Wszystkie" && !query));
    const openNote = (target: MapNote | "new") => { setExcerpt(null); if (target === "new")
        setDraftId(newId()); setEditing(target); };
    const onBody = (html: string) => { const text = htmlToText(html); setExcerpt(text); if (editing && editing !== "new")
        setNotes((list) => list.map((item) => (item.id === editing.id ? { ...item, note: text || undefined, rich: true, html: undefined, source: touchedSource(item.source) } : item))); };
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const title = String(form.get("title") ?? "").trim();
        if (!title)
            return;
        const fresh = String(form.get("newCategory") ?? "").trim();
        const category = fresh || String(form.get("category") || categories[0] || "Inne");
        if (fresh && !categories.includes(fresh))
            setCategories((current) => [...current, fresh]);
        const previous = editing && editing !== "new" ? editing : null;
        const note: MapNote = { id: previous?.id ?? draftId, date: String(form.get("date") || isoDate()), title, category, note: (excerpt ?? previous?.note) || undefined, rich: excerpt !== null || previous?.rich || undefined, html: excerpt !== null ? undefined : previous?.html, source: previous ? notes.find((item) => item.id === previous.id)?.source ?? previous.source : "claude" };
        setNotes((current) => (previous ? current.map((item) => (item.id === note.id ? note : item)) : [note, ...current]));
        setEditing(null);
    };
    const remove = (note: MapNote) => { if (!window.confirm(`Usunąć „${note.title}”?`))
        return; setNotes((list) => list.filter((item) => item.id !== note.id)); void saveBlob(bodyKey(note.id), null).catch(() => undefined); setEditing(null); };
    const addCategory = () => { const name = window.prompt("Nazwa nowej kategorii")?.trim(); if (name && !categories.includes(name))
        setCategories((current) => [...current, name]); };
    const current = editing && editing !== "new" ? editing : null;
    const empty = <p className="amazon-empty">{notes.length ? "Nic nie pasuje do filtra." : `Brak wpisów. Zapisuj tu wszystko, czego się uczysz ${market.about}: oferty, grafiki, reklamy, wysyłka, opłaty.`}</p>;
    return <section className="workspace-card amazon-section">
    <div className="workspace-toolbar">
      <div className="pill-row"><button className={filter === "Wszystkie" ? "selected" : ""} onClick={() => setFilter("Wszystkie")}>Wszystkie <b>{notes.length}</b></button>{categories.map((category) => <button key={category} className={filter === category ? "selected" : ""} onClick={() => setFilter(category)}>{category} <b>{notes.filter((note) => note.category === category).length}</b></button>)}<button onClick={addCategory} title="Nowa kategoria"><Plus size={11}/>kategoria</button>
        <span className="src-filter">{(["notion", "claude"] as const).map((source) => <button key={source} className={sourceFilter === source ? "selected" : ""} onClick={() => setSourceFilter((value) => (value === source ? "" : source))} title={source === "claude" ? "Do wgrania do Notion: nowe (C) i zaktualizowane (N+C)" : "Tylko z Notion, bez zmian (N)"}><SourceBadge source={source}/><b>{notes.filter((note) => needsNotion(note.source) === (source === "claude")).length}</b></button>)}</span></div>
      <div className="toolbar-end"><div className="view-switch">{knowledgeModes.map((item) => { const Icon = item.icon; return <button key={item.id} className={mode === item.id ? "selected" : ""} onClick={() => pickMode(item.id)}><Icon size={13}/>{item.label}</button>; })}</div>
        <label className="mini-search"><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj..."/></label>
        <button className="primary-button compact-button" onClick={() => openNote("new")}><Plus size={13}/>Wpis</button></div>
    </div>
    {mode === "mapa" ? (notes.length ? <Suspense fallback={<p className="amazon-empty">Ładowanie mapy…</p>}><KnowledgeMap notes={notes} visible={visible} categories={categories} layoutKey={`map:${market.id}`} onPickCategory={(category) => setFilter((value) => (value === category ? "Wszystkie" : category))} onEdit={(id) => openNote(notes.find((note) => note.id === id) ?? "new")}/></Suspense> : <p className="amazon-empty">Dodaj pierwszy wpis — pojawi się jako gwiazda na mapie.</p>)
            : mode === "rozwijana" ? <div className="kv-toggle">{groups.map((group) => {
                    const shut = open.has(`kat:${group.category}`);
                    return <div key={group.category} className="kv-group">
          <button className="kv-group-head" onClick={() => toggle(`kat:${group.category}`)}>{shut ? <ChevronRight size={15}/> : <ChevronDown size={15}/>}<strong>{group.category}</strong><small>{group.items.length}</small></button>
          {!shut && <div className="kv-group-items">{group.items.map((note) => {
                                const isOpen = open.has(note.id);
                                return <div key={note.id} className={`kv-item ${isOpen ? "is-open" : ""}`}>
            <div className="kv-item-head"><button onClick={() => toggle(note.id)}>{isOpen ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}<span>{note.title}</span></button>{badge(note)}<small>{plDate(note.date)}</small><button className="icon-button" onClick={() => openNote(note)} aria-label="Edytuj"><Pencil size={13}/></button></div>
            {isOpen && <KnowledgeBody note={note} storageKey={bodyKey(note.id)}/>}
          </div>;
                            })}{!group.items.length && <p className="tiny-note kv-none">Brak wpisów w tej kategorii.</p>}</div>}
        </div>;
                })}{!groups.length && empty}</div>
                : mode === "drzewo" ? <div className="kv-tree"><div className="kv-root"><BookOpen size={15}/><strong>Baza wiedzy · {market.name}</strong><small>{visible.length} wpisów</small></div>
        <div className="kv-tree-tools"><button className="secondary-button compact-button" onClick={() => setOpen((current) => new Set([...current, ...groups.map((group) => `drzewo:${group.category}`)]))}><ChevronRight size={13}/>Zwiń wszystkie</button><button className="secondary-button compact-button" onClick={() => setOpen((current) => new Set([...current].filter((id) => !id.startsWith("drzewo:"))))}><ChevronDown size={13}/>Rozwiń wszystkie</button></div>
        <ul>{groups.map((group) => {
                        const shut = open.has(`drzewo:${group.category}`);
                        return <li key={group.category}><button className="kv-node is-category" onClick={() => toggle(`drzewo:${group.category}`)}>{shut ? <ChevronRight size={13}/> : <ChevronDown size={13}/>}<span className="soft-tag">{group.category}</span><small>{group.items.length}</small></button>
          {!shut && group.items.length > 0 && <ul>{group.items.map((note) => <li key={note.id}><button className="kv-node" onClick={() => openNote(note)}><SourceBadge source={note.source}/><strong>{note.title}</strong>{note.note && <em>{note.note.split("\n")[0].slice(0, 90)}</em>}{imagesOf(note) > 0 && <small className="kv-img-count"><ImageIcon size={11}/>{imagesOf(note)}</small>}</button></li>)}</ul>}</li>;
                    })}</ul>
        {!groups.length && empty}</div>
                    : <div className="amazon-notes">{visible.map((note) => <article key={note.id} className="amazon-note" onClick={() => openNote(note)}>
        <header><span className="soft-tag">{note.category}</span><span className="src-head">{badge(note)}<small>{plDate(note.date)}</small></span></header>{firstImage(note) && <img className="kv-thumb" src={firstImage(note)} alt="" loading="lazy"/>}<strong>{note.title}</strong>{note.note && <p>{note.note}</p>}{imagesOf(note) > 0 && <small className="kv-img-count"><ImageIcon size={11}/>{imagesOf(note)} {imagesOf(note) === 1 ? "zdjęcie" : imagesOf(note) < 5 ? "zdjęcia" : "zdjęć"}</small>}
      </article>)}{!visible.length && empty}</div>}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? draftId} className="form-modal wide-modal meeting-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? <>Wpis w bazie wiedzy {badge(notes.find((item) => item.id === current.id) ?? current)}</> : <>Nowy wpis <SourceBadge source="claude"/></>}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Tytuł<input name="title" autoFocus={!current} defaultValue={current?.title} placeholder="Np. Jak dobrać słowa kluczowe do tytułu" required/></label>
      <div className="form-row"><label>Kategoria<select name="category" defaultValue={current?.category ?? (filter !== "Wszystkie" ? filter : categories[0])}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>albo nowa kategoria<input name="newCategory" placeholder="Np. Zwroty"/></label></div>
      <label>Data<input name="date" type="date" defaultValue={current?.date ?? isoDate()}/></label>
      <div className="meeting-notes-editor"><span className="meeting-notes-label">Treść — zrzuty ekranu wklejasz Ctrl+V</span>
        <RichNoteEditor pasteOnly storageKey={bodyKey(current?.id ?? draftId)} onTouched={onBody} fallbackHtml={current && !current.rich ? current.html ?? (current.note ? plainToHtml(current.note) : undefined) : undefined}/></div>
      <div className="form-actions">{current && <button type="button" className="secondary-button danger" onClick={() => remove(current)}><Trash2 size={14}/>Usuń</button>}<button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
export function MeetingsView({ meetings, setMeetings, scope }: {
    meetings: Meeting[];
    setMeetings: Setter<Meeting[]>;
    scope?: ViewScope;
}) {
    const fromContext = useMarket();
    const market = scope ?? fromContext;
    const [editing, setEditing] = useState<Meeting | "new" | null>(null);
    const [draftId, setDraftId] = useState(() => newId());
    const [excerpt, setExcerpt] = useState<string | null>(null);
    const demo = useContext(DataScopeContext) === "demo";
    const noteKey = (id: string) => `${demo ? "demo:" : ""}spotkania:${market.id}:${id}`;
    const textOf = (html: string) => { const box = document.createElement("div"); box.innerHTML = html.replace(/<\/(p|h[1-6]|li|tr)>/g, "$&\n"); return (box.textContent ?? "").replace(/\n{2,}/g, "\n").trim().slice(0, 600); };
    const openMeeting = (target: Meeting | "new") => { setExcerpt(null); if (target === "new")
        setDraftId(newId()); setEditing(target); };
    const onNotes = (html: string) => { const text = textOf(html); setExcerpt(text); if (editing && editing !== "new")
        setMeetings((list) => list.map((item) => (item.id === editing.id ? { ...item, notes: text, rich: true } : item))); };
    const today = isoDate();
    const [layout, setLayout] = useStoredState<"kafelki" | "lista">("spotkania:widok", "kafelki", { scoped: false });
    const [order, setOrder] = useState<"nowe" | "stare">("nowe");
    const [person, setPerson] = useState("");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const peopleOf = (meeting: Meeting) => meeting.with.split(/\s*,\s*/).filter(Boolean);
    const people = [...new Set(meetings.flatMap(peopleOf))].sort((a, b) => a.localeCompare(b, "pl"));
    const numberOf = new Map([...meetings].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).map((meeting, index) => [meeting.id, index + 1]));
    const filtered = meetings.filter((meeting) => (!person || peopleOf(meeting).includes(person)) && (!from || meeting.date >= from) && (!to || meeting.date <= to));
    const filtersOn = !!(person || from || to);
    const sortedAll = [...filtered].sort((a, b) => (order === "nowe" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
    const upcoming = filtered.filter((meeting) => meeting.date >= today).sort((a, b) => (order === "nowe" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
    const past = filtered.filter((meeting) => meeting.date < today).sort((a, b) => (order === "nowe" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const topic = String(form.get("topic") ?? "").trim();
        if (!topic)
            return;
        const previous = editing && editing !== "new" ? editing : null;
        const meeting: Meeting = { id: previous?.id ?? draftId, date: String(form.get("date") || today), kind: form.get("kind") === "Konsultacja" ? "Konsultacja" : "Spotkanie", with: String(form.get("with") ?? "").trim(), topic, notes: excerpt ?? previous?.notes ?? "", rich: excerpt !== null || previous?.rich, actions: String(form.get("actions") ?? "").trim() || undefined };
        setMeetings((current) => (editing && editing !== "new" ? current.map((item) => (item.id === meeting.id ? meeting : item)) : [...current, meeting]));
        setEditing(null);
    };
    const current = editing && editing !== "new" ? editing : null;
    const card = (meeting: Meeting) => <article key={meeting.id} className={`workspace-card amazon-meeting ${meeting.date >= today ? "is-upcoming" : ""}`}>
    <header><span className="meeting-nr">#{numberOf.get(meeting.id)}</span><span className={`amazon-kind ${meeting.kind === "Konsultacja" ? "is-consult" : ""}`}>{meeting.kind}</span><small><CalendarClock size={12}/>{plDate(meeting.date)}</small><button className="icon-button" onClick={() => openMeeting(meeting)} aria-label="Edytuj"><Pencil size={13}/></button></header>
    <strong>{meeting.topic}</strong>{meeting.with && <span className="amazon-with">z: {meeting.with.split(/\s*,\s*/).filter(Boolean).map((person) => <b key={person} className="meeting-person">{person}</b>)}</span>}
    {meeting.notes ? <p className="amazon-meeting-notes">{meeting.notes}</p> : <p className="amazon-empty small">Bez notatek — dopisz po spotkaniu.</p>}
    {meeting.actions && <div className="amazon-actions"><b>Do zrobienia po spotkaniu</b>{meeting.actions.split("\n").filter(Boolean).map((line) => <span key={line}><ClipboardList size={12}/>{line}</span>)}</div>}
  </article>;
    return <div className="amazon-meetings">
    <div className="workspace-toolbar amazon-section-head"><h3>Spotkania i konsultacje</h3><button className="primary-button compact-button" onClick={() => openMeeting("new")}><Plus size={13}/>Dodaj</button></div>
    {meetings.length > 0 && <div className="meeting-filters">
      <span className="pill-row"><button className={layout === "kafelki" ? "selected" : ""} onClick={() => setLayout("kafelki")}>Kafelki</button><button className={layout === "lista" ? "selected" : ""} onClick={() => setLayout("lista")}>Lista</button></span>
      <span className="pill-row"><button className={order === "nowe" ? "selected" : ""} onClick={() => setOrder("nowe")}>Najnowsze</button><button className={order === "stare" ? "selected" : ""} onClick={() => setOrder("stare")}>Najstarsze</button></span>
      <select aria-label="Osoba" value={person} onChange={(event) => setPerson(event.target.value)}><option value="">Wszystkie osoby</option>{people.map((name) => <option key={name}>{name}</option>)}</select>
      <label>od<input type="date" value={from} onChange={(event) => setFrom(event.target.value)}/></label><label>do<input type="date" value={to} onChange={(event) => setTo(event.target.value)}/></label>
      {filtersOn && <button className="mini-link" onClick={() => { setPerson(""); setFrom(""); setTo(""); }}>wyczyść ({filtered.length} z {meetings.length})</button>}
    </div>}
    {layout === "lista" ? <div className="workspace-table-wrap"><table className="workspace-table meeting-table"><thead><tr><th>Nr</th><th>Data</th><th>Rodzaj</th><th>Temat</th><th>Z kim</th></tr></thead>
      <tbody>{sortedAll.map((meeting) => <tr key={meeting.id} className={meeting.date >= today ? "is-upcoming" : ""} onClick={() => openMeeting(meeting)}><td className="meeting-nr">#{numberOf.get(meeting.id)}</td><td className="nowrap">{plDate(meeting.date)}{meeting.date >= today && <small className="cell-note">nadchodzące</small>}</td><td><span className={`amazon-kind ${meeting.kind === "Konsultacja" ? "is-consult" : ""}`}>{meeting.kind}</span></td><td><strong>{meeting.topic}</strong>{meeting.notes && <small className="cell-note">{meeting.notes.split("\n")[0].slice(0, 110)}</small>}</td><td>{peopleOf(meeting).map((name) => <b key={name} className="meeting-person">{name}</b>)}</td></tr>)}</tbody></table>
      {!sortedAll.length && <p className="amazon-empty">Nic nie pasuje do filtrów.</p>}</div>
            : <>{upcoming.length > 0 && <><h4 className="amazon-subhead">Nadchodzące</h4><div className="amazon-meeting-grid">{upcoming.map(card)}</div></>}
    <h4 className="amazon-subhead">Odbyte</h4>
    <div className="amazon-meeting-grid">{past.map(card)}</div></>}
    {!meetings.length && <p className="amazon-empty">Dodaj spotkanie albo konsultację (np. z agencją, z kimś z Firma) — z datą, tematem i notatkami.</p>}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? draftId} className="form-modal wide-modal meeting-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? "Spotkanie" : "Nowe spotkanie"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <div className="form-row"><label>Data<input name="date" type="date" defaultValue={current?.date ?? today} required/></label><label>Rodzaj<select name="kind" defaultValue={current?.kind ?? "Spotkanie"}><option>Spotkanie</option><option>Konsultacja</option></select></label></div>
      <label>Temat<input name="topic" autoFocus defaultValue={current?.topic} placeholder="Np. Konsultacja: reklamy PPC na kartony" required/></label>
      <label>Z kim (kilka osób — po przecinku)<input name="with" defaultValue={current?.with} placeholder={`Np. Jan, Anna, konsultant ${market.name}`}/></label>
      <div className="meeting-notes-editor"><span className="meeting-notes-label">Notatki</span>
        <RichNoteEditor storageKey={noteKey(current?.id ?? draftId)} onTouched={onNotes} fallbackHtml={current?.notes && !current.rich ? current.notes.split("\n").map((line) => `<p>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`).join("") : undefined}/></div>
      <label>Do zrobienia po spotkaniu (jedna rzecz w linii)<textarea name="actions" rows={3} defaultValue={current?.actions}/></label>
      <div className="form-actions">{current && <button type="button" className="secondary-button danger" onClick={() => { if (window.confirm("Usunąć spotkanie?")) {
            setMeetings((list) => list.filter((item) => item.id !== current.id));
            setEditing(null);
        } }}><Trash2 size={14}/>Usuń</button>}<button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </div>;
}
function ProductsBoard({ products, setProducts, priceList }: {
    products: Product[];
    setProducts: Setter<Product[]>;
    priceList: PriceList | null;
}) {
    const kidsOf = useMemo(() => {
        const families = new Map<string, KidSku[]>();
        priceList?.items.forEach((item) => { if (!item.sku)
            return; const base = baseSku(item.sku, item.qty).toLowerCase(); const list = families.get(base) ?? []; if (!list.some((kid) => kid.sku === item.sku))
            list.push({ sku: item.sku, variant: item.variant, status: item.status }); families.set(base, list); });
        const bySku = new Map<string, KidSku>();
        families.forEach((list) => list.forEach((kid) => bySku.set(kid.sku.toLowerCase(), kid)));
        return { family: (sku: string) => families.get(sku.trim().toLowerCase()) ?? [], info: (sku: string) => bySku.get(sku.trim().toLowerCase()) } as SkuCatalog;
    }, [priceList]);
    const market = useMarket();
    const columns = useMemo(() => columnsFor(market), [market]);
    const [editing, setEditing] = useState<Product | ProductStatus | null>(null);
    const [dragged, setDragged] = useState<string | null>(null);
    const [over, setOver] = useState<ProductStatus | null>(null);
    const byStatus = useMemo(() => Object.fromEntries(columns.map((column) => [column.id, products.filter((product) => product.status === column.id).sort((a, b) => Number(!!a.muted) - Number(!!b.muted) || (a.order ?? 1e9) - (b.order ?? 1e9) || priorityRank(a) - priorityRank(b) || (b.updated ?? "").localeCompare(a.updated ?? ""))])) as Record<ProductStatus, Product[]>, [products, columns]);
    const [overCard, setOverCard] = useState<string | null>(null);
    const drop = (status: ProductStatus, before?: string) => {
        const id = dragged;
        setDragged(null);
        setOver(null);
        setOverCard(null);
        if (!id || id === before)
            return;
        const order = byStatus[status].map((product) => product.id).filter((item) => item !== id);
        const at = before ? order.indexOf(before) : -1;
        order.splice(at < 0 ? order.length : at, 0, id);
        setProducts((current) => current.map((product) => { const index = order.indexOf(product.id); if (index < 0)
            return product; return product.id === id ? { ...product, status, order: index, updated: product.status !== status ? isoDate() : product.updated } : { ...product, order: index }; }));
    };
    const move = (id: string, status: ProductStatus) => setProducts((current) => current.map((product) => (product.id === id && product.status !== status ? { ...product, status, updated: isoDate() } : product)));
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const name = String(form.get("name") ?? "").trim();
        if (!name)
            return;
        const previous = editing && typeof editing !== "string" ? editing : null;
        const text = (key: string) => String(form.get(key) ?? "").trim() || undefined;
        const product: Product = { id: previous?.id ?? newId(), name, status: (form.get("status") as ProductStatus) || "Do dodania", priority: (text("priority") as Priority | undefined), sku: previous?.sku, asin: previous?.asin, link: text("link"), note: text("note"), updated: isoDate(), tasks: draftTasks.length ? draftTasks : undefined, order: previous?.order, muted: form.get("muted") ? true : undefined };
        setProducts((current) => (previous ? current.map((item) => (item.id === product.id ? product : item)) : [...current, product]));
        setEditing(null);
    };
    const current = editing && typeof editing !== "string" ? editing : null;
    const [draftTasks, setDraftTasks] = useState<ProductTask[]>([]);
    const openCard = (target: Product | ProductStatus) => { setDraftTasks(typeof target === "string" ? [] : target.tasks ?? []); setEditing(target); };
    const changeTasks = (next: ProductTask[]) => { setDraftTasks(next); if (current)
        setProducts((list) => list.map((item) => (item.id === current.id ? { ...item, tasks: next, updated: isoDate() } : item))); };
    const active = (status: ProductStatus) => byStatus[status].filter((product) => !product.muted).length;
    const total = products.filter((product) => !product.muted).length;
    const added = active("Dodane");
    return <>
    <div className="amazon-progress workspace-card"><div><small>Asortyment na {market.locative}</small><strong>{added} / {total}</strong></div><i>{columns.map((column) => <b key={column.id} style={{ width: `${total ? (active(column.id) / total) * 100 : 0}%`, background: column.color }} title={`${column.label}: ${active(column.id)}`}/>)}</i></div>
    <div className="amazon-board">{columns.map((column, index) => <section key={column.id} className={`amazon-column ${over === column.id ? "is-over" : ""}`} style={{ "--col": column.color } as React.CSSProperties} onDragOver={(event) => { event.preventDefault(); setOver(column.id); }} onDragLeave={() => setOver(null)} onDrop={() => drop(column.id)}>
      <header><i /><div><strong>{column.label}</strong><small>{column.hint}</small></div><b>{byStatus[column.id].length}</b><button className="icon-button" onClick={() => openCard(column.id)} aria-label={`Dodaj: ${column.label}`}><Plus size={14}/></button></header>
      <div className="amazon-cards">{byStatus[column.id].map((product) => <article key={product.id} className={`amazon-card ${dragged === product.id ? "is-dragging" : ""} ${overCard === product.id && dragged !== product.id ? "is-drop-before" : ""} ${product.muted ? "is-muted" : ""}`} draggable onDragStart={() => setDragged(product.id)} onDragEnd={() => { setDragged(null); setOver(null); setOverCard(null); }} onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); setOver(column.id); setOverCard(product.id); }} onDrop={(event) => { event.stopPropagation(); drop(column.id, product.id); }} onClick={() => openCard(product)}>
        {(() => {
                    const progress = progressOf(product.tasks ?? [], kidsOf);
                    return <>
        <strong>{product.name}{progress.total ? ` — ${progress.closed}/${progress.total}` : ""}</strong>
        {product.priority && <span className="amazon-priority" style={{ "--prio": priorities.find((item) => item.id === product.priority)?.color } as React.CSSProperties}>Priorytet: {product.priority.toLowerCase()}</span>}
        {progress.total > 0 && <span className={`amazon-checks ${progress.closed === progress.total ? "is-full" : ""}`} title="Wszystkie SKU (rodzice i dzieci)"><CheckSquare size={12}/>{progress.closed}/{progress.total}<i><b style={{ width: `${(progress.closed / progress.total) * 100}%` }}/></i></span>}</>;
                })()}
        {product.note && <p>{product.note}</p>}
        <footer><small>{plDate(product.updated)}</small><span className="row-actions" onClick={(event) => event.stopPropagation()}>{index > 0 && <button className="icon-button" onClick={() => move(product.id, columns[index - 1].id)} aria-label="W lewo"><ChevronLeft size={14}/></button>}{index < columns.length - 1 && <button className="icon-button" onClick={() => move(product.id, columns[index + 1].id)} aria-label="W prawo"><ChevronRight size={14}/></button>}<button className="icon-button" onClick={() => openCard(product)} aria-label="Edytuj"><Pencil size={13}/></button></span></footer>
        {product.link && <a className="amazon-link" href={product.link} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>Zobacz na {market.locative} →</a>}
      </article>)}{!byStatus[column.id].length && <p className="amazon-empty small">Przeciągnij tu kartę albo dodaj „+”.</p>}</div>
    </section>)}</div>
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? String(editing)} className="form-modal is-wide" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? "Produkt" : "Nowy produkt"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Nazwa<input name="name" autoFocus defaultValue={current?.name} placeholder="Np. Kartony na pizzę 32 cm" required/></label>
      <div className="form-row"><label>Etap<select name="status" defaultValue={current?.status ?? (typeof editing === "string" ? editing : "Do dodania")}>{columns.map((column) => <option key={column.id} value={column.id}>{column.label}</option>)}</select></label>
        <label>Priorytet<select name="priority" defaultValue={current?.priority ?? ""}><option value="">— brak —</option>{priorities.map((item) => <option key={item.id} value={item.id}>{item.id}</option>)}</select></label></div>
      <label className="check-line"><input type="checkbox" name="muted" defaultChecked={current?.muted}/>Wyszarzona — w cenniku „No”, na razie nie dodajemy</label>
      <label>Link do oferty<input name="link" type="url" defaultValue={current?.link} placeholder={market.id === "amazon" ? "https://www.amazon.de/…" : market.id === "kaufland" ? "https://www.kaufland.de/…" : "https://www.ebay.de/…"}/></label>
      <label>Notatka<textarea name="note" rows={3} defaultValue={current?.note} placeholder="Co zostało do zrobienia: grafiki, opis, cena…"/></label>
      <TaskChecklist tasks={draftTasks} onChange={changeTasks} kidsOf={kidsOf}/>
      <div className="form-actions">{current && <button type="button" className="secondary-button danger" onClick={() => { if (window.confirm(`Usunąć „${current.name}”?`)) {
            setProducts((list) => list.filter((item) => item.id !== current.id));
            setEditing(null);
        } }}><Trash2 size={14}/>Usuń</button>}<button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </>;
}
const MAIN_LIST = "Lista zadań";
function TaskChecklist({ tasks, onChange, kidsOf }: {
    tasks: ProductTask[];
    onChange: (tasks: ProductTask[]) => void;
    kidsOf: SkuCatalog;
}) {
    const [extraLists, setExtraLists] = useState<string[]>([]);
    const names = [...new Set([MAIN_LIST, ...tasks.map((task) => task.list ?? MAIN_LIST), ...extraLists])];
    const addList = () => { const name = window.prompt("Nazwa nowej listy (np. Powtarzalne):")?.trim(); if (name && !names.includes(name))
        setExtraLists((current) => [...current, name]); };
    return <div className="task-checklists">
    {names.map((name) => <OneChecklist key={name} name={name} kidsOf={kidsOf} withKids={name === MAIN_LIST} tasks={tasks.filter((task) => (task.list ?? MAIN_LIST) === name)} onChange={(next) => onChange([...tasks.filter((task) => (task.list ?? MAIN_LIST) !== name), ...next.map((task) => ({ ...task, list: name === MAIN_LIST ? undefined : name }))])} onRemove={name === MAIN_LIST ? undefined : () => { if (window.confirm(`Usunąć listę „${name}” razem z jej punktami?`)) {
            onChange(tasks.filter((task) => task.list !== name));
            setExtraLists((current) => current.filter((item) => item !== name));
        } }}/>)}
    <button type="button" className="mini-link" onClick={addList}><Plus size={12}/>Nowa lista zadań</button>
  </div>;
}
function OneChecklist({ name, tasks, onChange, onRemove, kidsOf, withKids }: {
    name: string;
    tasks: ProductTask[];
    onChange: (tasks: ProductTask[]) => void;
    onRemove?: () => void;
    kidsOf: SkuCatalog;
    withKids: boolean;
}) {
    const [openKids, setOpenKids] = useState<string | null>(null);
    const patch = (id: string, change: (task: ProductTask) => ProductTask) => onChange(tasks.map((item) => (item.id === id ? change(item) : item)));
    const [text, setText] = useState("");
    const [hideDone, setHideDone] = useState(false);
    const progress = progressOf(tasks, kidsOf);
    const done = progress.closed;
    const all = progress.total;
    const add = () => { const lines = text.split(/\n|,|;/).map((line) => line.trim()).filter(Boolean); if (!lines.length)
        return; onChange([...tasks, ...lines.map((line) => ({ id: newId(), text: line }))]); setText(""); };
    return <div className="task-checklist">
    <div className="task-checklist-head"><strong><CheckSquare size={14}/>{name}</strong><span>{done}/{all}<em> · {progress.done} dodane{progress.no > 0 ? `, ${progress.no} No` : ""}{progress.inprog > 0 ? `, ${progress.inprog} w trakcie` : ""}</em></span>
      {done > 0 && <button type="button" className="mini-link" onClick={() => setHideDone((value) => !value)}>{hideDone ? "pokaż zamknięte" : "ukryj zamknięte"}</button>}
      {onRemove && <button type="button" className="mini-link" onClick={onRemove}>usuń listę</button>}</div>
    <div className="task-checklist-bar"><small>{all ? Math.round((done / all) * 100) : 0}%</small><i><b style={{ width: `${all ? (done / all) * 100 : 0}%` }}/></i></div>
    {tasks.length > 0 && <ul>{tasks.filter((task) => !hideDone || progressOf([task], kidsOf).inprog > 0).map((task) => {
                const kids = withKids ? kidsFor(task, kidsOf) : [];
                const kidsClosed = kids.filter((kid) => kidValue(task, kid.sku) !== "inprog").length;
                const isOpen = openKids === task.id;
                const status = taskStatus(task);
                return <Fragment key={task.id}><li className={`is-${status}`}>
        {withKids && <button type="button" className={`task-kids-toggle ${isOpen ? "is-open" : ""} ${kids.length ? "" : "is-empty"}`} onClick={() => setOpenKids(isOpen ? null : task.id)} title={kids.length ? "Pokaż dzieci SKU" : "Dodaj dzieci SKU"}><ChevronRight size={13}/></button>}
        <StatusPill status={status} onClick={() => patch(task.id, (item) => ({ ...item, status: nextStatus[status], done: undefined, skip: undefined }))}/>
        <span className="task-text" onClick={() => withKids && setOpenKids(isOpen ? null : task.id)}>{task.text}{task.note && <small>{task.note}</small>}</span>
        <button type="button" className="mini-link task-note-edit" onClick={() => { const note = window.prompt(`Notatka przy ${task.text} (puste = usuń):`, task.note ?? ""); if (note !== null)
                    patch(task.id, (item) => ({ ...item, note: note.trim() || undefined })); }}>{task.note ? "edytuj notatkę" : "+ notatka"}</button>
        {kids.length > 0 && <button type="button" className={`task-kids-count ${kidsClosed === kids.length ? "is-full" : ""}`} onClick={() => setOpenKids(isOpen ? null : task.id)}>{kidsClosed}/{kids.length}</button>}
        <button type="button" className="icon-button" onClick={() => onChange(tasks.filter((item) => item.id !== task.id))} aria-label={`Usuń ${task.text}`}><Trash2 size={12}/></button>
      </li>{withKids && isOpen && <li className="task-kids"><KidList parent={task.text} kids={kids} statusOf={(sku) => kidValue(task, sku)} notes={task.kidNotes ?? {}} onState={(sku, value) => patch(task.id, (item) => { const next = { ...(item.kids ?? {}) }; if (value === "inprog")
                        delete next[sku];
                    else
                        next[sku] = value; return { ...item, kids: Object.keys(next).length ? next : undefined }; })} onList={(list) => patch(task.id, (item) => { const kept = Object.fromEntries(Object.entries(item.kids ?? {}).filter(([sku]) => list.includes(sku))); return { ...item, kidSkus: list, extraKids: undefined, kids: Object.keys(kept).length ? kept : undefined }; })} onNote={(sku, note) => patch(task.id, (item) => { const next = { ...(item.kidNotes ?? {}) }; if (note)
                        next[sku] = note;
                    else
                        delete next[sku]; return { ...item, kidNotes: Object.keys(next).length ? next : undefined }; })}/></li>}</Fragment>;
            })}</ul>}
    <div className="task-checklist-add"><textarea rows={1} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        add();
    } }} placeholder="Dodaj element — kilka naraz: wklej w osobnych liniach"/>
      <button type="button" className="secondary-button" onClick={add}><Plus size={14}/>Dodaj</button></div>
  </div>;
}
function KidList({ parent, kids, statusOf, notes, onState, onList, onNote }: {
    parent: string;
    kids: KidSku[];
    statusOf: (sku: string) => TaskStatus;
    notes: Record<string, string>;
    onState: (sku: string, value: TaskStatus) => void;
    onList: (list: string[]) => void;
    onNote: (sku: string, note: string) => void;
}) {
    const [text, setText] = useState("");
    const skus = kids.map((kid) => kid.sku);
    const add = () => { const lines = text.split(/\n|,|;/).map((line) => line.trim()).filter((line) => line && !skus.includes(line)); if (lines.length)
        onList([...skus, ...lines]); setText(""); };
    const move = (index: number, by: number) => { const next = [...skus]; const [item] = next.splice(index, 1); next.splice(index + by, 0, item); onList(next); };
    return <div className="kid-list">
    {!kids.length && <p className="tiny-note">Brak dzieci tego SKU w cenniku — dopisz je ręcznie.</p>}
    <ul>{kids.map((kid, index) => {
            const value = statusOf(kid.sku);
            const label = kid.variant || variantLabel(parent, kid.sku);
            return <li key={kid.sku} className={`is-${value}`}>
      <StatusPill status={value} onClick={() => onState(kid.sku, nextStatus[value])}/>
      <span className="task-text">{kid.sku}{label && <i>{label}</i>}{notes[kid.sku] && <small>{notes[kid.sku]}</small>}</span>
      <span className="kid-actions">
        <button type="button" className="mini-link" onClick={() => { const note = window.prompt(`Notatka przy ${kid.sku} (puste = usuń):`, notes[kid.sku] ?? ""); if (note !== null)
                onNote(kid.sku, note.trim()); }}>{notes[kid.sku] ? "notatka" : "+ notatka"}</button>
        <button type="button" className="icon-button" disabled={index === 0} onClick={() => move(index, -1)} aria-label="W górę"><ChevronUp size={13}/></button>
        <button type="button" className="icon-button" disabled={index === kids.length - 1} onClick={() => move(index, 1)} aria-label="W dół"><ChevronDown size={13}/></button>
        <button type="button" className="icon-button" onClick={() => { if (window.confirm(`Usunąć ${kid.sku} z listy dzieci?`))
                onList(skus.filter((sku) => sku !== kid.sku)); }} aria-label={`Usuń ${kid.sku}`}><Trash2 size={12}/></button>
      </span>
    </li>;
        })}</ul>
    <div className="task-checklist-add"><input value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") {
        event.preventDefault();
        add();
    } }} placeholder="Dopisz dziecko SKU"/><button type="button" className="secondary-button" onClick={add}><Plus size={14}/>Dodaj</button></div>
  </div>;
}
const pageSize = 120;
function PriceListView({ list, diffs, onImport }: {
    list: PriceList | null;
    diffs: PriceDiff[];
    onImport: (list: PriceList) => void;
}) {
    const market = useMarket();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [status, setStatus] = useState<PriceStatus | "all" | "issues">("all");
    const [category, setCategory] = useState("Wszystkie");
    const [query, setQuery] = useState("");
    const [limit, setLimit] = useState(pageSize);
    const items = useMemo(() => list?.items ?? [], [list]);
    const duplicates = useMemo(() => { const seen = new Map<string, number>(); items.forEach((item) => { if (item.sku)
        seen.set(item.sku, (seen.get(item.sku) ?? 0) + 1); }); return new Set([...seen].filter(([, value]) => value > 1).map(([sku]) => sku)); }, [items]);
    const issues = useMemo(() => new Map(items.map((item) => [item.key, issuesOf(item, duplicates, market.idLabel, market.checkId)])), [items, duplicates, market]);
    const categories = useMemo(() => { const map = new Map<string, Record<PriceStatus, number>>(); items.forEach((item) => { const entry = map.get(item.category) ?? { done: 0, inprog: 0, no: 0, other: 0 }; entry[item.status]++; map.set(item.category, entry); }); return [...map].sort((a, b) => (b[1].done + b[1].inprog + b[1].no + b[1].other) - (a[1].done + a[1].inprog + a[1].no + a[1].other)); }, [items]);
    const totals = (key: PriceStatus) => items.filter((item) => item.status === key).length;
    const issueCount = items.filter((item) => (issues.get(item.key) ?? []).length).length;
    const needle = query.trim().toLowerCase();
    const shown = items.filter((item) => (status === "all" || (status === "issues" ? (issues.get(item.key) ?? []).length > 0 : item.status === status)) && (category === "Wszystkie" || item.category === category) && (!needle || `${item.sku} ${item.ean ?? ""} ${item.asin ?? ""} ${item.category} ${item.variant}`.toLowerCase().includes(needle)));
    const upload = async (file?: File) => { if (!file)
        return; setBusy(true); setError(""); try {
        const next = await parsePriceList(file);
        onImport(next);
        setLimit(pageSize);
    }
    catch (failure) {
        setError(failure instanceof Error ? failure.message : "Nie udało się odczytać pliku.");
    }
    finally {
        setBusy(false);
    } };
    const importButton = <label className={`primary-button compact-button amazon-upload ${busy ? "is-busy" : ""}`}><Upload size={13}/>{busy ? "Wczytuję…" : list ? "Importuj nowy cennik" : "Importuj cennik (.xlsx)"}<input type="file" accept=".xlsx" disabled={busy} onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ""; }}/></label>;
    const lastDiff = diffs[0];
    if (!list)
        return <section className="workspace-card amazon-section amazon-import-empty">
    <FileSpreadsheet size={34}/><h3>Zaimportuj cennik {market.name}</h3>
    <p>Wybierz plik Excel z cennikiem (np. „{market.example}”). Panel czyta arkusz „Cennik”, kolumnę B ze statusem i SKU:<br /><b className="is-green">Done</b> — jest na {market.locative} · <b className="is-orange">In progress</b> — ma być, w trakcie · <b>No</b> — ma nie być.</p>
    {importButton}{error && <div className="auth-error">{error}</div>}
  </section>;
    const pct = (value: number) => (items.length ? Math.round((value / items.length) * 100) : 0);
    return <>
    <section className="workspace-card amazon-price-head">
      <div className="amazon-price-file"><FileSpreadsheet size={18}/><div><strong>{list.fileName}</strong><small>arkusz „{list.sheet}” · {items.length} wariantów · import {new Date(list.importedAt).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" })}</small></div>{importButton}</div>
      {error && <div className="auth-error">{error}</div>}
      <div className="amazon-price-bar">{(["done", "inprog", "no", "other"] as PriceStatus[]).filter((key) => totals(key)).map((key) => <b key={key} style={{ width: `${pct(totals(key))}%`, background: statusInfo[key].color }} title={`${statusInfo[key].label}: ${totals(key)}`}/>)}</div>
      <div className="amazon-price-stats">{(["done", "inprog", "no"] as PriceStatus[]).map((key) => <button key={key} className={status === key ? "selected" : ""} onClick={() => { setStatus(status === key ? "all" : key); setLimit(pageSize); }} style={{ "--st": statusInfo[key].color } as React.CSSProperties}><i /><span>{statusInfo[key].label}</span><b>{totals(key)}</b><small>{pct(totals(key))}%</small></button>)}
        <button className={status === "issues" ? "selected is-warn" : "is-warn"} onClick={() => { setStatus(status === "issues" ? "all" : "issues"); setLimit(pageSize); }} style={{ "--st": "#f2c94c" } as React.CSSProperties}><AlertTriangle size={14}/><span>Do sprawdzenia</span><b>{issueCount}</b><small>braki i niespójności</small></button></div>
      {lastDiff && lastDiff.fileName && (lastDiff.changes.length > 0 || lastDiff.added > 0 || lastDiff.removed > 0) && <details className="amazon-price-diff"><summary>Zmiany od poprzedniego importu: {lastDiff.changes.length} zmian statusu{lastDiff.added ? ` · ${lastDiff.added} nowych` : ""}{lastDiff.removed ? ` · ${lastDiff.removed} usuniętych` : ""}</summary>
        <ul>{lastDiff.changes.slice(0, 60).map((change) => <li key={change.sku}><code>{change.sku}</code><span style={{ color: statusInfo[change.from].color }}>{statusInfo[change.from].short}</span>→<span style={{ color: statusInfo[change.to].color }}>{statusInfo[change.to].short}</span></li>)}</ul></details>}
    </section>
    <div className="amazon-price-layout">
      <aside className="workspace-card amazon-price-cats"><h3>Kategorie</h3>
        <button className={category === "Wszystkie" ? "selected" : ""} onClick={() => { setCategory("Wszystkie"); setLimit(pageSize); }}><span>Wszystkie</span><small>{totals("done")}/{items.length}</small></button>
        {categories.map(([name, counts]) => {
            const total = counts.done + counts.inprog + counts.no + counts.other;
            return <button key={name} className={category === name ? "selected" : ""} onClick={() => { setCategory(category === name ? "Wszystkie" : name); setLimit(pageSize); }}>
          <span>{name}</span><small>{counts.done}/{total}</small>
          <i>{(["done", "inprog", "no", "other"] as PriceStatus[]).map((key) => <b key={key} style={{ width: `${(counts[key] / total) * 100}%`, background: statusInfo[key].color }}/>)}</i>
        </button>;
        })}
      </aside>
      <section className="workspace-card amazon-price-table">
        <div className="workspace-toolbar"><label className="mini-search amazon-price-search"><Search size={14}/><input value={query} onChange={(event) => { setQuery(event.target.value); setLimit(pageSize); }} placeholder="Szukaj SKU, EAN, ASIN…"/></label><span className="tiny-note">{shown.length} z {items.length}</span></div>
        <div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Status</th><th>SKU</th><th>Kategoria</th><th>Wymiary</th><th>Szt.</th><th>{market.checkId ? market.idLabel : "Oferta"}</th><th>Cena do wystawienia</th><th>Marża</th></tr></thead>
          <tbody>{shown.slice(0, limit).map((item) => {
            const problems = issues.get(item.key) ?? [];
            return <tr key={item.key} className={problems.length ? "has-issue" : ""}>
            <td><span className="amazon-status" style={{ "--st": statusInfo[item.status].color } as React.CSSProperties}>{statusInfo[item.status].short}</span></td>
            <td><strong className="amazon-sku">{item.sku || "—"}</strong><small className="cell-note">{item.variant ? `wariant ${item.variant}` : ""}{item.ean ? ` · EAN ${item.ean}` : ""}</small>{problems.length > 0 && <small className="amazon-issue"><AlertTriangle size={11}/>{problems.join(" · ")}</small>}</td>
            <td>{item.category}</td><td>{item.dims ? `${item.dims} cm` : "—"}{item.color ? <small className="cell-note">{item.color}</small> : null}</td><td>{item.qty ?? "—"}</td>
            <td>{(() => { const url = market.link(item); return url ? <a className="amazon-asin" href={url} target="_blank" rel="noreferrer">{item.asin ?? "szukaj po EAN"}<ExternalLink size={11}/></a> : <span className="tiny-note">—</span>; })()}</td>
            <td>{item.price !== undefined ? `${item.price.toFixed(2).replace(".", ",")} €` : "—"}{item.unit !== undefined && (item.qty ?? 1) > 1 ? <small className="cell-note">{item.unit.toFixed(2).replace(".", ",")} € / szt.</small> : null}{item.sale !== undefined && Math.abs(item.sale - (item.price ?? 0)) > 0.005 ? <small className="cell-note">promo {item.sale.toFixed(2).replace(".", ",")} €</small> : null}</td>
            <td>{item.margin !== undefined ? `${Math.round(item.margin)}%` : "—"}</td>
          </tr>;
        })}</tbody></table>
          {shown.length > limit && <button className="secondary-button amazon-more" onClick={() => setLimit((value) => value + pageSize * 2)}>Pokaż więcej ({shown.length - limit})</button>}
          {!shown.length && <p className="amazon-empty">Nic nie pasuje do filtrów.</p>}
        </div>
      </section>
    </div>
  </>;
}
