import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { Check, CheckCircle2, ExternalLink, FileSpreadsheet, Hammer, Handshake, LayoutGrid, List, Plus, Trash2, Users, X } from "lucide-react";
import { Header } from "./WorkspacePages";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
import { countries, normStatus, statusClass, statuses, topics, useLeadSheets, type Client, type ClientStatus, type Country, type Lead, type Topic } from "./clients";
import { Flag, LeadsSection, pipeOf, TopicTag, type Pipe } from "./ClientLeads";
const seeds: ImportBatch<Client>[] = [];
const money = (value: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 2 }).format(value);
const pl = (date: string) => date.split("-").reverse().join(".");
const host = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");
function ClientModal({ client, onChange, onRemove, onClose }: {
    client: Client;
    onChange: (patch: (client: Client) => Partial<Client>) => void;
    onRemove: () => void;
    onClose: () => void;
}) {
    const [text, setText] = useState("");
    const [date, setDate] = useState(isoDate());
    const history = [...(client.history ?? [])].sort((a, b) => b.date.localeCompare(a.date));
    const add = (event: FormEvent) => { event.preventDefault(); const value = text.trim(); if (!value)
        return; onChange((current) => ({ history: [...(current.history ?? []), { id: newId(), date: date || isoDate(), text: value }] })); setText(""); };
    const field = (key: "name" | "url" | "finalUrl" | "contact" | "note") => ({ value: client[key] ?? "", onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(() => ({ [key]: event.target.value })) });
    return createPortal(<div className="modal-layer" onMouseDown={onClose}><div className="form-modal wide-modal client-modal" onMouseDown={(event) => event.stopPropagation()}>
    <div className="form-modal-head"><h3><span className="client-nr">#{client.nr}</span>{client.name || "Nowy klient"}</h3><button type="button" onClick={onClose} aria-label="Zamknij"><X size={18}/></button></div>
    <div className="form-row"><label>Klient<input {...field("name")} placeholder="np. Pan Kowalski"/></label><label>Status<select value={normStatus(client.status)} onChange={(event) => onChange(() => ({ status: event.target.value as Client["status"] }))}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label></div>
    <div className="form-row"><label>Strona teraz<input {...field("url")} placeholder="https://…"/></label><label>Docelowy adres<input {...field("finalUrl")} placeholder="np. https://uobrochty.pl"/></label></div>
    <div className="form-row"><label>Zapłacił (zł)<input type="number" step="0.01" min="0" value={client.paid ?? ""} onChange={(event) => onChange(() => ({ paid: event.target.value === "" ? undefined : Number(event.target.value) }))}/></label></div>
    <div className="form-row"><label>Kraj<select value={client.country ?? ""} onChange={(event) => onChange(() => ({ country: (event.target.value || undefined) as Country | undefined }))}><option value="">—</option>{countries.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label>Temat<select value={client.topic ?? ""} onChange={(event) => onChange(() => ({ topic: (event.target.value || undefined) as Topic | undefined }))}><option value="">—</option>{topics.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.hint}</option>)}</select></label></div>
    <label>Kontakt<input {...field("contact")} placeholder="telefon, mail"/></label>
    <label>Notatka<textarea rows={2} {...field("note")}/></label>
    <section className="todo-detail-box"><h4>Historia — co zostało zrobione {history.length > 0 && <small>{history.length}</small>}</h4>
      <form className="todo-detail-add" onSubmit={add}><input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Data"/><input value={text} onChange={(event) => setText(event.target.value)} placeholder="np. strona postawiona, poprawki w galerii"/><button className="secondary-button compact-button" type="submit"><Plus size={13}/>Dodaj</button></form>
      <ul className="todo-detail-log">{history.map((item) => <li key={item.id}><small>{pl(item.date)}</small><span>{item.text}</span><button type="button" className="icon-button" onClick={() => onChange((current) => ({ history: (current.history ?? []).filter((one) => one.id !== item.id) }))} aria-label="Usuń wpis"><Trash2 size={13}/></button></li>)}</ul>
      {!history.length && <p className="tiny-note">Dopisuj tu, co zostało zrobione dla klienta — z datą.</p>}</section>
    <div className="form-actions"><button type="button" className="secondary-button danger" onClick={onRemove}><Trash2 size={14}/>Usuń klienta</button><button type="button" className="primary-button" onClick={onClose}><Check size={15}/>Gotowe</button></div>
  </div></div>, document.body);
}
type Paid = "" | "tak" | "nie";
type Section = "kontakty" | "realizacja" | "zakonczone";
const sectionStatus: Record<Exclude<Section, "kontakty">, ClientStatus> = { realizacja: "W realizacji", zakonczone: "Zakończony" };
export function ClientsPage() {
    const [clients, setClients, ready] = useStoredState<Client[]>("klienci:lista", []);
    useImports("klienci:lista", seeds, clients, setClients, ready);
    const sheets = useLeadSheets();
    const [storedSection, setSection] = useStoredState<Section>("klienci:zakladka", "kontakty");
    const section: Section = storedSection === "realizacja" || storedSection === "zakonczone" ? storedSection : "kontakty";
    const [openId, setOpenId] = useState<string | null>(null);
    const opened = clients.find((client) => client.id === openId);
    const [country, setCountry] = useState<Country | "">("");
    const [topic, setTopic] = useState<Topic | "">("");
    const [paid, setPaid] = useState<Paid>("");
    const [view, setView] = useStoredState<"karty" | "lista">("klienci:widok", "karty");
    const [params, setParams] = useSearchParams();
    const [backError, setBackError] = useState("");
    const back = params.get("youtube");
    useEffect(() => {
        if (!back)
            return;
        const timer = window.setTimeout(() => { setSection("kontakty"); if (back === "blad")
            setBackError(params.get("powod") || "Nie udało się połączyć z Google."); setParams({}, { replace: true }); }, 0);
        return () => window.clearTimeout(timer);
    }, [back, params, setParams, setSection]);
    const inSection = (status: ClientStatus) => clients.filter((client) => normStatus(client.status) === status);
    const sorted = section === "kontakty" ? [] : inSection(sectionStatus[section]).filter((client) => (!country || client.country === country) && (!topic || client.topic === topic)
        && (!paid || (paid === "tak" ? (client.paid ?? 0) > 0 : !(client.paid ?? 0)))).sort((a, b) => a.nr - b.nr);
    const total = clients.reduce((sum, client) => sum + (client.paid ?? 0), 0);
    const nextNr = () => Math.max(0, ...clients.map((item) => item.nr)) + 1;
    const add = () => {
        const status = section === "zakonczone" ? "Zakończony" : "W realizacji";
        const client: Client = { id: newId(), nr: nextNr(), name: "", status };
        setClients((list) => [...list, client]);
        if (section === "kontakty")
            setSection("realizacja");
        setOpenId(client.id);
    };
    const patch = (id: string, change: (client: Client) => Partial<Client>) => setClients((list) => list.map((client) => (client.id === id ? { ...client, ...change(client) } : client)));
    const toRealization = (lead: Lead, open: boolean) => {
        const existing = clients.find((client) => client.source === lead.key);
        if (existing) {
            if (open) {
                setSection(normStatus(existing.status) === "Zakończony" ? "zakonczone" : "realizacja");
                setOpenId(existing.id);
            }
            return;
        }
        const site = lead.demoUrl || (/^https?:\/\//.test(lead.site) ? lead.site : "");
        const steps = [lead.sent && "wiadomość wysłana", lead.called && "dzwoniłem", lead.decision === "V" && "chce stronę"].filter(Boolean).join(", ");
        const client: Client = { id: newId(), nr: nextNr(), name: lead.name, url: site || undefined, status: "W realizacji",
            contact: [lead.phone, lead.address].filter(Boolean).join(", ") || undefined, note: lead.note || undefined, country: lead.country, topic: lead.sheet.topic, source: lead.key,
            history: [{ id: newId(), date: isoDate(), text: `Przeniesiony z arkusza „${lead.sheet.name}”${steps ? ` (${steps})` : ""}.` }] };
        setClients((list) => (list.some((item) => item.source === lead.key) ? list : [...list, client]));
        if (open) {
            setSection("realizacja");
            setOpenId(client.id);
        }
    };
    const fromRealization = (lead: Lead) => {
        const existing = clients.find((client) => client.source === lead.key);
        if (!existing)
            return;
        const ownWork = (existing.history?.length ?? 0) > 1 || !!existing.paid;
        if (ownWork && !window.confirm(`Karta „${existing.name}” #${existing.nr} ma już wpisy. Zdjąć ją z „W realizacji” / „Zakończone”?`))
            return;
        setClients((list) => list.filter((client) => client.id !== existing.id));
    };
    const leads = sheets.leads;
    const pipeCount = (pipe: Pipe) => leads.filter((lead) => pipeOf(lead, clients.find((client) => client.source === lead.key)) === pipe).length;
    const readyDemos = leads.filter((lead) => lead.demo && pipeOf(lead, clients.find((client) => client.source === lead.key)) === "do-napisania").length;
    const realization = inSection("W realizacji");
    const finished = inSection("Zakończony");
    const tabs: {
        id: Section;
        label: string;
        count: number;
        icon: typeof Users;
    }[] = [
        { id: "kontakty", label: "Kontakty — kanban", count: leads.length, icon: FileSpreadsheet },
        { id: "realizacja", label: "W realizacji", count: realization.length, icon: Hammer },
        { id: "zakonczone", label: "Zakończone", count: finished.length, icon: CheckCircle2 },
    ];
    return <div className="page workspace-page">
    <Header icon={Handshake} title="Klienci" subtitle="Firmy z arkuszy, do których piszesz, oraz strony w realizacji i zakończone." action={<button className="primary-button" onClick={add}><Plus size={15}/>Dodaj klienta</button>}/>
    <div className="stats-strip budget-stats glovo-stats client-stats">
      <div><span>Kontakty</span><strong>{leads.length}</strong><small>do napisania: {pipeCount("do-napisania")}</small></div>
      <div><span>Napisane</span><strong>{pipeCount("napisane")}</strong><small>czekają na odpowiedź</small></div>
      <div><span>W trakcie rozmów</span><strong>{pipeCount("rozmowy")}</strong><small>odmowy: {pipeCount("odmowa")}</small></div>
      <div><span>W realizacji</span><strong className="positive">{realization.length}</strong><small>strony w robocie</small></div>
      <div><span>Zakończone</span><strong>{finished.length}</strong><small>oddane strony</small></div>
      <div><span>Zapłacili razem</span><strong className="positive">{money(total)}</strong><small>płacący klienci: {clients.filter((client) => (client.paid ?? 0) > 0).length}</small></div>
      <div><span>Gotowe dema</span><strong>{readyDemos}</strong><small>demo jest, a wiadomość jeszcze nie poszła</small></div>
    </div>
    <div className="client-sections" role="tablist">
      {tabs.map((tab) => { const Icon = tab.icon; return <button key={tab.id} type="button" role="tab" aria-selected={section === tab.id} className={section === tab.id ? "is-on" : ""} onClick={() => setSection(tab.id)}><Icon size={15}/>{tab.label} <small>{tab.count}</small></button>; })}
    </div>
    {backError && <p className="tiny-note negative">{backError}</p>}
    {section === "kontakty" ? <LeadsSection leads={leads} sheets={sheets.sheets} setSheets={sheets.setSheets} status={sheets.status} google={sheets.google} fetchedAt={sheets.fetchedAt} errors={sheets.errors} busy={sheets.busy} reload={sheets.reload} setCell={sheets.setCell} clients={clients} onAddClient={(lead) => toRealization(lead, true)} onWanted={(lead) => toRealization(lead, false)} onUnwanted={fromRealization} onClientStatus={(lead, status) => setClients((list) => list.map((client) => (client.source === lead.key ? { ...client, status } : client)))} onOpenClient={(id) => { const client = clients.find((item) => item.id === id); setSection(client && normStatus(client.status) === "Zakończony" ? "zakonczone" : "realizacja"); setOpenId(id); }}/>
            : <>
    <div className="client-toolbar">
      <span className="client-filter" role="group" aria-label="Kraj"><button type="button" className={!country ? "is-on" : ""} onClick={() => setCountry("")}>Wszystkie kraje</button>
        {countries.map((item) => <button key={item.id} type="button" className={country === item.id ? "is-on" : ""} onClick={() => setCountry(country === item.id ? "" : item.id)} title={item.label}><Flag country={item.id}/>{item.id}</button>)}</span>
      <span className="client-filter" role="group" aria-label="Temat"><button type="button" className={!topic ? "is-on" : ""} onClick={() => setTopic("")}>Wszystkie tematy</button>
        {topics.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" className={topic === item.id ? "is-on" : ""} onClick={() => setTopic(topic === item.id ? "" : item.id)} title={item.hint}><Icon size={13}/>{item.label}</button>; })}</span>
      <span className="client-filter" role="group" aria-label="Płatność"><button type="button" className={!paid ? "is-on" : ""} onClick={() => setPaid("")}>Wszyscy</button>
        <button type="button" className={paid === "tak" ? "is-on" : ""} onClick={() => setPaid(paid === "tak" ? "" : "tak")}>Zapłacili</button>
        <button type="button" className={paid === "nie" ? "is-on" : ""} onClick={() => setPaid(paid === "nie" ? "" : "nie")}>Nie zapłacili</button></span>
      <span className="client-filter client-view" role="group" aria-label="Widok"><button type="button" className={view === "karty" ? "is-on" : ""} onClick={() => setView("karty")} aria-label="Karty"><LayoutGrid size={14}/></button><button type="button" className={view === "lista" ? "is-on" : ""} onClick={() => setView("lista")} aria-label="Lista"><List size={14}/></button></span>
    </div>
    {view === "karty" ? <div className="client-grid">{sorted.map((client) => <button key={client.id} type="button" className="workspace-card client-card" onClick={() => setOpenId(client.id)}>
      <header><span><span className="client-nr">#{client.nr}</span>{client.country && <Flag country={client.country}/>}</span><span className={`client-status ${statusClass(normStatus(client.status))}`}>{normStatus(client.status)}</span></header>
      <strong>{client.name || "Bez nazwy"}</strong>
      <TopicTag topic={client.topic}/>
      {client.url && <a href={client.url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>{host(client.url)}<ExternalLink size={11}/></a>}
      {client.finalUrl && <small className="tiny-note">docelowo: {host(client.finalUrl)}</small>}
      <footer><b className="positive">{client.paid !== undefined ? money(client.paid) : "—"}</b><small>{client.history?.length ? `historia: ${client.history.length} wpis.` : "bez historii"}</small></footer>
    </button>)}</div>
                    : <section className="workspace-card client-list-wrap"><div className="workspace-table-wrap"><table className="workspace-table client-table"><thead><tr><th>#</th><th>Klient</th><th>Kraj</th><th>Temat</th><th>Status</th><th>Zapłacił</th><th>Historia</th></tr></thead>
      <tbody>{sorted.map((client) => <tr key={client.id} onClick={() => setOpenId(client.id)}>
        <td><span className="client-nr">#{client.nr}</span></td>
        <td><strong>{client.name || "Bez nazwy"}</strong>{client.url && <a href={client.url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>{host(client.url)}<ExternalLink size={11}/></a>}{client.finalUrl && <small className="tiny-note"> · docelowo {host(client.finalUrl)}</small>}</td>
        <td>{client.country ? <span className="client-country"><Flag country={client.country}/>{client.country}</span> : "—"}</td>
        <td><TopicTag topic={client.topic}/></td>
        <td><span className={`client-status ${statusClass(normStatus(client.status))}`}>{normStatus(client.status)}</span></td>
        <td className="positive">{client.paid !== undefined ? money(client.paid) : "—"}</td>
        <td><small className="tiny-note">{client.history?.length ? `${client.history.length} wpis.` : "—"}</small></td>
      </tr>)}</tbody></table></div></section>}
    {!sorted.length && <p className="tiny-note">{section === "realizacja" ? "Nic w realizacji. Kliknij V przy kontakcie albo „Dodaj klienta”." : "Brak zakończonych stron."}</p>}
    </>}
    {opened && <ClientModal client={opened} onChange={(change) => patch(opened.id, change)} onClose={() => setOpenId(null)} onRemove={() => { if (window.confirm(`Usunąć klienta „${opened.name || "bez nazwy"}”?`)) {
        setClients((list) => list.filter((client) => client.id !== opened.id));
        setOpenId(null);
    } }}/>}
  </div>;
}
