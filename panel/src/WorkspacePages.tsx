import { lazy, Suspense, useCallback, useContext, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Activity, ChevronRight, Wrench, Archive, BookOpen, CalendarDays, Check, ClipboardList, ExternalLink, Handshake, Heart, Inbox, Link2, List, Megaphone, MessageCircle, Orbit, Pencil, Plus, Radio, Search, Settings2, ShieldCheck, Target, Sparkles, TrendingUp, Trash2, Users, Wallet, X, type LucideIcon, Landmark, TreePalm, ShoppingCart, Shirt, PartyPopper, Monitor, MountainSnow, Mic, Bike, PiggyBank } from "lucide-react";
import { api, DataScopeContext, isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch, type ImportChange } from "./imports";
import { WealthPanel } from "./WealthPanel";
import { TeamMembers } from "./TeamMembers";
import { accountOf, defaultAccount, demoLabel, type WealthSettings, type WealthSource } from "./wealth";
const KnowledgeMap = lazy(() => import("./KnowledgeMap"));
type Entry = {
    id: string;
    date: string;
    title: string;
    category: string;
    categories?: string[];
    amount?: number;
    note?: string;
    status?: string;
    extra?: string;
};
type Config = {
    title: string;
    subtitle: string;
    icon: LucideIcon;
    singular: string;
    categories: string[];
    columns: string[];
    sample?: Entry[];
    help: string;
};
export function Header({ icon: Icon, title, subtitle, action }: {
    icon: LucideIcon;
    title: string;
    subtitle: string;
    action?: React.ReactNode;
}) {
    return <div className="workspace-header"><div className="workspace-icon"><Icon size={23}/></div><div><h2>{title}</h2><p>{subtitle}</p></div>{action && <div className="workspace-header-action">{action}</div>}</div>;
}
export function Empty({ title, children }: {
    title: string;
    children?: React.ReactNode;
}) {
    return <div className="workspace-empty"><Inbox size={25}/><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}
