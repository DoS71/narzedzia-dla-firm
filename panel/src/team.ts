import { useContext } from "react";
import { DataScopeContext, useStoredState } from "./store";
export type Member = {
    id: string;
    name: string;
    account?: string;
    avatar: "dawid" | "claude" | "claude-light";
    skills: string[];
};
export const realMembers: Member[] = [
    { id: "dawid", name: "Dawid", avatar: "dawid", skills: ["Nagrywki", "Strategia", "Plan"] },
    { id: "claude-1", name: "Claude 1", account: "konto-1", avatar: "claude", skills: ["Prace Firma", "Amazon Firma", "Główna strategia DS", "Automatyzacje n8n", "Tworzenie grafik Amazon"] },
    { id: "claude-2", name: "Claude 2", account: "konto-2", avatar: "claude-light", skills: ["Montaż filmów", "Wsparcie automatyzacji n8n", "Wsparcie strategii DS", "Wsparcie pracy przy Amazon", "Wsparcie przy tworzeniu grafik Amazon"] },
];
export const demoMembers: Member[] = [
    { id: "dawid", name: "Dawid", avatar: "dawid", skills: ["Nagrania", "Strategia", "Plan"] },
    { id: "claude-1", name: "Claude 1", avatar: "claude", skills: ["Strategia", "Automatyzacje", "Grafiki produktów"] },
    { id: "claude-2", name: "Claude 2", avatar: "claude-light", skills: ["Montaż filmów", "Wsparcie automatyzacji", "Wsparcie strategii"] },
];
export function useTeamMembers() {
    const demo = useContext(DataScopeContext) === "demo";
    return useStoredState<Member[]>("team:members-v2", demo ? demoMembers : realMembers);
}
export const memberClass = (member?: Member) => member ? `owner-${member.avatar === "claude-light" ? "codex" : member.avatar}` : "owner-none";
export const defaultStageOwners: Record<string, string> = {
    scenariusz: "claude-1", "do akceptacji scenariusza": "dawid", "do nagrania": "dawid", montaż: "claude-2",
    "do akceptacji montażu": "dawid", zaplanowane: "dawid", opublikowane: "dawid", wyniki: "claude-1",
};
export function useStageOwners() {
    const [owners, setOwners] = useStoredState<Record<string, string>>("tresci:etapy-osoby", defaultStageOwners);
    return [{ ...defaultStageOwners, ...owners }, (stage: string, member: string) => setOwners((current) => ({ ...defaultStageOwners, ...current, [stage]: member }))] as const;
}
