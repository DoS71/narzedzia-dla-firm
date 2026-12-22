import { Columns3, FileText, LayoutGrid, Search, Table2, X, Network } from "lucide-react";
import { contentFormats, formatColor, statusIndex, statuses, type ContentFormat, type Episode, type Octopus, type Topic } from "./contentFormat";
import { emptyCardFilters, feelingLabel, feelingOfCard, feelingOptions, filterCards, statusOptions, topicOfCard, type CardFilters, type CardLayout } from "./cardFilters";
type Props = {
    episodes: Episode[];
    octopus: Octopus;
    topics: Topic[];
    filters: CardFilters;
    setFilters: (next: CardFilters) => void;
    layout: CardLayout;
    setLayout: (layout: CardLayout) => void;
    onOpen: (id: string) => void;
};
const statusLabel = (status: Episode["status"]) => statuses[statusIndex(status)]?.label ?? status;
const Chip = ({ format }: {
    format?: ContentFormat;
}) => format ? <span className="eb-format" style={{ ["--c" as string]: formatColor(format) }}>{format}</span> : null;
export function CardFilterBar({ episodes, octopus, topics, filters, setFilters, compact }: Pick<Props, "episodes" | "octopus" | "topics" | "filters" | "setFilters"> & {
    compact?: boolean;
}) {
    const set = (patch: Partial<CardFilters>) => setFilters({ ...filters, ...patch });
    const armTopics = topics.filter((topic) => (!filters.obszar || topic.mackaId === filters.obszar) && episodes.some((card) => topicOfCard(card, [topic])));
    const active = (Object.keys(filters) as (keyof CardFilters)[]).filter((key) => filters[key]).length;
    return <div className={`eb-filters ${compact ? "is-compact" : ""}`}>
    <label className="eb-search"><Search size={13}/><input value={filters.q} onChange={(event) => set({ q: event.target.value })} placeholder="Szukaj w tytułach…"/></label>
    <select value={filters.obszar} onChange={(event) => set({ obszar: event.target.value, temat: "" })}><option value="">Wszystkie obszary</option>{octopus.macki.map((arm, index) => <option key={arm.id} value={arm.id}>{index + 1}. {arm.nazwa}</option>)}</select>
    <select value={filters.temat} onChange={(event) => set({ temat: event.target.value })}><option value="">Wszystkie przyssawki</option>{armTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.tytul}</option>)}</select>
    <select value={filters.odczucie} onChange={(event) => set({ odczucie: event.target.value as CardFilters["odczucie"] })}><option value="">Wszystkie odczucia</option>{feelingOptions.map((item) => <option key={item} value={item}>{feelingLabel(item)}</option>)}</select>
    <select value={filters.format} onChange={(event) => set({ format: event.target.value as CardFilters["format"] })}><option value="">Wszystkie formaty</option>{contentFormats.map((item) => <option key={item} value={item}>{item}</option>)}</select>
    <select value={filters.etap} onChange={(event) => set({ etap: event.target.value as CardFilters["etap"] })}><option value="">Wszystkie etapy</option>{statusOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
    {active > 0 && <button type="button" className="mini-link" onClick={() => setFilters(emptyCardFilters)}><X size={12}/>Wyczyść ({active})</button>}
  </div>;
}
export function EpisodeBrowser({ episodes, octopus, topics, filters, setFilters, layout, setLayout, onOpen }: Props) {
    const cards = filterCards(episodes, filters, topics, octopus);
    const area = (card: Episode) => octopus.macki.find((arm) => arm.id === card.mackaId)?.nazwa ?? "bez obszaru";
    const tile = (card: Episode) => <button key={card.id} className="eb-card" onClick={() => onOpen(card.id)}>
    <span className="eb-card-top"><Chip format={card.formatTresci}/><em>{statusLabel(card.status)}</em></span>
    <strong>{card.tytul_roboczy || card.tytul_yt || "Bez tytułu"}</strong>
    <small>{area(card)}{topicOfCard(card, topics) ? ` › ${topicOfCard(card, topics)!.tytul}` : ""}</small>
    <span className="eb-card-foot"><span>{feelingLabel(feelingOfCard(card, topics))}</span>{card.tydzien && <span>{card.tydzien}</span>}</span>
  </button>;
    const groups = layout === "obszary"
        ? [...octopus.macki.map((arm, index) => ({ id: arm.id, title: `${index + 1}. ${arm.nazwa}`, list: cards.filter((card) => card.mackaId === arm.id) })), { id: "", title: "Bez obszaru", list: cards.filter((card) => !octopus.macki.some((arm) => arm.id === card.mackaId)) }]
        : statuses.map((item) => ({ id: item.id, title: item.label, list: cards.filter((card) => card.status === item.id) }));
    const views: [
        CardLayout,
        string,
        typeof LayoutGrid
    ][] = [["kafelki", "Kafelki", LayoutGrid], ["tabela", "Tabela", Table2], ["obszary", "Wg obszarów", Network], ["etapy", "Wg etapów", Columns3]];
    return <section className="workspace-card eb">
    <div className="eb-head"><h3><FileText size={16}/>Wszystkie karty<span>{cards.length}{cards.length !== episodes.length ? ` z ${episodes.length}` : ""}</span></h3>
      <span className="eb-views">{views.map(([id, label, Icon]) => <button key={id} className={layout === id ? "is-on" : ""} onClick={() => setLayout(id)} title={label}><Icon size={14}/><span>{label}</span></button>)}</span></div>
    <CardFilterBar episodes={episodes} octopus={octopus} topics={topics} filters={filters} setFilters={setFilters}/>
    {!cards.length ? <p className="eb-empty">{episodes.length ? "Żadna karta nie pasuje do filtrów." : "Brak kart. Utwórz pierwszą przyciskiem „Nowa karta” albo z przyssawki w Ośmiornicy."}</p>
            : layout === "kafelki" ? <div className="eb-grid">{cards.map(tile)}</div>
                : layout === "tabela" ? <div className="eb-table-wrap"><table className="eb-table"><thead><tr><th>Tytuł</th><th>Obszar</th><th>Przyssawka</th><th>Odczucie</th><th>Format</th><th>Etap</th><th>Tydzień</th></tr></thead>
        <tbody>{cards.map((card) => <tr key={card.id} onClick={() => onOpen(card.id)}><td><strong>{card.tytul_roboczy || "Bez tytułu"}</strong></td><td>{area(card)}</td><td>{topicOfCard(card, topics)?.tytul ?? "—"}</td><td>{feelingLabel(feelingOfCard(card, topics))}</td><td><Chip format={card.formatTresci}/></td><td>{statusLabel(card.status)}</td><td>{card.tydzien}</td></tr>)}</tbody></table></div>
                    : <div className="eb-columns">{groups.filter((group) => group.list.length || layout === "etapy").map((group) => <div key={group.id || "brak"} className="eb-column"><h4>{group.title}<span>{group.list.length}</span></h4>{group.list.map(tile)}</div>)}</div>}
  </section>;
}