const notesCount = (count: number, forms: [
    string,
    string,
    string
]) => `${count} ${count === 1 ? forms[0] : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14) ? forms[1] : forms[2]}`;
const categoriesOf = (entry: Entry) => (entry.categories?.length ? entry.categories : [entry.category]);
const money = (value: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(value);
const knowledgeDemo: Entry[] = import.meta.env.DEV ? [
    { id: "wiedza-1", date: "2026-09-10", title: "Zasady odpowiedzi BOK", category: "Firma", note: "Ton, czas odpowiedzi i eskalacja. Zobacz [[Zwroty i reklamacje]] #bok" },
    { id: "wiedza-2", date: "2026-09-11", title: "Zwroty i reklamacje", category: "Firma", note: "Zwrot do 14 dni, reklamacja do 2 lat. #bok #procedury" },
    { id: "wiedza-3", date: "2026-09-12", title: "Specyfikacje produktów", category: "Firma", note: "Wymiary, materiały, pielęgnacja. Źródło dla [[Zasady odpowiedzi BOK]] #produkty" },
    { id: "wiedza-4", date: "2026-09-13", title: "Workflow n8n BOK", category: "Proces", note: "Webhook → klasyfikacja → szkic odpowiedzi. Korzysta z [[Zasady odpowiedzi BOK]] i [[Specyfikacje produktów]] #n8n #bok" },
    { id: "wiedza-5", date: "2026-09-14", title: "Plan filmu: AI lokalnie", category: "DS", note: "Scenariusz, nagranie, montaż. [[Pomysły na shorty]] #youtube" },
    { id: "wiedza-6", date: "2026-09-15", title: "Pomysły na shorty", category: "Pomysł", note: "Krótkie formy wycięte z filmu. #youtube" },
    { id: "wiedza-7", date: "2026-09-16", title: "Strategia bloga", category: "DS", note: "SEO, dwa wpisy miesięcznie. [[Plan filmu: AI lokalnie]] #blog" },
    { id: "wiedza-8", date: "2026-09-17", title: "DOS OS jako produkt", category: "Pomysł", categories: ["Pomysł", "DS"], note: "Panel dla innych firm. Pokazać [[Workflow n8n BOK]] #produkty" },
    { id: "wiedza-9", date: "2026-09-18", title: "Checklista publikacji", category: "Proces", note: "Tytuł, miniatura, opis, tagi. #youtube #blog" },
    { id: "wiedza-10", date: "2026-09-19", title: "Rozliczenia i terminy", category: "Inne", note: "JPK, ZUS, faktury kosztowe. #finanse" },
    { id: "wiedza-11", date: "2026-09-20", title: "Import zrzutów Revoluta", category: "Proces", note: "OCR zrzutów → propozycja wierszy → akceptacja. [[Rozliczenia i terminy]] #finanse" },
    { id: "wiedza-12", date: "2026-09-21", title: "Newsletter co tydzień", category: "DS", note: "Skrót tygodnia. [[Strategia bloga|blog]] #newsletter" },
    { id: "wiedza-13", date: "2026-09-22", title: "Programy partnerskie", category: "Inne", note: "Warunki i prowizje. #afiliacja" },
] : [];
const moduleConfigs: Record<string, Config> = {
    finanse: { title: "Finanse firmy", subtitle: "Przychody i koszty firmowe. Każdy wpis jest widoczny w jednym miejscu.", icon: TrendingUp, singular: "pozycję", categories: ["Przychód", "Koszt", "Podatek", "Inne"], columns: ["Data", "Opis", "Kategoria", "Kwota"], help: "Wpisy dodajesz ręcznie. Dane księgowe i bankowe podłączymy dopiero po przygotowaniu bezpiecznej integracji." },
    produkty: { title: "Produkty", subtitle: "Pomysły, gotowe produkty i rzeczy do poprawy.", icon: Archive, singular: "produkt", categories: ["Pomysł", "W budowie", "Gotowy", "W sprzedaży"], columns: ["Data", "Produkt", "Etap", "Notatka"], help: "Zacznij od listy produktów DOS OS i usług Firma. Połączenia ze sklepami będą oddzielnym krokiem." },
    reklamy: { title: "Reklamy", subtitle: "Kampanie, pomysły i kontrola wydatków reklamowych.", icon: Megaphone, singular: "kampanię", categories: ["Pomysł", "Przygotowanie", "Aktywna", "Zakończona"], columns: ["Data", "Kampania", "Etap", "Budżet"], help: "Google Ads i Meta Ads nie są jeszcze połączone. Nie pokazujemy wymyślonych wyników." },
    afiliacja: { title: "Afiliacja", subtitle: "Programy partnerskie, linki i prowizje.", icon: Handshake, singular: "partnera", categories: ["Do sprawdzenia", "Aktywna", "Wstrzymana"], columns: ["Data", "Partner", "Status", "Notatka"], help: "Zapisz partnerów oraz warunki współpracy; później dołączymy raportowanie kliknięć i prowizji." },
    komentarze: { title: "Komentarze YouTube", subtitle: "Kolejka komentarzy i odpowiedzi przed publikacją.", icon: MessageCircle, singular: "komentarz", categories: ["Do odpowiedzi", "Szkic", "Zrobione"], columns: ["Data", "Komentarz", "Status", "Odpowiedź"], help: "Połączenie YouTube API zostanie uruchomione po autoryzacji konta. Odpowiedzi nie są teraz wysyłane." },
    "tier-lists": { title: "Tier Lists", subtitle: "Porównuj narzędzia, usługi i pomysły w prosty sposób.", icon: ClipboardList, singular: "pozycję", categories: ["S", "A", "B", "C", "Do oceny"], columns: ["Data", "Nazwa", "Ocena", "Dlaczego"], help: "Przeciąganie i grafiki dodamy później; już teraz możesz zbierać pozycje i ocenę." },
    rss: { title: "Kanał RSS", subtitle: "Źródła informacji warte regularnego śledzenia.", icon: Radio, singular: "źródło", categories: ["AI", "E-commerce", "Marketing", "Inne"], columns: ["Data", "Źródło", "Temat", "Adres RSS"], help: "Dodaj adresy kanałów. Pobieranie nowych artykułów wymaga usługi po stronie serwera." },
    wiedza: { title: "Baza wiedzy", subtitle: "Zbieraj decyzje, instrukcje i informacje potrzebne firmie.", icon: BookOpen, singular: "notatkę", categories: ["DS", "Firma", "Proces", "Pomysł", "Inne"], columns: ["Data", "Temat", "Obszar", "Treść"], sample: knowledgeDemo, help: "Widok Mapa pokazuje notatki jako galaktykę 3D. Aby połączyć notatki, wpisz w treści [[Tytuł innej notatki]] albo #temat. Przeciągnięta gwiazda zostaje tam, gdzie ją upuścisz, a mapa zapamiętuje cały układ." },
    coaching: { title: "Coaching", subtitle: "Cele, wnioski i decyzje po rozmowach.", icon: Heart, singular: "notatkę", categories: ["Cel", "Wniosek", "Działanie"], columns: ["Data", "Temat", "Rodzaj", "Notatka"], help: "To prywatne dane. Przed używaniem na telefonie wymagane są logowanie i baza po stronie serwera." },
    trening: { title: "Trening", subtitle: "Plan i historia aktywności bez zbędnych ekranów.", icon: Activity, singular: "trening", categories: ["Siłowy", "Cardio", "Mobilność", "Inny"], columns: ["Data", "Trening", "Rodzaj", "Notatka"], help: "Zapisz tylko to, co pomaga planować następny trening." },
    glovo: { title: "Glovo", subtitle: "Ile zarobiłeś i ile kilometrów przejechałeś.", icon: Wallet, singular: "zmianę", categories: ["Zmiana", "Bonus", "Korekta"], columns: ["Data", "Opis", "Zarobek", "Kilometry"], help: "Stawka za kilometr i wynik netto wymagają danych o paliwie i kosztach auta." },
    kolekcje: { title: "Kolekcje", subtitle: "Prywatna przestrzeń na zbiory, którą doprecyzujemy później.", icon: Archive, singular: "element", categories: ["Nowe", "W kolekcji", "Do sprawdzenia"], columns: ["Data", "Nazwa", "Status", "Opis"], help: "Możesz już zapisywać elementy. Układ i pola dopasujemy, gdy określisz rodzaj kolekcji." },
    zebrania: { title: "Zebrania", subtitle: "Ustalenia, decyzje i następne kroki po spotkaniach.", icon: Users, singular: "zebranie", categories: ["Zaplanowane", "Odbyte", "Odwołane"], columns: ["Data", "Temat", "Status", "Ustalenia"], help: "Spotkania z terminem warto dodać także do Kalendarza, aby pojawiły się w przypomnieniach." },
};
export function ModulePage({ kind }: {
    kind: keyof typeof moduleConfigs;
}) {
    const config = moduleConfigs[kind];
    const [entries, setEntries] = useStoredState<Entry[]>(`module:${kind}`, config.sample ?? []);
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<Entry | null>(null);
    const closeForm = () => { setOpen(false); setEditing(null); };
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const [view, setView] = useState<"lista" | "mapa">("lista");
    const [storedCategories, setStoredCategories] = useStoredState<string[]>(`categories:${kind}`, config.categories);
    const categories = kind === "wiedza" ? storedCategories : config.categories;
    const [managing, setManaging] = useState(false);
    const addCategory = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const name = String(new FormData(form).get("category") ?? "").trim();
        if (name && !categories.some((category) => category.toLowerCase() === name.toLowerCase()))
            setStoredCategories([...categories, name]);
        form.reset();
    };
    const removeCategory = (name: string) => {
        const rest = categories.filter((category) => category !== name);
        if (!rest.length)
            return;
        const fallback = rest.includes("Inne") ? "Inne" : rest[0];
        const used = entries.filter((entry) => categoriesOf(entry).includes(name)).length;
        if (used && !window.confirm(`Kategoria „${name}” ma ${notesCount(used, ["notatkę", "notatki", "notatek"])}. Notatki bez innej kategorii trafią do „${fallback}”. Usunąć kategorię?`))
            return;
        if (used)
            setEntries((current) => current.map((entry) => {
                if (!categoriesOf(entry).includes(name))
                    return entry;
                const left = categoriesOf(entry).filter((category) => category !== name);
                const next = left.length ? left : [fallback];
                return { ...entry, category: next[0], categories: next };
            }));
        setStoredCategories(rest);
        if (filter === name)
            setFilter("Wszystkie");
    };
    const filtered = entries.filter((entry) => (filter === "Wszystkie" || categoriesOf(entry).includes(filter)) && `${entry.title} ${entry.note ?? ""}`.toLowerCase().includes(query.toLowerCase()));
    const add = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const title = String(form.get("title") ?? "").trim();
        if (!title)
            return;
        const amountText = String(form.get("amount") ?? "").replace(",", ".");
        const picked = form.getAll("categories").map(String);
        const chosen = kind === "wiedza" ? (picked.length ? picked : [categories[0]]) : [String(form.get("category") || categories[0])];
        const fields = { date: String(form.get("date") || isoDate()), title, category: chosen[0], ...(kind === "wiedza" ? { categories: chosen } : {}), amount: amountText ? Number(amountText) : undefined, note: String(form.get("note") ?? "").trim(), extra: String(form.get("extra") ?? "").trim() };
        const renamed = kind === "wiedza" && editing && editing.title.trim().toLowerCase() !== title.toLowerCase();
        const relink = (text?: string) => (renamed && text ? text.replace(new RegExp(`\\[\\[\\s*${editing.title.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*(\\|[^\\]]*)?\\]\\]`, "gi"), (_match, alias = "") => `[[${title}${alias}]]`) : text);
        if (editing)
            setEntries((current) => current.map((entry) => (entry.id === editing.id ? { ...entry, ...fields } : renamed ? { ...entry, note: relink(entry.note) } : entry)));
        else
            setEntries((current) => [{ id: newId(), ...fields }, ...current]);
        closeForm();
    };
    return <div className="page workspace-page"><Header icon={config.icon} title={config.title} subtitle={config.subtitle} action={<button className="primary-button" onClick={() => setOpen(true)}><Plus size={15}/>Dodaj {config.singular}</button>}/>
    {kind === "glovo" && <div className="stats-strip"><div><span>Zarobek łącznie</span><strong>{money(entries.reduce((sum, entry) => sum + (entry.amount ?? 0), 0))}</strong></div><div><span>Przejechane</span><strong>{entries.reduce((sum, entry) => sum + Number(entry.extra || 0), 0).toLocaleString("pl-PL")} km</strong></div><div><span>Zmian</span><strong>{entries.length}</strong></div></div>}
    <section className="workspace-card"><div className="workspace-toolbar"><div className="pill-row"><button className={filter === "Wszystkie" ? "selected" : ""} onClick={() => setFilter("Wszystkie")}>Wszystkie <b>{entries.length}</b></button>{categories.map((category) => <button key={category} className={filter === category ? "selected" : ""} onClick={() => setFilter(category)}>{category}</button>)}</div><div className="toolbar-end">{kind === "wiedza" && <button className="secondary-button compact-button" onClick={() => setManaging(true)}><Settings2 size={13}/>Kategorie</button>}{kind === "wiedza" && <div className="view-switch"><button className={view === "lista" ? "selected" : ""} onClick={() => setView("lista")}><List size={13}/>Lista</button><button className={view === "mapa" ? "selected" : ""} onClick={() => setView("mapa")}><Orbit size={13}/>Mapa</button></div>}<label className="mini-search"><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj..."/></label></div></div>
      {kind === "wiedza" && view === "mapa" ? <Suspense fallback={<Empty title="Ładowanie mapy..."/>}><KnowledgeMap notes={entries} visible={filtered} onEdit={(id) => setEditing(entries.find((entry) => entry.id === id) ?? null)} categories={categories} onPickCategory={(category) => setFilter((current) => (current === category ? "Wszystkie" : category))}/></Suspense> : <div className="workspace-table-wrap"><table className="workspace-table module-table"><thead><tr>{config.columns.map((col) => <th key={col}>{col}</th>)}<th /></tr></thead><tbody>{filtered.map((entry) => <tr key={entry.id}><td>{entry.date}</td><td><strong>{entry.title}</strong></td><td>{kind === "glovo" ? money(entry.amount ?? 0) : kind === "finanse" || kind === "reklamy" ? entry.category : <span className="tag-row">{categoriesOf(entry).map((category) => <span className="soft-tag" key={category}>{category}</span>)}</span>}</td><td>{kind === "glovo" ? `${entry.extra || 0} km` : kind === "finanse" || kind === "reklamy" ? money(entry.amount ?? 0) : entry.note || "—"}</td><td><span className="row-actions"><button className="icon-button" onClick={() => setEditing(entry)} aria-label={`Edytuj ${entry.title}`}><Pencil size={14}/></button><button className="icon-button" onClick={() => setEntries((current) => current.filter((item) => item.id !== entry.id))} aria-label={`Usuń ${entry.title}`}><Trash2 size={14}/></button></span></td></tr>)}</tbody></table>{filtered.length === 0 && <Empty title={entries.length ? "Brak wyników dla tego filtra" : `Brak wpisów w: ${config.title}`}>Dodaj pierwszy wpis przyciskiem w prawym górnym rogu.</Empty>}</div>}</section>
    <p className="module-help"><ShieldCheck size={14}/>{config.help}</p>
    {(open || editing) && <div className="modal-layer" onMouseDown={closeForm}><form key={editing?.id ?? "new"} className="form-modal" onSubmit={add} onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>{editing ? `Edycja — ${editing.title}` : `Nowa pozycja — ${config.title}`}</h3><button type="button" onClick={closeForm} aria-label="Zamknij"><X size={18}/></button></div><label>Data<input name="date" type="date" defaultValue={editing?.date ?? isoDate()} required/></label><label>Opis<input name="title" autoFocus defaultValue={editing?.title} placeholder="Krótki, jasny opis" required/></label>{kind === "wiedza" ? <fieldset className="category-picker"><legend>Kategorie <small>(można wybrać kilka)</small></legend>{categories.map((category) => <label key={category}><input type="checkbox" name="categories" value={category} defaultChecked={editing ? categoriesOf(editing).includes(category) : category === filter}/><span>{category}</span></label>)}</fieldset> : <label>Kategoria<select name="category" defaultValue={editing?.category}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>}{["finanse", "reklamy", "glovo"].includes(kind) && <label>{kind === "glovo" ? "Zarobek (zł)" : "Kwota (zł)"}<input name="amount" type="number" step="0.01" min="0" defaultValue={editing?.amount} placeholder="0,00"/></label>}{kind === "glovo" && <label>Przejechane kilometry<input name="extra" type="number" step="0.1" min="0" defaultValue={editing?.extra} placeholder="0"/></label>}<label>Notatka<textarea name="note" rows={3} defaultValue={editing?.note} placeholder={kind === "wiedza" ? "Treść. Połącz z inną notatką: [[Tytuł notatki]], dodaj temat: #temat" : "Opcjonalne szczegóły"}/></label><div className="form-actions"><button type="button" className="secondary-button" onClick={closeForm}>Anuluj</button><button className="primary-button" type="submit"><Check size={15}/>{editing ? "Zapisz zmiany" : "Zapisz"}</button></div></form></div>}
    {managing && <div className="modal-layer" onMouseDown={() => setManaging(false)}><div className="form-modal compact-modal" onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>Kategorie notatek</h3><button type="button" onClick={() => setManaging(false)} aria-label="Zamknij"><X size={18}/></button></div>
      <ul className="category-list">{categories.map((category) => <li key={category}><span>{category}</span><small>{notesCount(entries.filter((entry) => categoriesOf(entry).includes(category)).length, ["notatka", "notatki", "notatek"])}</small><button className="icon-button" onClick={() => removeCategory(category)} disabled={categories.length === 1} aria-label={`Usuń kategorię ${category}`}><Trash2 size={14}/></button></li>)}</ul>
      <form className="category-add" onSubmit={addCategory}><input name="category" placeholder="Nowa kategoria, np. Klienci" maxLength={40} required/><button className="primary-button" type="submit"><Plus size={15}/>Dodaj</button></form>
      <p className="module-help">Usunięcie kategorii zdejmuje ją z notatek; te bez innej kategorii trafiają do „Inne” (albo pierwszej pozostałej). Na mapie każda kategoria to osobne słońce.</p>
    </div></div>}
  </div>;
}
type BudgetPool = "bieżące" | "potrzeby" | "tankowanie" | "wpływy" | "praca" | "glovo";
type BudgetEntry = {
    id: string;
    date: string;
    description: string;
    category: string;
    amount: number | null;
    direction: "wydatek" | "przychód";
    pool?: BudgetPool;
    account?: string;
    addedAt?: string;
};
const budgetPools: {
    id: BudgetPool;
    label: string;
    direction: BudgetEntry["direction"];
    color: string;
}[] = [
    { id: "bieżące", label: "Wydatki bieżące", direction: "wydatek", color: "#e57578" },
    { id: "potrzeby", label: "Wydatki na potrzeby", direction: "wydatek", color: "#f59e3b" },
    { id: "tankowanie", label: "Tankowanie", direction: "wydatek", color: "#c8b4ff" },
    { id: "wpływy", label: "Wpływy", direction: "przychód", color: "#66d39a" },
    { id: "praca", label: "Wpływy praca", direction: "przychód", color: "#719bf7" },
    { id: "glovo", label: "Zarobek Glovo", direction: "przychód", color: "#f2c94c" },
];
const poolOf = (entry: BudgetEntry): BudgetPool => entry.pool ?? (entry.direction === "przychód" ? "wpływy" : "bieżące");
const budgetCategoryColors: Record<string, string> = { Jedzenie: "#d77fb0", Bieżące: "#e0955a", Normalne: "#e0955a", Mieszkanie: "#8fa3c9", Transport: "#5ec8d8", Samochód: "#e06a6a", Zakupy: "#c8b4ff", Zdrowie: "#66d39a", Uroda: "#f08fb5", Prezenty: "#e8c65a", Subskrypcje: "#719bf7", Rozrywka: "#b08cec", Sprzedaż: "#7fd6c2", Rodzina: "#f2a65a", Praca: "#5b8def", Paliwo: "#a78bfa", Glovo: "#f2c94c", Komputer: "#6fb7e8", Bliscy: "#f7a8c8", Wyjazdy: "#e8a15c", Szkoła: "#9ec27a", Biznes: "#8c9bb5", Inne: "#9aa3b8" };
const hiddenBudgetCategories = ["Normalne", "Mieszkanie", "Transport", "Zakupy", "Zdrowie", "Uroda", "Prezenty", "Komputer", "Wyjazdy", "Bliscy", "Szkoła"];
const budgetCategories = Object.keys(budgetCategoryColors).filter((category) => !hiddenBudgetCategories.includes(category));
const monthNames = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
const budgetMonths = (() => {
    const list: {
        value: string;
        label: string;
    }[] = [];
    const now = new Date();
    const end = Math.max(now.getFullYear() * 12 + now.getMonth() + 1, 2026 * 12 + 8);
    for (let index = end; index >= 2025 * 12 + 11; index--)
        list.push({ value: `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`, label: `${monthNames[index % 12]} ${Math.floor(index / 12)}` });
    return list;
})();
const monthLabel = (month?: string) => (month && /^\d{4}-\d{2}$/.test(month) ? `${monthNames[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}` : "Bez miesiąca");
const uncheckAuto = (event: FormEvent<HTMLInputElement>) => { const box = event.currentTarget.form?.elements.namedItem("auto"); if (box instanceof HTMLInputElement && event.currentTarget.value)
    box.checked = false; };
