import { useMemo, useState, type FormEvent } from "react";
import { HumanBody } from "./HumanBody";
import { Accessibility, CalendarDays, Check, Pill, CheckCircle2, ClipboardList, FileText, HeartPulse, Paperclip, Pencil, Plus, Smile, Stethoscope, Trash2, Upload, X, type LucideIcon } from "lucide-react";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
type View = "kalendarz" | "leki" | "czlowiek" | "dentysta" | "dokumenty";
type Slot = "rano" | "południe" | "wieczór" | "noc";
type Medicine = {
    id: string;
    name: string;
    dose?: string;
    slots: Slot[];
    from?: string;
    to?: string;
    purpose?: string;
    doctor?: string;
    note?: string;
    active: boolean;
};
type VisitKind = "Wizyta" | "Badanie" | "Wyniki" | "Do załatwienia";
type Visit = {
    id: string;
    date: string;
    dayUnknown?: boolean;
    time?: string;
    title: string;
    kind: VisitKind;
    specialist?: string;
    place?: string;
    note?: string;
    done?: boolean;
    tooth?: string;
};
type ToothStatus = "brak-danych" | "zdrowy" | "do-leczenia" | "w-leczeniu" | "plomba" | "kanalowe" | "korona" | "obserwacja" | "brak";
type Tooth = {
    status: ToothStatus;
    note?: string;
    updated?: string;
};
type MedicalDoc = {
    id: string;
    date: string;
    title: string;
    type: string;
    specialist?: string;
    note?: string;
    fileName?: string;
    fileType?: string;
};
const views: {
    id: View;
    label: string;
    icon: LucideIcon;
}[] = [{ id: "kalendarz", label: "Kalendarz", icon: CalendarDays }, { id: "leki", label: "Leki", icon: Pill }, { id: "czlowiek", label: "Człowiek", icon: Accessibility }, { id: "dentysta", label: "Dentysta", icon: Smile }, { id: "dokumenty", label: "Dokumentacja medyczna", icon: FileText }];
const slots: Slot[] = ["rano", "południe", "wieczór", "noc"];
const kinds: Record<VisitKind, {
    color: string;
    icon: LucideIcon;
}> = {
    Wizyta: { color: "#719bf7", icon: Stethoscope }, Badanie: { color: "#5ec8d8", icon: HeartPulse }, Wyniki: { color: "#c8b4ff", icon: ClipboardList }, "Do załatwienia": { color: "#f2c94c", icon: CheckCircle2 },
};
const toothStatuses: Record<ToothStatus, {
    label: string;
    color: string;
}> = {
    "brak-danych": { label: "Brak opisu", color: "#3a4356" }, zdrowy: { label: "Zdrowy", color: "#66d39a" }, "do-leczenia": { label: "Do leczenia", color: "#f08a8f" },
    "w-leczeniu": { label: "W trakcie leczenia", color: "#ff9900" }, plomba: { label: "Plomba", color: "#719bf7" }, kanalowe: { label: "Leczenie kanałowe", color: "#c8b4ff" },
    korona: { label: "Korona / most", color: "#f2c94c" }, obserwacja: { label: "Do obserwacji", color: "#5ec8d8" }, brak: { label: "Brak zęba", color: "#1c2230" },
};
const docTypes = ["Wyniki badań", "Wypis / opis", "Skierowanie", "Recepta", "Zdjęcie RTG / USG", "Zaświadczenie", "Inne"];
const monthNames = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
const plDate = (visit: {
    date: string;
    dayUnknown?: boolean;
}) => (visit.dayUnknown ? `${monthNames[Number(visit.date.slice(5, 7)) - 1].toLowerCase()} ${visit.date.slice(0, 4)}` : visit.date.split("-").reverse().join("."));
const shiftMonth = (month: string, delta: number) => { const [year, number] = month.split("-").map(Number); const date = new Date(year, number - 1 + delta, 1); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`; };
const toothNames = ["", "siekacz przyśrodkowy (jedynka)", "siekacz boczny (dwójka)", "kieł (trójka)", "pierwszy przedtrzonowiec (czwórka)", "drugi przedtrzonowiec (piątka)", "pierwszy trzonowiec (szóstka)", "drugi trzonowiec (siódemka)", "trzeci trzonowiec — ósemka"];
const quadrantNames = ["", "górna prawa", "górna lewa", "dolna lewa", "dolna prawa"];
const toothLabel = (id: string) => `${toothNames[Number(id[1])]} · ${quadrantNames[Number(id[0])]}`;
const visitImports: ImportBatch<Visit>[] = [];
export function HealthPage() {
    const [view, setView] = useState<View>("kalendarz");
    const [visits, setVisits, visitsReady] = useStoredState<Visit[]>("zdrowie:wizyty", []);
    useImports("zdrowie:wizyty", visitImports, visits, setVisits, visitsReady);
    const [teeth, setTeeth] = useStoredState<Record<string, Tooth>>("zdrowie:zeby", { "37": { status: "do-leczenia", note: "Siódemka na dole po lewej — do zrobienia. Umówić się w październiku, wizyta w grudniu.", updated: "2026-10-05" } });
    const [docs, setDocs] = useStoredState<MedicalDoc[]>("zdrowie:dokumenty", []);
    const [medicines, setMedicines] = useStoredState<Medicine[]>("zdrowie:leki", []);
    const today = isoDate();
    const upcoming = visits.filter((visit) => !visit.done && (visit.dayUnknown ? visit.date.slice(0, 7) >= today.slice(0, 7) : visit.date >= today)).sort((a, b) => a.date.localeCompare(b.date));
    const toTreat = Object.values(teeth).filter((tooth) => tooth.status === "do-leczenia" || tooth.status === "w-leczeniu").length;
    return <div className="page workspace-page health-page">
    <header className="health-hero">
      <div className="health-hero-icon"><HeartPulse size={26}/></div>
      <div><small>Prywatne</small><h2>Zdrowie</h2><p>Wizyty, wyniki, dentysta i dokumentacja w jednym miejscu.</p></div>
      <div className="health-hero-stats">
        <button onClick={() => setView("kalendarz")}><b>{upcoming[0] ? plDate(upcoming[0]) : "—"}</b><span>{upcoming[0]?.title ?? "brak zaplanowanych"}</span></button>
        <button onClick={() => setView("kalendarz")}><b>{upcoming.length}</b><span>zaplanowane</span></button>
        <button onClick={() => setView("dentysta")}><b className={toTreat ? "is-red" : ""}>{toTreat}</b><span>zęby do leczenia</span></button>
        <button onClick={() => setView("leki")}><b>{medicines.filter((medicine) => medicine.active).length}</b><span>leki przyjmowane</span></button>
        <button onClick={() => setView("dokumenty")}><b>{docs.length}</b><span>dokumenty</span></button>
      </div>
    </header>
    <div className="view-switch health-tabs">{views.map((item) => { const Icon = item.icon; return <button key={item.id} className={view === item.id ? "selected" : ""} onClick={() => setView(item.id)}><Icon size={13}/>{item.label}</button>; })}</div>
    {view === "kalendarz" && <CalendarView visits={visits} setVisits={setVisits}/>}
    {view === "leki" && <MedicinesView medicines={medicines} setMedicines={setMedicines}/>}
    {view === "czlowiek" && <HumanBody />}
    {view === "dentysta" && <DentistView teeth={teeth} setTeeth={setTeeth} visits={visits.filter((visit) => visit.specialist?.toLowerCase().includes("dent") || visit.tooth)}/>}
    {view === "dokumenty" && <DocsView docs={docs} setDocs={setDocs}/>}
  </div>;
}
type Setter<T> = (value: T | ((current: T) => T)) => void;
function CalendarView({ visits, setVisits }: {
    visits: Visit[];
    setVisits: Setter<Visit[]>;
}) {
    const today = isoDate();
    const [start, setStart] = useState(today.slice(0, 7));
    const [editing, setEditing] = useState<Visit | {
        date: string;
    } | null>(null);
    const [showDone, setShowDone] = useState(false);
    const months = Array.from({ length: 12 }, (_, index) => shiftMonth(start, index));
    const sorted = [...visits].sort((a, b) => a.date.localeCompare(b.date));
    const list = sorted.filter((visit) => showDone || !visit.done);
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const title = String(form.get("title") ?? "").trim();
        if (!title)
            return;
        const unknown = form.get("dayUnknown") === "on";
        const month = String(form.get("month") || "");
        const date = unknown ? `${month || today.slice(0, 7)}-15` : String(form.get("date") || today);
        const previous = editing && "id" in editing ? editing : null;
        const text = (key: string) => String(form.get(key) ?? "").trim() || undefined;
        const visit: Visit = { id: previous?.id ?? newId(), date, dayUnknown: unknown || undefined, time: unknown ? undefined : text("time"), title, kind: (form.get("kind") as VisitKind) || "Wizyta", specialist: text("specialist"), place: text("place"), note: text("note"), tooth: text("tooth"), done: previous?.done };
        setVisits((current) => (previous ? current.map((item) => (item.id === visit.id ? visit : item)) : [...current, visit]));
        setEditing(null);
    };
    const current = editing && "id" in editing ? editing : null;
    const [unknownDay, setUnknownDay] = useState(false);
    const open = (value: Visit | {
        date: string;
    }) => { setUnknownDay("id" in value ? Boolean(value.dayUnknown) : false); setEditing(value); };
    return <>
    <section className="workspace-card health-year">
      <div className="workspace-toolbar"><h3><CalendarDays size={15}/>{monthNames[Number(start.slice(5)) - 1]} {start.slice(0, 4)} – {monthNames[Number(months[11].slice(5)) - 1]} {months[11].slice(0, 4)}</h3>
        <span className="row-actions"><button className="secondary-button compact-button" onClick={() => setStart(shiftMonth(start, -3))}>‹ wcześniej</button><button className="secondary-button compact-button" onClick={() => setStart(today.slice(0, 7))}>Dziś</button><button className="secondary-button compact-button" onClick={() => setStart(shiftMonth(start, 3))}>później ›</button><button className="primary-button compact-button" onClick={() => open({ date: today })}><Plus size={13}/>Wizyta</button></span></div>
      <div className="health-months">{months.map((month) => {
            const inMonth = sorted.filter((visit) => visit.date.startsWith(month));
            const isNow = month === today.slice(0, 7);
            return <div key={month} className={`health-month ${isNow ? "is-now" : ""} ${inMonth.length ? "has-visits" : ""}`} onDoubleClick={() => open({ date: `${month}-01` })}>
          <header><strong>{monthNames[Number(month.slice(5)) - 1]}</strong><small>{month.slice(0, 4)}</small>{inMonth.length > 0 && <b>{inMonth.length}</b>}</header>
          {inMonth.slice(0, 3).map((visit) => <button key={visit.id} className={`health-chip ${visit.done ? "is-done" : ""}`} style={{ "--k": kinds[visit.kind].color } as React.CSSProperties} onClick={() => open(visit)} title={visit.title}><i>{visit.dayUnknown ? "?" : Number(visit.date.slice(8))}</i><span>{visit.title}</span></button>)}
          {inMonth.length > 3 && <small className="health-more">+{inMonth.length - 3} więcej</small>}
        </div>;
        })}</div>
      <div className="health-legend">{(Object.keys(kinds) as VisitKind[]).map((kind) => <span key={kind}><i style={{ background: kinds[kind].color }}/>{kind}</span>)}<span className="tiny-note">„?” = dzień jeszcze nieustalony · dwuklik w miesiąc dodaje wizytę</span></div>
    </section>
    <section className="workspace-card">
      <div className="workspace-toolbar"><h3>Wizyty i terminy</h3><label className="health-toggle"><input type="checkbox" checked={showDone} onChange={(event) => setShowDone(event.target.checked)}/>pokaż odbyte</label></div>
      <ul className="health-list">{list.map((visit) => {
            const Icon = kinds[visit.kind].icon;
            const past = !visit.dayUnknown && visit.date < today;
            return <li key={visit.id} className={visit.done ? "is-done" : past ? "is-past" : ""} style={{ "--k": kinds[visit.kind].color } as React.CSSProperties}>
        <span className="health-list-icon"><Icon size={16}/></span>
        <div className="health-list-date"><strong>{plDate(visit)}</strong><small>{visit.dayUnknown ? "dzień do ustalenia" : visit.time ?? ""}</small></div>
        <div className="health-list-body"><strong>{visit.title}</strong><small>{[visit.kind, visit.specialist, visit.place, visit.tooth && `ząb ${visit.tooth}`].filter(Boolean).join(" · ")}</small>{visit.note && <p>{visit.note}</p>}</div>
        <span className="row-actions"><button className="icon-button" title={visit.done ? "Cofnij" : "Odbyte / załatwione"} onClick={() => setVisits((current) => current.map((item) => (item.id === visit.id ? { ...item, done: !item.done } : item)))}><Check size={14}/></button><button className="icon-button" onClick={() => open(visit)} aria-label="Edytuj"><Pencil size={13}/></button><button className="icon-button" onClick={() => { if (window.confirm(`Usunąć „${visit.title}”?`))
                setVisits((current) => current.filter((item) => item.id !== visit.id)); }} aria-label="Usuń"><Trash2 size={13}/></button></span>
      </li>;
        })}</ul>
      {!list.length && <p className="health-empty">Brak wizyt. Dodaj pierwszą przyciskiem „Wizyta”.</p>}
    </section>
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={current?.id ?? editing.date} className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{current ? "Wizyta" : "Nowa wizyta"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Co<input name="title" autoFocus defaultValue={current?.title} placeholder="Np. Wizyta u gastrologa" required/></label>
      <div className="form-row"><label>Rodzaj<select name="kind" defaultValue={current?.kind ?? "Wizyta"}>{(Object.keys(kinds) as VisitKind[]).map((kind) => <option key={kind}>{kind}</option>)}</select></label><label>Specjalista<input name="specialist" defaultValue={current?.specialist} placeholder="Np. Dentysta, Gastrolog"/></label></div>
      <label className="goal-auto"><input name="dayUnknown" type="checkbox" checked={unknownDay} onChange={(event) => setUnknownDay(event.target.checked)}/> Znam tylko miesiąc (dzień do ustalenia)</label>
      {unknownDay ? <label>Miesiąc<input name="month" type="month" defaultValue={(current?.date ?? editing.date).slice(0, 7)} required/></label>
                : <div className="form-row"><label>Data<input name="date" type="date" defaultValue={current && !current.dayUnknown ? current.date : editing.date} required/></label><label>Godzina<input name="time" type="time" defaultValue={current?.time}/></label></div>}
      <div className="form-row"><label>Gdzie<input name="place" defaultValue={current?.place} placeholder="Przychodnia, gabinet…"/></label><label>Ząb (opcjonalnie)<input name="tooth" defaultValue={current?.tooth} placeholder="np. 37"/></label></div>
      <label>Notatka<textarea name="note" rows={3} defaultValue={current?.note} placeholder="Co zabrać, o co zapytać, zalecenia…"/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </>;
}
type ToothPos = {
    id: string;
    x: number;
    y: number;
    angle: number;
    w: number;
    h: number;
};
const toothSize = (digit: number) => (digit <= 2 ? { w: 22, h: 30 } : digit === 3 ? { w: 24, h: 33 } : digit <= 5 ? { w: 28, h: 30 } : { w: 36, h: 34 });
function archPositions(upper: boolean): ToothPos[] {
    const cx = 360, cy = upper ? 238 : 282, rx = 250, ry = 190;
    const left = upper ? [28, 27, 26, 25, 24, 23, 22, 21] : [38, 37, 36, 35, 34, 33, 32, 31];
    const right = upper ? [11, 12, 13, 14, 15, 16, 17, 18] : [41, 42, 43, 44, 45, 46, 47, 48];
    const half = (ids: number[], fromDeg: number, toDeg: number) => {
        const widths = ids.map((id) => toothSize(id % 10).w + 6);
        const total = widths.reduce((sum, value) => sum + value, 0);
        let run = 0;
        return ids.map((id, index) => {
            const mid = run + widths[index] / 2;
            run += widths[index];
            const t = ((fromDeg + ((toDeg - fromDeg) * mid) / total) * Math.PI) / 180;
            const x = cx + rx * Math.cos(t);
            const y = upper ? cy - ry * Math.sin(t) : cy + ry * Math.sin(t);
            const { w, h } = toothSize(id % 10);
            const angle = (Math.atan2(y - cy, x - cx) * 180) / Math.PI + 90;
            return { id: String(id), x, y, angle, w, h };
        });
    };
    return [...half(left, 178, 92), ...half(right, 88, 2)];
}
const allTeeth = [...archPositions(true), ...archPositions(false)];
function DentistView({ teeth, setTeeth, visits }: {
    teeth: Record<string, Tooth>;
    setTeeth: Setter<Record<string, Tooth>>;
    visits: Visit[];
}) {
    const [selected, setSelected] = useState<string | null>(() => Object.keys(teeth)[0] ?? null);
    const tooth = selected ? teeth[selected] ?? { status: "brak-danych" as ToothStatus } : null;
    const described = useMemo(() => Object.entries(teeth).filter(([, value]) => value.status !== "brak-danych" || value.note).sort(([a], [b]) => a.localeCompare(b)), [teeth]);
    const update = (fields: Partial<Tooth>) => { if (!selected)
        return; setTeeth((current) => ({ ...current, [selected]: { ...(current[selected] ?? { status: "brak-danych" }), ...fields, updated: isoDate() } })); };
    return <div className="health-dent">
    <section className="workspace-card health-jaw">
      <div className="workspace-toolbar"><h3><Smile size={15}/>Uzębienie</h3><span className="tiny-note">Lewa strona rysunku = Twoja lewa strona. Kliknij ząb, żeby go opisać.</span></div>
      <svg viewBox="0 0 720 520" className="health-jaw-svg" role="img" aria-label="Mapa zębów">
        <text x="360" y="200" textAnchor="middle" className="jaw-caption">GÓRA · szczęka</text>
        <text x="360" y="330" textAnchor="middle" className="jaw-caption">DÓŁ · żuchwa</text>
        <text x="18" y="262" className="jaw-side">LEWA</text><text x="702" y="262" textAnchor="end" className="jaw-side">PRAWA</text>
        <line x1="360" y1="60" x2="360" y2="180" className="jaw-mid"/><line x1="360" y1="345" x2="360" y2="465" className="jaw-mid"/>
        {allTeeth.map((pos) => {
            const data = teeth[pos.id];
            const status = data?.status ?? "brak-danych";
            const color = toothStatuses[status].color;
            const isSel = selected === pos.id;
            const upper = Number(pos.id[0]) <= 2;
            const lx = 360 + (pos.x - 360) * 1.18;
            const ly = (upper ? 238 : 282) + (pos.y - (upper ? 238 : 282)) * 1.2;
            return <g key={pos.id} className={`jaw-tooth ${isSel ? "is-selected" : ""} ${status === "brak" ? "is-missing" : ""}`} onClick={() => setSelected(pos.id)} role="button" aria-label={`Ząb ${pos.id}`}>
            <g transform={`translate(${pos.x} ${pos.y}) rotate(${pos.angle})`}>
              <rect x={-pos.w / 2} y={-pos.h / 2} width={pos.w} height={pos.h} rx={pos.w > 30 ? 10 : 8} fill={status === "brak-danych" ? "#e9edf5" : status === "brak" ? "transparent" : color} stroke={isSel ? "#fff" : status === "brak-danych" ? "#9aa3b8" : color} strokeWidth={isSel ? 3 : 1.5} strokeDasharray={status === "brak" ? "4 3" : undefined}/>
              {pos.w > 30 && status !== "brak" && <path d={`M ${-pos.w / 4} 0 h ${pos.w / 2} M 0 ${-pos.h / 4} v ${pos.h / 2}`} stroke="rgba(0,0,0,.18)" strokeWidth="1.5"/>}
            </g>
            <text x={lx} y={ly + 4} textAnchor="middle" className="jaw-num">{pos.id}</text>
          </g>;
        })}
      </svg>
      <div className="health-legend">{(Object.keys(toothStatuses) as ToothStatus[]).map((key) => <span key={key}><i style={{ background: key === "brak-danych" ? "#e9edf5" : toothStatuses[key].color, border: key === "brak" ? "1px dashed #9aa3b8" : undefined }}/>{toothStatuses[key].label}</span>)}</div>
    </section>
    <aside className="health-dent-side">
      {selected && tooth && <section className="workspace-card health-tooth" key={selected}>
        <header><span className="health-tooth-num" style={{ background: tooth.status === "brak-danych" ? "#e9edf5" : toothStatuses[tooth.status].color }}>{selected}</span><div><strong>Ząb {selected}</strong><small>{toothLabel(selected)}</small></div></header>
        <label>Stan<select value={tooth.status} onChange={(event) => update({ status: event.target.value as ToothStatus })}>{(Object.keys(toothStatuses) as ToothStatus[]).map((key) => <option key={key} value={key}>{toothStatuses[key].label}</option>)}</select></label>
        <label>Opis<textarea key={selected} defaultValue={tooth.note} rows={5} placeholder="Co z tym zębem: plomba, ból, zalecenia dentysty…" onBlur={(event) => update({ note: event.target.value.trim() || undefined })}/></label>
        {tooth.updated && <small className="tiny-note">Ostatnia zmiana: {tooth.updated.split("-").reverse().join(".")}</small>}
        {visits.filter((visit) => visit.tooth === selected).map((visit) => <p key={visit.id} className="health-tooth-visit"><CalendarDays size={12}/>{plDate(visit)} — {visit.title}</p>)}
      </section>}
      <section className="workspace-card health-tooth-list"><h3>Opisane zęby</h3>
        {described.map(([id, value]) => <button key={id} className={selected === id ? "selected" : ""} onClick={() => setSelected(id)}><i style={{ background: toothStatuses[value.status].color }}/><b>{id}</b><span>{toothStatuses[value.status].label}{value.note ? ` — ${value.note}` : ""}</span></button>)}
        {!described.length && <p className="health-empty">Kliknij ząb na rysunku i dodaj opis.</p>}
      </section>
      <section className="workspace-card health-tooth-list"><h3>Wizyty u dentysty</h3>
        {visits.sort((a, b) => a.date.localeCompare(b.date)).map((visit) => <p key={visit.id} className={`health-tooth-visit ${visit.done ? "is-done" : ""}`}><CalendarDays size={12}/>{plDate(visit)} — {visit.title}</p>)}
        {!visits.length && <p className="health-empty">Brak — dodaj w Kalendarzu (specjalista „Dentysta”).</p>}
      </section>
    </aside>
  </div>;
}
const maxFile = 650 * 1024;
async function fileToStored(file: File): Promise<{
    data: string;
    type: string;
}> {
    const read = (blob: Blob) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error("Nie udało się odczytać pliku.")); reader.readAsDataURL(blob); });
    if (file.type.startsWith("image/")) {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.82, 0.7, 0.55]) {
            const data = canvas.toDataURL("image/jpeg", quality);
            if (data.length * 0.75 < maxFile)
                return { data, type: "image/jpeg" };
        }
        throw new Error("Zdjęcie jest za duże nawet po zmniejszeniu.");
    }
    if (file.size > maxFile)
        throw new Error(`Plik ma ${Math.round(file.size / 1024)} KB — maksymalnie 650 KB. Zrób zdjęcie strony albo skompresuj PDF.`);
    return { data: await read(file), type: file.type || "application/octet-stream" };
}
function DocFile({ id, name }: {
    id: string;
    name?: string;
}) {
    const [data] = useStoredState<string>(`zdrowie:plik:${id}`, "");
    if (!data)
        return name ? <span className="tiny-note">wczytywanie pliku…</span> : null;
    const openFile = () => { const win = window.open(); if (win)
        win.document.write(`<title>${name ?? "plik"}</title><iframe src="${data}" style="border:0;position:fixed;inset:0;width:100%;height:100%"></iframe>`); };
    return <button className="secondary-button compact-button" onClick={openFile}><Paperclip size={13}/>{name ?? "Otwórz plik"}</button>;
}
function FileField({ id, onPicked }: {
    id: string;
    onPicked: (name: string, type: string) => void;
}) {
    const [, setData] = useStoredState<string>(`zdrowie:plik:${id}`, "");
    const [state, setState] = useState("");
    return <label className="secondary-button compact-button health-file"><Upload size={13}/>{state || "Dołącz plik (PDF / zdjęcie)"}<input type="file" accept="application/pdf,image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (!file)
        return; setState("Wczytuję…"); try {
        const stored = await fileToStored(file);
        setData(stored.data);
        onPicked(file.name, stored.type);
        setState(`✓ ${file.name}`);
    }
    catch (error) {
        setState("");
        window.alert(error instanceof Error ? error.message : "Nie udało się dodać pliku.");
    } }}/></label>;
}
function DocsView({ docs, setDocs }: {
    docs: MedicalDoc[];
    setDocs: Setter<MedicalDoc[]>;
}) {
    const [editing, setEditing] = useState<MedicalDoc | null>(null);
    const [isNew, setIsNew] = useState(false);
    const [filter, setFilter] = useState("Wszystkie");
    const [picked, setPicked] = useState<{
        name: string;
        type: string;
    } | null>(null);
    const sorted = [...docs].sort((a, b) => b.date.localeCompare(a.date)).filter((doc) => filter === "Wszystkie" || doc.type === filter);
    const start = () => { setPicked(null); setIsNew(true); setEditing({ id: newId(), date: isoDate(), title: "", type: docTypes[0] }); };
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editing)
            return;
        const form = new FormData(event.currentTarget);
        const title = String(form.get("title") ?? "").trim();
        if (!title)
            return;
        const text = (key: string) => String(form.get(key) ?? "").trim() || undefined;
        const doc: MedicalDoc = { ...editing, title, date: String(form.get("date") || isoDate()), type: String(form.get("type") || docTypes[0]), specialist: text("specialist"), note: text("note"), fileName: picked?.name ?? editing.fileName, fileType: picked?.type ?? editing.fileType };
        setDocs((current) => (isNew ? [...current, doc] : current.map((item) => (item.id === doc.id ? doc : item))));
        setEditing(null);
    };
    return <section className="workspace-card">
    <div className="workspace-toolbar"><div className="pill-row"><button className={filter === "Wszystkie" ? "selected" : ""} onClick={() => setFilter("Wszystkie")}>Wszystkie <b>{docs.length}</b></button>{docTypes.filter((type) => docs.some((doc) => doc.type === type)).map((type) => <button key={type} className={filter === type ? "selected" : ""} onClick={() => setFilter(type)}>{type}</button>)}</div><button className="primary-button compact-button" onClick={start}><Plus size={13}/>Dokument</button></div>
    <div className="health-docs">{sorted.map((doc) => <article key={doc.id} className="health-doc">
      <span className="health-doc-icon"><FileText size={18}/></span>
      <div><strong>{doc.title}</strong><small>{doc.date.split("-").reverse().join(".")} · {doc.type}{doc.specialist ? ` · ${doc.specialist}` : ""}</small>{doc.note && <p>{doc.note}</p>}</div>
      <span className="row-actions">{doc.fileName && <DocFile id={doc.id} name={doc.fileName}/>}<button className="icon-button" onClick={() => { setPicked(null); setIsNew(false); setEditing(doc); }} aria-label="Edytuj"><Pencil size={13}/></button><button className="icon-button" onClick={() => { if (window.confirm(`Usunąć „${doc.title}”?`))
            setDocs((current) => current.filter((item) => item.id !== doc.id)); }} aria-label="Usuń"><Trash2 size={13}/></button></span>
    </article>)}</div>
    {!sorted.length && <p className="health-empty">Brak dokumentów. Dodaj wyniki badań, wypisy czy skierowania — z plikiem PDF albo zdjęciem.</p>}
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={editing.id} className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{isNew ? "Nowy dokument" : "Dokument"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Tytuł<input name="title" autoFocus defaultValue={editing.title} placeholder="Np. Wynik biopsji" required/></label>
      <div className="form-row"><label>Data<input name="date" type="date" defaultValue={editing.date}/></label><label>Rodzaj<select name="type" defaultValue={editing.type}>{docTypes.map((type) => <option key={type}>{type}</option>)}</select></label></div>
      <label>Lekarz / specjalista<input name="specialist" defaultValue={editing.specialist}/></label>
      <label>Notatka<textarea name="note" rows={3} defaultValue={editing.note} placeholder="Najważniejsze wnioski, wartości, zalecenia…"/></label>
      <FileField id={editing.id} onPicked={(name, type) => setPicked({ name, type })}/>{(picked?.name ?? editing.fileName) && <small className="tiny-note">Plik: {picked?.name ?? editing.fileName}</small>}
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </section>;
}
function MedicinesView({ medicines, setMedicines }: {
    medicines: Medicine[];
    setMedicines: Setter<Medicine[]>;
}) {
    const today = isoDate();
    const [taken, setTaken] = useStoredState<Record<string, string[]>>("zdrowie:leki:przyjete", {});
    const [editing, setEditing] = useState<Medicine | null>(null);
    const [isNew, setIsNew] = useState(false);
    const active = medicines.filter((medicine) => medicine.active && (!medicine.to || medicine.to >= today));
    const finished = medicines.filter((medicine) => !active.includes(medicine));
    const todayTaken = taken[today] ?? [];
    const toggle = (key: string) => setTaken((current) => {
        const list = current[today] ?? [];
        const next = { ...current, [today]: list.includes(key) ? list.filter((item) => item !== key) : [...list, key] };
        return Object.fromEntries(Object.entries(next).sort(([a], [b]) => b.localeCompare(a)).slice(0, 60));
    });
    const doses = slots.flatMap((slot) => active.filter((medicine) => medicine.slots.includes(slot)).map((medicine) => ({ slot, medicine, key: `${medicine.id}:${slot}` })));
    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editing)
            return;
        const form = new FormData(event.currentTarget);
        const name = String(form.get("name") ?? "").trim();
        if (!name)
            return;
        const text = (key: string) => String(form.get(key) ?? "").trim() || undefined;
        const medicine: Medicine = { ...editing, name, dose: text("dose"), slots: slots.filter((slot) => form.get(`slot-${slot}`) === "on"), from: text("from"), to: text("to"), purpose: text("purpose"), doctor: text("doctor"), note: text("note"), active: form.get("active") === "on" };
        setMedicines((current) => (isNew ? [...current, medicine] : current.map((item) => (item.id === medicine.id ? medicine : item))));
        setEditing(null);
    };
    const card = (medicine: Medicine) => <article key={medicine.id} className={`health-med ${medicine.active ? "" : "is-off"}`}>
    <span className="health-med-icon"><Pill size={18}/></span>
    <div><strong>{medicine.name}{medicine.dose ? <small> · {medicine.dose}</small> : null}</strong>
      <span className="health-med-slots">{medicine.slots.length ? medicine.slots.map((slot) => <i key={slot}>{slot}</i>) : <i>doraźnie</i>}</span>
      <small>{[medicine.purpose && `na: ${medicine.purpose}`, medicine.doctor, medicine.from && `od ${medicine.from.split("-").reverse().join(".")}`, medicine.to && `do ${medicine.to.split("-").reverse().join(".")}`].filter(Boolean).join(" · ")}</small>
      {medicine.note && <p>{medicine.note}</p>}</div>
    <span className="row-actions"><button className="icon-button" onClick={() => { setIsNew(false); setEditing(medicine); }} aria-label="Edytuj"><Pencil size={13}/></button><button className="icon-button" onClick={() => { if (window.confirm(`Usunąć „${medicine.name}”?`))
        setMedicines((current) => current.filter((item) => item.id !== medicine.id)); }} aria-label="Usuń"><Trash2 size={13}/></button></span>
  </article>;
    return <div className="health-meds">
    <section className="workspace-card health-today">
      <div className="workspace-toolbar"><h3><CheckCircle2 size={15}/>Dziś do wzięcia</h3><span className="tiny-note">{doses.filter((dose) => todayTaken.includes(dose.key)).length} / {doses.length}</span></div>
      {slots.map((slot) => { const list = doses.filter((dose) => dose.slot === slot); return list.length ? <div key={slot} className="health-slot"><b>{slot}</b>{list.map((dose) => <label key={dose.key} className={todayTaken.includes(dose.key) ? "done" : ""}><input type="checkbox" checked={todayTaken.includes(dose.key)} onChange={() => toggle(dose.key)}/>{dose.medicine.name}{dose.medicine.dose ? ` · ${dose.medicine.dose}` : ""}</label>)}</div> : null; })}
      {!doses.length && <p className="health-empty">Brak leków z porą przyjmowania.</p>}
    </section>
    <section className="workspace-card">
      <div className="workspace-toolbar"><h3><Pill size={15}/>Przyjmowane leki <b className="amazon-count">{active.length}</b></h3><button className="primary-button compact-button" onClick={() => { setIsNew(true); setEditing({ id: newId(), name: "", slots: ["rano"], from: today, active: true }); }}><Plus size={13}/>Lek</button></div>
      <div className="health-med-list">{active.map(card)}</div>
      {!active.length && <p className="health-empty">Dodaj leki, które przyjmujesz — z dawką, porą i na co są.</p>}
      {finished.length > 0 && <details className="health-med-past"><summary>Zakończone ({finished.length})</summary><div className="health-med-list">{finished.map(card)}</div></details>}
    </section>
    {editing && <div className="modal-layer" onMouseDown={() => setEditing(null)}><form key={editing.id} className="form-modal" onSubmit={save} onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><h3>{isNew ? "Nowy lek" : "Lek"}</h3><button type="button" onClick={() => setEditing(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <div className="form-row"><label>Nazwa<input name="name" autoFocus defaultValue={editing.name} placeholder="Np. Controloc" required/></label><label>Dawka<input name="dose" defaultValue={editing.dose} placeholder="Np. 20 mg, 1 tabletka"/></label></div>
      <fieldset className="car-parts-field"><legend>Kiedy brać</legend>{slots.map((slot) => <label key={slot}><input type="checkbox" name={`slot-${slot}`} defaultChecked={editing.slots.includes(slot)}/>{slot}</label>)}</fieldset>
      <label>Na co<input name="purpose" defaultValue={editing.purpose} placeholder="Np. żołądek"/></label>
      <div className="form-row"><label>Od<input name="from" type="date" defaultValue={editing.from}/></label><label>Do (opcjonalnie)<input name="to" type="date" defaultValue={editing.to}/></label></div>
      <label>Kto przepisał<input name="doctor" defaultValue={editing.doctor} placeholder="Np. gastrolog"/></label>
      <label>Uwagi<textarea name="note" rows={2} defaultValue={editing.note} placeholder="Przed jedzeniem, nie łączyć z…"/></label>
      <label className="goal-auto"><input name="active" type="checkbox" defaultChecked={editing.active}/> Przyjmuję teraz</label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setEditing(null)}>Anuluj</button><button type="submit" className="primary-button"><Check size={15}/>Zapisz</button></div>
    </form></div>}
  </div>;
}
