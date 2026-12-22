import { isoDate, useStoredState } from "./store";
export type FreshState = "ok" | "today" | "late";
export type Freshness = {
    id: string;
    label: string;
    to: string;
    state: FreshState;
    missing: string[];
};
const WINDOW = 7;
const shift = (days: number) => { const date = new Date(); date.setDate(date.getDate() - days); return isoDate(date); };
function check(id: string, label: string, to: string, dates: string[], skipped: string[], onDay?: (day: string) => boolean, since?: string, window = WINDOW): Freshness {
    const has = new Set([...dates, ...skipped]);
    const first = [...dates, ...(since ? [since] : [])].reduce((min, date) => (date < min ? date : min), isoDate());
    const missing: string[] = [];
    for (let back = window - 1; back >= 0; back -= 1) {
        const day = shift(back);
        if (day >= first && !has.has(day) && (!onDay || onDay(day)))
            missing.push(day);
    }
    const today = isoDate();
    const state: FreshState = missing.some((day) => day < today) ? "late" : missing.includes(today) ? "today" : "ok";
    return { id, label, to, state, missing };
}
export function useFreshness() {
    const [budget, setBudget] = useStoredState<{
        id: string;
        date: string;
        description: string;
        category: string;
        amount: number | null;
        direction: "wydatek" | "przychód";
        addedAt?: string;
    }[]>("budget:2026-09-import-2", []);
    const [days, setDays] = useStoredState<{
        id: string;
        date: string;
        hours: number;
        note?: string;
    }[]>("firma:days", []);
    const [reports, setReports] = useStoredState<{
        id: string;
        date: string;
        done: string[];
        note?: string;
    }[]>("raporty:dni", []);
    const [skipped] = useStoredState<Record<string, string[]>>("pulpit:bez-wpisu", {});
    const items: Freshness[] = [
        check("budzet", "Budżet", "/budzet", budget.map((row) => row.date), skipped.budzet ?? [], undefined, undefined, 31),
        check("firma", "Godziny pracy", "/firma-praca", days.map((row) => row.date), skipped.firma ?? []),
        check("raporty", "Raporty dnia", "/raporty", reports.map((row) => row.date), skipped.raporty ?? []),
    ];
    const skip = (id: string, day: string) => {
        const stamp = `${day}-${Date.now().toString(36)}`;
        if (id === "budzet")
            setBudget((current) => [...current, { id: `brak-${stamp}`, date: day, description: "Nic nie było — brak wydatków", category: "Inne", amount: 0, direction: "wydatek", addedAt: new Date().toISOString() }]);
        if (id === "firma")
            setDays((current) => [...current, { id: `wolne-${stamp}`, date: day, hours: 0, note: "Nic nie było — wolne" }]);
        if (id === "raporty")
            setReports((current) => [...current, { id: `nic-${stamp}`, date: day, done: [], note: "Nic" }]);
    };
    return { items, skip };
}
export const freshColor: Record<FreshState, string> = { ok: "#66d39a", today: "#f2c94c", late: "#f87171" };
export const dayLabel = (iso: string) => new Intl.DateTimeFormat("pl-PL", { weekday: "short", day: "numeric", month: "numeric" }).format(new Date(`${iso}T12:00:00`));
export function freshText(item: Freshness) {
    if (item.state === "ok")
        return "Super, wszystko aktualne!";
    if (item.state === "today")
        return "Dziś uzupełnij wpis";
    const late = item.missing.filter((day) => day < isoDate());
    return `Brak wpisu: ${late.map(dayLabel).join(", ")}`;
}