const clearTarget = (event: FormEvent<HTMLInputElement>) => { const field = event.currentTarget.form?.elements.namedItem("target"); if (event.currentTarget.checked && field instanceof HTMLInputElement)
    field.value = ""; };
type GoalDeposit = {
    id: string;
    date?: string;
    description: string;
    amount: number;
    ref?: string;
};
type BudgetGoal = {
    id: string;
    name: string;
    month?: string;
    target: number | null;
    saved: number;
    note?: string;
    deposits?: GoalDeposit[];
    icon?: string;
};
const goalIcons: Record<string, {
    label: string;
    icon: LucideIcon;
    color: string;
}> = {
    wakacje: { label: "Wakacje", icon: TreePalm, color: "#2dd4bf" }, gory: { label: "Góry", icon: MountainSnow, color: "#9cc9ee" }, wydatki: { label: "Wydatki miesiąca", icon: ShoppingCart, color: "#f2c94c" },
    auto: { label: "Auto / naprawa", icon: Wrench, color: "#f08a8f" }, ubezpieczenie: { label: "Ubezpieczenie", icon: ShieldCheck, color: "#719bf7" },
    ubranie: { label: "Ubrania", icon: Shirt, color: "#c8b4ff" }, impreza: { label: "Impreza", icon: PartyPopper, color: "#e58fd1" },
    sprzet: { label: "Sprzęt", icon: Monitor, color: "#5ec8d8" }, mikrofon: { label: "Audio", icon: Mic, color: "#f59e3b" },
    glovo: { label: "Glovo", icon: Bike, color: "#f2c94c" }, oszczednosci: { label: "Oszczędności", icon: PiggyBank, color: "#66d39a" }, inne: { label: "Inne", icon: Target, color: "#9aa3b8" },
};
const guessGoalIcon = (name: string) => {
    const text = name.toLowerCase();
    if (/gór|gory|zakopan|tatr/.test(text))
        return "gory";
    if (/wakacj|malt|urlop|wyjazd/.test(text))
        return "wakacje";
    if (/ubezpiecz|\boc\b/.test(text))
        return "ubezpieczenie";
    if (/wydatk/.test(text))
        return "wydatki";
    if (/škod|skod|opon|tłumik|klock|napraw|felg/.test(text))
        return "auto";
    if (/garnitur|ubran/.test(text))
        return "ubranie";
    if (/studni|impre/.test(text))
        return "impreza";
    if (/monitor|klawiat|komputer|laptop/.test(text))
        return "sprzet";
    if (/mikrofon|rode/.test(text))
        return "mikrofon";
    if (/torba|glovo/.test(text))
        return "glovo";
    if (/oszczęd|oszczed/.test(text))
        return "oszczednosci";
    return "inne";
};
const goalIconOf = (goal: BudgetGoal) => goalIcons[goal.icon ?? ""] ?? goalIcons[guessGoalIcon(goal.name)];
const round2 = (value: number) => Math.round(value * 100) / 100;
const depositGoal = (goal: BudgetGoal, deposit: GoalDeposit): BudgetGoal => ({ ...goal, saved: Math.max(0, round2(goal.saved + deposit.amount)), deposits: [...(goal.deposits ?? []), deposit] });
const initialBudgetEntries: BudgetEntry[] = [];
const budgetImports: ImportBatch<BudgetEntry>[] = [];
const goalImports: ImportBatch<BudgetGoal>[] = [];
function GoalsPanel({ month }: {
    month?: string;
}) {
    const [entries] = useStoredState<BudgetEntry[]>("budget:2026-09-import-2", initialBudgetEntries);
    const [goals, setGoals, goalsReady] = useStoredState<BudgetGoal[]>("budget:goals", []);
    useImports("goals", goalImports, goals, setGoals, goalsReady);
    const scope = useContext(DataScopeContext);
    useEffect(() => {
        if (scope === "demo" || !goalsReady)
            return;
        const month = isoDate().slice(0, 7);
        if (goals.some((goal) => goal.id === `goal-wydatki-${month}` || (goal.month === month && /wydatk/i.test(goal.name))))
            return;
        const name = `Wydatki ${monthNames[Number(month.slice(5)) - 1]}`;
        setGoals((current) => (current.some((goal) => goal.id === `goal-wydatki-${month}`) ? current : [...current, { id: `goal-wydatki-${month}`, name, month, target: null, saved: 0, note: "Założony sam — cel = wydatki bieżące tego miesiąca." }]));
    }, [scope, goalsReady, goals, setGoals]);
    const [goalForm, setGoalForm] = useState(false);
    const [paying, setPaying] = useState<BudgetGoal | null>(null);
    const [editingGoal, setEditingGoal] = useState<BudgetGoal | null>(null);
    const [editingDeposit, setEditingDeposit] = useState<{
        goalId: string;
        deposit: GoalDeposit;
    } | null>(null);
    const [openGoalId, setOpenGoalId] = useState<string | null>(null);
    const openGoal = goals.find((goal) => goal.id === openGoalId) ?? null;
    const patchDeposit = (goalId: string, depositId: string, patch: Partial<GoalDeposit>) => setGoals((current) => current.map((goal) => {
        if (goal.id !== goalId)
            return goal;
        const old = (goal.deposits ?? []).find((item) => item.id === depositId);
        if (!old)
            return goal;
        const next = { ...old, ...patch };
        return { ...goal, saved: Math.max(0, round2(goal.saved + next.amount - old.amount)), deposits: (goal.deposits ?? []).map((item) => (item.id === depositId ? next : item)) };
    }));
    const addDepositTo = (event: FormEvent<HTMLFormElement>, goalId: string) => {
        event.preventDefault();
        const formEl = event.currentTarget;
        const form = new FormData(formEl);
        const amount = round2(Number(String(form.get("amount") || "0").replace(",", ".")));
        if (!Number.isFinite(amount) || amount === 0)
            return;
        const deposit: GoalDeposit = { id: newId(), date: String(form.get("date") || "") || undefined, description: String(form.get("description") ?? "").trim() || (amount < 0 ? "Cofnięta wpłata" : "Wpłata"), amount };
        setGoals((current) => current.map((goal) => (goal.id === goalId ? depositGoal(goal, deposit) : goal)));
        formEl.reset();
    };
    const spentIn = (target: string) => entries.filter((item) => item.date.startsWith(target) && poolOf(item) === "bieżące").reduce((sum, item) => sum + (item.amount ?? 0), 0);
    const goalTarget = (goal: BudgetGoal) => goal.target ?? spentIn(goal.month ?? isoDate().slice(0, 7));
    const addGoal = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const name = String(form.get("name") ?? "").trim();
        const target = Number(String(form.get("target") || "0").replace(",", "."));
        const saved = Number(String(form.get("saved") || "0").replace(",", "."));
        const auto = form.get("auto") === "on" && !(target > 0);
        if (!name || (!auto && !(target > 0)))
            return;
        setGoals((current) => [...current, { id: newId(), name, month: String(form.get("month") || "") || undefined, target: auto ? null : target, saved: Number.isFinite(saved) ? saved : 0 }]);
        setGoalForm(false);
    };
    const payGoal = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!paying)
            return;
        const form = new FormData(event.currentTarget);
        const amount = Number(String(form.get("amount") || "0").replace(",", "."));
        if (!Number.isFinite(amount) || amount === 0)
            return;
        const deposit: GoalDeposit = { id: newId(), date: String(form.get("date") || "") || undefined, description: String(form.get("description") ?? "").trim() || (amount < 0 ? "Cofnięta wpłata" : "Wpłata"), amount: round2(amount) };
        setGoals((current) => current.map((goal) => (goal.id === paying.id ? depositGoal(goal, deposit) : goal)));
        setPaying(null);
    };
    const removeDeposit = (goal: BudgetGoal, deposit: GoalDeposit) => {
        if (!window.confirm(`Usunąć wpłatę „${deposit.description}” (${money(deposit.amount)})? Kwota celu zmniejszy się o nią.${deposit.ref ? " Sesja w zakładce Glovo zostaje." : ""}`))
            return;
        setGoals((current) => current.map((item) => (item.id === goal.id ? { ...item, saved: Math.max(0, round2(item.saved - deposit.amount)), deposits: (item.deposits ?? []).filter((entry) => entry.id !== deposit.id) } : item)));
    };
    const saveGoal = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editingGoal)
            return;
        const form = new FormData(event.currentTarget);
        const name = String(form.get("name") ?? "").trim();
        const target = Number(String(form.get("target") || "0").replace(",", "."));
        const auto = form.get("auto") === "on" && !(target > 0);
        if (!name || (!auto && !(target > 0)))
            return;
        setGoals((current) => current.map((goal) => (goal.id === editingGoal.id ? { ...goal, name, month: String(form.get("month") || "") || undefined, target: auto ? null : round2(target), note: String(form.get("note") ?? "").trim() || undefined, icon: String(form.get("icon") || "") || undefined } : goal)));
        setEditingGoal(null);
    };
    const saveDeposit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editingDeposit)
            return;
        const form = new FormData(event.currentTarget);
        const amount = round2(Number(String(form.get("amount") || "0").replace(",", ".")));
        if (!Number.isFinite(amount) || amount === 0)
            return;
        const { goalId, deposit } = editingDeposit;
        const next: GoalDeposit = { ...deposit, amount, description: String(form.get("description") ?? "").trim() || deposit.description, date: String(form.get("date") || "") || undefined };
        setGoals((current) => current.map((goal) => (goal.id === goalId ? { ...goal, saved: Math.max(0, round2(goal.saved + amount - deposit.amount)), deposits: (goal.deposits ?? []).map((item) => (item.id === deposit.id ? next : item)) } : goal)));
        setEditingDeposit(null);
    };
    const goalCard = (goal: BudgetGoal) => {
        const target = goalTarget(goal), done = target > 0 && goal.saved >= target, share = target > 0 ? Math.min(1, goal.saved / target) : 0;
        return <article className={`goal-card ${done ? "is-done" : ""}`} key={goal.id}>
      <div className="goal-head">{(() => { const info = goalIconOf(goal); const Icon = info.icon; return <span className={`goal-icon ${info === goalIcons.wakacje ? "is-holiday" : info === goalIcons.gory ? "is-mountain" : ""}`} style={{ "--icon": info.color } as React.CSSProperties}><Icon size={17}/></span>; })()}<button type="button" className="goal-name-open" onClick={() => setOpenGoalId(goal.id)} title="Otwórz cel: wszystkie wpłaty">{goal.name}</button><span className="soft-tag">{monthLabel(goal.month)}</span></div>
      <p className="goal-amount"><b>{money(goal.saved)}</b> / {money(target)}{goal.target === null && <small> (wydatki bieżące miesiąca)</small>}</p>
      <i className="budget-progress"><b style={{ width: `${share * 100}%` }}/></i>
      <small className="goal-state">{done ? "Cel osiągnięty ✓" : `Brakuje ${money(Math.max(0, target - goal.saved))} · ${Math.round(share * 100)}%`}</small>
      {goal.note && <p className="goal-note">{goal.note}</p>}
      {(() => {
                const count = (goal.deposits ?? []).length + (round2(goal.saved - (goal.deposits ?? []).reduce((sum, item) => sum + item.amount, 0)) > 0 ? 1 : 0);
                return <button type="button" className="goal-history-all" onClick={() => setOpenGoalId(goal.id)}>{count ? `Wpłaty (${count}) — zobacz i edytuj` : "Otwórz cel"}<ChevronRight size={13}/></button>;
            })()}
      <div className="goal-actions"><button className="secondary-button compact-button" onClick={() => setPaying(goal)}><Plus size={13}/>Wpłać</button><button className="icon-button goal-edit" onClick={() => setEditingGoal(goal)} aria-label={`Edytuj cel ${goal.name}`}><Pencil size={14}/></button><button className="icon-button" onClick={() => { if (window.confirm(`Usunąć cel „${goal.name}”?`))
            setGoals((current) => current.filter((item) => item.id !== goal.id)); }} aria-label={`Usuń cel ${goal.name}`}><Trash2 size={14}/></button></div>
    </article>;
    };
    const goalStage = (goal: BudgetGoal) => { const target = goalTarget(goal); return target > 0 && goal.saved >= target ? "zrobione" : goal.saved > 0 ? "w-trakcie" : "nie-zaczete"; };
    const goalGroups = [{ id: "w-trakcie", label: "W trakcie", color: "#f59e3b" }, { id: "nie-zaczete", label: "Nie zaczęte", color: "#e57578" }, { id: "zrobione", label: "Zrobione", color: "#66d39a" }];
    const monthGoals = goals.filter((goal) => goal.month === month);
    const byMonth = (a: BudgetGoal, b: BudgetGoal) => { if (!a.month || !b.month)
        return a.month ? -1 : b.month ? 1 : 0; return b.month.localeCompare(a.month); };
    const shown = month ? monthGoals : [...goals].sort(byMonth);
    if (month && shown.length === 0)
        return null;
    return <section className="goals-section">
    <div className="workspace-toolbar"><h3>{month ? `Cele — ${monthLabel(month)}` : "Wszystkie cele"}</h3>{!month && <button className="primary-button" onClick={() => setGoalForm(true)}><Plus size={15}/>Nowy cel</button>}</div>
    {month ? <div className="goal-grid">{shown.map(goalCard)}</div> : goalGroups.map((group) => {
            const list = shown.filter((goal) => goalStage(goal) === group.id);
            return list.length ? <details key={group.id} className="goal-group" open>
      <summary><h4><i style={{ background: group.color }}/>{group.label}<b>{list.length}</b></h4></summary><div className="goal-grid">{list.map(goalCard)}</div></details> : null;
        })}
    {shown.length === 0 && <Empty title="Brak celów">Dodaj pierwszy cel, np. pokrycie wydatków miesiąca albo oszczędności.</Empty>}
    {goalForm && <div className="modal-layer" onMouseDown={() => setGoalForm(false)}><form className="form-modal compact-modal" onSubmit={addGoal} onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>Nowy cel</h3><button type="button" onClick={() => setGoalForm(false)} aria-label="Zamknij"><X size={18}/></button></div><label>Nazwa<input name="name" autoFocus placeholder="Np. Wydatki październik" required/></label><label>Miesiąc <small className="tiny-note">puste = bez miesiąca</small><input name="month" type="month" defaultValue={month ?? isoDate().slice(0, 7)}/></label><label>Kwota celu (zł)<input name="target" type="number" step="0.01" min="0" placeholder="0,00" onInput={uncheckAuto}/></label><label className="goal-auto"><input name="auto" type="checkbox" onChange={clearTarget}/> Cel = wydatki bieżące tego miesiąca (liczone na bieżąco)</label><label>Już odłożone (zł)<input name="saved" type="number" step="0.01" min="0" defaultValue={0}/></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => setGoalForm(false)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Dodaj cel</button></div></form></div>}
    {paying && <div className="modal-layer" onMouseDown={() => setPaying(null)}><form className="form-modal compact-modal" onSubmit={payGoal} onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>Wpłata na cel — {paying.name}</h3><button type="button" onClick={() => setPaying(null)} aria-label="Zamknij"><X size={18}/></button></div><p className="tiny-note">Odłożone: {money(paying.saved)} z {money(goalTarget(paying))}. Ujemna kwota cofa wpłatę.</p><label>Kwota w zł<input name="amount" type="number" step="0.01" autoFocus placeholder="0,00" required/></label><label>Opis<input name="description" placeholder="Np. wpłata własna, sprzedaż na Vinted"/></label><label>Data<input name="date" type="date" defaultValue={isoDate()}/></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => setPaying(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz wpłatę</button></div></form></div>}
    {editingGoal && <div className="modal-layer" onMouseDown={() => setEditingGoal(null)}><form key={editingGoal.id} className="form-modal compact-modal" onSubmit={saveGoal} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>Edycja celu</h3><button type="button" onClick={() => setEditingGoal(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Nazwa<input name="name" defaultValue={editingGoal.name} required/></label>
      <label>Miesiąc <small className="tiny-note">puste = bez miesiąca</small><input name="month" type="month" defaultValue={editingGoal.month ?? ""}/></label>
      <label>Kwota celu (zł)<input name="target" type="number" step="0.01" min="0" defaultValue={editingGoal.target ?? ""} placeholder="0,00" onInput={uncheckAuto}/></label>
      <label className="goal-auto"><input name="auto" type="checkbox" defaultChecked={editingGoal.target === null} onChange={clearTarget}/> Cel = wydatki bieżące tego miesiąca (liczone na bieżąco)</label>
      <label>Ikonka<select name="icon" defaultValue={editingGoal.icon ?? guessGoalIcon(editingGoal.name)}>{Object.entries(goalIcons).map(([key, info]) => <option key={key} value={key}>{info.label}</option>)}</select></label>
      <label>Opis<textarea name="note" rows={2} defaultValue={editingGoal.note ?? ""}/></label>
      <p className="tiny-note">Odłożone: {money(editingGoal.saved)} — zmieniasz je wpłatami (albo edycją wpłaty w historii).</p>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditingGoal(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
    {openGoal && (() => {
            const target = goalTarget(openGoal);
            const list = [...(openGoal.deposits ?? [])].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
            const earlier = round2(openGoal.saved - list.reduce((sum, item) => sum + item.amount, 0));
            const share = target > 0 ? Math.min(1, openGoal.saved / target) : 0;
            return <div className="modal-layer" onMouseDown={() => setOpenGoalId(null)}><div className="form-modal goal-detail" onMouseDown={(event) => event.stopPropagation()}>
        <div className="form-modal-head"><h3>{openGoal.name}</h3><button type="button" onClick={() => setOpenGoalId(null)} aria-label="Zamknij"><X size={18}/></button></div>
        <div className="goal-detail-sum"><p className="goal-amount"><b>{money(openGoal.saved)}</b> / {money(target)}</p><i className="budget-progress"><b style={{ width: `${share * 100}%` }}/></i>
          <small className="goal-state">{target > 0 && openGoal.saved >= target ? "Cel osiągnięty ✓" : `Brakuje ${money(Math.max(0, target - openGoal.saved))} · ${Math.round(share * 100)}%`}{openGoal.month ? ` · ${monthLabel(openGoal.month)}` : ""}</small>
          <button type="button" className="secondary-button compact-button" onClick={() => { setEditingGoal(openGoal); setOpenGoalId(null); }}><Pencil size={13}/>Edytuj cel</button></div>
        <h4 className="goal-detail-title">Wpłaty ({list.length}) <small className="tiny-note">zmiany zapisują się od razu</small></h4>
        <div className="goal-detail-table"><div className="goal-detail-row is-head"><span>Data</span><span>Opis</span><span>Kwota (zł)</span><span /></div>
          {list.map((deposit) => <div key={deposit.id} className="goal-detail-row">
            <input type="date" defaultValue={deposit.date ?? ""} onBlur={(event) => { const value = event.target.value || undefined; if (value !== deposit.date)
                    patchDeposit(openGoal.id, deposit.id, { date: value }); }} aria-label="Data wpłaty"/>
            <input defaultValue={deposit.description} onBlur={(event) => { const value = event.target.value.trim(); if (value && value !== deposit.description)
                    patchDeposit(openGoal.id, deposit.id, { description: value }); }} aria-label="Opis wpłaty"/>
            <input type="number" step="0.01" defaultValue={deposit.amount} className={deposit.amount < 0 ? "negative" : "positive"} onBlur={(event) => { const value = round2(Number(event.target.value.replace(",", "."))); if (Number.isFinite(value) && value !== 0 && value !== deposit.amount)
                    patchDeposit(openGoal.id, deposit.id, { amount: value });
                else
                    event.target.value = String(deposit.amount); }} aria-label="Kwota wpłaty"/>
            <button type="button" className="icon-button" onClick={() => removeDeposit(openGoal, deposit)} aria-label={`Usuń wpłatę ${deposit.description}`}><Trash2 size={13}/></button>
          </div>)}
          {earlier > 0 && <div className="goal-detail-row is-earlier"><span>—</span><span>Wcześniejsze wpłaty (bez historii)</span><b className="positive">+{money(earlier)}</b><span /></div>}
          {!list.length && earlier <= 0 && <p className="tiny-note">Brak wpłat — dodaj pierwszą poniżej.</p>}
        </div>
        <form className="goal-detail-row is-new" onSubmit={(event) => addDepositTo(event, openGoal.id)}>
          <input name="date" type="date" defaultValue={isoDate()} aria-label="Data nowej wpłaty"/><input name="description" placeholder="Opis, np. Glovo 18.10" aria-label="Opis nowej wpłaty"/><input name="amount" type="number" step="0.01" placeholder="0,00" required aria-label="Kwota nowej wpłaty"/>
          <button type="submit" className="primary-button compact-button"><Plus size={13}/>Dodaj</button></form>
        <p className="tiny-note">Minus przed kwotą cofa wpłatę. Zmiana kwoty od razu poprawia sumę odłożoną.</p>
      </div></div>;
        })()}
    {editingDeposit && <div className="modal-layer" onMouseDown={() => setEditingDeposit(null)}><form key={editingDeposit.deposit.id} className="form-modal compact-modal" onSubmit={saveDeposit} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>Edycja wpłaty</h3><button type="button" onClick={() => setEditingDeposit(null)} aria-label="Zamknij"><X size={18}/></button></div>
      {editingDeposit.deposit.ref && <p className="tiny-note">Ta wpłata przyszła z sesji Glovo — kwota zmieni się też, gdy edytujesz tę sesję w zakładce Glovo.</p>}
      <label>Kwota w zł<input name="amount" type="number" step="0.01" defaultValue={editingDeposit.deposit.amount} autoFocus required/></label>
      <label>Opis<input name="description" defaultValue={editingDeposit.deposit.description}/></label>
      <label>Data<input name="date" type="date" defaultValue={editingDeposit.deposit.date ?? ""}/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditingDeposit(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
export function GoalsPage() {
    return <div className="page workspace-page"><Header icon={Target} title="Cele" subtitle="Na co odkładasz i ile już jest. Cele z miesiącem widać też na karcie tego miesiąca w Budżecie."/><GoalsPanel /></div>;
}
type GlovoSession = {
    id: string;
    date: string;
    minutes: number;
    km: number;
    gross: number;
    costs: number;
    costsNote?: string;
    food: number;
    tips: number;
    glovoTransfer: number;
    final: number | null;
    destination: string;
    goalId?: string;
    fuel?: number;
    taxRate?: number;
    fee?: number;
    feeManual?: boolean;
    destination2?: string;
    goalId2?: string;
    amount2?: number;
};
const glovoSplit = (session: GlovoSession) => { const total = round2(glovoFinal(session)); const second = session.destination2 ? Math.min(total, Math.max(0, session.amount2 ?? 0)) : 0; return { first: round2(total - second), second }; };
const glovoWhere = (session: GlovoSession) => (session.destination2 ? `${session.destination} + ${session.destination2} (${money(glovoSplit(session).second)})` : session.destination);
const GLOVO_WEEK_FEE = 4.92;
const GLOVO_TAX = 0.1925;
const glovoTotal = (session: GlovoSession) => session.gross + session.tips;
const glovoTax = (session: GlovoSession) => (session.taxRate === undefined ? 0 : round2(Math.max(0, session.gross - (session.fee ?? 0)) * session.taxRate));
const glovoEarned = (session: GlovoSession) => session.taxRate === undefined ? session.gross + session.tips - session.costs - session.food
    : round2(session.gross - (session.fee ?? 0) - glovoTax(session) + session.tips - session.costs - session.food);
const glovoFinal = (session: GlovoSession) => session.final ?? glovoEarned(session);
const glovoWeek = (date: string) => { const day = new Date(`${date}T12:00:00`); day.setDate(day.getDate() - ((day.getDay() + 6) % 7)); return isoDate(day); };
function glovoRebalance(list: GlovoSession[]): GlovoSession[] {
    const weeks = new Map<string, GlovoSession[]>();
    list.filter((session) => session.taxRate !== undefined).forEach((session) => { const key = glovoWeek(session.date); weeks.set(key, [...(weeks.get(key) ?? []), session]); });
    const fees = new Map<string, number>();
    weeks.forEach((group) => {
        const auto = group.filter((session) => !session.feeManual);
        const left = Math.max(0, GLOVO_WEEK_FEE - group.filter((session) => session.feeManual).reduce((sum, session) => sum + (session.fee ?? 0), 0));
        const first = [...auto].sort((a, b) => a.date.localeCompare(b.date))[0];
        auto.forEach((session) => fees.set(session.id, session === first ? round2(left) : 0));
    });
    return list.map((session) => (fees.has(session.id) && fees.get(session.id) !== session.fee ? { ...session, fee: fees.get(session.id) } : session));
}
const fuelPerKm = 0.32;
const glovoFuel = (km: number) => Math.round(km * fuelPerKm * 100) / 100;
const glovoBudgetEntries = (session: GlovoSession): BudgetEntry[] => {
    const [, m, d] = session.date.split("-");
    const final = Math.round(glovoFinal(session) * 100) / 100;
    const addedAt = new Date().toISOString();
    const list: BudgetEntry[] = [{ id: `glovo-budget-${session.id}`, date: session.date, description: `Glovo ${d}.${m} — ${hours(session.minutes)}, ${session.km} km, ${money(final)} na czysto → ${glovoWhere(session)}`, category: "Glovo", amount: final, direction: "przychód", pool: "glovo", addedAt }];
    if (session.fuel)
        list.push({ id: `glovo-fuel-${session.id}`, date: session.date, description: `Zwrot za paliwo z Glovo ${d}.${m} — ${session.km} km × ${session.km ? Math.round((session.fuel / session.km) * 100) : 31} zł / 100 km`, category: "Paliwo", amount: session.fuel, direction: "przychód", pool: "wpływy", addedAt });
    return list;
};
const glovoToGoals = (goals: BudgetGoal[], before?: GlovoSession, after?: GlovoSession): BudgetGoal[] => goals.map((goal) => {
    let next = goal;
    const undo = (ref: string) => { const old = (next.deposits ?? []).find((item) => item.ref === ref); if (old)
        next = { ...next, saved: Math.max(0, round2(next.saved - old.amount)), deposits: (next.deposits ?? []).filter((item) => item.ref !== ref) }; };
    if (before?.goalId === goal.id)
        undo(before.id);
    if (before?.goalId2 === goal.id)
        undo(`${before.id}:2`);
    const [, m, d] = (after?.date ?? "").split("-");
    const parts = after ? glovoSplit(after) : { first: 0, second: 0 };
    if (after?.goalId === goal.id && parts.first > 0)
        next = depositGoal({ ...next, deposits: (next.deposits ?? []).filter((item) => item.ref !== after.id) }, { id: `glovo-${after.id}`, ref: after.id, date: after.date, description: `Glovo ${d}.${m} — sesja`, amount: parts.first });
    if (after?.goalId2 === goal.id && parts.second > 0)
        next = depositGoal({ ...next, deposits: (next.deposits ?? []).filter((item) => item.ref !== `${after.id}:2`) }, { id: `glovo-${after.id}-2`, ref: `${after.id}:2`, date: after.date, description: `Glovo ${d}.${m} — sesja (część 2)`, amount: parts.second });
    return next;
});
const hours = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
const glovoImports: ImportBatch<GlovoSession>[] = [];
function GlovoCell({ value, display, onSave, type = "number", title, className }: {
    value: string;
    display: React.ReactNode;
    onSave: (value: string) => void;
    type?: "number" | "date";
    title?: string;
    className?: string;
}) {
    const [editing, setEditing] = useState(false);
    if (!editing)
        return <td className={`glovo-cell ${className ?? ""}`} onClick={() => setEditing(true)} title={title ?? "Kliknij, żeby edytować"}>{display}</td>;
    const finish = (input: HTMLInputElement) => { setEditing(false); if (input.value !== value)
        onSave(input.value); };
    return <td className={`glovo-cell is-editing ${className ?? ""}`}><input autoFocus type={type} step="0.01" defaultValue={value} onBlur={(event) => finish(event.currentTarget)} onKeyDown={(event) => { if (event.key === "Enter")
        event.currentTarget.blur(); if (event.key === "Escape")
        setEditing(false); }}/></td>;
}
export function GlovoPage() {
    const [month, setMonth] = useState(isoDate().slice(0, 7));
    const [sessions, setSessions, sessionsReady] = useStoredState<GlovoSession[]>("glovo:sessions", []);
    const [goals, setGoals, goalsReady] = useStoredState<BudgetGoal[]>("budget:goals", []);
    const [, setBudget, budgetReady] = useStoredState<BudgetEntry[]>("budget:2026-09-import-2", initialBudgetEntries);
    const depositImported = useCallback(({ added, changed }: ImportChange<GlovoSession>) => {
        setGoals((current) => { let next = current; added.forEach((session) => { next = glovoToGoals(next, undefined, session); }); changed.forEach(({ before, after }) => { next = glovoToGoals(next, before, after); }); return next; });
    }, [setGoals]);
    useImports("glovo", glovoImports, sessions, setSessions, sessionsReady && goalsReady, depositImported);
    const [editing, setEditing] = useState<GlovoSession | "new" | null>(null);
    const inMonth = sessions.filter((session) => session.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
    const sum = (pick: (session: GlovoSession) => number) => inMonth.reduce((total, session) => total + pick(session), 0);
    const minutes = sum((session) => session.minutes), km = sum((session) => session.km), final = sum(glovoFinal);
    const weekBand = new Map<string, number>();
    inMonth.forEach((session) => { const key = glovoWeek(session.date); if (!weekBand.has(key))
        weekBand.set(key, weekBand.size); });
    const commit = (next: GlovoSession[]) => {
        const balanced = glovoRebalance(next);
        const before = new Map(sessions.map((session) => [session.id, session]));
        const after = new Map(balanced.map((session) => [session.id, session]));
        const touched = [...new Set([...before.keys(), ...after.keys()])].filter((id) => JSON.stringify(before.get(id)) !== JSON.stringify(after.get(id)));
        setGoals((current) => touched.reduce((list, id) => glovoToGoals(list, before.get(id), after.get(id)), current));
        if (budgetReady)
            setBudget((current) => {
                let list = current;
                touched.forEach((id) => {
                    const ids = [`glovo-budget-${id}`, `glovo-fuel-${id}`];
                    const session = after.get(id);
                    const fresh = session ? glovoBudgetEntries(session).map((entry) => { const existing = list.find((item) => item.id === entry.id); return existing ? { ...entry, addedAt: existing.addedAt, account: existing.account } : entry; }) : [];
                    list = [...list.filter((item) => !ids.includes(item.id)), ...fresh];
                });
                return list;
            });
        setSessions(() => balanced);
    };
    const patch = (session: GlovoSession, change: Partial<GlovoSession>) => commit(sessions.map((item) => (item.id === session.id ? { ...item, ...change } : item)));
    const toNumber = (value: string) => { const parsed = Number(value.replace(",", ".")); return Number.isFinite(parsed) ? parsed : 0; };
    const number = (form: FormData, name: string) => toNumber(String(form.get(name) || "0"));
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const destination = String(form.get("destination") || "Nieprzydzielone");
        const goal = goals.find((item) => item.id === destination);
        const destination2 = String(form.get("destination2") || "");
        const goal2 = goals.find((item) => item.id === destination2);
        const amount2Text = String(form.get("amount2") ?? "").trim();
        const finalText = String(form.get("final") ?? "").trim();
        const fuel = glovoFuel(number(form, "km"));
        const costsText = String(form.get("costs") ?? "").trim();
        const feeText = String(form.get("fee") ?? "").trim();
        const taxText = String(form.get("taxRate") ?? "").trim();
        const session: GlovoSession = { id: editing && editing !== "new" ? editing.id : newId(), date: String(form.get("date")), minutes: number(form, "minutes"), km: number(form, "km"), gross: number(form, "gross"), costs: costsText ? number(form, "costs") : fuel, costsNote: String(form.get("costsNote") ?? "").trim() || (costsText ? undefined : "Paliwo (31 zł / 100 km)"), fuel, food: number(form, "food"), tips: number(form, "tips"), glovoTransfer: number(form, "glovoTransfer"), final: finalText ? number(form, "final") : null, destination: goal ? goal.name : destination, goalId: goal && form.get("toGoal") === "on" ? goal.id : undefined,
            destination2: destination2 && amount2Text ? (goal2 ? goal2.name : destination2) : undefined, goalId2: goal2 && amount2Text && form.get("toGoal") === "on" ? goal2.id : undefined, amount2: destination2 && amount2Text ? toNumber(amount2Text) : undefined,
            taxRate: taxText === "" && current && current.taxRate === undefined ? undefined : (taxText === "" ? GLOVO_TAX * 100 : toNumber(taxText)) / 100, fee: feeText ? toNumber(feeText) : undefined, feeManual: feeText ? true : undefined };
        commit(editing && editing !== "new" ? sessions.map((item) => (item.id === session.id ? session : item)) : [session, ...sessions]);
        setEditing(null);
    };
    const remove = (session: GlovoSession) => { if (!window.confirm("Usunąć tę sesję?"))
        return; commit(sessions.filter((item) => item.id !== session.id)); };
    const current = editing && editing !== "new" ? editing : null;
    const cell = (session: GlovoSession, key: "minutes" | "km" | "gross" | "costs" | "food" | "tips" | "glovoTransfer", display: React.ReactNode, className?: string) => <GlovoCell value={String(session[key])} display={display} className={className} onSave={(value) => patch(session, { [key]: toNumber(value) })}/>;
    return <div className="page workspace-page"><Header icon={Wallet} title="Praca dorywcza" subtitle="Każda sesja pracy: czas, kilometry, przychód, opłaty, składki, koszty i co dalej z pieniędzmi." action={<button className="primary-button" onClick={() => setEditing("new")}><Plus size={15}/>Dodaj sesję</button>}/>
    <div className="budget-heading"><select aria-label="Wybierz miesiąc" value={month} onChange={(event) => setMonth(event.target.value)}>{budgetMonths.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><Link to="/cele" className="secondary-button compact-button">Cele</Link></div>
    <div className="stats-strip budget-stats glovo-stats">
      <div><span>Sesje · czas</span><strong>{inMonth.length} · {hours(minutes)}</strong></div>
      <div><span>Kilometry</span><strong>{km.toLocaleString("pl-PL")} km</strong></div>
      <div><span>Przychód brutto + napiwki</span><strong className="positive">{money(sum(glovoTotal))}</strong></div>
      <div><span>Opłaty tygodniowe i składki</span><strong className="negative">−{money(sum((session) => (session.taxRate === undefined ? 0 : session.fee ?? 0) + glovoTax(session)))}</strong><small>opłata 4,92 zł / tydz. · składki 19,25%</small></div>
      <div><span>Paliwo, prowizje i jedzenie</span><strong className="negative">−{money(sum((session) => session.costs + session.food))}</strong></div>
      <div><span>Zarobek finalny</span><strong className="positive">{money(final)}</strong><small>{minutes ? `${money(final / (minutes / 60))} / h` : "—"} · {km ? `${money(final / km)} / km` : "—"}</small></div>
    </div>
    <section className="workspace-card"><div className="workspace-toolbar"><h3>Sesje pracy — {monthLabel(month)}</h3><span className="tiny-note">{inMonth.length} sesji · tygodnie pon–nd na przemian kolorami · kliknij pole, żeby je zmienić</span></div>
      <div className="workspace-table-wrap"><table className="workspace-table glovo-table budget-table"><thead><tr><th>Data</th><th>Czas (min)</th><th>Km</th><th>Brutto</th><th>Opłata tyg.</th><th>Składki</th><th>Paliwo i prowizje</th><th>Jedzenie</th><th>Napiwki</th><th>Zarobek</th><th>Przelew Glovo</th><th>Zarobek finalny</th><th>Co z pieniędzmi?</th><th /></tr></thead>
        <tbody>{inMonth.map((session) => {
            const fresh = session.taxRate !== undefined;
            return <tr key={session.id} className={(weekBand.get(glovoWeek(session.date)) ?? 0) % 2 === 1 ? "budget-day-alt" : undefined}>
          <GlovoCell type="date" value={session.date} display={<>{session.date}<small className="cell-note">tydz. od {glovoWeek(session.date).slice(5).split("-").reverse().join(".")}</small></>} onSave={(value) => value && patch(session, { date: value })}/>
          {cell(session, "minutes", hours(session.minutes))}
          {cell(session, "km", session.km)}
          {cell(session, "gross", money(session.gross))}
          {fresh ? <GlovoCell value={session.feeManual ? String(session.fee ?? 0) : ""} title="Opłata tygodniowa 4,92 zł — cała na pierwszej sesji tygodnia (puste = automatycznie)" display={<>−{money(session.fee ?? 0)}<small className="cell-note">{session.feeManual ? "wpisane ręcznie" : session.fee ? "opłata tygodnia" : "opłata już w tygodniu"}</small></>} className="negative" onSave={(value) => patch(session, value.trim() ? { fee: toNumber(value), feeManual: true } : { feeManual: undefined })}/> : <td className="tiny-note">—</td>}
          {fresh ? <GlovoCell value={String(Math.round((session.taxRate ?? 0) * 10000) / 100)} title="Składki w % (od brutto po opłacie)" display={<>−{money(glovoTax(session))}<small className="cell-note">{Math.round((session.taxRate ?? 0) * 10000) / 100}%</small></>} className="negative" onSave={(value) => patch(session, { taxRate: toNumber(value) / 100 })}/> : <td className="tiny-note">—</td>}
          {cell(session, "costs", <>−{money(session.costs)}{session.costsNote && <small className="cell-note">{session.costsNote}</small>}</>, "negative")}
          {cell(session, "food", `−${money(session.food)}`, "negative")}
          {cell(session, "tips", money(session.tips))}
          <td><strong>{money(glovoEarned(session))}</strong></td>
          {cell(session, "glovoTransfer", <>{money(session.glovoTransfer)}<small className="cell-note">od pośrednika: {money(Math.max(0, session.gross - session.glovoTransfer))}</small></>)}
          <GlovoCell value={session.final === null ? "" : String(session.final)} title="Zarobek finalny (puste = wyliczony)" display={<><strong>{money(glovoFinal(session))}</strong><small className="cell-note">{session.final === null ? "wyliczony" : "wpisany ręcznie"}</small></>} className="positive" onSave={(value) => patch(session, { final: value.trim() ? toNumber(value) : null })}/>
          <td><span className="soft-tag">{session.destination}{session.destination2 ? ` · ${money(glovoSplit(session).first)}` : ""}</span>{session.destination2 && <span className="soft-tag">{session.destination2} · {money(glovoSplit(session).second)}</span>}</td>
          <td><span className="row-actions"><button className="icon-button" onClick={() => setEditing(session)} aria-label="Edytuj sesję"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(session)} aria-label="Usuń sesję"><Trash2 size={14}/></button></span></td>
        </tr>;
        })}</tbody></table>
        {inMonth.length === 0 && <Empty title="Brak sesji w tym miesiącu">Dodaj sesję po skończonej zmianie.</Empty>}</div></section>
    <p className="module-help"><ShieldCheck size={14}/>Od października: zarobek = (brutto − opłata tygodniowa) − 19,25% składek + napiwki − paliwo i prowizje − jedzenie. Opłata 4,92 zł jest za cały tydzień pon–nd (wypłata w następny czwartek) i dzieli się między sesje tygodnia według brutto. Każde pole w tabeli można kliknąć i zmienić — reszta przelicza się sama; puste pole opłaty albo zarobku finalnego wraca do wyliczenia. Paliwo liczymy 31 zł / 100 km i zapisujemy w Budżecie jako zwrot za paliwo z Glovo, a zarobek finalny w puli „Zarobek Glovo”. Sesje sprzed października liczą się po staremu (bez opłaty i składek).</p>
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? "new"} className="form-modal glovo-form" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>{current ? "Edycja sesji" : "Nowa sesja Glovo"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <div className="form-row"><label>Data<input name="date" type="date" defaultValue={current?.date ?? (isoDate().startsWith(month) ? isoDate() : `${month}-01`)} required/></label><label>Czas pracy (minuty)<input name="minutes" type="number" min="0" defaultValue={current?.minutes} required/></label></div>
      <div className="form-row"><label>Kilometry<input name="km" type="number" step="0.1" min="0" defaultValue={current?.km}/></label><label>Przychód brutto (zł)<input name="gross" type="number" step="0.01" min="0" defaultValue={current?.gross} required/></label></div>
      <div className="form-row"><label>Opłata tygodniowa — część tej sesji (zł) <small className="tiny-note">puste = podział 4,92 zł na tydzień</small><input name="fee" type="number" step="0.01" min="0" defaultValue={current?.feeManual ? current.fee : undefined}/></label>
        <label>Składki (%) <small className="tiny-note">{current && current.taxRate === undefined ? "puste = stara sesja, bez składek" : "domyślnie 19,25"}</small><input name="taxRate" type="number" step="any" min="0" max="100" defaultValue={current ? (current.taxRate === undefined ? undefined : Math.round(current.taxRate * 10000) / 100) : 19.25}/></label></div>
      <div className="form-row"><label>Paliwo i prowizje (zł) <small className="tiny-note">puste = 31 zł / 100 km</small><input name="costs" type="number" step="0.01" min="0" defaultValue={current?.costs}/></label><label>Koszt jedzenia (zł)<input name="food" type="number" step="0.01" min="0" defaultValue={current?.food}/></label></div>
      <label>Opis paliwa i prowizji<input name="costsNote" defaultValue={current?.costsNote} placeholder="Np. prowizja pośrednika 10% + LPG 20 zł"/></label>
      <div className="form-row"><label>Napiwki (zł)<input name="tips" type="number" step="0.01" min="0" defaultValue={current?.tips}/></label><label>Przelew Glovo (zł)<input name="glovoTransfer" type="number" step="0.01" min="0" defaultValue={current?.glovoTransfer}/></label></div>
      <label>Zarobek finalny (zł) <small className="tiny-note">puste = zarobek wyliczony</small><input name="final" type="number" step="0.01" defaultValue={current?.final ?? undefined}/></label>
      <label>Co z pieniędzmi?<select name="destination" defaultValue={current?.goalId ?? current?.destination ?? "Nieprzydzielone"}><option>Nieprzydzielone</option><option>Oszczędności</option><option>Wydatki bieżące</option>{goals.filter((goal) => goal.id === current?.goalId || !(goal.target && goal.saved >= goal.target)).map((goal) => <option key={goal.id} value={goal.id}>Cel: {goal.name}</option>)}</select></label>
      <div className="form-row"><label>Druga część — dokąd? <small className="tiny-note">opcjonalnie</small><select name="destination2" defaultValue={current?.goalId2 ?? current?.destination2 ?? ""}><option value="">— bez drugiej części —</option><option>Oszczędności</option><option>Wydatki bieżące</option>{goals.filter((goal) => goal.id === current?.goalId2 || !(goal.target && goal.saved >= goal.target)).map((goal) => <option key={goal.id} value={goal.id}>Cel: {goal.name}</option>)}</select></label>
        <label>Ile na drugą część (zł) <small className="tiny-note">reszta zostaje na pierwszej</small><input name="amount2" type="number" step="0.01" min="0" defaultValue={current?.amount2}/></label></div>
      <label className="goal-auto"><input name="toGoal" type="checkbox" defaultChecked/> Jeśli wybrano cel — dopisz zarobek do celu (przy dwóch: każdą część do swojego)</label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz sesję</button></div></form></div>}
  </div>;
}
export function BudgetPage() {
    const [tab, setTab] = useState<"miesiac" | "majatek">("miesiac");
    const tabs = <div className="view-switch budget-tabs"><button className={tab === "miesiac" ? "selected" : ""} onClick={() => setTab("miesiac")}><Wallet size={13}/>Miesiąc</button><button className={tab === "majatek" ? "selected" : ""} onClick={() => setTab("majatek")}><Landmark size={13}/>Majątek</button></div>;
    if (tab === "majatek")
        return <div className="page workspace-page"><Header icon={Wallet} title="Budżet prywatny" subtitle="Majątek: wszystkie pieniądze w jednym miejscu i nadchodzące wpływy."/>{tabs}<WealthPanel /></div>;
    return <BudgetMonth tabs={tabs}/>;
}
function BudgetMonth({ tabs }: {
    tabs: React.ReactNode;
}) {
    const demo = useContext(DataScopeContext) === "demo";
    const pools = budgetPools.map((pool) => ({ ...pool, label: demoLabel(pool.label, demo) }));
    const [month, setMonth] = useState(() => isoDate().slice(0, 7));
    const [sources] = useStoredState<WealthSource[]>("majatek:zrodla", []);
    const [wealthSettings] = useStoredState<WealthSettings>("majatek:ustawienia", { pools: {} });
    const accountName = (entry: BudgetEntry) => sources.find((source) => source.id === accountOf(entry, wealthSettings, defaultAccount(sources)))?.name;
    const [entries, setEntries, entriesReady] = useStoredState<BudgetEntry[]>("budget:2026-09-import-2", initialBudgetEntries);
    useImports("budget", budgetImports, entries, setEntries, entriesReady);
    useEffect(() => { if (entriesReady && entries.some((entry) => hiddenBudgetCategories.includes(entry.category)))
        setEntries((list) => list.map((entry) => (hiddenBudgetCategories.includes(entry.category) ? { ...entry, category: "Bieżące" } : entry))); }, [entriesReady, entries, setEntries]);
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<BudgetEntry | null>(null);
    const closeForm = () => { setOpen(false); setEditing(null); };
    const [amountToComplete, setAmountToComplete] = useState<BudgetEntry | null>(null);
    const [view, setView] = useState<"wszystkie" | BudgetPool>("wszystkie");
    const inMonth = entries.filter((item) => item.date.startsWith(month));
    const total = (pool: BudgetPool) => inMonth.filter((item) => poolOf(item) === pool).reduce((sum, item) => sum + (item.amount ?? 0), 0);
    const spent = pools.filter((pool) => pool.direction === "wydatek").reduce((sum, pool) => sum + total(pool.id), 0);
    const income = pools.filter((pool) => pool.direction === "przychód").reduce((sum, pool) => sum + total(pool.id), 0);
    const refunds = inMonth.filter((item) => item.direction === "przychód" && item.category === "Paliwo").reduce((sum, item) => sum + (item.amount ?? 0), 0);
    const visible = inMonth.filter((item) => view === "wszystkie" || poolOf(item) === view).sort((a, b) => b.date.localeCompare(a.date) || (b.addedAt ?? "").localeCompare(a.addedAt ?? ""));
    const dateBand = new Map<string, number>();
    visible.forEach((entry) => { if (!dateBand.has(entry.date))
        dateBand.set(entry.date, dateBand.size); });
    const missingAmounts = inMonth.filter((item) => item.amount === null);
    const add = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const amount = Number(String(form.get("amount") || "0").replace(",", "."));
        const description = String(form.get("description") ?? "").trim();
        if (!description || !Number.isFinite(amount) || amount <= 0)
            return;
        const pool = pools.find((item) => item.id === form.get("pool")) ?? pools[0];
        const account = String(form.get("account") ?? "");
        const fields = { date: String(form.get("date")), description, category: String(form.get("category")), amount, direction: pool.direction, pool: pool.id, account: account || undefined };
        if (editing)
            setEntries((current) => current.map((item) => (item.id === editing.id ? { ...item, ...fields } : item)));
        else
            setEntries((current) => [...current, { id: newId(), ...fields, addedAt: new Date().toISOString() }]);
        setMonth(fields.date.slice(0, 7));
        closeForm();
    };
    const completeAmount = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!amountToComplete)
            return;
        const form = new FormData(event.currentTarget);
        const amount = Number(String(form.get("amount") || "0").replace(",", "."));
        if (!Number.isFinite(amount) || amount <= 0)
            return;
        setEntries((current) => current.map((item) => item.id === amountToComplete.id ? { ...item, amount } : item));
        setAmountToComplete(null);
    };
    const poolTag = (pool: BudgetPool) => { const info = pools.find((item) => item.id === pool) ?? pools[0]; return <span className="soft-tag color-tag" style={{ "--tag": info.color } as React.CSSProperties}>{info.label}</span>; };
    return <div className="page workspace-page"><Header icon={Wallet} title="Budżet prywatny" subtitle="Wydatki bieżące, na potrzeby, tankowanie i wpływy — każda pula liczona osobno, do tego cele." action={<button className="primary-button" onClick={() => setOpen(true)}><Plus size={15}/>Dodaj pozycję</button>}/>
    {tabs}
    <div className="budget-heading"><select aria-label="Wybierz miesiąc" value={month} onChange={(event) => setMonth(event.target.value)}>{budgetMonths.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><Link to="/cele" className="secondary-button compact-button">Wszystkie cele</Link></div>
    <GoalsPanel month={month}/>
    <div className="stats-strip budget-stats">{pools.map((pool) => <button key={pool.id} className={view === pool.id ? "selected" : ""} style={{ "--tag": pool.color } as React.CSSProperties} onClick={() => setView(view === pool.id ? "wszystkie" : pool.id)}><span>{pool.label}</span><strong className={pool.direction === "wydatek" ? "negative" : "positive"}>{pool.direction === "wydatek" ? "−" : "+"}{money(total(pool.id))}</strong>{pool.id === "tankowanie" && refunds > 0 && <small>Po zwrotach za paliwo ({money(refunds)}): {money(total("tankowanie") - refunds)}</small>}{pool.id === "glovo" && <small>Zarobione w tym miesiącu</small>}</button>)}<div><span>Bilans (wpływy − wydatki)</span><strong className={income - spent < 0 ? "negative" : "positive"}>{money(income - spent)}</strong></div></div>
    <section className="workspace-card"><div className="workspace-toolbar"><div className="pill-row"><button onClick={() => setView("wszystkie")} className={view === "wszystkie" ? "selected" : ""}>Wszystkie</button>{pools.map((pool) => <button key={pool.id} onClick={() => setView(pool.id)} className={view === pool.id ? "selected" : ""}>{pool.label}</button>)}</div><span className="tiny-note">{visible.length} pozycji</span></div><div className="workspace-table-wrap"><table className="workspace-table budget-table"><thead><tr><th>Data</th><th>Opis — na co wydano pieniądze</th><th>Kategoria</th><th>Pula</th><th>Kwota</th><th /></tr></thead><tbody>{visible.map((entry) => <tr key={entry.id} className={(dateBand.get(entry.date) ?? 0) % 2 === 1 ? "budget-day-alt" : undefined}><td>{entry.date}</td><td><strong className="budget-edit" onClick={() => setEditing(entry)} title="Kliknij, żeby edytować">{entry.description}</strong></td><td><span className="soft-tag color-tag" style={{ "--tag": budgetCategoryColors[entry.category] ?? "#9aa3b8" } as React.CSSProperties}>{entry.category}</span></td><td>{poolTag(poolOf(entry))}{sources.length > 0 && <small className="cell-note">{accountName(entry) ?? "poza majątkiem"}</small>}</td><td className={entry.amount === null ? "" : entry.direction === "wydatek" ? "negative" : "positive"}>{entry.amount === null ? <button className="amount-missing" onClick={() => setAmountToComplete(entry)}><Pencil size={13}/>Uzupełnij</button> : <>{entry.direction === "wydatek" ? "−" : "+"}{money(entry.amount)}</>}</td><td><span className="row-actions"><button className="icon-button" onClick={() => setEditing(entry)} aria-label={`Edytuj ${entry.description}`}><Pencil size={14}/></button><button className="icon-button" onClick={() => { if (window.confirm(`Usunąć „${entry.description}”?`))
        setEntries((current) => current.filter((item) => item.id !== entry.id)); }} aria-label={`Usuń ${entry.description}`}><Trash2 size={14}/></button></span></td></tr>)}</tbody></table>{visible.length === 0 && <Empty title={view === "praca" ? "Brak wpływów z pracy w tym miesiącu" : view === "glovo" ? "Brak zarobku z Glovo w tym miesiącu" : view === "tankowanie" ? "Brak tankowań w tym miesiącu" : "Tu pojawią się Twoje pozycje"}>{view === "praca" ? "Dopisz tu, ile zarobisz w tym miesiącu w Firma." : view === "glovo" ? "Dopisz zarobek z Glovo — kafelek pokaże, ile wydatków bieżących już pokrywa." : view === "tankowanie" ? "Tu trafiają tylko wydatki na paliwo." : "Dodaj pierwszy wydatek lub wpływ jednym przyciskiem."}</Empty>}</div></section>
    {missingAmounts.length > 0 && <p className="module-help budget-import-note"><ShieldCheck size={14}/>Brakuje kwot dla: {missingAmounts.map((item) => item.description).join(", ")}. Uzupełnij je przyciskiem przy pozycji.</p>}
    <section className="workspace-card insight-card"><div><Sparkles size={19}/><h3>Jak później wczytać zrzuty {demo ? "z banku" : "Revoluta"}?</h3></div><p>Telefon może przesłać zrzut do prywatnego panelu. Odczyt tekstu wyciągnie datę, opis i kwotę, a ekran sprawdzenia pokaże każdą proponowaną pozycję przed zapisaniem. Potrzebne są: bezpieczny upload na serwer, usuwanie zrzutów po przetworzeniu, wykrywanie duplikatów i ręczne zatwierdzenie. Na razie zrzuty nie są wysyłane ani odczytywane.</p></section>
    {(open || editing) && <div className="modal-layer" onMouseDown={closeForm}><form key={editing?.id ?? "nowa"} className="form-modal" onSubmit={add} onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>{editing ? "Edytuj pozycję" : "Nowa pozycja budżetu"}</h3><button type="button" onClick={closeForm} aria-label="Zamknij"><X size={18}/></button></div><label>Pula<select name="pool" defaultValue={editing ? poolOf(editing) : view === "wszystkie" ? "bieżące" : view}>{pools.map((pool) => <option key={pool.id} value={pool.id}>{pool.label}</option>)}</select></label><label>Data<input name="date" type="date" defaultValue={editing?.date ?? (isoDate().startsWith(month) ? isoDate() : `${month}-01`)} required/></label><label>Opis<input name="description" autoFocus defaultValue={editing?.description} placeholder="Np. zakupy spożywcze" required/></label><label>Kategoria<select name="category" defaultValue={editing?.category ?? (view === "tankowanie" ? "Paliwo" : view === "glovo" ? "Glovo" : undefined)}>{[...budgetCategories, ...(editing && !budgetCategories.includes(editing.category) ? [editing.category] : [])].map((category) => <option key={category}>{category}</option>)}</select></label><label>Kwota w zł<input name="amount" type="number" step="0.01" min="0.01" defaultValue={editing?.amount ?? undefined} placeholder="0,00" required/></label>{sources.length > 0 && <label>Konto (Majątek)<select name="account" defaultValue={editing?.account ?? ""}><option value="">Domyślne dla puli</option>{sources.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}</select></label>}<div className="form-actions"><button type="button" className="secondary-button" onClick={closeForm}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div></form></div>}
    {amountToComplete && <div className="modal-layer" onMouseDown={() => setAmountToComplete(null)}><form className="form-modal compact-modal" onSubmit={completeAmount} onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>Uzupełnij kwotę — {amountToComplete.description}</h3><button type="button" onClick={() => setAmountToComplete(null)} aria-label="Zamknij"><X size={18}/></button></div><p className="tiny-note">Data: {amountToComplete.date}. Wartości nie było widać na przesłanym screenie.</p><label>Kwota w zł<input name="amount" type="number" step="0.01" min="0.01" autoFocus placeholder="0,00" required/></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => setAmountToComplete(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz kwotę</button></div></form></div>}
  </div>;
}
type TeamTask = {
    id: string;
    title: string;
    owner: "Dawid" | "Codex" | "Claude" | "Claude Opus 5" | "Claude 1" | "Claude 2";
    status: "Do zrobienia" | "W toku" | "Do sprawdzenia" | "Gotowe";
    project: "DOS OS" | "Firma" | "dawidszolc.pl";
};
const initialTeamTasks: TeamTask[] = [
    { id: "t1", title: "Zaprojektować i rozbudować interfejs DOS OS", owner: "Codex", status: "W toku", project: "DOS OS" },
    { id: "t2", title: "Automatyzacja BOK i testy workflow", owner: "Claude", status: "W toku", project: "Firma" },
    { id: "t3", title: "Zatwierdzić integracje i dostęp do kont", owner: "Dawid", status: "Do zrobienia", project: "DOS OS" },
];
const ownerLabel = (owner: TeamTask["owner"]) => (owner === "Claude Opus 5" ? "Claude" : owner);
export function TeamPage() {
    const [tasks, setTasks] = useStoredState<TeamTask[]>("team", initialTeamTasks);
    const [editing, setEditing] = useState<TeamTask | null | undefined>();
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const shown = tasks.filter((task) => (filter === "Wszystkie" || task.status === filter) && `${task.title} ${task.project} ${ownerLabel(task.owner)}`.toLowerCase().includes(query.toLowerCase()));
    const save = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const form = new FormData(event.currentTarget); const next: TeamTask = { id: editing?.id ?? newId(), title: String(form.get("title")), owner: String(form.get("owner")) as TeamTask["owner"], status: String(form.get("status")) as TeamTask["status"], project: String(form.get("project")) as TeamTask["project"] }; setTasks((current) => editing ? current.map((task) => task.id === editing.id ? next : task) : [...current, next]); setEditing(undefined); };
    const remove = (task: TeamTask) => { if (window.confirm(`Usunąć zadanie „${task.title}”?`))
        setTasks((current) => current.filter((item) => item.id !== task.id)); };
    return <div className="page workspace-page"><Header icon={Users} title="Zespół" subtitle="Kto czym się zajmuje i zadania zespołu z bieżącym statusem." action={<button className="primary-button" onClick={() => setEditing(null)}><Plus size={15}/>Nowe zadanie</button>}/><TeamMembers /><section className="workspace-card"><div className="workspace-toolbar"><label className="op-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj zadania…"/></label><select className="inline-select" value={filter} onChange={(event) => setFilter(event.target.value)}><option>Wszystkie</option><option>Do zrobienia</option><option>W toku</option><option>Do sprawdzenia</option><option>Gotowe</option></select></div><div className="workspace-table-wrap"><table className="workspace-table"><thead><tr><th>Zadanie</th><th>Projekt</th><th>Osoba</th><th>Status</th><th /></tr></thead><tbody>{shown.map((task) => <tr key={task.id}><td><strong>{task.title}</strong></td><td>{task.project}</td><td>{ownerLabel(task.owner)}</td><td><select className="inline-select" aria-label={`Status: ${task.title}`} value={task.status} onChange={(event) => setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: event.target.value as TeamTask["status"] } : item))}><option>Do zrobienia</option><option>W toku</option><option>Do sprawdzenia</option><option>Gotowe</option></select></td><td><span className="op-row-actions"><button className="icon-button" onClick={() => setEditing(task)} aria-label="Edytuj zadanie"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(task)} aria-label="Usuń zadanie"><Trash2 size={14}/></button></span></td></tr>)}</tbody></table>{shown.length === 0 && <Empty title="Brak zadań">Zmień filtr lub dodaj pierwsze zadanie.</Empty>}</div></section>
    {editing !== undefined && <div className="modal-layer" onMouseDown={() => setEditing(undefined)}><form className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>{editing ? "Edytuj zadanie" : "Nowe zadanie zespołu"}</h3><button type="button" onClick={() => setEditing(undefined)} aria-label="Zamknij"><X size={18}/></button></div><label>Co trzeba zrobić?<input name="title" autoFocus required defaultValue={editing?.title}/></label><label>Projekt<select name="project" defaultValue={editing?.project ?? "DOS OS"}><option>DOS OS</option><option>Firma</option><option>dawidszolc.pl</option></select></label><label>Osoba<select name="owner" defaultValue={editing ? ownerLabel(editing.owner) : "Dawid"}><option>Dawid</option><option>Claude 1</option><option>Claude 2</option>{editing && ["Codex", "Claude"].includes(ownerLabel(editing.owner)) && <option>{ownerLabel(editing.owner)}</option>}</select></label><label>Status<select name="status" defaultValue={editing?.status ?? "Do zrobienia"}><option>Do zrobienia</option><option>W toku</option><option>Do sprawdzenia</option><option>Gotowe</option></select></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(undefined)}>Anuluj</button><button type="submit" className="primary-button">Zapisz</button></div></form></div>}
  </div>;
}
const projectInitial: Record<"ds" | "firma", Entry[]> = {
    ds: [
        { id: "ds-1", date: "2026-09-22", title: "DOS OS — panel firmy", category: "W toku", note: "Interfejs, kalendarz, planowanie i integracje." },
        { id: "ds-2", date: "2026-09-22", title: "dawidszolc.pl — strona i blog", category: "W toku", note: "Publikacja treści i oferta automatyzacji." },
        { id: "ds-3", date: "2026-09-22", title: "Google Ads", category: "Pomysł", note: "Przygotować kampanie i sposób pomiaru." },
        { id: "ds-4", date: "2026-09-22", title: "YouTube i filmy dla firm", category: "Pomysł", note: "Plan tematów, nagrania i montaż z pomocą AI." },
    ],
    firma: [
        { id: "kp-1", date: "2026-09-22", title: "Automatyzacja BOK", category: "W toku", note: "Workflow n8n, testy wiadomości i kolejka operatora." },
        { id: "kp-2", date: "2026-09-22", title: "Baza wiedzy firmy", category: "W toku", note: "Odpowiedzi na pytania klientów, zasady i specyfikacje produktów." },
        { id: "kp-3", date: "2026-09-22", title: "Allegro, eMAG i sklep", category: "Do sprawdzenia", note: "Integracje i bezpieczna obsługa wiadomości." },
    ],
};
export function ProjectPage({ kind }: {
    kind: "ds" | "firma";
}) {
    const isDs = kind === "ds";
    const [items, setItems] = useStoredState<Entry[]>(`project:${kind}`, projectInitial[kind]);
    const [open, setOpen] = useState(false);
    const add = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const f = new FormData(event.currentTarget); setItems((current) => [{ id: newId(), date: isoDate(), title: String(f.get("title")), category: String(f.get("category")), note: String(f.get("note") ?? "") }, ...current]); setOpen(false); };
    return <div className="page workspace-page"><Header icon={isDs ? Sparkles : Archive} title={isDs ? "DS · Dawid Szolc" : "Firma"} subtitle={isDs ? "Strona, produkt DOS OS, reklamy i tworzenie treści." : "E-commerce, BOK, produkty i wiedza firmy."} action={<button className="primary-button" onClick={() => setOpen(true)}><Plus size={15}/>Dodaj sprawę</button>}/><div className="project-links">{(isDs ? [{ to: "/blog", icon: BookOpen, title: "Blog", text: "Wpisy i publikacja" }, { to: "/youtube", icon: Activity, title: "YouTube", text: "Filmy i montaż" }] : [{ to: "/produkty", icon: Archive, title: "Produkty", text: "Oferta i SKU" }, { to: "/zespol", icon: Users, title: "Zespół", text: "Prace nad BOK" }, { to: "/kalendarz", icon: CalendarDays, title: "Terminy", text: "Zadania i przypomnienia" }]).map((item) => { const Icon = item.icon; return <Link to={item.to} className="project-link" key={item.title}><Icon size={19}/><strong>{item.title}</strong><small>{item.text}</small></Link>; })}</div><section className="workspace-card"><div className="workspace-toolbar"><h3>Sprawy projektu</h3><span className="tiny-note">{items.length} pozycji</span></div><div className="project-list">{items.map((item) => <article key={item.id}><div><span className="soft-tag">{item.category}</span><small>{item.date}</small></div><h3>{item.title}</h3><p>{item.note}</p><button className="icon-button" onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} aria-label="Usuń sprawę"><Trash2 size={14}/></button></article>)}</div></section>
    {open && <div className="modal-layer" onMouseDown={() => setOpen(false)}><form className="form-modal" onSubmit={add} onMouseDown={(event) => event.stopPropagation()}><div className="form-modal-head"><h3>Nowa sprawa</h3><button type="button" onClick={() => setOpen(false)} aria-label="Zamknij"><X size={18}/></button></div><label>Nazwa<input name="title" autoFocus required/></label><label>Status<select name="category"><option>Pomysł</option><option>W toku</option><option>Do sprawdzenia</option><option>Gotowe</option></select></label><label>Co jest do zrobienia?<textarea name="note" rows={3}/></label><div className="form-actions"><button type="button" className="secondary-button" onClick={() => setOpen(false)}>Anuluj</button><button type="submit" className="primary-button">Zapisz</button></div></form></div>}
  </div>;
}
export function IntegrationsPage() {
    const integrations = [
        { name: "WordPress · dawidszolc.pl", description: "Tworzenie szkicu wpisu, podgląd i publikacja po potwierdzeniu.", path: "blog", icon: BookOpen },
        { name: "YouTube Data API", description: "Lista filmów, statystyki, wyniki po 7 i 28 dniach i komentarze. Publikacja filmu wymaga osobnego uprawnienia.", path: "youtube-kanal", icon: Activity },
        { name: "n8n · automatyzacje", description: "Powiadomienia i zadania z BOK oraz przyszłe przepływy.", path: "system", icon: Settings2 },
        { name: "Sellasist · Firma", description: "Zamówienia z pozycjami do stanów magazynu (Firma → Remanenty). Tylko odczyt, bez danych klientów.", path: "firma", icon: Archive },
        { name: "Kalendarz telefonu", description: "Eksport wydarzeń do .ics; później synchronizacja i powiadomienia push.", path: "kalendarz", icon: CalendarDays },
    ];
    const [states, setStates] = useState<Record<string, boolean>>({});
    const [checkedAt, setCheckedAt] = useState("");
    const [checking, setChecking] = useState(false);
    const check = useCallback(async () => {
        setChecking(true);
        try {
            const result = await api<{
                checkedAt: string;
                items: {
                    id: string;
                    ok: boolean;
                }[];
            }>("integrations");
            setStates(Object.fromEntries(result.items.map((item) => [item.id, item.ok])));
            setCheckedAt(result.checkedAt);
        }
        catch {
            setStates({});
        }
        finally {
            setChecking(false);
        }
    }, []);
    useEffect(() => { queueMicrotask(() => void check()); }, [check]);
    const ids = ["wordpress", "youtube", "n8n", "sellasist", "calendar"];
    return <div className="page workspace-page"><Header icon={Link2} title="Połączenia" subtitle="Stan usług bez pokazywania adresów, loginów ani tokenów." action={<button className="secondary-button" onClick={() => void check()} disabled={checking}>{checking ? "Sprawdzam…" : "Sprawdź teraz"}</button>}/><div className="security-banner"><ShieldCheck size={22}/><div><strong>Sekrety zostają na serwerze</strong><p>Na ekranie widać wyłącznie wynik sprawdzenia. Dane dostępowe nie trafiają do przeglądarki.</p>{checkedAt && <small>Ostatnie sprawdzenie: {new Date(checkedAt).toLocaleString("pl-PL")}</small>}</div></div><div className="integration-cards">{integrations.map(({ name, description, path, icon: Icon }, index) => { const ok = states[ids[index]]; return <section className="workspace-card" key={name}><div className="integration-card-head"><span><Icon size={19}/></span><em>{ok === undefined ? "Brak wyniku" : ok ? "Działa" : "Niepołączone"}</em></div><h3>{name}</h3><p>{description}</p><Link to={`/${path}`} className="secondary-button">Zobacz moduł <ExternalLink size={14}/></Link></section>; })}</div><section className="workspace-card integration-plan"><h3>Środowisko panelu</h3><p>Hostido: {states.hostido === undefined ? "brak wyniku" : states.hostido ? "działa" : "wymaga sprawdzenia"}. Kalendarz korzysta z bezpiecznego eksportu pliku .ics.</p></section></div>;
}
