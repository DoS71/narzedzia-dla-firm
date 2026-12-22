import { PRIVATE_TASKS_KEY, TASKS_KEY, type FirmaTask } from "./FirmaTasks";
import { useContext } from "react";
import { DataScopeContext, isoDate, useStoredState } from "./store";
export const areas = [
    { id: "ds", label: "DS", color: "blue" },
    { id: "firma", label: "Firma", color: "orange" },
    { id: "glovo", label: "Glovo", color: "yellow" },
    { id: "zdrowie", label: "Zdrowie", color: "red" },
    { id: "auto", label: "Auto", color: "teal" },
    { id: "prywatne", label: "Prywatne", color: "green" },
    { id: "serial", label: "Not Just Us", color: "pink" },
] as const;
type SerialItem = {
    id: string;
    jezyk: string;
    tytul: string;
    odcinek?: number | string;
    data_publikacji?: string;
    status?: string;
};
export type AreaId = (typeof areas)[number]["id"];
export const areaOf = (id: AreaId) => areas.find((area) => area.id === id) ?? areas[0];
export type UndatedTask = {
    id: string;
    title: string;
    area: AreaId;
    source: string;
    path: string;
    note: string;
};
export type FeedEvent = {
    id: string;
    title: string;
    date: string;
    time: string;
    area: AreaId;
    source: string;
    path: string;
    note: string;
    done: boolean;
};
type Visit = {
    id: string;
    date: string;
    dayUnknown?: boolean;
    time?: string;
    title: string;
    kind: string;
    specialist?: string;
    place?: string;
    note?: string;
    done?: boolean;
};
type CarEntry = {
    id: string;
    date: string;
    type: string;
    description: string;
    note?: string;
    nextDate?: string;
    insured?: string;
    validTo?: string;
};
type CarRepair = {
    id: string;
    title: string;
    note?: string;
    status: string;
    date?: string;
};
type WorkDay = {
    id: string;
    date: string;
    hours: number;
    from?: string;
    to?: string;
    extra?: {
        from: string;
        to: string;
    }[];
    note?: string;
};
type Task = {
    id: string;
    title: string;
    status: string;
    deadline?: string;
    note?: string;
};
type Meeting = {
    id: string;
    date: string;
    kind: string;
    with: string;
    topic: string;
};
type Glovo = {
    id: string;
    date: string;
    minutes: number;
    km: number;
    destination?: string;
};
type TodoItem = {
    id: string;
    title: string;
    completedAt?: string;
    due?: string;
};
type ReportTodo = {
    id: string;
    text: string;
    doneOn?: string;
};
type Episode = {
    id: string;
    tytul_roboczy: string;
    tytul_yt?: string;
    data_publikacji?: string;
    status?: string;
};
const markets = [["amazon", "Amazon", "/firma-amazon"], ["kaufland", "Kaufland", "/firma-kaufland"], ["ebay", "eBay", "/firma-ebay"], ["shoper", "Shoper", "/firma-storefront"]] as const;
const hours = (minutes: number) => `${Math.round((minutes / 60) * 10) / 10} h`.replace(".", ",");
const join = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join(" · ");
export function useCalendarFeed(): FeedEvent[] {
    const live = useContext(DataScopeContext) === "live";
    const [visits] = useStoredState<Visit[]>("zdrowie:wizyty", []);
    const [car] = useStoredState<CarEntry[]>("car", []);
    const [repairs] = useStoredState<CarRepair[]>("car:repairs", []);
    const [firmaDays] = useStoredState<WorkDay[]>("firma:days", []);
    const [tasks] = useStoredState<Task[]>("firma:projekty:zadania", []);
    const [projectMeetings] = useStoredState<Meeting[]>("firma:projekty:spotkania", []);
    const [amazon] = useStoredState<Meeting[]>("amazon:spotkania", []);
    const [kaufland] = useStoredState<Meeting[]>("kaufland:spotkania", []);
    const [ebay] = useStoredState<Meeting[]>("ebay:spotkania", []);
    const [shoper] = useStoredState<Meeting[]>("shoper:spotkania", []);
    const [glovo] = useStoredState<Glovo[]>("glovo:sessions", []);
    const marketTodos = useMarketTodos();
    const [episodes] = useStoredState<Episode[]>("tresci:odcinki", []);
    const [serialFilms] = useStoredState<SerialItem[]>("notjustus:seria:filmy", []);
    const [serialShorts] = useStoredState<SerialItem[]>("notjustus:seria:rolki", []);
    if (!live)
        return [];
    const out: FeedEvent[] = [];
    const add = (event: Omit<FeedEvent, "done"> & {
        done?: boolean;
    }) => { if (event.date)
        out.push({ ...event, done: event.done ?? event.date < isoDate() }); };
    for (const visit of visits)
        add({ id: `zdrowie-${visit.id}`, title: `${visit.kind}: ${visit.title}`, date: visit.date, time: visit.time ?? "", area: "zdrowie", source: "Zdrowie", path: "/zdrowie", note: join(visit.specialist, visit.place, visit.note, visit.dayUnknown && "dzień nieznany"), done: visit.done });
    for (const entry of car) {
        if (entry.type !== "Paliwo")
            add({ id: `auto-${entry.id}`, title: `${entry.type}: ${entry.description}`, date: entry.date, time: "", area: "auto", source: "Auto", path: "/samochod", note: entry.note ?? "" });
        if (entry.nextDate)
            add({ id: `auto-next-${entry.id}`, title: `Termin: ${entry.type.toLowerCase()}`, date: entry.nextDate, time: "", area: "auto", source: "Auto", path: "/samochod", note: `Ustalone przy wpisie z ${entry.date}: ${entry.description}`, done: false });
        if (entry.validTo)
            add({ id: `auto-oc-${entry.id}`, title: `Koniec ubezpieczenia${entry.insured ? ` (${entry.insured})` : ""}`, date: entry.validTo, time: "", area: "auto", source: "Auto", path: "/samochod", note: entry.description, done: false });
    }
    for (const repair of repairs)
        if (repair.date)
            add({ id: `auto-naprawa-${repair.id}`, title: `Naprawa: ${repair.title}`, date: repair.date, time: "", area: "auto", source: "Auto", path: "/samochod", note: join(repair.status, repair.note), done: repair.status === "Zrobione" });
    for (const day of firmaDays)
        add({ id: `firma-dzien-${day.id}`, title: `Praca — ${String(day.hours).replace(".", ",")} h`, date: day.date, time: day.from ?? "", area: "firma", source: "Godziny pracy", path: "/firma-praca", note: join([day.from && day.to ? `${day.from}–${day.to}` : "", ...(day.extra ?? []).map((range) => `${range.from}–${range.to}`)].filter(Boolean).join(", "), day.note) });
    for (const task of tasks)
        if (task.deadline)
            add({ id: `firma-zadanie-${task.id}`, title: `Termin: ${task.title}`, date: task.deadline, time: "", area: "firma", source: "Firma Projekty", path: "/firma", note: join(task.status, task.note), done: task.status === "Gotowe" });
    for (const meeting of projectMeetings)
        add({ id: `firma-spotkanie-${meeting.id}`, title: `${meeting.kind}: ${meeting.topic || meeting.with}`, date: meeting.date, time: "", area: "firma", source: "Firma Projekty", path: "/firma", note: meeting.with ? `Z: ${meeting.with}` : "" });
    [amazon, kaufland, ebay, shoper].forEach((list, index) => { const [id, name, path] = markets[index]; for (const meeting of list)
        add({ id: `${id}-spotkanie-${meeting.id}`, title: `${name} — ${meeting.kind.toLowerCase()}: ${meeting.topic || meeting.with}`, date: meeting.date, time: "", area: "firma", source: name, path, note: meeting.with ? `Z: ${meeting.with}` : "" }); });
    marketTodos.forEach((list, index) => { const [id, name, path] = markets[index]; for (const todo of list)
        if (todo.due)
            add({ id: `${id}-todo-${todo.id}`, title: `${name}: ${todo.title}`, date: todo.due, time: "", area: "firma", source: `${name} — to do`, path, note: todo.completedAt ? "Zrobione" : "", done: !!todo.completedAt }); });
    for (const session of glovo)
        add({ id: `glovo-${session.id}`, title: `Glovo — ${hours(session.minutes)}, ${session.km} km`, date: session.date, time: "", area: "glovo", source: "Praca dorywcza", path: "/glovo", note: "" });
    for (const episode of episodes)
        if (episode.data_publikacji)
            add({ id: `odcinek-${episode.id}`, title: `Publikacja: ${episode.tytul_yt || episode.tytul_roboczy}`, date: episode.data_publikacji.slice(0, 10), time: "", area: "ds", source: "Ośmiornica", path: "/tresci", note: episode.status ?? "", done: episode.status === "opublikowane" || episode.status === "wyniki" || undefined });
    for (const film of serialFilms)
        add({ id: `serial-${film.id}`, title: `Not Just Us ${film.jezyk}: odcinek ${film.odcinek ?? ""} — ${film.tytul}`, date: film.data_publikacji?.slice(0, 10) ?? "", time: "", area: "serial", source: "Not Just Us", path: "/not-just-us", note: film.status ?? "", done: /opublikowan/.test(film.status ?? "") });
    for (const short of serialShorts)
        add({ id: `serial-${short.id}`, title: `Rolka ${short.jezyk}: ${short.tytul}`, date: short.data_publikacji?.slice(0, 10) ?? "", time: "", area: "serial", source: "Not Just Us", path: "/not-just-us", note: short.status ?? "", done: /opublikowan/.test(short.status ?? "") });
    return out;
}
function useMarketTodos(): TodoItem[][] {
    const [all] = useStoredState<FirmaTask[]>(TASKS_KEY, []);
    return (["amazon", "kaufland", "ebay", "sklepgl"] as const).map((area) => all.filter((task) => task.area === area));
}
export function useUndatedTasks(): UndatedTask[] {
    const live = useContext(DataScopeContext) === "live";
    const [ds] = useStoredState<FirmaTask[]>(PRIVATE_TASKS_KEY, []);
    const [allFirma] = useStoredState<FirmaTask[]>(TASKS_KEY, []);
    const firma = allFirma.filter((task) => !task.area || !["amazon", "kaufland", "ebay", "sklepgl"].includes(task.area));
    const marketTodos = useMarketTodos();
    const [tasks] = useStoredState<Task[]>("firma:projekty:zadania", []);
    const [reportTodos] = useStoredState<ReportTodo[]>("raporty:do-zrobienia", []);
    const [repairs] = useStoredState<CarRepair[]>("car:repairs", []);
    const [visits] = useStoredState<Visit[]>("zdrowie:wizyty", []);
    if (!live)
        return [];
    const out: UndatedTask[] = [];
    const lists: [
        TodoItem[],
        AreaId,
        string,
        string
    ][] = [[ds, "ds", "To Do DS", "/todo-ds"], [firma, "firma", "To Do Firma", "/todo-firma"]];
    for (const [list, area, source, path] of lists)
        for (const item of list)
            if (!item.completedAt)
                out.push({ id: `${path}-${item.id}`, title: item.title, area, source, path, note: "" });
    marketTodos.forEach((list, index) => { const [id, name, path] = markets[index]; for (const item of list)
        if (!item.completedAt && !item.due)
            out.push({ id: `${id}-todo-${item.id}`, title: item.title, area: "firma", source: `${name} — to do`, path, note: "" }); });
    for (const task of tasks)
        if (!task.deadline && task.status !== "Gotowe")
            out.push({ id: `firma-zadanie-${task.id}`, title: task.title, area: "firma", source: "Firma Projekty", path: "/firma", note: task.status });
    for (const todo of reportTodos)
        if (!todo.doneOn)
            out.push({ id: `raport-todo-${todo.id}`, title: todo.text, area: "prywatne", source: "Raporty — do zrobienia", path: "/raporty", note: "" });
    for (const repair of repairs)
        if (!repair.date && repair.status !== "Zrobione")
            out.push({ id: `auto-naprawa-${repair.id}`, title: repair.title, area: "auto", source: "Auto — naprawy", path: "/samochod", note: repair.status });
    for (const visit of visits)
        if (!visit.date && !visit.done)
            out.push({ id: `zdrowie-${visit.id}`, title: `${visit.kind}: ${visit.title}`, area: "zdrowie", source: "Zdrowie", path: "/zdrowie", note: visit.specialist ?? "" });
    return out;
}
