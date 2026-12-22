import { useMemo, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, ExternalLink, Star, FileSpreadsheet, Link2, MapPin, MessageSquare, Phone, Plus, RefreshCw, Search, Trash2, UserPlus, X } from "lucide-react";
import { api, isoDate, newId, useStoredState } from "./store";
import { countries, firstLink, normStatus, parseSheetUrl, sheetUrl, siteCategories, smsLink, telLink, topics, type Client, type ClientEntry, type Country, type Field, type GoogleStatus, type Lead, type LeadSheet, type Topic } from "./clients";
export function Flag({ country }: {
    country: Country;
}) {
    return <svg className="client-flag" viewBox="0 0 3 2" width="18" height="12" role="img" aria-label={countries.find((item) => item.id === country)?.label}>
    {country === "PL" ? <><rect width="3" height="1" fill="#fff"/><rect y="1" width="3" height="1" fill="#dc143c"/></>
            : <><rect width="3" height="0.67" fill="#000"/><rect y="0.67" width="3" height="0.67" fill="#dd0000"/><rect y="1.33" width="3" height="0.67" fill="#ffce00"/></>}
  </svg>;
}
export function TopicTag({ topic }: {
    topic?: Topic;
}) {
    const item = topics.find((one) => one.id === topic);
    if (!item)
        return null;
    const Icon = item.icon;
    return <span className={`client-topic is-${item.id}`} title={item.hint}><Icon size={12}/>{item.label}</span>;
}
const categoryClass = (category: string) => (category.startsWith("nie ma") ? "is-none" : category.startsWith("słaba") ? "is-weak" : category.startsWith("dobra") ? "is-good" : "");
function CategoryTag({ category }: {
    category: string;
}) { return category ? <span className={`lead-cat ${categoryClass(category)}`}>{category}</span> : <span className="tiny-note">—</span>; }
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const mapsLink = (lead: Lead) => (/google\.[a-z.]+\/maps|maps\.google|maps\.app\.goo/.test(lead.portal) ? firstLink(lead.portal) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lead.name} ${lead.address}`)}`);
type Write = (lead: Lead, field: Field, value: string | boolean) => Promise<void>;
export type Pipe = "do-napisania" | "napisane" | "rozmowy" | "realizacja" | "zakonczone" | "odmowa";
export const pipes: {
    id: Pipe;
    label: string;
}[] = [
    { id: "do-napisania", label: "Do napisania" }, { id: "napisane", label: "Napisane" }, { id: "rozmowy", label: "W trakcie rozmów" },
    { id: "realizacja", label: "W realizacji" }, { id: "zakonczone", label: "Zakończone" }, { id: "odmowa", label: "Odmowa" },
];
export function pipeOf(lead: Lead, client?: Client): Pipe {
    if (client)
        return normStatus(client.status) === "Zakończony" ? "zakonczone" : "realizacja";
    if (lead.decision === "V")
        return "realizacja";
    if (lead.decision === "X")
        return "odmowa";
    if (lead.called || lead.waiting)
        return "rozmowy";
    return lead.sent ? "napisane" : "do-napisania";
}
const pipeFields = (pipe: Pipe): Partial<Record<Field, string | boolean>> => pipe === "do-napisania" ? { sent: false, called: false, waiting: false, decision: "" }
    : pipe === "napisane" ? { sent: true, called: false, waiting: false, decision: "" }
        : pipe === "rozmowy" ? { sent: true, waiting: true, decision: "" }
            : pipe === "odmowa" ? { sent: true, waiting: false, decision: "X" } : { sent: true, waiting: false, decision: "V" };
