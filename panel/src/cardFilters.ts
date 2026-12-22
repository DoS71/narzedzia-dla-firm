import { cardMatchesTitle, feelingTypes, statusIndex, statuses, topicCards, type ContentFormat, type Episode, type FeelingType, type Octopus, type Status, type Topic } from "./contentFormat";
export type CardFilters = {
    q: string;
    obszar: string;
    temat: string;
    odczucie: FeelingType | "brak" | "";
    format: ContentFormat | "";
    etap: Status | "";
};
export type CardLayout = "kafelki" | "tabela" | "obszary" | "etapy";
export const emptyCardFilters: CardFilters = { q: "", obszar: "", temat: "", odczucie: "", format: "", etap: "" };
export const topicOfCard = (card: Episode, topics: Topic[]) => topics.find((topic) => topicCards(topic, [card]).length > 0);
export function feelingOfCard(card: Episode, topics: Topic[]): FeelingType | "brak" {
    const topic = topicOfCard(card, topics);
    const hit = topic?.odczucia?.find((feeling) => feeling.tytuly.some((title) => cardMatchesTitle(card, title.tytul)));
    return hit?.typ ?? "brak";
}
export const feelingLabel = (value: string) => value === "brak" ? "bez odczucia" : value;
export const feelingOptions = [...feelingTypes, "brak"] as const;
export function filterCards(cards: Episode[], filters: CardFilters, topics: Topic[], octopus: Octopus) {
    const q = filters.q.trim().toLowerCase();
    return cards.filter((card) => {
        if (filters.obszar && card.mackaId !== filters.obszar)
            return false;
        if (filters.temat && topicOfCard(card, topics)?.id !== filters.temat)
            return false;
        if (filters.odczucie && feelingOfCard(card, topics) !== filters.odczucie)
            return false;
        if (filters.format && card.formatTresci !== filters.format)
            return false;
        if (filters.etap && card.status !== filters.etap)
            return false;
        if (q) {
            const area = octopus.macki.find((arm) => arm.id === card.mackaId)?.nazwa ?? "";
            if (![card.tytul_roboczy, card.tytul_yt, card.temat, area, topicOfCard(card, topics)?.tytul ?? ""].some((text) => text?.toLowerCase().includes(q)))
                return false;
        }
        return true;
    }).sort((a, b) => b.tydzien.localeCompare(a.tydzien) || statusIndex(a.status) - statusIndex(b.status));
}
export const statusOptions = statuses.map((item) => ({ id: item.id as Status, label: item.label }));
