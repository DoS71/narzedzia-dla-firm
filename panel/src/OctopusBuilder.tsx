import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, FileText, Plus, Star, Trash2, X } from "lucide-react";
import { newId } from "./store";
import { contentFormats, feelingTypes, funnelMemory, formatColor, formatExamples, OCTOPUS_TARGET, strongD, type ContentFormat, type Episode, type Feeling, type FeelingTitle, type FeelingType, type Octopus, type StrongD, type Topic } from "./contentFormat";
import { OctopusFunnel, type FunnelLevel } from "./OctopusFunnel";
type Props = {
    octopus: Octopus;
    setOctopus: (next: (current: Octopus) => Octopus) => void;
    topics: Topic[];
    setTopics: (next: (current: Topic[]) => Topic[]) => void;
    episodes: Episode[];
    onOpen: (id: string) => void;
    onMakeCard: (topic: Topic, idea: FeelingTitle) => void;
    onRelinkCard: (cardId: string, title: string) => void;
};
const feelingsOf = (topic?: Topic) => topic?.odczucia ?? [];
const titlesCount = (topic: Topic) => feelingsOf(topic).reduce((sum, feeling) => sum + feeling.tytuly.length, 0);
function Toggle({ title, hint, open, children }: {
    title: string;
    hint?: string;
    open?: boolean;
    children: ReactNode;
}) {
    return <details className="studio-section studio-toggle ob-toggle" open={open}><summary><span>{title}{hint && <small>{hint}</small>}</span><ChevronDown size={16}/></summary>{children}</details>;
}
function Tips({ items }: {
    items: string[];
}) {
    return <ul className="ob-tips">{items.map((item) => <li key={item}>{item}</li>)}</ul>;
}
export function OctopusBuilder({ octopus, setOctopus, topics, setTopics, episodes, onOpen, onMakeCard, onRelinkCard }: Props) {
    const arms = octopus.macki;
    const [armId, setArmId] = useState(() => funnelMemory.armId ?? (arms.find((item) => topics.some((topic) => topic.mackaId === item.id && topic.odczucia?.length)) ?? arms[0])?.id ?? "");
    const [topicId, setTopicId] = useState(funnelMemory.topicId);
    const [feeling, setFeeling] = useState<FeelingType>(funnelMemory.feeling);
    const [newTopic, setNewTopic] = useState("");
    const [level, setLevel] = useState<FunnelLevel>(funnelMemory.level);
    const go = (next: FunnelLevel, ids: {
        armId?: string;
        topicId?: string;
        feeling?: FeelingType;
    } = {}) => {
        if (ids.armId !== undefined) {
            setArmId(ids.armId);
            setTopicId("");
            funnelMemory.armId = ids.armId;
            funnelMemory.topicId = "";
        }
        if (ids.topicId !== undefined) {
            setTopicId(ids.topicId);
            funnelMemory.topicId = ids.topicId;
        }
        if (ids.feeling !== undefined) {
            setFeeling(ids.feeling);
            funnelMemory.feeling = ids.feeling;
        }
        setLevel(next);
        funnelMemory.level = next;
    };
    const arm = arms.find((item) => item.id === armId) ?? arms[0];
    const armTopics = topics.filter((topic) => topic.mackaId === arm?.id);
    const topic = armTopics.find((item) => item.id === topicId) ?? armTopics[0];
    const currentFeeling = feelingsOf(topic).find((item) => item.typ === feeling);
    const takenFormats = (skip: number) => new Set(feelingsOf(topic).filter((entry) => entry.typ === feeling).flatMap((entry) => entry.tytuly.filter((_, i) => i !== skip).map((title) => title.format)));
    const updateTopic = (id: string, change: (topic: Topic) => Topic) => setTopics((current) => current.map((item) => item.id === id ? change(item) : item));
    const updateFeeling = (type: FeelingType, change: (feeling: Feeling) => Feeling) => topic && updateTopic(topic.id, (item) => {
        const list = feelingsOf(item);
        const existing = list.find((entry) => entry.typ === type) ?? { typ: type, cytat: "", tytuly: [] };
        const next = change(existing);
        return { ...item, odczucia: [...list.filter((entry) => entry.typ !== type), next].sort((a, b) => feelingTypes.indexOf(a.typ) - feelingTypes.indexOf(b.typ)) };
    });
    const addTopic = () => { const title = newTopic.trim(); if (!title || !arm)
        return; const id = `temat-${newId()}`; setTopics((current) => [...current, { id, tytul: title, mackaId: arm.id, problem: "", zrodlo: "", priorytet: "średni", status: "pomysł", odczucia: [] }]); setNewTopic(""); setTopicId(id); };
    const addArm = () => setOctopus((current) => current.macki.length >= OCTOPUS_TARGET.obszary ? current : { ...current, macki: [...current.macki, { id: `ramie-${newId()}`, nazwa: "Nowy obszar", problem: "", receptory: { odczucia: "", zalezy: "", obiekcje: "" }, produkty: [] }] });
    const setArm = (id: string, field: "nazwa" | "problem", value: string) => setOctopus((current) => ({ ...current, macki: current.macki.map((item) => item.id === id ? { ...item, [field]: value } : item) }));
    const allFeelings = topics.reduce((sum, item) => sum + feelingsOf(item).filter((entry) => entry.cytat || entry.tytuly.length).length, 0);
    const allTitles = topics.reduce((sum, item) => sum + titlesCount(item), 0);
    const counters: [
        string,
        number,
        number
    ][] = [
        ["obszarów", arms.length, OCTOPUS_TARGET.obszary], ["tematów", topics.length, OCTOPUS_TARGET.obszary * OCTOPUS_TARGET.tematy],
        ["mocnych", topics.filter((item) => item.mocny).length, OCTOPUS_TARGET.obszary * OCTOPUS_TARGET.mocne], ["odczuć", allFeelings, OCTOPUS_TARGET.obszary * OCTOPUS_TARGET.tematy * OCTOPUS_TARGET.odczucia],
    ];
    return <div className="ob">
    <section className="workspace-card ob-formula">
      <div className="ob-equation">
        <span><b>{OCTOPUS_TARGET.obszary}</b><small>obszarów</small></span><i>×</i><span><b>{OCTOPUS_TARGET.tematy}</b><small>tematów (10 + 5 mocnych)</small></span><i>×</i><span><b>{OCTOPUS_TARGET.odczucia}</b><small>odczuć</small></span><i>=</i><span className="is-result"><b>{OCTOPUS_TARGET.obszary * OCTOPUS_TARGET.tematy * OCTOPUS_TARGET.odczucia}</b><small>pomysłów</small></span>
      </div>
      <div className="ob-progress">{counters.map(([label, value, target]) => <div key={label}><span>{label}</span><strong>{value}<small> / {target}</small></strong><i><em style={{ width: `${Math.min(100, (value / target) * 100)}%` }}/></i></div>)}
        <div><span>tytułów w formatach</span><strong>{allTitles}</strong></div></div>
    </section>

    <OctopusFunnel octopus={octopus} topics={topics} episodes={episodes} level={level} armId={arm?.id ?? ""} topicId={topic?.id ?? ""} feeling={feeling} go={go} onOpen={onOpen} onMakeCard={onMakeCard} onApprove={(id, approved) => setTopics((current) => current.map((item) => item.id === id ? { ...item, zatwierdzony: approved } : item))} onUpdateTopic={updateTopic} onUpdateArm={setArm} onRelinkCard={onRelinkCard}/>

    <Toggle title="1. Głowa — grupa docelowa" hint="dla kogo robisz treści" open={!octopus.idealny_klient}>
      <label className="ob-q">Czym się zajmujesz?<textarea rows={2} value={octopus.czym_sie_zajmuje ?? ""} onChange={(event) => setOctopus((current) => ({ ...current, czym_sie_zajmuje: event.target.value }))}/></label>
      <label className="ob-q">Kto jest twoim idealnym klientem?<textarea rows={2} value={octopus.idealny_klient ?? ""} onChange={(event) => setOctopus((current) => ({ ...current, idealny_klient: event.target.value }))}/></label>
      <label className="ob-q">Co chce osiągnąć, jaki jest jej/jego cel?<textarea rows={2} value={octopus.co_chce_osiagnac ?? ""} onChange={(event) => setOctopus((current) => ({ ...current, co_chce_osiagnac: event.target.value }))}/></label>
    </Toggle>

    <Toggle title="2. Ramiona — obszary tematyczne" hint={`${arms.length} / ${OCTOPUS_TARGET.obszary}`}>
      <Tips items={["Traktuj je jak rozdziały w podręczniku.", "Zapewniają spójność treści.", "Celujemy w 8 obszarów."]}/>
      <div className="ob-arms">{arms.map((item, index) => <div key={item.id} className="ob-arm"><b>{index + 1}</b>
        <input value={item.nazwa} onChange={(event) => setArm(item.id, "nazwa", event.target.value)} placeholder="Nazwa obszaru"/>
        <input value={item.problem} onChange={(event) => setArm(item.id, "problem", event.target.value)} placeholder="Problem odbiorcy w tym obszarze"/></div>)}</div>
      {arms.length < OCTOPUS_TARGET.obszary && <button className="secondary-button compact-button" onClick={addArm}><Plus size={13}/>Dodaj obszar</button>}
    </Toggle>

    <Toggle title="3. Przyssawki — tematy" hint={arm ? `${arm.nazwa}: ${armTopics.length} / ${OCTOPUS_TARGET.tematy}` : ""}>
      <Tips items={["Są jak podrozdziały w podręczniku.", "Może ich być 10+ w ramach jednego obszaru — u nas 15: 10 zwykłych i 5 mocnych.", "Gwiazdka = mocna przyssawka (5 na obszar)."]}/>
      <div className="pill-row ob-arm-pills">{arms.map((item, index) => <button key={item.id} className={item.id === arm?.id ? "selected" : ""} onClick={() => { setArmId(item.id); setTopicId(""); }}>{item.nazwa || `Obszar ${index + 1}`}</button>)}</div>
      <ul className="ob-topics">{armTopics.map((item) => <li key={item.id} className={item.id === topic?.id ? "is-on" : ""}>
        <button className={`ob-star-btn ${item.mocny ? "is-on" : ""}`} onClick={() => updateTopic(item.id, (entry) => ({ ...entry, mocny: !entry.mocny }))} title="Mocna przyssawka"><Star size={14}/></button>
        <input value={item.tytul} onChange={(event) => updateTopic(item.id, (entry) => ({ ...entry, tytul: event.target.value }))} onFocus={() => setTopicId(item.id)}/>
        <small>{feelingsOf(item).length} odczuć · {titlesCount(item)} tytułów</small>
        {item.odcinekId && <button className="icon-button" onClick={() => onOpen(item.odcinekId!)} title="Karta odcinka"><FileText size={13}/></button>}
        <button className="icon-button" onClick={() => { if (window.confirm(`Usunąć temat „${item.tytul}”?`))
            setTopics((current) => current.filter((entry) => entry.id !== item.id)); }} aria-label="Usuń temat"><Trash2 size={13}/></button>
      </li>)}</ul>
      <form className="ob-add" onSubmit={(event) => { event.preventDefault(); addTopic(); }}><input value={newTopic} onChange={(event) => setNewTopic(event.target.value)} placeholder="Nowy temat w tym obszarze…"/><button className="primary-button compact-button"><Plus size={13}/>Dodaj</button></form>
    </Toggle>

    <Toggle title="4. Mocne przyssawki — wzbogacanie treści" hint="5 × D">
      <ul className="ob-d">{strongD.map(([name, text]) => <li key={name}><b>{name}</b> — {text}</li>)}</ul>
      {topic ? <div className="ob-d-pick"><span>Temat: <b>{topic.tytul}</b></span>{strongD.map(([name]) => {
                const on = topic.wzmocnienia?.includes(name) ?? false;
                return <label key={name} className={on ? "is-on" : ""}><input type="checkbox" checked={on} onChange={() => updateTopic(topic.id, (entry) => ({ ...entry, mocny: true, wzmocnienia: on ? (entry.wzmocnienia ?? []).filter((item) => item !== name) : [...(entry.wzmocnienia ?? []), name as StrongD] }))}/>{name}</label>;
            })}</div> : <p className="ob-empty">Wybierz temat w drzewie albo w sekcji 3.</p>}
    </Toggle>

    <Toggle title="5. Receptory czuciowe — zrozumienie klienta" hint="10 odczuć na temat">
      <Tips items={["Jakie są odczucia klienta związane z tematem?", "Na czym naprawdę mu zależy?", "Jakie ma obiekcje?", "Zapisz zdanie tak, jak powiedziałby je klient — a potem przekuj je w tytuły w różnych formatach."]}/>
      {topic ? <>
        <p className="ob-for">Temat: <b>{topic.tytul}</b></p>
        <div className="pill-row ob-feel-pills">{feelingTypes.map((type) => <button key={type} className={type === feeling ? "selected" : ""} onClick={() => setFeeling(type)}>{type}{feelingsOf(topic).some((item) => item.typ === type) && <i className="ob-has"/>}</button>)}</div>
        <label className="ob-q">{feeling[0].toUpperCase() + feeling.slice(1)} — co mówi klient?<textarea rows={2} value={currentFeeling?.cytat ?? ""} onChange={(event) => updateFeeling(feeling, (item) => ({ ...item, cytat: event.target.value }))} placeholder="„Boję się, że…”"/></label>
        <div className="ob-title-list">{(currentFeeling?.tytuly ?? []).map((title, index) => <div key={index} className="ob-title-row">
          <select value={title.format} onChange={(event) => updateFeeling(feeling, (item) => ({ ...item, tytuly: item.tytuly.map((entry, position) => position === index ? { ...entry, format: event.target.value as ContentFormat } : entry) }))}>{contentFormats.map((format) => { const taken = takenFormats(index).has(format) && format !== title.format; return <option key={format} value={format} disabled={taken}>{format}{taken ? " — już użyty" : ""}</option>; })}</select>
          <span className="ob-arrow"><ChevronRight size={14}/></span>
          <input value={title.tytul} onChange={(event) => updateFeeling(feeling, (item) => ({ ...item, tytuly: item.tytuly.map((entry, position) => position === index ? { ...entry, tytul: event.target.value } : entry) }))} placeholder={formatExamples[title.format]}/>
          <button className="icon-button" onClick={() => updateFeeling(feeling, (item) => ({ ...item, tytuly: item.tytuly.filter((_, position) => position !== index) }))} aria-label="Usuń tytuł"><X size={13}/></button>
        </div>)}</div>
        <button className="secondary-button compact-button" disabled={!contentFormats.some((format) => !takenFormats(-1).has(format))} onClick={() => { const free = contentFormats.find((format) => !takenFormats(-1).has(format)); if (free)
            updateFeeling(feeling, (item) => ({ ...item, tytuly: [...item.tytuly, { format: free, tytul: "" }] })); }}><Plus size={13}/>Tytuł w kolejnym formacie</button>
      </> : <p className="ob-empty">Najpierw dodaj temat w sekcji 3.</p>}
    </Toggle>

    <Toggle title="6. Formaty treści" hint="21 sprawdzonych formatów">
      <p className="tiny-note">Jedno odczucie można pokazać w wielu formatach — każdy format to osobny tytuł.</p>
      <ul className="ob-formats">{contentFormats.map((format) => <li key={format}><em style={{ background: formatColor(format) }}/><b>{format}</b><span>{formatExamples[format]}</span></li>)}</ul>
    </Toggle>
  </div>;
}
