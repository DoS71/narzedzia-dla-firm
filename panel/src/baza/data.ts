import { createContext, useCallback, useContext, useEffect } from "react";
import { GitBranch, HeartPulse, Lightbulb, Megaphone, Package, Shapes, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import { isoDate, useStoredState } from "../store";
import type { MapNote } from "./KnowledgeMap";
const extraColors = ["#f2a65a", "#5ec8d8", "#e889d8", "#9ad06a", "#f07878", "#c8b4ff", "#7fd6c2", "#e8c65a"];
const colorOf = (name: string) => extraColors[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % extraColors.length];
const icons: LucideIcon[] = [Sparkles, Package, GitBranch, Lightbulb, Shapes, Megaphone, ShieldCheck, HeartPulse];
export type CategoryId = string;
export type Category = {
    id: CategoryId;
    label: string;
    icon: LucideIcon;
    color: string;
};
export const DEFAULT_CATEGORIES = ["DS", "Firma", "Proces", "Pomysł", "Inne"];
export const toCategories = (labels: string[]): Category[] => labels.map((label, index) => ({ id: label, label, icon: icons[index % icons.length], color: colorOf(label) }));
export const CategoriesContext = createContext<Category[]>(toCategories(DEFAULT_CATEGORIES));
export const useCategories = () => useContext(CategoriesContext);
export function useCategoryList() {
    const [labels, setLabels, ready] = useStoredState<string[]>("categories:wiedza", DEFAULT_CATEGORIES);
    return { categories: toCategories(labels), labels, setLabels, ready };
}
export const findCategory = (list: Category[], id: string): Category | undefined => list.find((category) => category.id === id);
export const statuses = ["Do zrobienia", "W trakcie", "Zrobione"] as const;
export type Status = (typeof statuses)[number];
export const statusTone: Record<Status, string> = { "Do zrobienia": "red", "W trakcie": "yellow", "Zrobione": "green" };
export type Kind = "zadanie" | "notatka";
export type Entry = {
    id: string;
    category: CategoryId;
    kind: Kind;
    title: string;
    text?: string;
    status: Status;
    due?: string;
    createdAt: string;
    doneAt?: string;
    noteGroup?: NoteGroup;
};
export const noteGroups = ["Zasady i decyzje", "Ludzie i informacje", "Pomysły i ryzyka"] as const;
export type NoteGroup = (typeof noteGroups)[number];
const ruleWords = /\b(zasad|decyzj|decyd|zawsze|nigdy|tylko|próg|progi|regu|kolejno|procedur|ustal|zakaz|nie wysyła|nie obiecywa|nie zmienia|nie wstawia|nie wrac|schemat|pytaj|przychodzisz|ogłaszamy|mierzymy|papier przed|jedno źródło|naczynie|obszar ≠|obszar jest|odrzucon)/i;
const ideaWords = /\b(pomys|ryzyk|problem|zagroż|niespójn|rozważ|może|przyszło|docelow|inspiracj|obaw|brak|błęd|błąd|wypalen|pytanie|rozprosz|odłożon|kredyt|finansowan|ekspansj|kierun|cel |cele|marzen|grecj|kamper|wolnoś|sprzeczn|bałagan|pomylon|dziurawe|niewdrożon|nieprzerobion)/i;
export const noteGroupOf = (entry: Entry): NoteGroup => {
    if (entry.noteGroup)
        return entry.noteGroup;
    const text = `${entry.title} ${entry.text?.split("\n\n")[0] ?? ""}`;
    return ruleWords.test(text) ? "Zasady i decyzje" : ideaWords.test(text) ? "Pomysły i ryzyka" : "Ludzie i informacje";
};
export const taskGroup: Record<Status, string> = { "Do zrobienia": "Nieruszone", "W trakcie": "W trakcie", "Zrobione": "Zrobione" };
export const statusDot: Record<Status, string> = { "Do zrobienia": "#f07878", "W trakcie": "#f2c94c", "Zrobione": "#66d39a" };
export const ENTRIES_KEY = "wiedza:wpisy";
type OldNote = {
    id: string;
    date: string;
    title: string;
    category: string;
    categories?: string[];
    note?: string;
};
export function useEntries() {
    const [entries, setEntries, ready] = useStoredState<Entry[]>(ENTRIES_KEY, []);
    const [old, , oldReady] = useStoredState<OldNote[]>("module:wiedza", []);
    const [moved, setMoved, movedReady] = useStoredState<boolean>("wiedza:przeniesione-2026-10-11", false);
    useEffect(() => {
        if (!ready || !oldReady || !movedReady || moved)
            return;
        setMoved(true);
        if (!old.length)
            return;
        const known = new Set(entries.map((entry) => entry.id));
        const notes: Entry[] = old.filter((note) => !known.has(note.id)).map((note) => ({ id: note.id, category: note.category, kind: "notatka", title: note.title,
            text: note.note?.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, "$1") || undefined, status: "Do zrobienia", createdAt: `${note.date}T12:00:00.000Z` }));
        setEntries((current) => [...notes.filter((note) => !current.some((entry) => entry.id === note.id)), ...current]);
    }, [ready, oldReady, movedReady, moved, old, entries, setEntries, setMoved]);
    const save = useCallback((entry: Entry) => setEntries((current) => (current.some((item) => item.id === entry.id)
        ? current.map((item) => (item.id === entry.id ? entry : item)) : [entry, ...current])), [setEntries]);
    const remove = useCallback((id: string) => setEntries((current) => current.filter((item) => item.id !== id)), [setEntries]);
    const setStatus = useCallback((id: string, status: Status) => setEntries((current) => current.map((item) => (item.id === id
        ? { ...item, status, doneAt: status === "Zrobione" ? item.doneAt ?? new Date().toISOString() : undefined } : item))), [setEntries]);
    return { entries, save, remove, setStatus };
}
export const groupOf = (entry: Entry) => (entry.kind === "notatka" ? "Notatki" : "Zadania");
export const toMapNote = (entry: Entry): MapNote => ({
    id: entry.id, title: entry.title, note: entry.text, group: groupOf(entry),
    subgroup: entry.kind === "notatka" ? noteGroupOf(entry) : taskGroup[entry.status], color: entry.kind === "zadanie" ? statusDot[entry.status] : undefined,
    category: entry.category, date: entry.due ?? entry.createdAt.slice(0, 10),
});
export const blankEntry = (category: CategoryId, patch: Partial<Entry> = {}): Entry => ({
    id: "", category, kind: "zadanie", title: "", status: "Do zrobienia", createdAt: new Date().toISOString(), ...patch,
});
export const isLate = (entry: Entry) => Boolean(entry.due && entry.due < isoDate() && entry.status !== "Zrobione" && entry.kind === "zadanie");
export const shortDate = (date: string) => new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short" }).format(new Date(`${date}T12:00:00`));
