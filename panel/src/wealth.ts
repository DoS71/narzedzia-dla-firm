export type SourceKind = "bank" | "gotowka" | "inne";
export type WealthSource = {
    id: string;
    name: string;
    kind: SourceKind;
    amount: number;
    note?: string;
    updated: string;
    setAt?: string;
    fix?: string;
    outside?: boolean;
};
export type BudgetRow = {
    id: string;
    date: string;
    description: string;
    amount: number | null;
    direction: "wydatek" | "przychód";
    pool?: string;
    account?: string;
    addedAt?: string;
};
export type WealthSettings = {
    pools: Record<string, string>;
};
export const demoLabel = (label: string, demo: boolean) => (demo ? label.replace("Glovo", "dodatkowy") : label);
export const wealthPools = [
    { id: "bieżące", label: "Wydatki bieżące" }, { id: "potrzeby", label: "Wydatki na potrzeby" }, { id: "tankowanie", label: "Tankowanie" },
    { id: "wpływy", label: "Wpływy" }, { id: "praca", label: "Wpływy praca" }, { id: "glovo", label: "Zarobek Glovo" },
];
const poolOf = (row: BudgetRow) => row.pool ?? (row.direction === "przychód" ? "wpływy" : "bieżące");
const baseTime = (source: WealthSource) => (source.setAt ? Date.parse(source.setAt) : new Date(`${source.updated}T23:59:59`).getTime());
export const isAfterBase = (row: BudgetRow, source: WealthSource) => (row.addedAt ? Date.parse(row.addedAt) > baseTime(source) : row.date > source.updated);
export function accountOf(row: BudgetRow, settings: WealthSettings, fallback: string): string { return row.account ?? settings.pools[poolOf(row)] ?? fallback; }
export const defaultAccount = (sources: {
    id: string;
    name: string;
}[]) => sources.find((item) => item.name.toLowerCase().includes("revolut"))?.id ?? sources[0]?.id ?? "";
