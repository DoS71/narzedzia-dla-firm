export type ContentStatus = "Pomysł" | "Przygotowanie" | "Montaż" | "Szkic" | "Recenzja" | "Gotowy" | "Opublikowany";
export type ContentItem = {
    id: string;
    title: string;
    type: "Video" | "Blog" | "Post" | "Shorts" | "Newsletter" | "Prezentacja";
    status: ContentStatus;
    goal: string;
    date: string;
    seo?: number;
    words?: number;
    body?: string;
    metaTitle?: string;
    metaDescription?: string;
};
export const contentItems: ContentItem[] = [
    { id: "video-1", title: "Darmowe AI na Twoim komputerze — działa bez internetu", type: "Video", status: "Przygotowanie", goal: "Rozwój", date: "2026-09-23" },
    { id: "video-2", title: "Treści do mediów społecznościowych jednym panelem", type: "Video", status: "Montaż", goal: "Sprzedaż", date: "2026-09-25" },
    { id: "blog-1", title: "Jak automatyzacja BOK oszczędza czas w e-commerce", type: "Blog", status: "Szkic", goal: "SEO", date: "2026-09-26", seo: 86, words: 2180 },
    { id: "blog-2", title: "Agent AI — od czego zacząć w małej firmie", type: "Blog", status: "Recenzja", goal: "SEO", date: "2026-09-28", seo: 92, words: 2740 },
    { id: "post-1", title: "5 błędów w obsłudze klienta na marketplace", type: "Post", status: "Gotowy", goal: "Zasięg", date: "2026-09-22" },
    { id: "newsletter-1", title: "DOS Weekly #01 — automatyzacje, które realnie działają", type: "Newsletter", status: "Przygotowanie", goal: "Relacja", date: "2026-09-27" },
    { id: "short-1", title: "Jedna odpowiedź AI, trzy kanały sprzedaży", type: "Shorts", status: "Pomysł", goal: "Zasięg", date: "2026-09-30" },
    { id: "presentation-1", title: "Automatyzacja BOK dla e-commerce", type: "Prezentacja", status: "Gotowy", goal: "Sprzedaż", date: "2026-09-20" },
];
