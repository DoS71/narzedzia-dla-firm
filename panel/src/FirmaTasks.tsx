import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useContext, useEffect, useMemo, useState, type CSSProperties, type DragEvent, type FormEvent } from "react";
import { Activity, Pencil, ArrowRightLeft, Bot, Bug, CalendarDays, Camera, FileText, Flag, Heart, Lightbulb, Mail, Megaphone, Phone, Rocket, Star, Tag, Target, Users, Wallet, Wrench, Zap, Ghost, Globe, PlaySquare, Sparkles, Boxes, Check, CheckCircle2, Download, Paperclip, Clock3, GripVertical, Hammer, Image as ImageIcon, ImagePlus, LayoutGrid, ListTodo, Package, Pizza, Plus, RefreshCw, Scale, Search, Smartphone, ShoppingCart, Store, Trash2, Truck, Workflow, X, type LucideIcon } from "lucide-react";
import { DataScopeContext, isoDate, loadBlob, newId, saveBlob, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
import { byPriority, PriorityDots, type Priority } from "./Priority";
import { caseLabel, casesKey, type AmazonCase } from "./AmazonCases";
import "./firma-tasks.css";
export const TASKS_KEY = "firma:zadania";
export type TaskArea = "sklepgl" | "sklep24pl" | "sklep24de" | "amazon" | "kaufland" | "ebay" | "automatyzacje";
type TaskStep = {
    id: string;
    text: string;
    done?: boolean;
    images?: TaskFile[];
};
type TaskLog = {
    id: string;
    date: string;
    text: string;
};
type TaskFile = {
    id: string;
    name: string;
    date: string;
    size: number;
    chunks?: number;
};
export type FirmaTask = {
    id: string;
    title: string;
    createdAt: string;
    completedAt?: string;
    due?: string;
    priority?: Priority;
    steps?: TaskStep[];
    log?: TaskLog[];
    order?: number;
    area?: string;
    category?: string;
    area2?: string;
    category2?: string;
    status?: "w-trakcie";
    caseId?: string;
    files?: TaskFile[];
    note?: string;
};
type Sub = {
    id: string;
    label: string;
    icon: LucideIcon;
    color: string;
    children?: Sub[];
};
type AreaInfo = {
    id: string;
    label: string;
    icon: LucideIcon;
    color: string;
    subs: Sub[];
};
const marketSubs: Sub[] = [
    { id: "health", label: "Account Health", icon: Activity, color: "#66d39a" },
    { id: "produkty", label: "Produkty", icon: Package, color: "#ff9900" },
    { id: "logistyka", label: "Logistyka", icon: Truck, color: "#60a5fa" },
    { id: "grafiki", label: "Grafiki", icon: ImageIcon, color: "#f472b6" },
];
const shopSubs = (first: Sub): Sub[] => [first,
    { id: "produkty", label: "Produkty", icon: Package, color: "#ff9900" },
    { id: "seo", label: "SEO", icon: Search, color: "#66d39a" },
    { id: "grafiki", label: "Grafiki", icon: ImageIcon, color: "#f472b6" },
];
const building: Sub = { id: "tworzenie", label: "Tworzenie sklepu", icon: Hammer, color: "#60a5fa" };
export const taskAreas: AreaInfo[] = [
    { id: "sklepgl", label: "Sklep twojsklep.pl", icon: Store, color: "#7c9cff", subs: shopSubs({ id: "migracja", label: "Migracja", icon: ArrowRightLeft, color: "#60a5fa" }) },
    { id: "sklep24pl", label: "Sklep sklep24.pl", icon: ShoppingCart, color: "#95bf47", subs: shopSubs(building) },
    { id: "sklep24de", label: "Sklep sklep24.de", icon: ShoppingCart, color: "#e6c84f", subs: shopSubs(building) },
    { id: "amazon", label: "Amazon", icon: Package, color: "#ff9900", subs: marketSubs },
    { id: "kaufland", label: "Kaufland", icon: Package, color: "#e10915", subs: marketSubs },
    { id: "ebay", label: "eBay", icon: Package, color: "#3665f3", subs: marketSubs },
    { id: "youtube", label: "YouTube Firma", icon: PlaySquare, color: "#ff5c5c", subs: [
            { id: "filmy", label: "Filmy", icon: PlaySquare, color: "#ff5c5c" },
            { id: "shortsy", label: "Shortsy", icon: Smartphone, color: "#f472b6" },
        ] },
    { id: "automatyzacje", label: "Automatyzacje", icon: Workflow, color: "#a78bfa", subs: [
            { id: "agent-bok", label: "Agent BOK", icon: Bot, color: "#5eead4" },
            { id: "agent-stany", label: "Agent Stanów Magazynowych", icon: Boxes, color: "#fbbf24", children: [
                    { id: "agent-stany-sellasist", label: "Sellasist", icon: Boxes, color: "#fbbf24" },
                    { id: "agent-stany-amazon", label: "Amazon", icon: Package, color: "#ff9900" },
                    { id: "agent-stany-allegro", label: "Allegro", icon: ShoppingCart, color: "#ff5a00" },
                    { id: "agent-stany-kaufland", label: "Kaufland", icon: Package, color: "#e10915" },
                    { id: "agent-stany-ebay", label: "eBay", icon: Package, color: "#3665f3" },
                    { id: "agent-stany-inne", label: "Inne marketplace’y", icon: Globe, color: "#5eead4" },
                    { id: "agent-stany-sklepy", label: "Sklepy", icon: Store, color: "#7c9cff" },
                ] },
            { id: "amazon", label: "Automatyzacje Amazon", icon: Workflow, color: "#ff9900", children: [
                    { id: "amazon-prawne", label: "Wysyłka prawnych dokumentów", icon: Scale, color: "#f472b6" },
                    { id: "amazon-statusy", label: "Statusy Sellasist: anulacje i zwroty", icon: RefreshCw, color: "#60a5fa" },
                    { id: "amazon-stany", label: "Stany magazynowe pizzy", icon: Pizza, color: "#fb923c" },
                ] },
        ] },
];
const allSubs = (area?: AreaInfo) => (area?.subs ?? []).flatMap((sub) => [sub, ...(sub.children ?? [])]);
const subIn = (category: string | undefined, sub: string) => category === sub || !!category?.startsWith(`${sub}-`);
const inArea = (task: FirmaTask, area: string) => task.area === area || task.area2 === area;
const categoryIn = (task: FirmaTask, area?: string) => (area && task.area !== area && task.area2 === area ? task.category2 : task.category);
const inSub = (task: FirmaTask, sub: string, area?: string) => subIn(categoryIn(task, area), sub);
export const hubTaskScope: Record<string, {
    area: TaskArea;
    sub?: string;
}> = {
    amazon: { area: "amazon" }, kaufland: { area: "kaufland" }, ebay: { area: "ebay" },
    shoper: { area: "sklepgl" }, kalkulator: { area: "sklepgl" }, sklep24pl: { area: "sklep24pl" }, sklep24de: { area: "sklep24de" },
    agentbok: { area: "automatyzacje", sub: "agent-bok" }, agentstany: { area: "automatyzacje", sub: "agent-stany" }, workflowyamazon: { area: "automatyzacje", sub: "amazon" },
};
export const tasksOf = (tasks: FirmaTask[], area?: TaskArea, sub?: string) => tasks.filter((task) => (!area || inArea(task, area)) && (!sub || inSub(task, sub, area)));
export function useFirmaTasks(area?: TaskArea, sub?: string) {
    const [tasks] = useStoredState<FirmaTask[]>(TASKS_KEY, []);
    return useMemo(() => tasksOf(tasks, area, sub), [tasks, area, sub]);
}
const oldLists: [
    string,
    TaskArea | undefined,
    string | undefined
][] = [
    ["amazon:todo", "amazon", undefined], ["kaufland:todo", "kaufland", undefined], ["ebay:todo", "ebay", undefined],
    ["shoper:todo", "sklepgl", undefined], ["kalkulator:todo", "sklepgl", undefined], ["sklep24pl:todo", "sklep24pl", undefined], ["sklep24de:todo", "sklep24de", undefined],
    ["agentbok:todo", "automatyzacje", "agent-bok"], ["agentstany:todo", "automatyzacje", "agent-stany"], ["workflowyamazon:todo", "automatyzacje", "amazon"],
    ["todo:firma", undefined, undefined],
];
function useMerge(tasks: FirmaTask[], setTasks: (next: (current: FirmaTask[]) => FirmaTask[]) => void, ready: boolean) {
    const lists = [
        useStoredState<FirmaTask[]>(oldLists[0][0], []), useStoredState<FirmaTask[]>(oldLists[1][0], []), useStoredState<FirmaTask[]>(oldLists[2][0], []),
        useStoredState<FirmaTask[]>(oldLists[3][0], []), useStoredState<FirmaTask[]>(oldLists[4][0], []), useStoredState<FirmaTask[]>(oldLists[5][0], []),
        useStoredState<FirmaTask[]>(oldLists[6][0], []), useStoredState<FirmaTask[]>(oldLists[7][0], []), useStoredState<FirmaTask[]>(oldLists[8][0], []),
        useStoredState<FirmaTask[]>(oldLists[9][0], []), useStoredState<FirmaTask[]>(oldLists[10][0], []),
    ];
    const [projectTasks, , projectReady] = useStoredState<{
        id: string;
        projectId: string;
        title: string;
        status: string;
        priority: string;
        deadline?: string;
        note?: string;
        createdAt: string;
        doneAt?: string;
    }[]>("firma:projekty:zadania", []);
    const allReady = ready && projectReady && lists.every(([, , listReady]) => listReady);
    const batches = useMemo<ImportBatch<FirmaTask>[]>(() => {
        if (!allReady)
            return [];
        const seen = new Set<string>();
        const entries = lists.flatMap(([items], index) => {
            const [key, area, sub] = oldLists[index];
            return items.map((item) => {
                const id = seen.has(item.id) ? `${key.replace(/[^a-z0-9]/g, "-")}-${item.id}` : item.id;
                seen.add(id);
                return { ...item, id, area, category: sub ?? (area && ["amazon", "kaufland", "ebay"].includes(area) ? item.category : undefined) };
            });
        });
        const prio: Record<string, Priority> = { "Wysoki": "wysoki", "Średni": "sredni", "Niski": "niski" };
        const storefront = projectTasks.filter((task) => task.projectId === "storefront").map((task): FirmaTask => ({
            id: `sf-${task.id}`, title: task.title, createdAt: task.createdAt, area: "sklepgl", due: task.deadline, priority: prio[task.priority],
            completedAt: task.status === "Gotowe" ? `${task.doneAt ?? task.createdAt.slice(0, 10)}T12:00:00` : undefined,
            status: task.status === "W toku" || task.status === "Do sprawdzenia" ? "w-trakcie" : undefined,
            log: task.note ? [{ id: `sf-${task.id}-notatka`, date: (task.doneAt ?? task.createdAt).slice(0, 10), text: task.note }] : undefined,
        }));
        return [{ id: "scalenie-zadan-2026-11-22", entries }, { id: "scalenie-storefront-2026-11-22", entries: storefront }];
    }, [allReady]);
    useImports(TASKS_KEY, batches, tasks, setTasks, allReady);
}
const plDate = (date?: string) => (date ? date.split("-").reverse().join(".") : "—");
type Column = "todo" | "doing" | "done";
const columnOf = (task: FirmaTask): Column => (task.completedAt ? "done" : task.status === "w-trakcie" ? "doing" : "todo");
function SubIcons({ subs, value, onPick }: {
    subs: Sub[];
    value: string;
    onPick: (id: string) => void;
}) {
    return <span className="todo-icon-filter kt-icons">{subs.map((sub) => { const Icon = sub.icon; return <button key={sub.id} type="button" title={sub.label} className={`todo-cat-icon ${value === sub.id ? "is-on" : ""}`} style={{ "--cat": sub.color } as CSSProperties} onClick={() => onPick(value === sub.id ? "" : sub.id)}><Icon size={14}/></button>; })}</span>;
}
function Chips({ items, value, onPick, all }: {
    items: {
        id: string;
        label: string;
        icon: LucideIcon;
        color: string;
    }[];
    value: string;
    onPick: (id: string) => void;
    all?: string;
}) {
    return <div className="kt-chips">{all && <button type="button" className={!value ? "is-on" : ""} onClick={() => onPick("")}><LayoutGrid size={13}/>{all}</button>}
    {items.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" className={value === item.id ? "is-on" : ""} style={{ "--cat": item.color } as CSSProperties} onClick={() => onPick(value === item.id ? "" : item.id)}><Icon size={13}/>{item.label}</button>; })}</div>;
}
type TaskSpace = {
    key: string;
    areas: AreaInfo[];
    useSeed: (tasks: FirmaTask[], setTasks: (next: (current: FirmaTask[]) => FirmaTask[]) => void, ready: boolean) => void;
    cases?: boolean;
};
const firmaSpace: TaskSpace = { key: TASKS_KEY, areas: taskAreas, useSeed: useMerge, cases: true };
type CustomCategory = {
    id: string;
    area: string;
    label: string;
    icon: string;
    color: string;
    base?: boolean;
};
const categoryIcons: Record<string, LucideIcon> = { tag: Tag, star: Star, flag: Flag, heart: Heart, zap: Zap, rocket: Rocket, truck: Truck, package: Package, image: ImageIcon, search: Search, megaphone: Megaphone, mail: Mail,
    phone: Phone, wrench: Wrench, bug: Bug, lightbulb: Lightbulb, target: Target, users: Users, file: FileText, cart: ShoppingCart, camera: Camera, globe: Globe, calendar: CalendarDays, money: Wallet,
    activity: Activity, arrows: ArrowRightLeft, hammer: Hammer, bot: Bot, boxes: Boxes, workflow: Workflow, scale: Scale, refresh: RefreshCw, pizza: Pizza, smartphone: Smartphone, play: PlaySquare, store: Store };
const iconKeyOf = (icon: LucideIcon) => Object.entries(categoryIcons).find(([, value]) => value === icon)?.[0] ?? "tag";
const categoryColors = ["#f87171", "#fb923c", "#fbbf24", "#a3e635", "#34d399", "#22d3ee", "#60a5fa", "#818cf8", "#a78bfa", "#f472b6", "#94a3b8", "#66d39a", "#ff9900", "#5eead4"];
const customSub = (item: CustomCategory): Sub => ({ id: item.id, label: item.label, icon: categoryIcons[item.icon] ?? Tag, color: item.color });
const withOverrides = (subs: Sub[], custom: CustomCategory[]): Sub[] => subs.map((sub) => {
    const own = custom.find((item) => item.base && item.id === sub.id);
    return { ...sub, ...(own ? { label: own.label, icon: categoryIcons[own.icon] ?? sub.icon, color: own.color } : {}), children: sub.children ? withOverrides(sub.children, custom) : undefined };
});
type CategoryDraft = Omit<CustomCategory, "id" | "area">;
function CategoryModal({ area, subs, custom, onAdd, onSave, onRemove, onReset, onClose }: {
    area?: AreaInfo;
    subs: Sub[];
    custom: CustomCategory[];
    onAdd: (item: CategoryDraft) => void;
    onSave: (id: string, item: CategoryDraft) => void;
    onRemove: (id: string) => void;
    onReset: (id: string) => void;
    onClose: () => void;
}) {
    const [editing, setEditing] = useState<{
        id: string;
        base: boolean;
    } | null>(null);
    const [label, setLabel] = useState("");
    const [icon, setIcon] = useState("tag");
    const [color, setColor] = useState(categoryColors[6]);
    const Preview = categoryIcons[icon] ?? Tag;
    const pick = (sub: Sub) => { const own = custom.find((item) => item.id === sub.id); setEditing({ id: sub.id, base: !own || !!own.base }); setLabel(sub.label); setIcon(iconKeyOf(sub.icon)); setColor(sub.color); };
    const clear = () => { setEditing(null); setLabel(""); setIcon("tag"); setColor(categoryColors[6]); };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        const name = label.trim();
        if (!name)
            return;
        if (editing)
            onSave(editing.id, { label: name, icon, color, base: editing.base || undefined });
        else
            onAdd({ label: name, icon, color });
        clear();
    };
    const overridden = editing?.base && custom.some((item) => item.base && item.id === editing.id);
    return createPortal(<div className="modal-layer" onMouseDown={onClose}><form className="form-modal kt-cat-modal" onSubmit={submit} onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>Kategorie — {area?.label}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    <div className="kt-cat-list"><span>Kliknij kategorię, żeby ją zmienić</span>{subs.map((sub) => { const Icon = sub.icon; return <button key={sub.id} type="button" className={`kt-tag kt-cat-chip ${editing?.id === sub.id ? "is-on" : ""}`} style={{ "--cat": sub.color } as CSSProperties} onClick={() => pick(sub)}><Icon size={11}/>{sub.label}<Pencil size={10}/></button>; })}</div>
    <h4 className="kt-cat-mode">{editing ? "Zmieniasz kategorię" : "Nowa kategoria"}</h4>
    <label>Nazwa<input autoFocus value={label} onChange={(event) => setLabel(event.target.value)} placeholder="np. Reklamy"/></label>
    <div className="kt-cat-pick"><span>Ikonka</span><div>{Object.entries(categoryIcons).map(([id, Icon]) => <button key={id} type="button" className={icon === id ? "is-on" : ""} style={{ "--cat": color } as CSSProperties} onClick={() => setIcon(id)} aria-label={id}><Icon size={15}/></button>)}</div></div>
    <div className="kt-cat-pick"><span>Kolor</span><div>{categoryColors.map((one) => <button key={one} type="button" className={`kt-swatch ${color === one ? "is-on" : ""}`} style={{ background: one }} onClick={() => setColor(one)} aria-label={one}/>)}</div></div>
    <div className="kt-cat-preview"><span>Podgląd</span><em className="kt-tag" style={{ "--cat": color } as CSSProperties}><Preview size={11}/>{label.trim() || "Nowa kategoria"}</em></div>
    <div className="form-actions">
      {editing && !editing.base && <button type="button" className="secondary-button danger" onClick={() => { onRemove(editing.id); clear(); }}><Trash2 size={14}/>Usuń</button>}
      {overridden && <button type="button" className="secondary-button" onClick={() => { onReset(editing.id); clear(); }}>Przywróć domyślną</button>}
      {editing ? <button type="button" className="secondary-button" onClick={clear}>Anuluj zmianę</button> : <button type="button" className="secondary-button" onClick={onClose}>Zamknij</button>}
      <button type="submit" className="primary-button">{editing ? <><Check size={14}/>Zapisz zmiany</> : <><Plus size={14}/>Dodaj kategorię</>}</button></div>
  </form></div>, document.body);
}
export function TaskBoard({ area: fixedArea, sub: fixedSub, space: baseSpace = firmaSpace }: {
    area?: string;
    sub?: string;
    space?: TaskSpace;
}) {
    const [tasks, setTasks, ready] = useStoredState<FirmaTask[]>(baseSpace.key, []);
    baseSpace.useSeed(tasks, setTasks, ready);
    const [custom, setCustom] = useStoredState<CustomCategory[]>(`${baseSpace.key}:kategorie`, []);
    const space = useMemo<TaskSpace>(() => ({ ...baseSpace, areas: baseSpace.areas.map((one) => ({ ...one, subs: [...withOverrides(one.subs, custom.filter((item) => item.area === one.id)), ...custom.filter((item) => item.area === one.id && !item.base).map(customSub)] })) }), [baseSpace, custom]);
    const [categoryFor, setCategoryFor] = useState<string | null>(null);
    const areaOf = (id?: string) => space.areas.find((one) => one.id === id);
    const subOf = (task: FirmaTask, view?: string) => { const own = view && task.area !== view && task.area2 === view ? view : task.area; return allSubs(areaOf(own)).find((one) => one.id === categoryIn(task, own)); };
    const [areaPick, setAreaPick] = useState<string>("");
    const [subPick, setSubPick] = useState("");
    const [subPick2, setSubPick2] = useState("");
    const area = fixedArea ?? (areaPick === "brak" ? "" : areaPick);
    const areaInfo = areaOf(area);
    const baseSubs = fixedSub ? allSubs(areaInfo).find((sub) => sub.id === fixedSub)?.children ?? [] : areaInfo?.subs ?? [];
    const pickedSub = baseSubs.find((sub) => sub.id === subPick);
    const deeper = pickedSub?.children ?? [];
    const sub = subPick2 || subPick || fixedSub || "";
    const [find, setFind] = useState("");
    const [prio, setPrio] = useState<"" | Priority>("");
    const [when, setWhen] = useState<"" | "po-terminie" | "z-terminem" | "bez-terminu" | "z-krokami">("");
    const [draft, setDraft] = useState("");
    const [due, setDue] = useState("");
    const [priority, setPriority] = useState<Priority | undefined>();
    const [newSub, setNewSub] = useState("");
    const [openId, setOpenId] = useState<string | null>(null);
    const today = isoDate();
    const passes = (task: FirmaTask) => (fixedArea || areaPick !== "brak" ? (!area || inArea(task, area)) : !task.area) && (!sub || inSub(task, sub, area))
        && (!find || `${task.title} ${(task.steps ?? []).map((step) => step.text).join(" ")}`.toLowerCase().includes(find.toLowerCase()))
        && (!prio || task.priority === prio)
        && (!when || (when === "po-terminie" ? !!task.due && task.due < today && !task.completedAt : when === "z-terminem" ? !!task.due : when === "bez-terminu" ? !task.due : !!task.steps?.length));
    const natural = (a: FirmaTask, b: FirmaTask) => (a.order ?? Infinity) - (b.order ?? Infinity) || byPriority(a, b) || (a.due ?? "9999").localeCompare(b.due ?? "9999");
    const shown = tasks.filter(passes);
    const cols: Record<Column, FirmaTask[]> = {
        todo: shown.filter((task) => columnOf(task) === "todo").sort(natural),
        doing: shown.filter((task) => columnOf(task) === "doing").sort(natural),
        done: shown.filter((task) => columnOf(task) === "done").sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")),
    };
    const patch = (id: string, change: (task: FirmaTask) => Partial<FirmaTask>) => setTasks((current) => current.map((item) => (item.id === id ? { ...item, ...change(item) } : item)));
    const placeInGroup = (current: FirmaTask[], task: FirmaTask, atTop = false): FirmaTask[] => {
        const column = columnOf(task);
        if (column === "done")
            return current.map((item) => (item.id === task.id ? task : item));
        const rest = current.filter((item) => item.id !== task.id && columnOf(item) === column).sort(natural);
        const at = atTop ? 0 : rest.reduce((last, item, index) => (byPriority(item, task) <= 0 ? index + 1 : last), 0);
        const ordered = [...rest.slice(0, at), task, ...rest.slice(at)];
        const orderOf = new Map(ordered.map((item, index) => [item.id, (index + 1) * 10]));
        const exists = current.some((item) => item.id === task.id);
        return [...current.map((item) => (item.id === task.id ? { ...task, order: orderOf.get(task.id) } : orderOf.has(item.id) ? { ...item, order: orderOf.get(item.id) } : item)), ...(exists ? [] : [{ ...task, order: orderOf.get(task.id) }])];
    };
    const setPriority2 = (id: string, next: Priority | undefined) => setTasks((current) => { const task = current.find((item) => item.id === id); return task ? placeInGroup(current, { ...task, priority: next }) : current; });
    const moveTo = (id: string, column: Column) => patch(id, (task) => column === "done" ? { completedAt: task.completedAt ?? new Date().toISOString(), status: undefined }
        : column === "doing" ? { completedAt: undefined, status: "w-trakcie" } : { completedAt: undefined, status: undefined });
    const addArea = area || undefined;
    const addSubs = fixedSub ? baseSubs : allSubs(areaInfo).filter((one) => !one.children);
    const add = (event: FormEvent) => {
        event.preventDefault();
        const title = draft.trim();
        if (!title)
            return;
        const category = newSub || sub || undefined;
        const id = newId();
        setTasks((current) => placeInGroup(current, { id, title, createdAt: new Date().toISOString(), due: due || undefined, priority, area: addArea, category }, true));
        setOpenId(id);
        setDraft("");
        setDue("");
        setPriority(undefined);
        setNewSub("");
    };
    const [dragId, setDragId] = useState<string | null>(null);
    const [dropAt, setDropAt] = useState<{
        id: string;
        after: boolean;
    } | null>(null);
    const [overCol, setOverCol] = useState<Column | null>(null);
    const reorder = (id: string, targetId: string, after: boolean) => {
        const target = tasks.find((task) => task.id === targetId);
        if (!target || id === targetId)
            return;
        const column = columnOf(target);
        const list = tasks.filter((task) => columnOf(task) === column && task.id !== id).sort(natural);
        const at = list.findIndex((task) => task.id === targetId) + (after ? 1 : 0);
        const moved = tasks.find((task) => task.id === id);
        if (!moved)
            return;
        const ordered = [...list.slice(0, at), moved, ...list.slice(at)].map((task) => task.id);
        setTasks((current) => current.map((task) => {
            const index = ordered.indexOf(task.id);
            if (index < 0)
                return task;
            const next = { ...task, order: (index + 1) * 10 };
            return task.id === id ? { ...next, completedAt: column === "done" ? task.completedAt ?? new Date().toISOString() : undefined, status: column === "doing" ? "w-trakcie" : undefined } : next;
        }));
    };
    const rowDrag = (task: FirmaTask) => ({ draggable: true,
        onDragStart: (event: DragEvent) => { event.dataTransfer.effectAllowed = "move"; setDragId(task.id); },
        onDragEnd: () => { setDragId(null); setDropAt(null); setOverCol(null); },
        onDragOver: (event: DragEvent) => { if (!dragId || dragId === task.id)
            return; event.preventDefault(); event.stopPropagation(); const box = (event.currentTarget as HTMLElement).getBoundingClientRect(); setDropAt({ id: task.id, after: event.clientY > box.top + box.height / 2 }); },
        onDrop: (event: DragEvent) => { event.preventDefault(); event.stopPropagation(); if (dragId && dropAt)
            reorder(dragId, dropAt.id, dropAt.after); setDragId(null); setDropAt(null); setOverCol(null); } });
    useEffect(() => {
        if (!dragId)
            return;
        const listUnder = (x: number, y: number) => document.elementsFromPoint(x, y).find((el) => el instanceof HTMLElement && el.classList.contains("amazon-todo-list")) as HTMLElement | undefined;
        const wheel = (event: WheelEvent) => { const box = listUnder(event.clientX, event.clientY); if (box) {
            box.scrollTop += event.deltaY;
            event.preventDefault();
        }
        else
            window.scrollBy(0, event.deltaY); };
        const over = (event: globalThis.DragEvent) => {
            const box = listUnder(event.clientX, event.clientY);
            if (!box)
                return;
            const rect = box.getBoundingClientRect();
            if (event.clientY < rect.top + 60)
                box.scrollTop -= 14;
            else if (event.clientY > rect.bottom - 60)
                box.scrollTop += 14;
        };
        window.addEventListener("wheel", wheel, { passive: false });
        window.addEventListener("dragover", over);
        return () => { window.removeEventListener("wheel", wheel); window.removeEventListener("dragover", over); };
    }, [dragId]);
    const colDrop = (column: Column) => ({
        onDragOver: (event: DragEvent) => { if (!dragId)
            return; event.preventDefault(); setOverCol(column); },
        onDragLeave: () => setOverCol(null),
        onDrop: (event: DragEvent) => { event.preventDefault(); if (dragId)
            moveTo(dragId, column); setDragId(null); setDropAt(null); setOverCol(null); }
    });
    const opened = tasks.find((task) => task.id === openId);
    const clear = () => { setFind(""); setPrio(""); setWhen(""); if (!fixedArea)
        setAreaPick(""); setSubPick(""); setSubPick2(""); };
    const filtered = find || prio || when || (!fixedArea && areaPick) || subPick;
    const columns: {
        id: Column;
        label: string;
        icon: LucideIcon;
        empty: string;
    }[] = [
        { id: "todo", label: "Do zrobienia", icon: ListTodo, empty: "Pusto — dodaj zadanie wyżej." },
        { id: "doing", label: "W trakcie", icon: Clock3, empty: "Przeciągnij tu zadanie, nad którym pracujesz." },
        { id: "done", label: "Zrobione", icon: CheckCircle2, empty: "Tu trafią odhaczone zadania." },
    ];
    const row = (task: FirmaTask, index: number, column: Column) => {
        const tag = subOf(task, area);
        const TagIcon = tag?.icon;
        const where = !fixedArea ? areaOf(task.area) : undefined;
        const doneSteps = (task.steps ?? []).filter((step) => step.done).length;
        return <li key={task.id} {...rowDrag(task)} className={`${task.priority ? `prio-${task.priority}` : ""} ${dragId === task.id ? "is-dragging" : ""} ${dropAt?.id === task.id ? (dropAt.after ? "drop-after" : "drop-before") : ""}`}>
      {column !== "done" && <GripVertical size={14} className="todo-grip"/>}
      {column !== "done" && <span className="todo-nr">{index + 1}.</span>}
      <button className={`todo-check ${column === "done" ? "done" : ""}`} onClick={() => moveTo(task.id, column === "done" ? "todo" : "done")} aria-label={column === "done" ? `Cofnij: ${task.title}` : `Zrobione: ${task.title}`}>{column === "done" && <Check size={12}/>}</button>
      <button type="button" className="todo-open" onClick={() => setOpenId(task.id)}>{task.title}
        <span className="kt-tags">{where && <em className="kt-tag" style={{ "--cat": where.color } as CSSProperties}>{where.label.replace("Sklep ", "")}</em>}
          {tag && TagIcon && <em className="kt-tag" style={{ "--cat": tag.color } as CSSProperties}><TagIcon size={11}/>{tag.label}</em>}
          {task.caseId && <em className="todo-steps-chip is-case">case</em>}{task.steps?.length ? <em className="todo-steps-chip">{doneSteps}/{task.steps.length}</em> : null}{task.log?.length ? <em className="todo-steps-chip is-log">{task.log.length} wpis.</em> : null}{task.note?.trim() ? <em className="todo-steps-chip" title={task.note}>notatka</em> : null}</span></button>
      <span className="kt-meta">
        {column !== "done" && <PriorityDots value={task.priority} onChange={(next) => setPriority2(task.id, next)}/>}
        {task.due && column !== "done" && <small className={task.due < today ? "is-late" : ""}>{plDate(task.due)}</small>}
        {column === "done" && <small>{plDate(task.completedAt?.slice(0, 10))}</small>}
        <button className="icon-button" onClick={() => window.confirm(`Usunąć zadanie „${task.title}”?`) && setTasks((current) => current.filter((item) => item.id !== task.id))} aria-label={`Usuń ${task.title}`}><Trash2 size={13}/></button>
      </span>
    </li>;
    };
    return <div className="amazon-todo kt">
    {opened && <TaskDetail task={opened} fixedArea={fixedArea} space={space} onPriority={(next) => setPriority2(opened.id, next)} patch={(change) => patch(opened.id, change)} onMove={(column) => moveTo(opened.id, column)} onClose={() => setOpenId(null)}/>}
    <section className="workspace-card kt-top">
      <form className="kt-add" onSubmit={add}>
        <input className="kt-title" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={`Nowe zadanie${areaInfo ? ` — ${areaInfo.label}` : ""}…`}/>
        <input className="kt-field" type="date" value={due} onChange={(event) => setDue(event.target.value)} aria-label="Termin"/>
        <span className="kt-field prio-add">Priorytet<PriorityDots value={priority} onChange={setPriority}/></span>
        {addSubs.length > 0 && <SubIcons subs={addSubs} value={newSub || sub} onPick={setNewSub}/>}
        <button className="primary-button kt-field" type="submit"><Plus size={15}/>Dodaj</button>
      </form>
      {!fixedArea && <Chips all="Wszystkie" items={[...space.areas, { id: "brak", label: "Bez dziedziny", icon: ListTodo, color: "#8b93a7" }]} value={areaPick} onPick={(id) => { setAreaPick(id); setSubPick(""); setSubPick2(""); }}/>}
      {(baseSubs.length > 0 || (areaInfo && !fixedSub)) && <div className="kt-chip-row"><Chips all={fixedSub ? "Wszystkie" : `Cały ${areaInfo?.label ?? ""}`.replace("Cały Automatyzacje", "Wszystkie automatyzacje")} items={baseSubs} value={subPick} onPick={(id) => { setSubPick(id); setSubPick2(""); }}/>
        {areaInfo && !fixedSub && <button type="button" className="kt-add-cat" onClick={() => setCategoryFor(areaInfo.id)}><Pencil size={12}/>Kategorie</button>}</div>}
      {categoryFor && <CategoryModal area={space.areas.find((one) => one.id === categoryFor)} subs={space.areas.find((one) => one.id === categoryFor)?.subs ?? []} custom={custom.filter((item) => item.area === categoryFor)} onAdd={(item) => setCustom((list) => [...list, { ...item, area: categoryFor, id: `wlasna-${newId().slice(0, 8)}` }])} onSave={(id, item) => setCustom((list) => (list.some((one) => one.id === id && one.area === categoryFor) ? list.map((one) => (one.id === id && one.area === categoryFor ? { ...one, ...item } : one)) : [...list, { ...item, id, area: categoryFor, base: true }]))} onReset={(id) => setCustom((list) => list.filter((one) => !(one.id === id && one.area === categoryFor && one.base)))} onRemove={(id) => { if (window.confirm("Usunąć tę kategorię? Zadania z nią zostaną, tylko bez kategorii.")) {
            setCustom((list) => list.filter((item) => item.id !== id));
            setTasks((list) => list.map((task) => (task.category === id ? { ...task, category: undefined } : task)));
        } }} onClose={() => setCategoryFor(null)}/>}
      {deeper.length > 0 && <Chips all={`Całe: ${pickedSub?.label}`} items={deeper} value={subPick2} onPick={setSubPick2}/>}
      <div className="kt-filters">
        <label className="kt-field kt-search"><Search size={13}/><input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Szukaj zadania…"/></label>
        <span className="kt-field todo-icon-filter" aria-label="Priorytet">{(["wysoki", "sredni", "niski"] as const).map((level) => <button key={level} type="button" title={`Priorytet: ${level === "sredni" ? "średni" : level}`} className={`prio-dot prio-${level} ${prio === level ? "is-on" : ""}`} onClick={() => setPrio(prio === level ? "" : level)}/>)}</span>
        <select className="kt-field" aria-label="Termin" value={when} onChange={(event) => setWhen(event.target.value as typeof when)}><option value="">Każdy termin</option><option value="po-terminie">Po terminie</option><option value="z-terminem">Z terminem</option><option value="bez-terminu">Bez terminu</option><option value="z-krokami">Z krokami</option></select>
        {filtered && <button className="mini-link" onClick={clear}>wyczyść</button>}
      </div>
    </section>
    <div className="kt-cols">{columns.map((column) => {
            const Icon = column.icon;
            const list = cols[column.id];
            return <section key={column.id} className={`workspace-card amazon-section kt-col kt-${column.id} ${overCol === column.id ? "is-over" : ""}`} {...colDrop(column.id)}>
        <div className="workspace-toolbar"><h3><Icon size={15}/>{column.label} <b className="amazon-count">{list.length}</b></h3></div>
        <ul className={`amazon-todo-list ${column.id === "done" ? "is-done" : ""}`}>{list.map((task, index) => row(task, index, column.id))}</ul>
        {!list.length && <p className="amazon-empty">{column.empty}</p>}
      </section>;
        })}</div>
  </div>;
}
function TaskDetail({ task, fixedArea, space, onPriority, patch, onMove, onClose }: {
    task: FirmaTask;
    fixedArea?: string;
    space: TaskSpace;
    onPriority: (next: Priority | undefined) => void;
    patch: (change: (task: FirmaTask) => Partial<FirmaTask>) => void;
    onMove: (column: Column) => void;
    onClose: () => void;
}) {
    const [entry, setEntry] = useState("");
    const [entryDate, setEntryDate] = useState(isoDate());
    const caseMarket = task.area && ["amazon", "kaufland", "ebay"].includes(task.area) ? task.area : "amazon";
    const [allCases] = useStoredState<AmazonCase[]>(casesKey(caseMarket), []);
    const cases = space.cases ? allCases : [];
    const log = [...(task.log ?? [])].sort((a, b) => b.date.localeCompare(a.date));
    const area = space.areas.find((one) => one.id === task.area);
    const area2 = space.areas.find((one) => one.id === task.area2);
    const column = columnOf(task);
    const addLog = (event: FormEvent) => { event.preventDefault(); const text = entry.trim(); if (!text)
        return; patch((item) => ({ log: [...(item.log ?? []), { id: newId(), date: entryDate || isoDate(), text }] })); setEntry(""); };
    return createPortal(<div className="modal-layer" onMouseDown={onClose}><div className="form-modal wide-modal todo-detail" onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><input className="todo-detail-title" value={task.title} onChange={(event) => patch(() => ({ title: event.target.value }))} aria-label="Tytuł zadania"/><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    <div className="todo-detail-meta"><PriorityDots value={task.priority} onChange={onPriority}/><label>Termin<input type="date" value={task.due ?? ""} onChange={(event) => patch(() => ({ due: event.target.value || undefined }))}/></label>
      <span className="kt-status">{([["todo", "Do zrobienia"], ["doing", "W trakcie"], ["done", "Zrobione"]] as const).map(([id, label]) => <button key={id} type="button" className={column === id ? "is-on" : ""} onClick={() => onMove(id)}>{label}</button>)}</span></div>
    {!fixedArea && <div className="todo-cat-pick"><span>Dziedzina</span>{space.areas.map((one) => { const Icon = one.icon; return <button key={one.id} type="button" className={task.area === one.id ? "is-on" : ""} style={{ "--cat": one.color } as CSSProperties} onClick={() => patch(() => ({ area: task.area === one.id ? undefined : one.id, category: undefined }))}><Icon size={13}/>{one.label}</button>; })}</div>}
    {area && <div className="todo-cat-pick"><span>Kategoria</span>{allSubs(area).map((sub) => { const Icon = sub.icon; return <button key={sub.id} type="button" className={task.category === sub.id ? "is-on" : ""} style={{ "--cat": sub.color } as CSSProperties} onClick={() => patch(() => ({ category: task.category === sub.id ? undefined : sub.id }))}><Icon size={13}/>{sub.label}</button>; })}</div>}
    {task.area && <div className="todo-cat-pick"><span>Druga dziedzina</span>{space.areas.filter((one) => one.id !== task.area).map((one) => { const Icon = one.icon; return <button key={one.id} type="button" className={task.area2 === one.id ? "is-on" : ""} style={{ "--cat": one.color } as CSSProperties} onClick={() => patch(() => ({ area2: task.area2 === one.id ? undefined : one.id, category2: undefined }))}><Icon size={13}/>{one.label}</button>; })}</div>}
    {area2 && <div className="todo-cat-pick"><span>Kategoria (druga)</span>{allSubs(area2).map((sub) => { const Icon = sub.icon; return <button key={sub.id} type="button" className={task.category2 === sub.id ? "is-on" : ""} style={{ "--cat": sub.color } as CSSProperties} onClick={() => patch(() => ({ category2: task.category2 === sub.id ? undefined : sub.id }))}><Icon size={13}/>{sub.label}</button>; })}</div>}
    {cases.length > 0 && <label className="todo-case-pick">Powiązany case<select value={task.caseId ?? ""} onChange={(event) => patch(() => ({ caseId: event.target.value || undefined }))}><option value="">— brak —</option>{cases.map((item) => <option key={item.id} value={item.id}>{caseLabel(item)}</option>)}</select></label>}
    
    <section className="todo-detail-box"><h4>Notatki</h4><textarea className="kt-note" rows={4} value={task.note ?? ""} placeholder="Np. które strony bloga, linki, ustalenia…" onChange={(event) => patch(() => ({ note: event.target.value || undefined }))}/></section>
    <TaskSteps task={task} patch={patch}/>
    <TaskFiles task={task} patch={patch}/>
    <section className="todo-detail-box"><h4>Co zrobiłem {log.length > 0 && <small>{log.length}</small>}</h4>
      <form className="todo-detail-add" onSubmit={addLog}><input type="date" value={entryDate} onChange={(event) => setEntryDate(event.target.value)} aria-label="Data"/><input value={entry} onChange={(event) => setEntry(event.target.value)} placeholder="Np. napisałem do DHL, czekam na odpowiedź"/><button className="secondary-button compact-button" type="submit"><Plus size={13}/>Dodaj</button></form>
      <ul className="todo-detail-log">{log.map((item) => <li key={item.id}><small>{plDate(item.date)}</small><span>{item.text}</span><button type="button" className="icon-button" onClick={() => patch((current) => ({ log: (current.log ?? []).filter((one) => one.id !== item.id) }))} aria-label="Usuń wpis"><Trash2 size={13}/></button></li>)}</ul>
      {!log.length && <p className="tiny-note">Tu zapisujesz, co już zrobiłeś w tym zadaniu — z datą.</p>}</section>
  </div></div>, document.body);
}
export function FirmaTasksPage() {
    return <div className="page workspace-page kt-page">
    <header className="workspace-header"><span className="workspace-icon"><ListTodo size={22}/></span>
      <div><h2>To Do Firma</h2><p>Wszystkie zadania Firma w jednym miejscu: sklepy, marketplace’y i automatyzacje. „To do” w każdej zakładce to widok tej samej listy.</p></div></header>
    <TaskBoard />
  </div>;
}
export const PRIVATE_TASKS_KEY = "prywatne:zadania";
export const privateAreas: AreaInfo[] = [
    { id: "notjustus", label: "YouTube Not Just Us", icon: Ghost, color: "#a78bfa", subs: [] },
    { id: "ds", label: "DS Company", icon: Sparkles, color: "#7c9cff", subs: [] },
    { id: "yt-dawid", label: "YouTube Dawid Szolc Business", icon: PlaySquare, color: "#ff5c5c", subs: [] },
    { id: "strona", label: "Strona dawidszolc.pl", icon: Globe, color: "#5cc8ff", subs: [] },
];
function usePrivateSeed(tasks: FirmaTask[], setTasks: (next: (current: FirmaTask[]) => FirmaTask[]) => void, ready: boolean) {
    const [oldDs, , oldReady] = useStoredState<FirmaTask[]>("todo:ds", []);
    const allReady = ready && oldReady;
    const batches = useMemo<ImportBatch<FirmaTask>[]>(() => (allReady ? [{ id: "scalenie-todo-ds-2026-11-22", entries: oldDs.map((item) => ({ ...item, area: "ds", category: undefined })) }] : []), [allReady]);
    useImports(PRIVATE_TASKS_KEY, batches, tasks, setTasks, allReady);
}
export const privateSpace: TaskSpace = { key: PRIVATE_TASKS_KEY, areas: privateAreas, useSeed: usePrivateSeed };
export function PrivateTaskBoard({ area }: {
    area?: string;
}) { return <TaskBoard area={area} space={privateSpace}/>; }
export function PrivateTasksPage() {
    return <div className="page workspace-page kt-page">
    <header className="workspace-header"><span className="workspace-icon"><ListTodo size={22}/></span>
      <div><h2>To Do — moje projekty</h2><p>YouTube Not Just Us, DS Company, YouTube Dawid Szolc Business i strona dawidszolc.pl w jednym miejscu. „To do” w zakładkach tych projektów to widok tej samej listy.</p></div></header>
    <TaskBoard space={privateSpace}/>
  </div>;
}
const weekDays: {
    day: string;
    title: string;
    areas: (string | null)[];
    links: {
        label: string;
        to: string;
    }[];
}[] = [
    { day: "Poniedziałek", title: "Amazon", areas: ["amazon"], links: [{ label: "Amazon", to: "/firma-amazon" }] },
    { day: "Wtorek", title: "Marketplace’y: Kaufland i eBay", areas: ["kaufland", "ebay"], links: [{ label: "Kaufland", to: "/firma-kaufland" }, { label: "eBay", to: "/firma-ebay" }] },
    { day: "Środa", title: "Automatyzacje", areas: ["automatyzacje"], links: [{ label: "Agent BOK", to: "/automatyzacje-agent-bok" }, { label: "Agent stanów", to: "/automatyzacje-stany" }, { label: "Workflowy Amazon", to: "/automatyzacje-amazon" }] },
    { day: "Czwartek", title: "Sklep twojsklep.pl", areas: ["sklepgl"], links: [{ label: "twojsklep.pl", to: "/firma-storefront" }] },
    { day: "Piątek", title: "Prace bieżące", areas: [null, "sklep24pl", "sklep24de", "youtube"], links: [{ label: "To Do Firma", to: "/todo-firma" }] },
];
export function WeekPlan() {
    const [tasks] = useStoredState<FirmaTask[]>(TASKS_KEY, []);
    const today = (new Date().getDay() + 6) % 7;
    return <div className="kt-week">{weekDays.map((day, index) => {
            const mine = tasks.filter((task) => !task.completedAt && (day.areas.includes(task.area ?? null) || (!!task.area2 && day.areas.includes(task.area2))));
            const doing = mine.filter((task) => task.status === "w-trakcie");
            const top = [...mine].sort((a, b) => Number(b.status === "w-trakcie") - Number(a.status === "w-trakcie") || byPriority(a, b)).slice(0, 4);
            return <section key={day.day} className={`workspace-card kt-day ${index === today ? "is-today" : ""}`}>
      <header><small>{day.day}{index === today && <b>dziś</b>}</small><h3>{day.title}</h3></header>
      <p className="kt-day-count"><b>{mine.length}</b> do zrobienia{doing.length > 0 && <> · <b>{doing.length}</b> w trakcie</>}</p>
      <ul>{top.map((task) => <li key={task.id} className={task.priority ? `prio-${task.priority}` : ""}>{task.status === "w-trakcie" && <Clock3 size={11}/>}{task.title}</li>)}</ul>
      <div className="kt-day-links">{day.links.map((link) => <Link key={link.to} to={link.to}>{link.label}</Link>)}</div>
    </section>;
        })}</div>;
}
const FILE_CHUNK = 900000;
const FILE_MAX = 12000000;
const readAsData = (file: Blob) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error("plik")); reader.readAsDataURL(file); });
const isImage = (name: string) => /\.(png|jpe?g|gif|webp|bmp|avif)$/i.test(name);
const fileCache = new Map<string, string>();
function useFileStore() {
    const demo = useContext(DataScopeContext) === "demo";
    const key = (file: TaskFile) => `${demo ? "demo:" : ""}zadania:plik:${file.id}`;
    const store = async (blob: File): Promise<TaskFile | undefined> => {
        if (blob.size > FILE_MAX) {
            window.alert(`${blob.name} jest za duży (ponad 12 MB).`);
            return undefined;
        }
        try {
            const data = await readAsData(blob);
            const name = blob.name && blob.name !== "image.png" ? blob.name : `${blob.type.startsWith("image/") ? "zdjecie" : "plik"}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-")}.${blob.type.split("/")[1] || "png"}`;
            const file: TaskFile = { id: newId(), name, date: isoDate(), size: blob.size };
            if (data.length < FILE_CHUNK)
                await saveBlob(key(file), data);
            else {
                const chunks = Math.ceil(data.length / FILE_CHUNK);
                for (let index = 0; index < chunks; index += 1)
                    await saveBlob(`${key(file)}:${index}`, data.slice(index * FILE_CHUNK, (index + 1) * FILE_CHUNK));
                file.chunks = chunks;
            }
            fileCache.set(key(file), data);
            return file;
        }
        catch {
            window.alert(`Nie udało się dodać pliku ${blob.name || ""}.`);
            return undefined;
        }
    };
    const load = async (file: TaskFile) => {
        const cached = fileCache.get(key(file));
        if (cached)
            return cached;
        const data = file.chunks ? (await Promise.all(Array.from({ length: file.chunks }, (_, index) => loadBlob(`${key(file)}:${index}`)))).join("") : await loadBlob(key(file));
        if (data)
            fileCache.set(key(file), data);
        return data || "";
    };
    const drop = (file: TaskFile) => { fileCache.delete(key(file)); void saveBlob(key(file), null).catch(() => undefined); for (let index = 0; index < (file.chunks ?? 0); index += 1)
        void saveBlob(`${key(file)}:${index}`, null).catch(() => undefined); };
    return { store, load, drop };
}
function FileThumb({ file, load }: {
    file: TaskFile;
    load: (file: TaskFile) => Promise<string>;
}) {
    const [src, setSrc] = useState("");
    const [big, setBig] = useState(false);
    useEffect(() => { let live = true; void load(file).then((data) => { if (live)
        setSrc(data); }).catch(() => undefined); return () => { live = false; }; }, [file.id]);
    return <>
    <button type="button" className="kt-thumb" onClick={() => src && setBig(true)} aria-label={`Podgląd ${file.name}`}>{src ? <img src={src} alt={file.name}/> : <ImageIcon size={16}/>}</button>
    {big && createPortal(<div className="kt-lightbox" onMouseDown={(event) => { event.stopPropagation(); setBig(false); }}><img src={src} alt={file.name}/><button type="button" aria-label="Zamknij"><X size={20}/></button></div>, document.body)}
  </>;
}
const pastedImages = (event: {
    clipboardData: DataTransfer;
}) => [...event.clipboardData.files].filter((file) => file.type.startsWith("image/"));
function TaskSteps({ task, patch }: {
    task: FirmaTask;
    patch: (change: (task: FirmaTask) => Partial<FirmaTask>) => void;
}) {
    const { store, load, drop } = useFileStore();
    const steps = task.steps ?? [];
    const ordered = [...steps.filter((one) => !one.done), ...steps.filter((one) => one.done)];
    const doneCount = steps.length - steps.filter((one) => !one.done).length;
    const [text, setText] = useState("");
    const [pending, setPending] = useState<TaskFile[]>([]);
    const [busy, setBusy] = useState(false);
    const [editing, setEditing] = useState<string | null>(null);
    const [draft, setDraft] = useState("");
    const change = (id: string, next: (step: TaskStep) => TaskStep) => patch((current) => ({ steps: (current.steps ?? []).map((one) => (one.id === id ? next(one) : one)) }));
    const upload = async (list: File[]) => { setBusy(true); const out: TaskFile[] = []; for (const one of list) {
        const file = await store(one);
        if (file)
            out.push(file);
    } setBusy(false); return out; };
    const attach = async (id: string, list: File[]) => { if (!list.length)
        return; const files = await upload(list); if (files.length)
        change(id, (step) => ({ ...step, images: [...(step.images ?? []), ...files] })); };
    const add = (event: FormEvent) => { event.preventDefault(); const value = text.trim(); if (!value && !pending.length)
        return; patch((item) => ({ steps: [...(item.steps ?? []), { id: newId(), text: value, images: pending.length ? pending : undefined }] })); setText(""); setPending([]); };
    const save = (id: string) => { const value = draft.trim(); change(id, (step) => ({ ...step, text: value })); setEditing(null); };
    const removeStep = (step: TaskStep) => { (step.images ?? []).forEach(drop); patch((current) => ({ steps: (current.steps ?? []).filter((one) => one.id !== step.id) })); };
    const removeImage = (step: TaskStep, file: TaskFile) => { drop(file); change(step.id, (one) => ({ ...one, images: (one.images ?? []).filter((image) => image.id !== file.id) })); };
    const picker = (onPick: (list: File[]) => void) => <label className="icon-button kt-step-pic" title="Dodaj zdjęcie"><ImagePlus size={13}/><input type="file" accept="image/*" multiple hidden onChange={(event) => { onPick([...(event.target.files ?? [])]); event.target.value = ""; }}/></label>;
    return <section className="todo-detail-box"><h4>Kroki {steps.length > 0 && <small>{doneCount}/{steps.length}</small>}</h4>
    {steps.length > 0 && <i className="todo-detail-bar"><b style={{ width: `${(doneCount / steps.length) * 100}%` }}/></i>}
    <ul className="todo-detail-list kt-steps">{ordered.map((item) => <li key={item.id} className={item.done ? "is-done" : ""}>
      <button type="button" className={`todo-check ${item.done ? "done" : ""}`} onClick={() => change(item.id, (one) => ({ ...one, done: !one.done }))} aria-label={item.done ? "Cofnij krok" : "Krok zrobiony"}>{item.done && <Check size={12}/>}</button>
      <div className="kt-step-body">
        {editing === item.id
                ? <textarea className="kt-note kt-step-edit" autoFocus value={draft} rows={Math.max(2, draft.split("\n").length)} onChange={(event) => setDraft(event.target.value)} onBlur={() => save(item.id)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    save(item.id);
                } if (event.key === "Escape")
                    setEditing(null); }} onPaste={(event) => { const images = pastedImages(event); if (images.length) {
                    event.preventDefault();
                    void attach(item.id, images);
                } }}/>
                : <span className="kt-step-text" onClick={() => { setEditing(item.id); setDraft(item.text); }} title="Kliknij, żeby edytować">{item.text || <em>(bez opisu)</em>}</span>}
        {item.images?.length ? <div className="kt-step-images">{item.images.map((file) => <span key={file.id} className="kt-step-image"><FileThumb file={file} load={load}/><button type="button" onClick={() => removeImage(item, file)} aria-label="Usuń zdjęcie"><X size={11}/></button></span>)}</div> : null}
      </div>
      {picker((list) => void attach(item.id, list))}
      <button type="button" className="icon-button" onClick={() => { setEditing(item.id); setDraft(item.text); }} aria-label="Edytuj krok"><Pencil size={13}/></button>
      <button type="button" className="icon-button" onClick={() => removeStep(item)} aria-label="Usuń krok"><Trash2 size={13}/></button></li>)}</ul>
    {pending.length > 0 && <div className="kt-step-images is-pending">{pending.map((file) => <span key={file.id} className="kt-step-image"><FileThumb file={file} load={load}/><button type="button" onClick={() => { drop(file); setPending((list) => list.filter((one) => one.id !== file.id)); }} aria-label="Usuń zdjęcie"><X size={11}/></button></span>)}</div>}
    <form className="todo-detail-add" onSubmit={add}><input value={text} onChange={(event) => setText(event.target.value)} placeholder={busy ? "Wgrywam zdjęcie…" : "Dodaj mniejszy krok… (Ctrl+V wkleja zdjęcie)"} onPaste={(event) => { const images = pastedImages(event); if (images.length) {
        event.preventDefault();
        void upload(images).then((files) => setPending((list) => [...list, ...files]));
    } }}/>
      {picker((list) => void upload(list).then((files) => setPending((current) => [...current, ...files])))}
      <button className="secondary-button compact-button" type="submit"><Plus size={13}/>Dodaj</button></form></section>;
}
function TaskFiles({ task, patch }: {
    task: FirmaTask;
    patch: (change: (task: FirmaTask) => Partial<FirmaTask>) => void;
}) {
    const { store, load, drop } = useFileStore();
    const files = task.files ?? [];
    const [busy, setBusy] = useState(false);
    const [over, setOver] = useState(false);
    const add = async (list: File[]) => {
        if (!list.length)
            return;
        setBusy(true);
        const added: TaskFile[] = [];
        for (const blob of list) {
            const file = await store(blob);
            if (file)
                added.push(file);
        }
        if (added.length)
            patch((current) => ({ files: [...(current.files ?? []), ...added] }));
        setBusy(false);
    };
    const open = async (file: TaskFile) => {
        const data = await load(file);
        if (!data) {
            window.alert("Nie znalazłem treści pliku.");
            return;
        }
        const [head, body] = data.split(",");
        const type = head.match(/data:([^;]+)/)?.[1] ?? "application/octet-stream";
        const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(body), (char) => char.charCodeAt(0))], { type }));
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    };
    const remove = (file: TaskFile) => {
        if (!window.confirm(`Usunąć ${file.name}?`))
            return;
        drop(file);
        patch((current) => ({ files: (current.files ?? []).filter((one) => one.id !== file.id) }));
    };
    const size = (bytes: number) => (bytes > 1000000 ? `${(bytes / 1000000).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1000))} kB`);
    return <section className={`todo-detail-box kt-files ${over ? "is-over" : ""}`} onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); void add([...event.dataTransfer.files]); }} onPaste={(event) => { const pasted = [...event.clipboardData.files]; if (pasted.length)
        void add(pasted); }}>
    <h4>Pliki {files.length > 0 && <small>{files.length}</small>}<label className="secondary-button compact-button kt-file-add"><Plus size={13}/>{busy ? "Wgrywam…" : "Dodaj pliki"}<input type="file" multiple hidden onChange={(event) => { void add([...(event.target.files ?? [])]); event.target.value = ""; }}/></label></h4>
    <ul className="todo-detail-log">{files.map((file) => <li key={file.id}>{isImage(file.name) ? <FileThumb file={file} load={load}/> : <Paperclip size={13}/>}<span>{file.name} <small>{size(file.size)} · {plDate(file.date)}</small></span>
      <button type="button" className="icon-button" onClick={() => void open(file)} aria-label={`Pobierz ${file.name}`}><Download size={13}/></button>
      <button type="button" className="icon-button" onClick={() => remove(file)} aria-label={`Usuń ${file.name}`}><Trash2 size={13}/></button></li>)}</ul>
    {!files.length && <p className="tiny-note">Przeciągnij tu pliki, wklej (Ctrl+V) albo kliknij „Dodaj pliki” — PDF, Excel, zdjęcia (do 12 MB).</p>}
  </section>;
}
export function useFirmaPrivate(area?: string) {
    const [tasks] = useStoredState<FirmaTask[]>(PRIVATE_TASKS_KEY, []);
    return useMemo(() => tasksOf(tasks, area as TaskArea | undefined), [tasks, area]);
}
