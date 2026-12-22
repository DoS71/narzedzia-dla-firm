import { useState } from "react";
import { ArrowLeft, ChevronRight, FileText, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { cardMatchesTitle, contentFormats, feelingTypes, formatColor, isApproved, statuses, topicCards, type ContentFormat, type Episode, type Feeling, type FeelingTitle, type FeelingType, type FunnelLevel, type Octopus, type Topic } from "./contentFormat";
export type { FunnelLevel };
type Props = {
    octopus: Octopus;
    topics: Topic[];
    episodes: Episode[];
    level: FunnelLevel;
    armId: string;
    topicId: string;
    feeling: FeelingType;
    go: (level: FunnelLevel, ids?: {
        armId?: string;
        topicId?: string;
        feeling?: FeelingType;
    }) => void;
    onOpen: (id: string) => void;
    onMakeCard: (topic: Topic, idea: FeelingTitle) => void;
    onApprove: (topicId: string, approved: boolean) => void;
    onUpdateTopic: (topicId: string, change: (topic: Topic) => Topic) => void;
    onUpdateArm: (armId: string, field: "nazwa" | "problem", value: string) => void;
    onRelinkCard: (cardId: string, title: string) => void;
};
const feelingsOf = (topic?: Topic) => topic?.odczucia ?? [];
const filled = (feeling?: Feeling) => Boolean(feeling && (feeling.cytat.trim() || feeling.tytuly.some((title) => title.tytul.trim())));
const feelingCards = (topic: Topic, feeling: Feeling | undefined, episodes: Episode[]) => feeling ? topicCards(topic, episodes).filter((card) => feeling.tytuly.some((title) => cardMatchesTitle(card, title.tytul))) : [];
const usedFormats = (topic: Topic, feeling: FeelingType, skip: number) => new Set((topic.odczucia ?? []).filter((entry) => entry.typ === feeling).flatMap((entry) => entry.tytuly.filter((_, i) => i !== skip).map((title) => title.format)));
const titleCount = (topic: Topic) => (topic.odczucia ?? []).reduce((sum, entry) => sum + entry.tytuly.filter((title) => title.tytul.trim()).length, 0);
const ofCards = (cards: number, titles: number) => `${cards}/${Math.max(cards, titles)} kart`;
const statusLabel = (status: string) => statuses.find((item) => item.id === status)?.label ?? status;
function FormatChip({ format }: {
    format: ContentFormat;
}) {
    return <span className="of-format" style={{ ["--c" as string]: formatColor(format) }}>{format}</span>;
}
function Cards({ title, cards, empty, onOpen }: {
    title: string;
    cards: Episode[];
    empty: string;
    onOpen: (id: string) => void;
}) {
    return <section className="of-cards">
    <h4><FileText size={14}/>{title}<span>{cards.length}</span></h4>
    {cards.length ? <div className="of-card-grid">{cards.map((card) => <button key={card.id} className="of-card" onClick={() => onOpen(card.id)}>
      <strong>{card.tytul_roboczy || card.tytul_yt || "Bez tytułu"}</strong>
      <span className="of-card-meta">{card.formatTresci && <FormatChip format={card.formatTresci}/>}<em>{statusLabel(card.status)}</em>{card.tydzien && <small>{card.tydzien}</small>}</span>
    </button>)}</div> : <p className="of-empty">{empty}</p>}
  </section>;
}
export function Approve({ topic, onApprove }: {
    topic: Topic;
    onApprove: (topicId: string, approved: boolean) => void;
}) {
    const on = isApproved(topic);
    return <label className={`of-approve ${on ? "is-on" : ""}`} onClick={(event) => event.stopPropagation()} title="Sprawdziłem i zatwierdzam ten temat">
    <input type="checkbox" checked={on} onChange={(event) => onApprove(topic.id, event.target.checked)}/>{on ? "zatwierdzony" : "zatwierdź"}</label>;
}
function Edit({ value, onSave, placeholder, multiline, className }: {
    value: string;
    onSave: (value: string) => void;
    placeholder: string;
    multiline?: boolean;
    className?: string;
}) {
    const [draft, setDraft] = useState<string | null>(null);
    if (draft === null)
        return <span className={`of-edit ${className ?? ""} ${value.trim() ? "" : "is-empty"}`} role="button" tabIndex={0} title="Kliknij, żeby edytować" onClick={(event) => { event.stopPropagation(); setDraft(value); }} onKeyDown={(event) => { if (event.key === "Enter")
            setDraft(value); }}>{value.trim() || placeholder}<Pencil size={12}/></span>;
    const done = () => { if (draft.trim() !== value.trim())
        onSave(draft.trim()); setDraft(null); };
    const keys = (event: React.KeyboardEvent) => { if (event.key === "Escape")
        setDraft(null); if (event.key === "Enter" && (!multiline || event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        done();
    } };
    return multiline ? <textarea className={`of-edit-field ${className ?? ""}`} autoFocus rows={2} value={draft} placeholder={placeholder} onChange={(event) => setDraft(event.target.value)} onBlur={done} onKeyDown={keys} onClick={(event) => event.stopPropagation()}/>
        : <input className={`of-edit-field ${className ?? ""}`} autoFocus value={draft} placeholder={placeholder} onChange={(event) => setDraft(event.target.value)} onBlur={done} onKeyDown={keys} onClick={(event) => event.stopPropagation()}/>;
}
function FeelingMeter({ topic }: {
    topic: Topic;
}) {
    return <span className="of-meter" title="Odczucia z tytułami">{feelingTypes.map((type) => <i key={type} className={filled(feelingsOf(topic).find((item) => item.typ === type)) ? "is-on" : ""}/>)}</span>;
}
export function OctopusFunnel({ octopus, topics, episodes, level, armId, topicId, feeling, go, onOpen, onMakeCard, onApprove, onUpdateTopic, onUpdateArm, onRelinkCard }: Props) {
    const arms = octopus.macki;
    const arm = arms.find((item) => item.id === armId);
    const armIndex = arms.findIndex((item) => item.id === armId);
    const armTopics = topics.filter((item) => item.mackaId === arm?.id).sort((a, b) => Number(Boolean(a.mocny)) - Number(Boolean(b.mocny)));
    const topic = topics.find((item) => item.id === topicId);
    const currentFeeling = feelingsOf(topic).find((item) => item.typ === feeling);
    const setFeeling = (change: (entry: Feeling) => Feeling) => topic && onUpdateTopic(topic.id, (item) => {
        const list = feelingsOf(item);
        const existing = list.find((entry) => entry.typ === feeling) ?? { typ: feeling, cytat: "", tytuly: [] };
        return { ...item, odczucia: [...list.filter((entry) => entry.typ !== feeling), change(existing)].sort((a, b) => feelingTypes.indexOf(a.typ) - feelingTypes.indexOf(b.typ)) };
    });
    const back = () => go(level === "odczucie" ? "temat" : level === "temat" ? "obszar" : "obszary");
    return <section className="workspace-card of">
    <nav className="of-crumbs">
      {level !== "obszary" && <button className="icon-button" onClick={back} aria-label="Wróć"><ArrowLeft size={15}/></button>}
      <button className={level === "obszary" ? "is-on" : ""} onClick={() => go("obszary")}>Ośmiornica</button>
      {arm && level !== "obszary" && <><ChevronRight size={13}/><button className={level === "obszar" ? "is-on" : ""} onClick={() => go("obszar")}>{arm.nazwa || `Obszar ${armIndex + 1}`}</button></>}
      {topic && (level === "temat" || level === "odczucie") && <><ChevronRight size={13}/><button className={level === "temat" ? "is-on" : ""} onClick={() => go("temat")}>{topic.tytul}</button></>}
      {level === "odczucie" && <><ChevronRight size={13}/><button className="is-on">{feeling}</button></>}
    </nav>

    {level === "obszary" && <div className="of-grid of-areas">{arms.map((item, index) => {
                const list = topics.filter((entry) => entry.mackaId === item.id);
                const cards = episodes.filter((entry) => entry.mackaId === item.id).length;
                const withFeelings = list.filter((entry) => feelingsOf(entry).some(filled)).length;
                return <button key={item.id} className="of-tile" onClick={() => go("obszar", { armId: item.id })}>
        <span className="of-num">{index + 1}</span>
        <strong>{item.nazwa || `Obszar ${index + 1}`}</strong>
        <p>{item.problem || "Bez opisanego problemu odbiorcy."}</p>
        <span className="of-stats"><b>{list.length}</b> przyssawek · <b>{withFeelings}</b> z odczuciami · <b>{ofCards(cards, list.reduce((sum, entry) => sum + titleCount(entry), 0))}</b></span>
        <span className="of-bar"><em style={{ width: `${list.length ? (withFeelings / list.length) * 100 : 0}%` }}/></span>
      </button>;
            })}</div>}

    {level === "obszar" && arm && <>
      <header className="of-head"><span className="of-num">{armIndex + 1}</span><div><span className="of-count-chip" title="karty odcinków / tytuły w formatach">{ofCards(episodes.filter((item) => item.mackaId === arm.id).length, armTopics.reduce((sum, item) => sum + titleCount(item), 0))}</span><h3><Edit value={arm.nazwa} placeholder="Nazwa obszaru" onSave={(value) => onUpdateArm(arm.id, "nazwa", value)}/></h3><p><Edit value={arm.problem} placeholder="Dopisz problem odbiorcy" multiline onSave={(value) => onUpdateArm(arm.id, "problem", value)}/></p>
        {(arm.produkty?.length ?? 0) > 0 && <div className="of-chips"><small>prowadzi do</small>{arm.produkty!.map((product) => <span key={product}>{product}</span>)}</div>}</div></header>
      <h4 className="of-sub">Przyssawki<span>{armTopics.length}</span><small>Kliknij przyssawkę, żeby zobaczyć jej odczucia i karty odcinków.</small></h4>
      <div className="of-grid of-topics">{armTopics.map((item) => {
                const cards = topicCards(item, episodes).length;
                return <div key={item.id} role="button" tabIndex={0} className={`of-tile of-topic ${item.mocny ? "is-strong" : ""} ${isApproved(item) ? "is-approved" : ""} ${item.status === "pomysł" && !isApproved(item) ? "is-idea" : ""}`} onClick={() => go("temat", { topicId: item.id })} onKeyDown={(event) => { if (event.key === "Enter")
                    go("temat", { topicId: item.id }); }}>
          <span className="of-topic-top"><Approve topic={item} onApprove={onApprove}/>{item.mocny && <span className="of-strong"><Star size={11}/>{(item.wzmocnienia ?? []).join(", ") || "mocna"}</span>}</span>
          <strong>{item.tytul}</strong>
          {item.problem && <p>{item.problem}</p>}
          <span className="of-topic-foot"><FeelingMeter topic={item}/><small className={cards ? "has-cards" : ""}>{ofCards(cards, titleCount(item))}</small></span>
        </div>;
            })}</div>
      {!armTopics.length && <p className="of-empty">W tym obszarze nie ma jeszcze przyssawek — dodasz je niżej w sekcji 3.</p>}
      <Cards title="Karty odcinków z tego obszaru" cards={episodes.filter((item) => item.mackaId === arm.id)} empty="Z tego obszaru nie ma jeszcze kart odcinków." onOpen={onOpen}/>
    </>}

    {level === "temat" && topic && <>
      <header className={`of-head ${isApproved(topic) ? "is-approved" : ""}`}><div><span className="of-topic-top"><Approve topic={topic} onApprove={onApprove}/><span className="of-count-chip" title="karty odcinków / tytuły w formatach">{ofCards(topicCards(topic, episodes).length, titleCount(topic))}</span><span className={`of-status is-${topic.status.replace(" ", "-")}`}>{topic.status}</span>{topic.mocny && <span className="of-strong"><Star size={11}/>{(topic.wzmocnienia ?? []).join(", ") || "mocna"}</span>}{topic.zrodlo && <small>{topic.zrodlo}</small>}</span>
        <h3><Edit value={topic.tytul} placeholder="Tytuł przyssawki" onSave={(value) => value && onUpdateTopic(topic.id, (item) => ({ ...item, tytul: value }))}/></h3><p><Edit value={topic.problem} placeholder="Dopisz problem odbiorcy" multiline onSave={(value) => onUpdateTopic(topic.id, (item) => ({ ...item, problem: value }))}/></p></div></header>
      <h4 className="of-sub">Odczucia<span>{feelingsOf(topic).filter(filled).length} / 10</span><small>Kliknij odczucie, żeby zobaczyć jego tytuły i karty odcinków.</small></h4>
      <div className="of-grid of-feelings">{feelingTypes.map((type) => {
                const entry = feelingsOf(topic).find((item) => item.typ === type);
                const cards = feelingCards(topic, entry, episodes).length;
                const titles = (entry?.tytuly ?? []).filter((title) => title.tytul.trim());
                return <button key={type} className={`of-tile of-feeling ${filled(entry) ? "" : "is-empty"}`} onClick={() => go("odczucie", { feeling: type })}>
          <span className="of-feeling-top"><b>{type}</b>{(titles.length > 0 || cards > 0) && <small className={cards ? "" : "is-zero"}>{ofCards(cards, titles.length)}</small>}</span>
          {entry?.cytat ? <q>{entry.cytat.replace(/^[„"]|[”"]$/g, "")}</q> : <p>Brak zdania klienta.</p>}
          {titles.length > 0 && <ul>{titles.map((title, index) => <li key={index}><FormatChip format={title.format}/>{title.tytul}</li>)}</ul>}
        </button>;
            })}</div>
      <Cards title="Karty odcinków z tej przyssawki" cards={topicCards(topic, episodes)} empty="Ta przyssawka nie ma jeszcze kart odcinków. Wejdź w odczucie i zrób kartę z tytułu." onOpen={onOpen}/>
    </>}

    {level === "odczucie" && topic && <>
      <header className="of-head of-feeling-head"><div><small>{topic.tytul}</small><h3>{feeling}</h3>
        <blockquote><Edit value={currentFeeling?.cytat ?? ""} placeholder="Wpisz zdanie klienta, jego słowami" multiline onSave={(value) => setFeeling((entry) => ({ ...entry, cytat: value }))}/></blockquote></div></header>
      <h4 className="of-sub">Tytuły w formatach<span>{(currentFeeling?.tytuly ?? []).filter((title) => title.tytul.trim()).length}</span><small>Kliknij tytuł, żeby go zmienić.</small></h4>
      <ul className="of-titles">{(currentFeeling?.tytuly ?? []).map((title, index) => {
                const card = title.tytul.trim() ? topicCards(topic, episodes).find((item) => cardMatchesTitle(item, title.tytul)) : undefined;
                const taken = usedFormats(topic, feeling, index);
                const change = (patch: Partial<FeelingTitle>) => setFeeling((entry) => ({ ...entry, tytuly: entry.tytuly.map((item, i) => i === index ? { ...item, ...patch } : item) }));
                return <li key={index}>
          <select className={`of-format-pick ${taken.has(title.format) ? "is-duplicate" : ""}`} title={taken.has(title.format) ? "Ten format jest już użyty w tym odczuciu — wybierz inny" : "Format — każdy tylko raz w przyssawce"} style={{ ["--c" as string]: formatColor(title.format) }} value={title.format} onChange={(event) => change({ format: event.target.value as ContentFormat })}>{contentFormats.map((format) => <option key={format} value={format} disabled={taken.has(format) && format !== title.format}>{format}{taken.has(format) && format !== title.format ? " — już użyty" : ""}</option>)}</select>
          <Edit className="of-title-edit" value={title.tytul} placeholder="Wpisz tytuł" onSave={(value) => { change({ tytul: value }); if (card && value)
                    onRelinkCard(card.id, value); }}/>
          {card ? <button className="secondary-button compact-button" onClick={() => onOpen(card.id)}><FileText size={13}/>Otwórz kartę</button>
                        : title.tytul.trim() ? <button className="primary-button compact-button" onClick={() => onMakeCard(topic, title)}><Plus size={13}/>Zrób kartę</button> : null}
          <button className="icon-button" onClick={() => { if (!card || window.confirm("Ten tytuł ma kartę odcinka — usunąć sam tytuł? Karta zostanie."))
                    setFeeling((entry) => ({ ...entry, tytuly: entry.tytuly.filter((_, i) => i !== index) })); }} aria-label="Usuń tytuł"><Trash2 size={13}/></button>
        </li>;
            })}</ul>
      {(() => {
                const free = contentFormats.find((format) => !usedFormats(topic, feeling, -1).has(format));
                return free ? <button className="mini-add of-add-title" onClick={() => setFeeling((entry) => ({ ...entry, tytuly: [...entry.tytuly, { format: free, tytul: "" }] }))}><Plus size={12}/>tytuł</button>
                    : <p className="of-empty">Wszystkie formaty są już użyte w tym odczuciu.</p>;
            })()}
      <Cards title="Karty odcinków z tego odczucia" cards={feelingCards(topic, currentFeeling, episodes)} empty="Z tego odczucia nie ma jeszcze kart odcinków." onOpen={onOpen}/>
    </>}
  </section>;
}