function PipeTag({ pipe }: {
    pipe: Pipe;
}) { return <span className={`lead-pipe is-${pipe}`}>{pipes.find((item) => item.id === pipe)?.label}</span>; }
type Props = {
    leads: Lead[];
    sheets: LeadSheet[];
    setSheets: (next: (current: LeadSheet[]) => LeadSheet[]) => void;
    status: GoogleStatus | null;
    google: boolean;
    fetchedAt: Record<string, string>;
    errors: Record<string, string>;
    busy: boolean;
    reload: () => void;
    setCell: Write;
    clients: Client[];
    onAddClient: (lead: Lead) => void;
    onOpenClient: (id: string) => void;
    onWanted: (lead: Lead) => void;
    onUnwanted: (lead: Lead) => void;
    onClientStatus: (lead: Lead, status: "W realizacji" | "Zakończony") => void;
};
function LeadHistory({ leadKey }: {
    leadKey: string;
}) {
    const [all, setAll] = useStoredState<Record<string, ClientEntry[]>>("klienci:leady-historia", {});
    const [date, setDate] = useState(isoDate());
    const [text, setText] = useState("");
    const list = [...(all[leadKey] ?? [])].sort((a, b) => b.date.localeCompare(a.date));
    const add = (event: FormEvent) => { event.preventDefault(); const value = text.trim(); if (!value)
        return; setAll((current) => ({ ...current, [leadKey]: [...(current[leadKey] ?? []), { id: newId(), date: date || isoDate(), text: value }] })); setText(""); };
    const remove = (id: string) => setAll((current) => ({ ...current, [leadKey]: (current[leadKey] ?? []).filter((item) => item.id !== id) }));
    const pl = (value: string) => value.split("-").reverse().join(".");
    return <section className="todo-detail-box"><h4>Co zrobione {list.length > 0 && <small>{list.length}</small>}</h4>
    <form className="todo-detail-add" onSubmit={add}><input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Data"/><input value={text} onChange={(event) => setText(event.target.value)} placeholder="Np. rozmowa z właścicielką — spotkanie 7 grudnia"/><button className="secondary-button compact-button" type="submit"><Plus size={13}/>Dodaj</button></form>
    <ul className="todo-detail-log">{list.map((item) => <li key={item.id} className={item.date > isoDate() ? "is-future" : ""}><small>{pl(item.date)}</small><span>{item.text}</span><button type="button" className="icon-button" onClick={() => remove(item.id)} aria-label="Usuń wpis"><Trash2 size={13}/></button></li>)}</ul>
    {!list.length && <p className="tiny-note">Tu zapisujesz, co zostało zrobione i kiedy — rozmowy, spotkania, ustalenia (data może być też w przyszłości).</p>}
  </section>;
}
function LeadModal({ lead, client, write, pipe, setPipe, onClose, onAddClient, onOpenClient }: {
    lead: Lead;
    client?: Client;
    write: (field: Field, value: string | boolean) => void;
    pipe: Pipe;
    setPipe: (pipe: Pipe) => void;
    onClose: () => void;
    onAddClient: () => void;
    onOpenClient: (id: string) => void;
}) {
    const [note, setNote] = useState(lead.note);
    const [copied, setCopied] = useState(false);
    const copy = () => { void navigator.clipboard?.writeText(lead.message).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }).catch(() => undefined); };
    const links: {
        label: string;
        url: string;
    }[] = [
        ...(lead.demoUrl ? [{ label: "Demo strony", url: lead.demoUrl }] : []),
        ...(firstLink(lead.site) ? [{ label: "Obecna strona", url: firstLink(lead.site) }] : []),
        ...(firstLink(lead.portal) && !/google\.[a-z.]+\/maps|maps\.google/.test(lead.portal) ? [{ label: "Booking / portal", url: firstLink(lead.portal) }] : []),
        { label: "Google Maps", url: mapsLink(lead) },
    ];
    return createPortal(<div className="modal-layer" onMouseDown={onClose}><div className="form-modal wide-modal client-modal lead-modal" onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3>{lead.name}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    <div className="lead-modal-tags"><TopicTag topic={lead.sheet.topic}/><Flag country={lead.country}/>{lead.branch && <span className="tiny-note">{lead.branch}</span>}<PipeTag pipe={pipe}/><CategoryTag category={lead.category}/>{lead.ratingText && <span className="tiny-note">Google: {lead.ratingText}</span>}</div>
    <dl className="lead-facts">
      <div><dt>Telefon</dt><dd>{lead.phone ? <><a href={telLink(lead.phone)}><Phone size={12}/>{lead.phone}</a><a href={smsLink(lead.phone, lead.message)}><MessageSquare size={12}/>SMS z wiadomością</a></> : "—"}</dd></div>
      <div><dt>Adres</dt><dd>{lead.address ? <a href={mapsLink(lead)} target="_blank" rel="noreferrer"><MapPin size={12}/>{lead.address}</a> : "—"}</dd></div>
      <div><dt>Linki</dt><dd>{links.map((item) => <a key={item.label} href={item.url} target="_blank" rel="noreferrer">{item.label}<ExternalLink size={11}/></a>)}</dd></div>
      {lead.demoState && <div><dt>Demo</dt><dd>{lead.demoState}</dd></div>}
    </dl>
    <div className="lead-modal-toggles lead-pipe-pick" role="group" aria-label="Status">{pipes.map((item) => <button key={item.id} type="button" className={pipe === item.id ? `is-on is-${item.id}` : ""} onClick={() => setPipe(item.id)}>{item.label}</button>)}</div>
    {lead.message ? <section className="todo-detail-box"><h4>Wiadomość do klienta</h4><p className="lead-message">{lead.message}</p>
      <div className="lead-message-actions"><button type="button" className="secondary-button compact-button" onClick={copy}>{copied ? <Check size={13}/> : <Copy size={13}/>}{copied ? "Skopiowane" : "Kopiuj"}</button>
        {lead.phone && <a className="secondary-button compact-button" href={smsLink(lead.phone, lead.message)}><MessageSquare size={13}/>Wyślij SMS</a>}</div></section>
            : <p className="tiny-note">W arkuszu nie ma jeszcze wiadomości do tego kontaktu.</p>}
    <LeadHistory leadKey={lead.key}/>
    <label>Uwagi (zapisują się w arkuszu)<textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} onBlur={() => { if (note.trim() !== lead.note)
        write("note", note.trim()); }}/></label>
    <div className="form-actions">
      <a className="secondary-button" href={sheetUrl(lead.sheet, lead.row)} target="_blank" rel="noreferrer"><FileSpreadsheet size={14}/>W arkuszu</a>
      {client ? <button type="button" className="primary-button" onClick={() => onOpenClient(client.id)}><Check size={15}/>Karta „{normStatus(client.status)}” #{client.nr}</button>
            : <button type="button" className="primary-button" onClick={onAddClient}><UserPlus size={15}/>Do realizacji</button>}
    </div>
  </div></div>, document.body);
}
function SheetsManager({ sheets, setSheets, leads, fetchedAt, errors }: Pick<Props, "sheets" | "setSheets" | "leads" | "fetchedAt" | "errors">) {
    const [problem, setProblem] = useState("");
    const add = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const parsed = parseSheetUrl(String(form.get("url") ?? "").trim());
        if (!parsed) {
            setProblem("To nie wygląda na link do arkusza Google (docs.google.com/spreadsheets/d/…).");
            return;
        }
        const sheet: LeadSheet = { id: newId(), name: String(form.get("name") ?? "").trim() || "Arkusz", ...parsed, topic: String(form.get("topic")) as Topic, country: String(form.get("country")) as Country };
        setSheets((list) => [...list, sheet]);
        setProblem("");
        event.currentTarget.reset();
    };
    return <details className="workspace-card lead-sheets"><summary><FileSpreadsheet size={15}/>Arkusze z kontaktami <small>{sheets.length}</small></summary>
    <ul>{sheets.map((sheet) => <li key={sheet.id}>
      <span><strong>{sheet.name}</strong><TopicTag topic={sheet.topic}/><Flag country={sheet.country}/></span>
      <small className="tiny-note">{leads.filter((lead) => lead.sheet.id === sheet.id).length} kontaktów · odczyt {when(fetchedAt[sheet.id])}</small>
      {errors[sheet.id] && <small className="negative">{errors[sheet.id]}</small>}
      <span className="lead-sheet-actions"><a className="icon-button" href={sheetUrl(sheet)} target="_blank" rel="noreferrer" aria-label="Otwórz arkusz"><ExternalLink size={13}/></a>
        <button type="button" className="icon-button" aria-label="Odłącz arkusz" onClick={() => { if (window.confirm(`Odłączyć „${sheet.name}” od panelu? (arkusz w Google zostaje)`))
            setSheets((list) => list.filter((item) => item.id !== sheet.id)); }}><Trash2 size={13}/></button></span>
    </li>)}</ul>
    <form className="lead-sheet-add" onSubmit={add}><input name="url" required placeholder="Link do arkusza Google"/><input name="name" placeholder="Nazwa, np. Catering Monachium"/>
      <select name="topic" defaultValue="gory">{topics.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
      <select name="country" defaultValue="PL">{countries.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
      <button className="secondary-button compact-button" type="submit"><Plus size={13}/>Podłącz</button></form>
    {problem && <p className="tiny-note negative">{problem}</p>}
    <p className="tiny-note">Panel rozpoznaje kolumny po nagłówkach (Kategoria strony, Nr tel., Wiadomość wysłana, Dzwoniłem, Czekam na odp., Decyzja, Uwagi, Kraj, Branża…), więc można je przestawiać w arkuszu.</p>
  </details>;
}
export function LeadsSection(props: Props) {
    const { leads, status, google, busy, reload, setCell, clients, onAddClient, onOpenClient, onWanted, onUnwanted, onClientStatus, errors } = props;
    const [topic, setTopic] = useState<Topic | "">("");
    const [showNo, setShowNo] = useState(false);
    const [category, setCategory] = useState("");
    const [onlyDemo, setOnlyDemo] = useState(false);
    const [city, setCity] = useState("");
    const [query, setQuery] = useState("");
    const [sort, setSort] = useState<"etap" | "opinie" | "nazwa">("etap");
    const [dragKey, setDragKey] = useState<string | null>(null);
    const [overPipe, setOverPipe] = useState<Pipe | null>(null);
    const [openKey, setOpenKey] = useState<string | null>(null);
    const [problem, setProblem] = useState("");
    const [working, setWorking] = useStoredState<string[]>("klienci:teraz", []);
    const clientOf = (lead: Lead) => clients.find((client) => client.source === lead.key);
    const write = (lead: Lead) => (field: Field, value: string | boolean) => {
        setProblem("");
        setCell(lead, field, value).catch((error: unknown) => setProblem(error instanceof Error ? error.message : "Nie udało się zapisać w arkuszu."));
        if (field === "decision" && value === "V")
            onWanted(lead);
        if (field === "decision" && value !== "V" && lead.decision === "V")
            onUnwanted(lead);
    };
    const connect = async () => {
        try {
            const { url } = await api<{
                url: string;
            }>("yt_connect", "POST", { back: "/klienci" });
            window.location.href = url;
        }
        catch (error) {
            setProblem(error instanceof Error ? error.message : "Nie udało się otworzyć Google.");
        }
    };
    const topicsHere = topics.filter((item) => props.sheets.some((sheet) => sheet.topic === item.id));
    const base = useMemo(() => {
        const needle = query.trim().toLowerCase();
        return leads.filter((lead) => (!topic || lead.sheet.topic === topic) && (!category || lead.category === category) && (!onlyDemo || lead.demo) && (!city || lead.city === city)
            && (!needle || `${lead.name} ${lead.phone} ${lead.address} ${lead.note}`.toLowerCase().includes(needle)));
    }, [leads, topic, category, onlyDemo, city, query]);
    const cities = useMemo(() => { const count = new Map<string, number>(); leads.filter((lead) => !topic || lead.sheet.topic === topic).forEach((lead) => { if (lead.city)
        count.set(lead.city, (count.get(lead.city) ?? 0) + 1); }); return [...count].sort((a, b) => b[1] - a[1]); }, [leads, topic]);
    const byOrder = (a: Lead, b: Lead) => Number(working.includes(b.key)) - Number(working.includes(a.key)) || (sort === "nazwa" ? a.name.localeCompare(b.name, "pl")
        : sort === "opinie" ? b.reviews - a.reviews : Number(b.demo) - Number(a.demo) || b.reviews - a.reviews);
    const setPipe = (lead: Lead, pipe: Pipe) => {
        const from = pipeOf(lead, clientOf(lead));
        if (from === pipe)
            return;
        if ((from === "realizacja" || from === "zakonczone") && pipe !== "realizacja" && pipe !== "zakonczone" && lead.decision !== "V")
            onUnwanted(lead);
        const fields = pipeFields(pipe);
        (Object.entries(fields) as [
            Field,
            string | boolean
        ][]).forEach(([field, value]) => { if (lead[field as keyof Lead] !== value)
            write(lead)(field, value); });
        if (pipe === "zakonczone")
            onClientStatus(lead, "Zakończony");
        else if (pipe === "realizacja" && from === "zakonczone")
            onClientStatus(lead, "W realizacji");
    };
    const columns = pipes.filter((item) => item.id !== "odmowa" || showNo);
    const noCount = base.filter((lead) => pipeOf(lead, clientOf(lead)) === "odmowa").length;
    const loose = clients.filter((client) => !client.source || !leads.some((lead) => lead.key === client.source));
    const opened = leads.find((lead) => lead.key === openKey);
    if (status && !google)
        return <div className="workspace-card ds-files-connect"><Link2 size={18}/><div><strong>Połącz panel z arkuszami Google</strong>
    <p className="tiny-note">{status.configured ? "Panel przeczyta Twoje arkusze z kontaktami (Noclegi Zakopane, Firmy remontowe) bez udostępniania i będzie zapisywał w nich, do kogo napisałeś, dzwoniłeś i kto chce." : "Połączenie z Google nie jest skonfigurowane na serwerze panelu (to samo co YouTube i DS → Pliki)."}</p>
    {problem && <p className="tiny-note negative">{problem}</p>}</div>
    {status.configured && <button className="primary-button" onClick={() => void connect()}><Link2 size={15}/>Połącz z Google</button>}</div>;
    return <>
    <div className="client-toolbar">
      {topicsHere.length > 1 && <span className="client-filter" role="group" aria-label="Temat"><button type="button" className={!topic ? "is-on" : ""} onClick={() => { setTopic(""); setCity(""); }}>Wszystkie tematy</button>
        {topicsHere.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" className={topic === item.id ? "is-on" : ""} onClick={() => { setTopic(topic === item.id ? "" : item.id); setCity(""); }}><Icon size={13}/>{item.label} <small>{leads.filter((lead) => lead.sheet.topic === item.id).length}</small></button>; })}</span>}
      <span className="client-filter" role="group" aria-label="Strona"><button type="button" className={!category ? "is-on" : ""} onClick={() => setCategory("")}>Każda strona</button>
        {siteCategories.map((item) => <button key={item} type="button" className={category === item ? "is-on" : ""} onClick={() => setCategory(category === item ? "" : item)}>{item}</button>)}</span>
      <span className="client-filter"><button type="button" className={onlyDemo ? "is-on" : ""} onClick={() => setOnlyDemo(!onlyDemo)}>Z demem</button></span>
      <span className="client-filter"><button type="button" className={showNo ? "is-on" : ""} onClick={() => setShowNo(!showNo)}>Odmowy <small>{noCount}</small></button></span>
      <button type="button" className="secondary-button compact-button client-view" onClick={reload} disabled={busy}><RefreshCw size={13} className={busy ? "spin" : undefined}/>Odśwież</button>
    </div>
    <div className="client-toolbar lead-search">
      <label className="lead-search-box"><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj: nazwa, telefon, adres, uwagi"/></label>
      <select value={city} onChange={(event) => setCity(event.target.value)} aria-label="Miasto"><option value="">Każde miasto</option>{cities.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}</select>
      <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="Sortowanie"><option value="etap">Sortuj: demo i opinie</option><option value="opinie">Sortuj: najwięcej opinii</option><option value="nazwa">Sortuj: nazwa</option></select>
    </div>
    {problem && <p className="tiny-note negative">{problem}</p>}
    {Object.values(errors).map((message) => <p key={message} className="tiny-note negative">{message}</p>)}
    <div className="lead-board">{columns.map((column) => {
            const list = base.filter((lead) => pipeOf(lead, clientOf(lead)) === column.id).sort(byOrder);
            const extra = column.id === "realizacja" ? loose.filter((client) => normStatus(client.status) === "W realizacji") : column.id === "zakonczone" ? loose.filter((client) => normStatus(client.status) === "Zakończony") : [];
            return <section key={column.id} className={`workspace-card lead-col is-${column.id} ${overPipe === column.id ? "is-over" : ""}`} onDragOver={(event) => { if (!dragKey)
                return; event.preventDefault(); setOverPipe(column.id); }} onDragLeave={() => setOverPipe(null)} onDrop={(event) => { event.preventDefault(); const lead = leads.find((one) => one.key === dragKey); if (lead)
                setPipe(lead, column.id); setDragKey(null); setOverPipe(null); }}>
        <header><PipeTag pipe={column.id}/><b>{list.length + extra.length}</b></header>
        <div className="lead-col-list">{list.map((lead) => {
                    const client = clientOf(lead);
                    const now = working.includes(lead.key);
                    return <article key={lead.key} className={`lead-card ${now ? "is-working" : ""} ${dragKey === lead.key ? "is-dragging" : ""}`} draggable onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; setDragKey(lead.key); }} onDragEnd={() => { setDragKey(null); setOverPipe(null); }} onClick={() => setOpenKey(lead.key)}>
            <div className="lead-card-top"><strong>{lead.name}</strong><button type="button" className={`lead-now-star ${now ? "is-on" : ""}`} title="Teraz nad tym pracuję" onClick={(event) => { event.stopPropagation(); setWorking((current) => (current.includes(lead.key) ? current.filter((key) => key !== lead.key) : [...current, lead.key])); }}><Star size={13}/></button></div>
            <div className="lead-sub"><TopicTag topic={lead.sheet.topic}/>{lead.country !== "PL" && <Flag country={lead.country}/>}{lead.city && <small>{lead.city}</small>}{client && <span className="lead-client-tag">#{client.nr}</span>}</div>
            <div className="lead-card-meta"><CategoryTag category={lead.category}/>{lead.ratingText && <small>{lead.ratingText}</small>}{lead.demoUrl && <a href={lead.demoUrl} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>demo<ExternalLink size={10}/></a>}</div>
            {lead.phone && <a className="lead-card-phone" href={telLink(lead.phone)} onClick={(event) => event.stopPropagation()}><Phone size={11}/>{lead.phone}</a>}
          </article>;
                })}
          {extra.map((client) => <article key={client.id} className="lead-card is-client" onClick={() => onOpenClient(client.id)}><div className="lead-card-top"><strong>{client.name || "Bez nazwy"}</strong><span className="lead-client-tag">#{client.nr}</span></div><div className="lead-sub"><TopicTag topic={client.topic}/>{client.country && client.country !== "PL" && <Flag country={client.country}/>}<small>dodany ręcznie</small></div></article>)}
          {!list.length && !extra.length && <p className="tiny-note lead-empty">{leads.length ? "Pusto." : busy || !status ? "Wczytuję arkusze…" : "Brak kontaktów — podłącz arkusz poniżej."}</p>}</div>
      </section>;
        })}</div>
    <SheetsManager sheets={props.sheets} setSheets={props.setSheets} leads={leads} fetchedAt={props.fetchedAt} errors={errors}/>
    {opened && <LeadModal key={opened.key} lead={opened} client={clientOf(opened)} write={write(opened)} pipe={pipeOf(opened, clientOf(opened))} setPipe={(pipe) => setPipe(opened, pipe)} onClose={() => setOpenKey(null)} onAddClient={() => { onAddClient(opened); setOpenKey(null); }} onOpenClient={(id) => { setOpenKey(null); onOpenClient(id); }}/>}
  </>;
}
