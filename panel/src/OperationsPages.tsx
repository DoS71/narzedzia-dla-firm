import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Activity, Archive, BarChart3, BookOpen, Check, ClipboardList, Dumbbell, ExternalLink, FileUp, FolderKanban, Handshake, Inbox, Link2, Megaphone, MessageCircle, Pencil, Plus, Radio, RefreshCw, Search, Sparkles, Store, Trash2, Wallet, X, type LucideIcon, } from "lucide-react";
import { api, isoDate, newId, useStoredState } from "./store";
import "./operations-pages.css";
type Value = string | number | boolean | string[];
type Row = {
    id: string;
    [key: string]: Value;
};
type Field = {
    key: string;
    label: string;
    type?: "text" | "textarea" | "date" | "number" | "url" | "select";
    options?: string[];
    required?: boolean;
    step?: string;
};
type Column = {
    key: string;
    label: string;
    render?: (row: Row) => ReactNode;
};
type CrudConfig = {
    storageKey: string;
    title: string;
    subtitle: string;
    singular: string;
    icon: LucideIcon;
    fields: Field[];
    columns: Column[];
    samples: Row[];
    filterKey?: string;
    filterLabel?: string;
    filterOptions?: string[];
    defaultSort?: string;
    before?: (rows: Row[]) => ReactNode;
    toolbarExtra?: ReactNode;
    cardView?: (row: Row, actions: ReactNode) => ReactNode;
};
const money = (value: Value) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(Number(value) || 0);
const percent = (value: Value) => `${Number(value) || 0}%`;
const textValue = (value: Value | undefined) => Array.isArray(value) ? value.join(", ") : String(value ?? "");
const tag = (value: Value) => <span className="op-tag">{textValue(value)}</span>;
function PageHeader({ icon: Icon, title, subtitle, action }: {
    icon: LucideIcon;
    title: string;
    subtitle: string;
    action?: ReactNode;
}) {
    return <header className="op-header"><span className="op-header-icon"><Icon size={23}/></span><div><h2>{title}</h2><p>{subtitle}</p></div>{action && <div className="op-header-action">{action}</div>}</header>;
}
function EmptyState({ singular, onAdd }: {
    singular: string;
    onAdd: () => void;
}) {
    return <div className="op-empty"><Inbox size={28}/><strong>Nie ma jeszcze żadnych wpisów</strong><p>Dodaj pierwszy element, aby rozpocząć pracę w tym widoku.</p><button className="primary-button" onClick={onAdd} aria-label={`Dodaj ${singular}`}><Plus size={15}/>Dodaj pierwszy wpis</button></div>;
}
function Editor({ config, item, onSave, onClose, onDelete }: {
    config: CrudConfig;
    item: Row | null;
    onSave: (row: Row) => void;
    onClose: () => void;
    onDelete?: () => void;
}) {
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const result: Row = { id: item?.id ?? newId() };
        config.fields.forEach((field) => {
            const raw = String(data.get(field.key) ?? "").trim();
            result[field.key] = field.type === "number" ? Number(raw.replace(",", ".")) || 0 : raw;
        });
        onSave(result);
    };
    return <div className="modal-layer" onMouseDown={onClose}><form className="form-modal op-form" onSubmit={submit} onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>{item ? "Edytuj" : "Dodaj"} {config.singular}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    <div className="op-form-grid">{config.fields.map((field) => <label key={field.key} className={field.type === "textarea" ? "op-wide" : undefined}>{field.label}
      {field.type === "textarea" ? <textarea name={field.key} rows={4} defaultValue={textValue(item?.[field.key])} required={field.required}/> : field.type === "select" ? <select name={field.key} defaultValue={textValue(item?.[field.key]) || field.options?.[0]}>{field.options?.map((option) => <option key={option}>{option}</option>)}</select> : <input name={field.key} type={field.type ?? "text"} step={field.step} defaultValue={textValue(item?.[field.key])} required={field.required}/>}
    </label>)}</div>
    <div className="form-actions">{onDelete && <button type="button" className="secondary-button danger" onClick={onDelete}><Trash2 size={14}/>Usuń</button>}<button type="button" className="secondary-button" onClick={onClose}>Anuluj</button><button type="submit" className="primary-button">Zapisz</button></div>
  </form></div>;
}
function CrudPage({ config, embedded }: {
    config: CrudConfig;
    embedded?: boolean;
}) {
    const [rows, setRows] = useStoredState<Row[]>(config.storageKey, config.samples);
    const [editing, setEditing] = useState<Row | null | undefined>(undefined);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const [sort, setSort] = useState(config.defaultSort ?? config.columns[0]?.key ?? "id");
    const filtered = useMemo(() => rows.filter((row) => {
        const matchesQuery = Object.values(row).some((value) => textValue(value).toLocaleLowerCase("pl").includes(query.toLocaleLowerCase("pl")));
        return matchesQuery && (filter === "Wszystkie" || textValue(row[config.filterKey ?? "status"]) === filter);
    }).sort((left, right) => textValue(left[sort]).localeCompare(textValue(right[sort]), "pl", { numeric: true })), [rows, query, filter, sort, config.filterKey]);
    const remove = (item: Row) => {
        if (!window.confirm(`Usunąć „${textValue(item.name ?? item.title ?? item.topic)}”? Tej operacji nie można cofnąć.`))
            return;
        setRows((current) => current.filter((row) => row.id !== item.id));
        setEditing(undefined);
    };
    const actions = (row: Row) => <span className="op-row-actions"><button className="icon-button" onClick={() => setEditing(row)} aria-label="Edytuj"><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(row)} aria-label="Usuń"><Trash2 size={14}/></button></span>;
    const addButton = <button className="primary-button" onClick={() => setEditing(null)}><Plus size={15}/>Dodaj {config.singular}</button>;
    return <div className={embedded ? "op-embedded" : "page workspace-page operations-page"}>
    {embedded ? <div className="op-embedded-head"><span><config.icon size={17}/><strong>{config.title}</strong><small>{config.subtitle}</small></span>{addButton}</div> : <PageHeader icon={config.icon} title={config.title} subtitle={config.subtitle} action={addButton}/>}
    {config.before?.(rows)}
    <section className="op-card"><div className="op-toolbar"><label className="op-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Szukaj w ${config.title.toLocaleLowerCase("pl")}…`}/></label>
      {config.filterOptions && <label><span>{config.filterLabel ?? "Status"}</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option>Wszystkie</option>{config.filterOptions.map((option) => <option key={option}>{option}</option>)}</select></label>}
      <label><span>Sortuj</span><select value={sort} onChange={(event) => setSort(event.target.value)}>{config.columns.map((column) => <option value={column.key} key={column.key}>{column.label}</option>)}</select></label>{config.toolbarExtra}</div>
      {rows.length === 0 ? <EmptyState singular={config.singular} onAdd={() => setEditing(null)}/> : filtered.length === 0 ? <div className="op-empty"><Search size={25}/><strong>Brak wyników</strong><p>Zmień wyszukiwanie albo wybrany filtr.</p></div> : config.cardView ? <div className="op-card-grid">{filtered.map((row) => config.cardView?.(row, actions(row)))}</div> : <div className="op-table-wrap"><table className="op-table"><thead><tr>{config.columns.map((column) => <th key={column.key}>{column.label}</th>)}<th aria-label="Akcje"/></tr></thead><tbody>{filtered.map((row) => <tr key={row.id}>{config.columns.map((column) => <td key={column.key} data-label={column.label}>{column.render ? column.render(row) : textValue(row[column.key]) || "—"}</td>)}<td data-label="Akcje">{actions(row)}</td></tr>)}</tbody></table></div>}
    </section>
    {editing !== undefined && <Editor config={config} item={editing} onClose={() => setEditing(undefined)} onSave={(next) => { setRows((current) => editing ? current.map((row) => row.id === editing.id ? { ...editing, ...next } : row) : [next, ...current]); setEditing(undefined); }} onDelete={editing ? () => remove(editing) : undefined}/>}
  </div>;
}
const statuses = ["Pomysł", "W toku", "Do sprawdzenia", "Gotowe"];
const projectFields: Field[] = [
    { key: "name", label: "Nazwa", required: true }, { key: "domain", label: "Dziedzina", type: "select", options: ["Automatyzacje", "Sklepy", "Skrypty", "Treści"] },
    { key: "status", label: "Status", type: "select", options: statuses }, { key: "progress", label: "Postęp (%)", type: "number" }, { key: "next", label: "Następny krok", required: true },
    { key: "deadline", label: "Termin", type: "date" }, { key: "note", label: "Notatka", type: "textarea" }, { key: "tasks", label: "Powiązane zadania (oddziel przecinkami)", type: "textarea" },
];
const projectSamples: Row[] = [
    { id: "odp-1", name: "Panel procesów", domain: "Automatyzacje", status: "W toku", progress: 70, next: "Test widoku mobilnego", deadline: "2026-10-03", note: "Neutralny projekt demonstracyjny.", tasks: "Testy, dokumentacja" },
    { id: "odp-2", name: "Sklep demonstracyjny", domain: "Sklepy", status: "Do sprawdzenia", progress: 85, next: "Odbiór koszyka", deadline: "2026-10-06", note: "Przykładowe wdrożenie sklepu.", tasks: "Koszyk, płatności" },
    { id: "odp-3", name: "Generator raportów", domain: "Skrypty", status: "Pomysł", progress: 15, next: "Spisać wymagania", deadline: "2026-10-14", note: "Eksport zestawień do pliku.", tasks: "Makieta" },
    { id: "odp-4", name: "Seria poradników", domain: "Treści", status: "W toku", progress: 45, next: "Przygotować konspekt", deadline: "2026-10-09", note: "Materiały o usprawnianiu pracy.", tasks: "Konspekt, miniatura" },
    { id: "odp-5", name: "Biblioteka integracji", domain: "Automatyzacje", status: "Gotowe", progress: 100, next: "Archiwizacja", deadline: "2026-09-28", note: "Zestaw neutralnych przykładów.", tasks: "Opis wersji" },
];
export function DsProjectsPage() {
    return <CrudPage config={{ storageKey: "operations:ds-projects", title: "DS · projekty", subtitle: "Projekty, postęp prac i następne kroki w jednym miejscu.", singular: "projekt", icon: FolderKanban, fields: projectFields, columns: [
                { key: "name", label: "Projekt", render: (row) => <strong>{textValue(row.name)}</strong> }, { key: "domain", label: "Dziedzina", render: (row) => tag(row.domain) }, { key: "status", label: "Status", render: (row) => tag(row.status) },
                { key: "progress", label: "Postęp", render: (row) => <span className="op-progress"><i style={{ width: percent(row.progress) }}/>{percent(row.progress)}</span> }, { key: "next", label: "Następny krok" }, { key: "deadline", label: "Termin" },
            ], samples: projectSamples, filterKey: "status", filterOptions: statuses, defaultSort: "deadline", cardView: (row, actions) => <article className="op-project-card" key={row.id}><div><span>{tag(row.domain)}</span>{actions}</div><h3>{textValue(row.name)}</h3><p>{textValue(row.note)}</p><div className="op-project-meta"><span>{tag(row.status)}</span><span>Termin: {textValue(row.deadline)}</span></div><div className="op-progress"><i style={{ width: percent(row.progress) }}/>{percent(row.progress)}</div><strong>Następny krok</strong><p>{textValue(row.next)}</p><small>Zadania: {textValue(row.tasks)}</small></article> }}/>;
}
const caseFields: Field[] = [{ key: "title", label: "Tytuł", required: true }, { key: "priority", label: "Priorytet", type: "select", options: ["Niski", "Średni", "Wysoki"] }, { key: "status", label: "Status", type: "select", options: ["Otwarte", "W toku", "Zamknięte"] }, { key: "deadline", label: "Termin", type: "date" }, { key: "note", label: "Notatka", type: "textarea" }];
const caseSamples: Row[] = [
    { id: "okc-1", title: "Przegląd opisów produktów", priority: "Średni", status: "W toku", deadline: "2026-10-02", note: "Sprawdzić spójność informacji." },
    { id: "okc-2", title: "Plan kampanii sezonowej", priority: "Wysoki", status: "Otwarte", deadline: "2026-10-05", note: "Przygotować warianty kreacji." },
    { id: "okc-3", title: "Aktualizacja katalogu", priority: "Niski", status: "Otwarte", deadline: "2026-10-12", note: "Uzupełnić brakujące wymiary." },
    { id: "okc-4", title: "Raport programu partnerskiego", priority: "Średni", status: "Zamknięte", deadline: "2026-09-25", note: "Miesięczne podsumowanie." },
    { id: "okc-5", title: "Kontrola kosztów operacyjnych", priority: "Wysoki", status: "W toku", deadline: "2026-09-30", note: "Porównać miesiące." },
];
export function FirmaCasesSection() {
    return <CrudPage embedded config={{ storageKey: "operations:firma-cases", title: "Sprawy", subtitle: "Otwarta praca, terminy i notatki.", singular: "sprawę", icon: ClipboardList, fields: caseFields, columns: [{ key: "title", label: "Sprawa", render: (row) => <strong>{textValue(row.title)}</strong> }, { key: "priority", label: "Priorytet", render: (row) => tag(row.priority) }, { key: "status", label: "Status", render: (row) => tag(row.status) }, { key: "deadline", label: "Termin" }, { key: "note", label: "Notatka" }], samples: caseSamples, filterKey: "status", filterOptions: ["Otwarte", "W toku", "Zamknięte"], defaultSort: "deadline" }}/>;
}
type MarketplaceKind = "amazon" | "kaufland" | "ebay";
const marketplaceNames: Record<MarketplaceKind, string> = { amazon: "Amazon", kaufland: "Kaufland", ebay: "eBay" };
const marketplaceFields: Field[] = [
    { key: "date", label: "Data", type: "date", required: true },
    { key: "orderNumber", label: "Numer zamówienia", required: true },
    { key: "product", label: "Produkt", required: true },
    { key: "sku", label: "SKU" },
    { key: "quantity", label: "Liczba sztuk", type: "number" },
    { key: "amount", label: "Wartość", type: "number", step: "0.01" },
    { key: "status", label: "Status", type: "select", options: ["Nowe", "Do wysyłki", "Wysłane", "Anulowane"] },
    { key: "note", label: "Notatka", type: "textarea" },
];
export function MarketplacePage({ kind }: {
    kind: MarketplaceKind;
}) {
    const name = marketplaceNames[kind];
    return <CrudPage config={{
            storageKey: `operations:marketplace:${kind}`,
            title: `Firma · ${name}`,
            subtitle: `Zamówienia i obsługa sprzedaży w serwisie ${name}.`,
            singular: "zamówienie",
            icon: Store,
            fields: marketplaceFields,
            columns: [
                { key: "date", label: "Data" },
                { key: "orderNumber", label: "Zamówienie", render: (row) => <strong>{textValue(row.orderNumber)}</strong> },
                { key: "product", label: "Produkt" },
                { key: "sku", label: "SKU" },
                { key: "quantity", label: "Sztuki" },
                { key: "amount", label: "Wartość", render: (row) => money(row.amount) },
                { key: "status", label: "Status", render: (row) => tag(row.status) },
                { key: "note", label: "Notatka" },
            ],
            samples: [],
            filterKey: "status",
            filterOptions: ["Nowe", "Do wysyłki", "Wysłane", "Anulowane"],
            defaultSort: "date",
        }}/>;
}
const financeSamples: Row[] = [
    { id: "of-1", date: "2026-09-03", title: "Sprzedaż demonstracyjna", category: "Wpływ", amount: 1800 }, { id: "of-2", date: "2026-09-06", title: "Oprogramowanie", category: "Koszt", amount: 190 },
    { id: "of-3", date: "2026-09-12", title: "Usługa demonstracyjna", category: "Wpływ", amount: 950 }, { id: "of-4", date: "2026-09-15", title: "Materiały", category: "Koszt", amount: 320 },
    { id: "of-5", date: "2026-08-21", title: "Abonament narzędzia", category: "Koszt", amount: 80 }, { id: "of-6", date: "2026-08-24", title: "Sprzedaż testowa", category: "Wpływ", amount: 760 },
];
export function FinancePage() {
    const [month, setMonth] = useState("2026-09");
    return <CrudPage config={{ storageKey: "operations:finance", title: "Finanse", subtitle: "Wpływy, koszty oraz miesięczne podsumowanie działalności.", singular: "pozycję", icon: Wallet, fields: [{ key: "date", label: "Data", type: "date", required: true }, { key: "title", label: "Opis", required: true }, { key: "category", label: "Kategoria", type: "select", options: ["Wpływ", "Koszt"] }, { key: "amount", label: "Kwota", type: "number", step: "0.01", required: true }], columns: [{ key: "date", label: "Data" }, { key: "title", label: "Opis", render: (row) => <strong>{textValue(row.title)}</strong> }, { key: "category", label: "Kategoria", render: (row) => tag(row.category) }, { key: "amount", label: "Kwota", render: (row) => <strong className={row.category === "Wpływ" ? "op-positive" : "op-negative"}>{money(row.amount)}</strong> }], samples: financeSamples, filterKey: "category", filterLabel: "Kategoria", filterOptions: ["Wpływ", "Koszt"], defaultSort: "date", toolbarExtra: <label><span>Miesiąc</span><input type="month" value={month} onChange={(event) => setMonth(event.target.value)}/></label>, before: (rows) => {
                const current = rows.filter((row) => textValue(row.date).startsWith(month));
                const income = current.filter((row) => row.category === "Wpływ").reduce((sum, row) => sum + Number(row.amount), 0);
                const costs = current.filter((row) => row.category === "Koszt").reduce((sum, row) => sum + Number(row.amount), 0);
                const max = Math.max(income, costs, 1);
                return <div className="op-finance-summary"><div><span>Wpływy · {month}</span><strong>{money(income)}</strong><i><b style={{ width: `${income / max * 100}%` }}/></i></div><div><span>Koszty · {month}</span><strong>{money(costs)}</strong><i><b className="cost" style={{ width: `${costs / max * 100}%` }}/></i></div><div><span>Wynik</span><strong className={income - costs >= 0 ? "op-positive" : "op-negative"}>{money(income - costs)}</strong></div></div>;
            } }}/>;
}
const productFields: Field[] = [{ key: "name", label: "Nazwa", required: true }, { key: "sku", label: "SKU", required: true }, { key: "category", label: "Kategoria", type: "select", options: ["Akcesoria", "Dom", "Biuro", "Inne"] }, { key: "dimensions", label: "Wymiary" }, { key: "price", label: "Cena", type: "number", step: "0.01" }, { key: "url", label: "Link do oferty", type: "url" }, { key: "status", label: "Status", type: "select", options: ["Szkic", "Aktywny", "Wstrzymany"] }];
const productSamples: Row[] = [
    { id: "op-1", name: "Organizer biurkowy", sku: "DEMO-001", category: "Biuro", dimensions: "24 × 12 × 8 cm", price: 79, url: "https://example.com/produkt-1", status: "Aktywny" }, { id: "op-2", name: "Pojemnik modułowy", sku: "DEMO-002", category: "Dom", dimensions: "30 × 20 × 15 cm", price: 59, url: "https://example.com/produkt-2", status: "Aktywny" },
    { id: "op-3", name: "Uchwyt uniwersalny", sku: "DEMO-003", category: "Akcesoria", dimensions: "8 × 5 × 3 cm", price: 29, url: "", status: "Szkic" }, { id: "op-4", name: "Półka testowa", sku: "DEMO-004", category: "Dom", dimensions: "60 × 20 × 2 cm", price: 119, url: "https://example.com/produkt-4", status: "Wstrzymany" },
    { id: "op-5", name: "Stojak na dokumenty", sku: "DEMO-005", category: "Biuro", dimensions: "32 × 25 × 9 cm", price: 89, url: "https://example.com/produkt-5", status: "Aktywny" },
];
function CsvImport({ onImport }: {
    onImport: (rows: Row[]) => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    const parse = async (file?: File) => {
        if (!file)
            return;
        try {
            const content = (await file.text()).replace(/^\uFEFF/, "");
            const lines = content.split(/\r?\n/).filter(Boolean);
            if (lines.length < 2)
                throw new Error("Plik nie zawiera danych.");
            const separator = lines[0].includes(";") ? ";" : ",";
            const headers = lines[0].split(separator).map((value) => value.trim().toLowerCase());
            const imported = lines.slice(1).map((line) => { const cells = line.split(separator).map((value) => value.trim().replace(/^"|"$/g, "")); const get = (...names: string[]) => cells[headers.findIndex((header) => names.includes(header))] ?? ""; return { id: newId(), name: get("nazwa", "name"), sku: get("sku"), category: get("kategoria", "category") || "Inne", dimensions: get("wymiary", "dimensions"), price: Number(get("cena", "price").replace(",", ".")) || 0, url: get("link", "url"), status: get("status") || "Szkic" }; }).filter((row) => row.name && row.sku);
            if (!imported.length)
                throw new Error("Nie znaleziono kolumn nazwa i SKU.");
            onImport(imported);
        }
        catch (error) {
            window.alert(error instanceof Error ? error.message : "Nie udało się odczytać CSV.");
        }
        if (input.current)
            input.current.value = "";
    };
    return <><input ref={input} className="op-hidden" type="file" accept=".csv,text/csv" onChange={(event) => void parse(event.target.files?.[0])}/><button className="secondary-button" onClick={() => input.current?.click()}><FileUp size={14}/>Import CSV</button></>;
}
export function ProductsPage() {
    const [rows, setRows] = useStoredState<Row[]>("operations:products", productSamples);
    return <ProductsPageInner rows={rows} setRows={setRows}/>;
}
function ProductsPageInner({ rows, setRows }: {
    rows: Row[];
    setRows: (value: Row[] | ((current: Row[]) => Row[])) => void;
}) {
    const [editing, setEditing] = useState<Row | null | undefined>();
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const shown = rows.filter((row) => (filter === "Wszystkie" || row.status === filter) && Object.values(row).some((value) => textValue(value).toLowerCase().includes(query.toLowerCase())));
    const remove = (row: Row) => { if (window.confirm(`Usunąć produkt „${row.name}”?`))
        setRows((current) => current.filter((item) => item.id !== row.id)); };
    const config: CrudConfig = { storageKey: "operations:products", title: "Produkty", subtitle: "Katalog produktów z ofertą, cenami i statusem publikacji.", singular: "produkt", icon: Archive, fields: productFields, columns: [], samples: [] };
    return <div className="page workspace-page operations-page"><PageHeader icon={Archive} title="Produkty" subtitle="Katalog produktów z ofertą, cenami i statusem publikacji." action={<div className="op-header-buttons"><CsvImport onImport={(next) => setRows((current) => [...next, ...current])}/><button className="primary-button" onClick={() => setEditing(null)}><Plus size={15}/>Dodaj produkt</button></div>}/><section className="op-card"><div className="op-toolbar"><label className="op-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj produktu lub SKU…"/></label><label><span>Status</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option>Wszystkie</option><option>Szkic</option><option>Aktywny</option><option>Wstrzymany</option></select></label></div>{rows.length === 0 ? <EmptyState singular="produkt" onAdd={() => setEditing(null)}/> : <div className="op-table-wrap"><table className="op-table"><thead><tr><th>Produkt</th><th>SKU</th><th>Kategoria</th><th>Wymiary</th><th>Cena</th><th>Status</th><th /></tr></thead><tbody>{shown.map((row) => <tr key={row.id}><td data-label="Produkt"><strong>{row.url ? <a href={textValue(row.url)} target="_blank" rel="noreferrer">{textValue(row.name)} <ExternalLink size={12}/></a> : textValue(row.name)}</strong></td><td data-label="SKU">{textValue(row.sku)}</td><td data-label="Kategoria">{tag(row.category)}</td><td data-label="Wymiary">{textValue(row.dimensions)}</td><td data-label="Cena">{money(row.price)}</td><td data-label="Status">{tag(row.status)}</td><td data-label="Akcje"><span className="op-row-actions"><button className="icon-button" onClick={() => setEditing(row)}><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(row)}><Trash2 size={14}/></button></span></td></tr>)}</tbody></table></div>}</section>{editing !== undefined && <Editor config={config} item={editing} onClose={() => setEditing(undefined)} onSave={(next) => { setRows((current) => editing ? current.map((row) => row.id === editing.id ? next : row) : [next, ...current]); setEditing(undefined); }} onDelete={editing ? () => { remove(editing); setEditing(undefined); } : undefined}/>}</div>;
}
const adSamples: Row[] = [
    { id: "oa-1", name: "Kampania testowa A", platform: "Google", period: "2026-09", budget: 1200, status: "Aktywna", spend: 680, clicks: 420, conversions: 17 }, { id: "oa-2", name: "Remarketing demonstracyjny", platform: "Meta", period: "2026-09", budget: 700, status: "Aktywna", spend: 350, clicks: 290, conversions: 11 },
    { id: "oa-3", name: "Kampania sezonowa", platform: "Google", period: "2026-10", budget: 1600, status: "Planowana", spend: 0, clicks: 0, conversions: 0 }, { id: "oa-4", name: "Kreacja produktowa", platform: "Meta", period: "2026-08", budget: 500, status: "Zakończona", spend: 480, clicks: 310, conversions: 8 },
    { id: "oa-5", name: "Test nagłówków", platform: "Google", period: "2026-09", budget: 300, status: "Wstrzymana", spend: 140, clicks: 95, conversions: 3 },
];
export function AdsPage() { return <CrudPage config={{ storageKey: "operations:ads", title: "Reklamy", subtitle: "Ręczne wyniki kampanii Google i Meta przed przyszłą integracją Ads.", singular: "kampanię", icon: Megaphone, fields: [{ key: "name", label: "Nazwa", required: true }, { key: "platform", label: "Platforma", type: "select", options: ["Google", "Meta"] }, { key: "period", label: "Okres", required: true }, { key: "budget", label: "Budżet", type: "number", step: "0.01" }, { key: "status", label: "Status", type: "select", options: ["Planowana", "Aktywna", "Wstrzymana", "Zakończona"] }, { key: "spend", label: "Wydatek", type: "number", step: "0.01" }, { key: "clicks", label: "Kliknięcia", type: "number" }, { key: "conversions", label: "Konwersje", type: "number" }], columns: [{ key: "name", label: "Kampania", render: (row) => <strong>{textValue(row.name)}</strong> }, { key: "platform", label: "Platforma", render: (row) => tag(row.platform) }, { key: "period", label: "Okres" }, { key: "budget", label: "Budżet", render: (row) => money(row.budget) }, { key: "status", label: "Status", render: (row) => tag(row.status) }, { key: "spend", label: "Wydatek", render: (row) => money(row.spend) }, { key: "clicks", label: "Kliknięcia" }, { key: "conversions", label: "Konwersje" }, { key: "cost", label: "Koszt konwersji", render: (row) => Number(row.conversions) ? money(Number(row.spend) / Number(row.conversions)) : "—" }], samples: adSamples, filterKey: "status", filterOptions: ["Planowana", "Aktywna", "Wstrzymana", "Zakończona"], defaultSort: "period", before: () => <div className="op-integration-note"><Link2 size={16}/><span>Wyniki są wpisywane ręcznie. Miejsce na bezpieczną integrację Google Ads i Meta Ads jest przygotowane.</span></div> }}/>; }
const affiliateSamples: Row[] = [
    { id: "oaf-1", name: "Program narzędziowy", url: "https://example.com/partner-1", commission: "15%", status: "Aktywny", month: "2026-09", revenue: 240 }, { id: "oaf-2", name: "Program edukacyjny", url: "https://example.com/partner-2", commission: "10%", status: "Aktywny", month: "2026-09", revenue: 130 },
    { id: "oaf-3", name: "Partner technologiczny", url: "https://example.com/partner-3", commission: "stała", status: "Do sprawdzenia", month: "2026-10", revenue: 0 }, { id: "oaf-4", name: "Katalog usług", url: "https://example.com/partner-4", commission: "8%", status: "Wstrzymany", month: "2026-08", revenue: 75 },
    { id: "oaf-5", name: "Program demonstracyjny", url: "https://example.com/partner-5", commission: "12%", status: "Aktywny", month: "2026-08", revenue: 190 },
];
export function AffiliatePage() { return <CrudPage config={{ storageKey: "operations:affiliate", title: "Afiliacja", subtitle: "Programy partnerskie, warunki i miesięczne przychody.", singular: "program", icon: Handshake, fields: [{ key: "name", label: "Nazwa", required: true }, { key: "url", label: "Link", type: "url" }, { key: "commission", label: "Prowizja", required: true }, { key: "status", label: "Status", type: "select", options: ["Do sprawdzenia", "Aktywny", "Wstrzymany"] }, { key: "month", label: "Miesiąc", required: true }, { key: "revenue", label: "Przychód", type: "number", step: "0.01" }], columns: [{ key: "name", label: "Program", render: (row) => <strong>{textValue(row.name)}</strong> }, { key: "url", label: "Link", render: (row) => row.url ? <a href={textValue(row.url)} target="_blank" rel="noreferrer">Otwórz <ExternalLink size={12}/></a> : "—" }, { key: "commission", label: "Prowizja" }, { key: "status", label: "Status", render: (row) => tag(row.status) }, { key: "month", label: "Miesiąc" }, { key: "revenue", label: "Przychód", render: (row) => money(row.revenue) }], samples: affiliateSamples, filterKey: "status", filterOptions: ["Do sprawdzenia", "Aktywny", "Wstrzymany"], defaultSort: "month", before: (rows) => <div className="op-finance-summary"><div><span>Przychód łącznie</span><strong>{money(rows.reduce((sum, row) => sum + Number(row.revenue), 0))}</strong></div><div><span>Aktywne programy</span><strong>{rows.filter((row) => row.status === "Aktywny").length}</strong></div></div> }}/>; }
type ContentInboxItem = {
    id: string;
    title: string;
    source: string;
    createdAt: string;
    status: "pomysł";
};
const commentSamples: Row[] = [
    { id: "oyc-1", video: "Automatyzacja w małej firmie", author: "Widz A", content: "Od czego zacząć porządkowanie procesów?", date: "2026-09-27", status: "Do odpowiedzi" }, { id: "oyc-2", video: "Panel do zarządzania", author: "Widz B", content: "Czy taki panel działa na telefonie?", date: "2026-09-26", status: "Pomysł na film" },
    { id: "oyc-3", video: "Integracje sklepu", author: "Widz C", content: "Jak sprawdzić poprawność integracji?", date: "2026-09-24", status: "Odpowiedziane" }, { id: "oyc-4", video: "Pierwszy workflow", author: "Widz D", content: "Poproszę przykład bez kodowania.", date: "2026-09-23", status: "Do odpowiedzi" },
    { id: "oyc-5", video: "Raport tygodniowy", author: "Widz E", content: "Jakie wskaźniki warto śledzić?", date: "2026-09-21", status: "Pomysł na film" },
];
export function YoutubeCommentsPage() {
    const [comments, setComments] = useStoredState<Row[]>("operations:youtube-comments", commentSamples);
    const [inbox, setInbox] = useStoredState<ContentInboxItem[]>("content-studio:inbox", []);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const [editing, setEditing] = useState<Row | null | undefined>();
    const config: CrudConfig = { storageKey: "operations:youtube-comments", title: "Komentarze YT", subtitle: "Kolejka odpowiedzi i pomysłów wyłapanych z dyskusji pod filmami.", singular: "komentarz", icon: MessageCircle, fields: [{ key: "video", label: "Film", required: true }, { key: "author", label: "Autor", required: true }, { key: "content", label: "Treść", type: "textarea", required: true }, { key: "date", label: "Data", type: "date" }, { key: "status", label: "Status", type: "select", options: ["Do odpowiedzi", "Odpowiedziane", "Pomysł na film"] }], columns: [], samples: [] };
    const filtered = comments.filter((row) => (filter === "Wszystkie" || row.status === filter) && `${row.video} ${row.author} ${row.content}`.toLowerCase().includes(query.toLowerCase()));
    const toIdea = (row: Row) => { if (inbox.some((item) => item.source === `youtube-comment:${row.id}`))
        return; setInbox((current) => [...current, { id: newId(), title: textValue(row.content), source: `youtube-comment:${row.id}`, createdAt: isoDate(), status: "pomysł" }]); setComments((current) => current.map((item) => item.id === row.id ? { ...item, status: "Pomysł na film" } : item)); };
    const remove = (row: Row) => { if (window.confirm("Usunąć komentarz?"))
        setComments((current) => current.filter((item) => item.id !== row.id)); };
    return <div className="page workspace-page operations-page"><PageHeader icon={MessageCircle} title="Komentarze YT" subtitle="Kolejka odpowiedzi i pomysłów wyłapanych z dyskusji pod filmami." action={<button className="primary-button" onClick={() => setEditing(null)}><Plus size={15}/>Dodaj komentarz</button>}/><section className="op-card"><div className="op-toolbar"><label className="op-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj komentarza…"/></label><label><span>Status</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option>Wszystkie</option><option>Do odpowiedzi</option><option>Odpowiedziane</option><option>Pomysł na film</option></select></label></div><div className="op-comment-list">{filtered.map((row) => { const saved = inbox.some((item) => item.source === `youtube-comment:${row.id}`); return <article key={row.id}><div><strong>{textValue(row.author)}</strong><span>{textValue(row.video)} · {textValue(row.date)}</span></div><p>{textValue(row.content)}</p><footer>{tag(row.status)}<button className="secondary-button" disabled={saved} onClick={() => toIdea(row)}>{saved ? <Check size={14}/> : <Sparkles size={14}/>}{saved ? "Pomysł zapisany" : "Pomysł na film"}</button><button className="icon-button" onClick={() => setEditing(row)}><Pencil size={14}/></button><button className="icon-button" onClick={() => remove(row)}><Trash2 size={14}/></button></footer></article>; })}</div>{comments.length === 0 && <EmptyState singular="komentarz" onAdd={() => setEditing(null)}/>}</section>{editing !== undefined && <Editor config={config} item={editing} onClose={() => setEditing(undefined)} onSave={(next) => { setComments((current) => editing ? current.map((row) => row.id === editing.id ? next : row) : [next, ...current]); setEditing(undefined); }} onDelete={editing ? () => { remove(editing); setEditing(undefined); } : undefined}/>}</div>;
}
type Tier = "S" | "A" | "B" | "C" | "D";
type TierItem = {
    id: string;
    name: string;
    tier: Tier;
};
type TierList = {
    id: string;
    name: string;
    category: string;
    items: TierItem[];
};
const tierSamples: TierList[] = [
    { id: "otl-1", name: "Narzędzia do organizacji", category: "Narzędzia", items: [{ id: "oti-1", name: "Kalendarz", tier: "S" }, { id: "oti-2", name: "Lista zadań", tier: "A" }, { id: "oti-3", name: "Notatnik", tier: "B" }, { id: "oti-4", name: "Timer", tier: "C" }, { id: "oti-5", name: "Papierowe karteczki", tier: "D" }] },
    { id: "otl-2", name: "Formaty materiałów", category: "Treści", items: [{ id: "oti-6", name: "Poradnik", tier: "S" }, { id: "oti-7", name: "Lista", tier: "A" }, { id: "oti-8", name: "Wywiad", tier: "B" }, { id: "oti-9", name: "Aktualności", tier: "C" }, { id: "oti-10", name: "Zapowiedź", tier: "D" }] },
];
export function TierListsPage() {
    const [lists, setLists] = useStoredState<TierList[]>("operations:tier-lists", tierSamples);
    const [selected, setSelected] = useState(lists[0]?.id ?? "");
    const [query, setQuery] = useState("");
    const [category, setCategory] = useState("Wszystkie");
    const [newList, setNewList] = useState("");
    const [newItem, setNewItem] = useState("");
    const activeSelected = lists.some((entry) => entry.id === selected) ? selected : (lists[0]?.id ?? "");
    const list = lists.find((entry) => entry.id === activeSelected);
    const categories = Array.from(new Set(lists.map((entry) => entry.category)));
    const visibleLists = lists.filter((entry) => (category === "Wszystkie" || entry.category === category) && entry.name.toLowerCase().includes(query.toLowerCase()));
    const update = (fn: (list: TierList) => TierList) => setLists((current) => current.map((entry) => entry.id === activeSelected ? fn(entry) : entry));
    const drop = (event: React.DragEvent, tier: Tier) => { event.preventDefault(); const id = event.dataTransfer.getData("text/plain"); update((current) => ({ ...current, items: current.items.map((item) => item.id === id ? { ...item, tier } : item) })); };
    return <div className="page workspace-page operations-page"><PageHeader icon={BarChart3} title="Tier Lists" subtitle="Wiele rankingów z przeciąganiem elementów między poziomami S–D." action={<form className="op-inline-form" onSubmit={(event) => { event.preventDefault(); if (!newList.trim())
        return; const id = newId(); setLists((current) => [...current, { id, name: newList.trim(), category: "Inne", items: [] }]); setSelected(id); setNewList(""); }}><input value={newList} onChange={(event) => setNewList(event.target.value)} placeholder="Nazwa nowej listy" aria-label="Nazwa nowej listy"/><button className="primary-button"><Plus size={14}/>Nowa lista</button></form>}/><div className="op-tier-layout"><aside className="op-card op-tier-nav"><label className="op-search"><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj listy…"/></label><select value={category} onChange={(event) => setCategory(event.target.value)}><option>Wszystkie</option>{categories.map((item) => <option key={item}>{item}</option>)}</select>{visibleLists.map((entry) => <button key={entry.id} className={entry.id === selected ? "active" : ""} onClick={() => setSelected(entry.id)}><strong>{entry.name}</strong><small>{entry.category} · {entry.items.length}</small></button>)}{lists.length === 0 && <EmptyState singular="listę" onAdd={() => setNewList("Nowa lista")}/>}</aside>{list && <section className="op-card op-tier-board"><header><div><h3>{list.name}</h3><label>Kategoria <input value={list.category} onChange={(event) => update((current) => ({ ...current, category: event.target.value }))}/></label></div><button className="secondary-button danger" onClick={() => { if (window.confirm(`Usunąć listę „${list.name}”?`))
        setLists((current) => current.filter((entry) => entry.id !== list.id)); }}><Trash2 size={14}/>Usuń listę</button></header><form className="op-inline-form" onSubmit={(event) => { event.preventDefault(); if (!newItem.trim())
        return; update((current) => ({ ...current, items: [...current.items, { id: newId(), name: newItem.trim(), tier: "D" }] })); setNewItem(""); }}><input value={newItem} onChange={(event) => setNewItem(event.target.value)} placeholder="Dodaj element do poziomu D"/><button className="secondary-button"><Plus size={14}/>Dodaj</button></form><div className="op-tiers">{(["S", "A", "B", "C", "D"] as Tier[]).map((tier) => <div className={`op-tier tier-${tier.toLowerCase()}`} key={tier} onDragOver={(event) => event.preventDefault()} onDrop={(event) => drop(event, tier)}><strong>{tier}</strong><div>{list.items.filter((item) => item.tier === tier).map((item) => <article draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", item.id)} key={item.id}><span>{item.name}</span><button onClick={() => update((current) => ({ ...current, items: current.items.filter((entry) => entry.id !== item.id) }))} aria-label={`Usuń ${item.name}`}><X size={13}/></button></article>)}</div></div>)}</div></section>}</div></div>;
}
type RssSource = {
    id: string;
    name: string;
    url: string;
    category: string;
};
type RssArticle = {
    id: string;
    sourceId: string;
    title: string;
    url: string;
    date: string;
    category: string;
    read: boolean;
};
const rssSources: RssSource[] = [{ id: "ors-1", name: "E-commerce Weekly", url: "https://example.com/ecommerce.xml", category: "E-commerce" }, { id: "ors-2", name: "Automation Notes", url: "https://example.com/automation.xml", category: "Automatyzacje" }, { id: "ors-3", name: "AI Brief", url: "https://example.com/ai.xml", category: "AI" }, { id: "ors-4", name: "Web Studio", url: "https://example.com/web.xml", category: "Technologia" }, { id: "ors-5", name: "Marketing Digest", url: "https://example.com/marketing.xml", category: "Marketing" }];
const rssArticles: RssArticle[] = [{ id: "ora-1", sourceId: "ors-1", title: "Pięć zmian w wygodnym koszyku", url: "https://example.com/a1", date: "2026-09-29", category: "E-commerce", read: false }, { id: "ora-2", sourceId: "ors-2", title: "Jak bezpiecznie testować workflow", url: "https://example.com/a2", date: "2026-09-28", category: "Automatyzacje", read: false }, { id: "ora-3", sourceId: "ors-3", title: "Praktyczne zastosowania modeli językowych", url: "https://example.com/a3", date: "2026-09-27", category: "AI", read: true }, { id: "ora-4", sourceId: "ors-4", title: "Dostępne formularze na telefonie", url: "https://example.com/a4", date: "2026-09-26", category: "Technologia", read: false }, { id: "ora-5", sourceId: "ors-5", title: "Planowanie kampanii krok po kroku", url: "https://example.com/a5", date: "2026-09-25", category: "Marketing", read: true }];
type KnowledgeEntry = {
    id: string;
    category: string;
    kind: "notatka";
    title: string;
    text?: string;
    status: "Do zrobienia";
    createdAt: string;
};
const rssColors = ["#8b5cf6", "#5ec8d8", "#f2a65a", "#66d39a", "#e889d8", "#f2c94c", "#719bf7", "#f07878"];
const rssColor = (category: string, all: string[]) => rssColors[Math.max(0, all.indexOf(category)) % rssColors.length];
const rssDay = (date: string) => { const days = Math.round((Date.parse(isoDate()) - Date.parse(date)) / 86400000); return days <= 0 ? "dziś" : days === 1 ? "wczoraj" : days < 7 ? `${days} dni temu` : date.split("-").reverse().join("."); };
export function RssPage() {
    const [sources, setSources] = useStoredState<RssSource[]>("operations:rss-sources", rssSources);
    const [articles, setArticles] = useStoredState<RssArticle[]>("operations:rss-articles", rssArticles);
    const [knowledge, setKnowledge] = useStoredState<KnowledgeEntry[]>("wiedza:wpisy", []);
    const [knowledgeCats] = useStoredState<string[]>("categories:wiedza", ["DS", "Firma", "Proces", "Pomysł", "Inne"]);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("Wszystkie");
    const [unread, setUnread] = useState(false);
    const [sourceForm, setSourceForm] = useState<RssSource | null | undefined>();
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const refreshed = useRef(false);
    const refresh = async () => { setRefreshing(true); setError(""); try {
        const result = await api<{
            articles?: RssArticle[];
        }>("rss_refresh", "POST", { sources });
        if (result.articles)
            setArticles((current) => { const known = new Set(current.map((item) => item.id)); return [...result.articles!.filter((item) => !known.has(item.id)), ...current]; });
    }
    catch (reason) {
        setError(reason instanceof Error ? reason.message : "Nie udało się odświeżyć kanałów.");
    }
    finally {
        setRefreshing(false);
    } };
    useEffect(() => {
        if (refreshed.current)
            return;
        refreshed.current = true;
        void refresh();
    }, []);
    const categories = Array.from(new Set(sources.map((source) => source.category)));
    const sourceName = (id: string) => sources.find((source) => source.id === id)?.name ?? "";
    const filtered = articles.filter((article) => (filter === "Wszystkie" || article.category === filter) && (!unread || !article.read) && article.title.toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date));
    const unreadCount = articles.filter((article) => !article.read).length;
    const toggleRead = (id: string, read?: boolean) => setArticles((current) => current.map((entry) => entry.id === id ? { ...entry, read: read ?? !entry.read } : entry));
    const toKnowledge = (article: RssArticle) => setKnowledge((current) => current.some((entry) => entry.id === `rss-${article.id}`) ? current : [{ id: `rss-${article.id}`, category: knowledgeCats[0] ?? "Inne", kind: "notatka", title: article.title, text: `Źródło: ${article.url}`, status: "Do zrobienia", createdAt: new Date().toISOString() }, ...current]);
    const sourceConfig: CrudConfig = { storageKey: "operations:rss-sources", title: "Źródła RSS", subtitle: "", singular: "źródło", icon: Radio, fields: [{ key: "name", label: "Nazwa", required: true }, { key: "url", label: "Adres kanału", type: "url", required: true }, { key: "category", label: "Kategoria", required: true }], columns: [], samples: [] };
    return <div className="page workspace-page operations-page rss-page">
    <PageHeader icon={Radio} title="Kanał RSS" subtitle="Nowe artykuły z ulubionych stron w jednym miejscu — czytasz, odhaczasz, ciekawe zapisujesz w Bazie wiedzy." action={<div className="op-header-buttons"><button className="secondary-button" onClick={() => void refresh()} disabled={refreshing}><RefreshCw size={14} className={refreshing ? "op-spin" : ""}/>{refreshing ? "Odświeżam…" : "Odśwież"}</button><button className="primary-button" onClick={() => setSourceForm(null)}><Plus size={14}/>Dodaj źródło</button></div>}/>
    {error && <div className="op-error">Nie udało się pobrać nowych artykułów: {error}. Dotychczasowe dane nadal są dostępne.</div>}
    <section className="rss-sources">
      <div className="rss-sources-head"><h3>Źródła <b>{sources.length}</b></h3><span>{unreadCount} nieprzeczytanych</span></div>
      <div className="rss-source-row">{sources.map((source) => <article key={source.id} style={{ "--rss": rssColor(source.category, categories) } as React.CSSProperties}>
        <span className="rss-source-logo">{source.name.slice(0, 1).toUpperCase()}</span>
        <div><strong>{source.name}</strong><small>{source.category} · {articles.filter((article) => article.sourceId === source.id && !article.read).length} nowych</small></div>
        <button className="icon-button" onClick={() => setSourceForm(source)} aria-label={`Edytuj ${source.name}`}><Pencil size={13}/></button>
      </article>)}{!sources.length && <p className="tiny-note">Dodaj pierwsze źródło — adres kanału RSS strony albo bloga.</p>}</div>
    </section>
    <div className="rss-toolbar">
      <div className="pill-row">{["Wszystkie", ...categories].map((item) => <button key={item} className={filter === item ? "selected" : ""} onClick={() => setFilter(item)}>{item}</button>)}<button className={unread ? "selected" : ""} onClick={() => setUnread(!unread)}>Tylko nieprzeczytane</button></div>
      <label className="op-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj artykułu…"/></label>
    </div>
    {filtered.length ? <div className="rss-grid">{filtered.map((article) => {
                const saved = knowledge.some((entry) => entry.id === `rss-${article.id}`);
                return <article key={article.id} className={`rss-card ${article.read ? "is-read" : ""}`} style={{ "--rss": rssColor(article.category, categories) } as React.CSSProperties}>
        <header><span className="rss-tag">{article.category}</span><small>{sourceName(article.sourceId)} · {rssDay(article.date)}</small>{!article.read && <i className="rss-new" title="Nieprzeczytany"/>}</header>
        <a href={article.url} target="_blank" rel="noreferrer" onClick={() => toggleRead(article.id, true)}>{article.title}</a>
        <footer>
          <a className="secondary-button compact-button" href={article.url} target="_blank" rel="noreferrer" onClick={() => toggleRead(article.id, true)}><ExternalLink size={13}/>Czytaj</a>
          <button className="secondary-button compact-button" onClick={() => toggleRead(article.id)}><Check size={13}/>{article.read ? "Nieprzeczytany" : "Przeczytany"}</button>
          <button className="secondary-button compact-button" disabled={saved} onClick={() => toKnowledge(article)}>{saved ? <Check size={13}/> : <BookOpen size={13}/>}{saved ? "W Bazie wiedzy" : "Do Bazy wiedzy"}</button>
        </footer>
      </article>;
            })}</div> : <div className="op-empty"><Inbox size={24}/><strong>{unread ? "Wszystko przeczytane" : "Brak artykułów"}</strong></div>}
    {sourceForm !== undefined && <Editor config={sourceConfig} item={sourceForm ? sourceForm as unknown as Row : null} onClose={() => setSourceForm(undefined)} onSave={(row) => { const next = row as unknown as RssSource; setSources((current) => sourceForm ? current.map((source) => source.id === sourceForm.id ? next : source) : [next, ...current]); setSourceForm(undefined); }} onDelete={sourceForm ? () => { if (window.confirm("Usunąć źródło?"))
        setSources((current) => current.filter((source) => source.id !== sourceForm.id)); setSourceForm(undefined); } : undefined}/>}
  </div>;
}
const collectionSamples: Row[] = [{ id: "ocl-1", name: "Album demonstracyjny", category: "Albumy", image: "https://picsum.photos/seed/album/500/300", status: "W kolekcji", description: "Przykładowy element kolekcji." }, { id: "ocl-2", name: "Model architektury", category: "Modele", image: "https://picsum.photos/seed/model/500/300", status: "W kolekcji", description: "Miniatura do ekspozycji." }, { id: "ocl-3", name: "Plakat typograficzny", category: "Grafiki", image: "https://picsum.photos/seed/poster/500/300", status: "Na liście", description: "Projekt w neutralnej kolorystyce." }, { id: "ocl-4", name: "Książka o wzornictwie", category: "Książki", image: "https://picsum.photos/seed/book/500/300", status: "W kolekcji", description: "Materiały referencyjne." }, { id: "ocl-5", name: "Zestaw kart", category: "Inne", image: "https://picsum.photos/seed/cards/500/300", status: "Do sprawdzenia", description: "Element testowy." }];
export function CollectionsPage() { return <CrudPage config={{ storageKey: "operations:collections", title: "Kolekcje", subtitle: "Prywatny katalog przedmiotów ze zdjęciami, opisem i statusem.", singular: "przedmiot", icon: Archive, fields: [{ key: "name", label: "Nazwa", required: true }, { key: "category", label: "Kategoria", required: true }, { key: "image", label: "Adres zdjęcia", type: "url" }, { key: "status", label: "Status", type: "select", options: ["Na liście", "W kolekcji", "Do sprawdzenia"] }, { key: "description", label: "Opis", type: "textarea" }], columns: [{ key: "name", label: "Nazwa" }, { key: "category", label: "Kategoria" }, { key: "status", label: "Status" }], samples: collectionSamples, filterKey: "status", filterOptions: ["Na liście", "W kolekcji", "Do sprawdzenia"], cardView: (row, actions) => <article className="op-collection-card" key={row.id}>{row.image && <img src={textValue(row.image)} alt="" loading="lazy"/>}<div><header>{tag(row.status)}{actions}</header><h3>{textValue(row.name)}</h3><small>{textValue(row.category)}</small><p>{textValue(row.description)}</p></div></article> }}/>; }
const coachingSamples: Row[] = [{ id: "ocs-1", date: "2026-09-02", topic: "Priorytety na miesiąc", notes: "Wybrać jeden cel główny.", tasks: "Ułożyć plan tygodnia", status: "Do zrobienia" }, { id: "ocs-2", date: "2026-09-09", topic: "Organizacja dnia", notes: "Bloki pracy bez powiadomień.", tasks: "Przetestować dwa bloki", status: "Zrobione" }, { id: "ocs-3", date: "2026-09-16", topic: "Komunikacja", notes: "Zamykać spotkania konkretną decyzją.", tasks: "Przygotować szablon notatki", status: "W toku" }, { id: "ocs-4", date: "2026-09-23", topic: "Regeneracja", notes: "Planować przerwy tak jak zadania.", tasks: "Dodać przerwy do planu", status: "Do zrobienia" }, { id: "ocs-5", date: "2026-09-30", topic: "Podsumowanie", notes: "Sprawdzić, co przyniosło największy efekt.", tasks: "Spisać trzy wnioski", status: "Do zrobienia" }];
export function CoachingPage() { return <CrudPage config={{ storageKey: "operations:coaching", title: "Coaching", subtitle: "Sesje, notatki i zadania do wykonania po każdym spotkaniu.", singular: "sesję", icon: Sparkles, fields: [{ key: "date", label: "Data", type: "date" }, { key: "topic", label: "Temat", required: true }, { key: "notes", label: "Notatki", type: "textarea" }, { key: "tasks", label: "Zadania po sesji", type: "textarea" }, { key: "status", label: "Status zadania", type: "select", options: ["Do zrobienia", "W toku", "Zrobione"] }], columns: [{ key: "date", label: "Data" }, { key: "topic", label: "Temat", render: (row) => <strong>{textValue(row.topic)}</strong> }, { key: "notes", label: "Notatki" }, { key: "tasks", label: "Zadanie" }, { key: "status", label: "Status", render: (row) => tag(row.status) }], samples: coachingSamples, filterKey: "status", filterOptions: ["Do zrobienia", "W toku", "Zrobione"], defaultSort: "date" }}/>; }
const trainingSamples: Row[] = [{ id: "otr-1", date: "2026-09-03", day: "A", exercise: "Przysiad z ciężarem własnym", sets: 3, reps: 12, weight: 0, status: "Wykonany" }, { id: "otr-2", date: "2026-09-06", day: "B", exercise: "Wiosłowanie", sets: 3, reps: 10, weight: 20, status: "Wykonany" }, { id: "otr-3", date: "2026-09-10", day: "A", exercise: "Przysiad z ciężarem własnym", sets: 4, reps: 12, weight: 0, status: "Wykonany" }, { id: "otr-4", date: "2026-09-13", day: "B", exercise: "Wiosłowanie", sets: 3, reps: 10, weight: 22.5, status: "Wykonany" }, { id: "otr-5", date: "2026-09-30", day: "A", exercise: "Wyciskanie hantli", sets: 3, reps: 10, weight: 12, status: "Planowany" }, { id: "otr-6", date: "2026-10-03", day: "B", exercise: "Martwy ciąg z hantlami", sets: 3, reps: 8, weight: 24, status: "Planowany" }];
export function TrainingPage() { return <CrudPage config={{ storageKey: "operations:training", title: "Trening", subtitle: "Plan dni treningowych, dziennik wykonania i postęp ciężaru.", singular: "trening", icon: Dumbbell, fields: [{ key: "date", label: "Data", type: "date" }, { key: "day", label: "Dzień planu", type: "select", options: ["A", "B", "C"] }, { key: "exercise", label: "Ćwiczenie", required: true }, { key: "sets", label: "Serie", type: "number" }, { key: "reps", label: "Powtórzenia", type: "number" }, { key: "weight", label: "Ciężar (kg)", type: "number", step: "0.5" }, { key: "status", label: "Status", type: "select", options: ["Planowany", "Wykonany", "Pominięty"] }], columns: [{ key: "date", label: "Data" }, { key: "day", label: "Plan", render: (row) => tag(row.day) }, { key: "exercise", label: "Ćwiczenie", render: (row) => <strong>{textValue(row.exercise)}</strong> }, { key: "sets", label: "Serie" }, { key: "reps", label: "Powtórzenia" }, { key: "weight", label: "Ciężar", render: (row) => `${row.weight} kg` }, { key: "status", label: "Status", render: (row) => tag(row.status) }], samples: trainingSamples, filterKey: "status", filterOptions: ["Planowany", "Wykonany", "Pominięty"], defaultSort: "date", before: (rows) => { const completed = rows.filter((row) => row.status === "Wykonany"); const recent = completed.slice().sort((a, b) => textValue(a.date).localeCompare(textValue(b.date))).slice(-8); const max = Math.max(...recent.map((row) => Number(row.weight)), 1); return <section className="op-training-chart"><header><Activity size={17}/><div><strong>Postęp ciężaru</strong><span>Ostatnie wykonane ćwiczenia</span></div></header><div>{recent.map((row) => <span key={row.id} title={`${row.exercise}: ${row.weight} kg`}><i style={{ height: `${Math.max(8, Number(row.weight) / max * 100)}%` }}/><small>{textValue(row.day)}</small></span>)}</div></section>; } }}/>; }
