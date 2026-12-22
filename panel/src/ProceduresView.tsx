import { useContext, useEffect, useRef, useState, type ClipboardEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Check, ClipboardList, ExternalLink, ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { DataScopeContext, isoDate, loadBlob, newId, saveBlob, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
import { nextSource, SourceBadge, touchedSource, type Source } from "./SourceBadge";
export type ProcStep = {
    id: string;
    title: string;
    text?: string;
    link?: string;
    images: string[];
};
export type Procedure = {
    id: string;
    title: string;
    description?: string;
    area?: string;
    steps: ProcStep[];
    updated: string;
    source?: Source;
};
export const amazonProcedures: ImportBatch<Procedure>[] = [];
function shrinkImage(file: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new window.Image();
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image")); };
        img.onload = () => {
            URL.revokeObjectURL(url);
            const scale = Math.min(1, 1600 / img.width);
            const canvas = document.createElement("canvas");
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const context = canvas.getContext("2d");
            if (!context) {
                reject(new Error("canvas"));
                return;
            }
            context.drawImage(img, 0, 0, canvas.width, canvas.height);
            const png = canvas.toDataURL("image/png");
            resolve(png.length < 700000 ? png : canvas.toDataURL("image/jpeg", 0.85));
        };
        img.src = url;
    });
}
function ProcImage({ src, onOpen }: {
    src: string;
    onOpen: (url: string) => void;
}) {
    const [url, setUrl] = useState(src.startsWith("blob:") ? "" : src);
    useEffect(() => {
        if (!src.startsWith("blob:"))
            return;
        let alive = true;
        loadBlob(src.slice(5)).then((value) => { if (alive)
            setUrl(value ?? ""); }).catch(() => undefined);
        return () => { alive = false; };
    }, [src]);
    if (!url)
        return <span className="proc-image is-loading"/>;
    return <button type="button" className="proc-image" onClick={() => onOpen(url)}><img src={url} alt="Zrzut ekranu do kroku" loading="lazy"/></button>;
}
export function ProceduresView({ storageKey, seeds }: {
    storageKey: string;
    seeds: ImportBatch<Procedure>[];
}) {
    const prefix = useContext(DataScopeContext) === "demo" ? "demo:" : "";
    const [items, setItems, ready] = useStoredState<Procedure[]>(storageKey, []);
    useImports(storageKey, seeds, items, setItems, ready);
    const [openId, setOpenId] = useState<string | null>(null);
    const [editing, setEditing] = useState(false);
    const [lightbox, setLightbox] = useState<string | null>(null);
    const [busy, setBusy] = useState("");
    const fileInput = useRef<HTMLInputElement>(null);
    const pickFor = useRef<string | null>(null);
    const current = items.find((item) => item.id === openId) ?? null;
    const patch = (change: (procedure: Procedure) => Procedure) => {
        if (!openId)
            return;
        setItems((list) => list.map((item) => (item.id === openId ? { ...change(item), updated: isoDate(), source: touchedSource(item.source) } : item)));
    };
    const patchStep = (stepId: string, change: (step: ProcStep) => ProcStep) => patch((procedure) => ({ ...procedure, steps: procedure.steps.map((step) => (step.id === stepId ? change(step) : step)) }));
    const addImages = async (stepId: string, files: Blob[]) => {
        const images = files.filter((file) => file.type.startsWith("image/"));
        if (!images.length)
            return;
        setBusy(stepId);
        try {
            const refs: string[] = [];
            for (const file of images) {
                const key = `${prefix}${storageKey}:img:${newId()}`;
                await saveBlob(key, await shrinkImage(file));
                refs.push(`blob:${key}`);
            }
            patchStep(stepId, (step) => ({ ...step, images: [...step.images, ...refs] }));
        }
        catch {
            window.alert("Nie udało się zapisać zdjęcia.");
        }
        finally {
            setBusy("");
        }
    };
    const removeImage = (stepId: string, src: string) => {
        if (!window.confirm("Usunąć to zdjęcie z kroku?"))
            return;
        patchStep(stepId, (step) => ({ ...step, images: step.images.filter((image) => image !== src) }));
        if (src.startsWith("blob:"))
            void saveBlob(src.slice(5), null).catch(() => undefined);
    };
    const onPaste = (stepId: string) => (event: ClipboardEvent) => {
        const files = [...event.clipboardData.items].filter((item) => item.type.startsWith("image/")).map((item) => item.getAsFile()).filter((file): file is File => !!file);
        if (!files.length)
            return;
        event.preventDefault();
        void addImages(stepId, files);
    };
    const moveStep = (index: number, delta: number) => patch((procedure) => { const steps = [...procedure.steps]; const [step] = steps.splice(index, 1); steps.splice(index + delta, 0, step); return { ...procedure, steps }; });
    const removeStep = (step: ProcStep) => {
        if (!window.confirm(`Usunąć krok „${step.title || "bez nazwy"}”?`))
            return;
        patch((procedure) => ({ ...procedure, steps: procedure.steps.filter((item) => item.id !== step.id) }));
        step.images.filter((src) => src.startsWith("blob:")).forEach((src) => void saveBlob(src.slice(5), null).catch(() => undefined));
    };
    const create = () => {
        const procedure: Procedure = { id: newId(), title: "Nowa procedura", steps: [{ id: newId(), title: "", images: [] }], updated: isoDate(), source: "claude" };
        setItems((list) => [...list, procedure]);
        setOpenId(procedure.id);
        setEditing(true);
    };
    const removeProcedure = (procedure: Procedure) => {
        if (!window.confirm(`Usunąć procedurę „${procedure.title}” razem ze zdjęciami?`))
            return;
        procedure.steps.flatMap((step) => step.images).filter((src) => src.startsWith("blob:")).forEach((src) => void saveBlob(src.slice(5), null).catch(() => undefined));
        setItems((list) => list.filter((item) => item.id !== procedure.id));
        setOpenId(null);
        setEditing(false);
    };
    const picker = <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ""; if (pickFor.current)
        void addImages(pickFor.current, files); }}/>;
    const pick = (stepId: string) => { pickFor.current = stepId; fileInput.current?.click(); };
    const box = lightbox && <div className="modal-layer proc-lightbox" onMouseDown={() => setLightbox(null)}><img src={lightbox} alt="Zrzut ekranu"/><button type="button" onClick={() => setLightbox(null)} aria-label="Zamknij"><X size={20}/></button></div>;
    if (!current)
        return <section className="procedures">
    <div className="workspace-toolbar"><p className="tiny-note">Instrukcje krok po kroku. Do każdego kroku możesz dodać zrzuty ekranu — z dysku albo wklejone Ctrl+V.</p><button className="primary-button" onClick={create}><Plus size={15}/>Nowa procedura</button></div>
    {items.length ? <div className="proc-grid">{items.map((procedure) => <button key={procedure.id} className="workspace-card proc-card" onClick={() => { setOpenId(procedure.id); setEditing(false); }}>
      <span className="proc-card-icon"><ClipboardList size={18}/></span>
      <div><strong><SourceBadge source={procedure.source}/> {procedure.title}</strong>{procedure.description && <p>{procedure.description}</p>}
        <small>{procedure.area ? `${procedure.area} · ` : ""}{procedure.steps.length} {procedure.steps.length === 1 ? "krok" : procedure.steps.length < 5 ? "kroki" : "kroków"} · {procedure.steps.reduce((sum, step) => sum + step.images.length, 0)} zdjęć · zmiana {procedure.updated.split("-").reverse().join(".")}</small></div>
    </button>)}</div> : <div className="workspace-card"><p className="amazon-empty">Dodaj pierwszą procedurę, np. „Zwroty — jak przyjąć zwrot”.</p></div>}
  </section>;
    return <section className="procedures">
    {picker}
    <div className="proc-head">
      <button className="secondary-button" onClick={() => { setOpenId(null); setEditing(false); }}><ArrowLeft size={14}/>Wszystkie procedury</button>
      <span className="row-actions">{editing && <button className="secondary-button danger" onClick={() => removeProcedure(current)}><Trash2 size={14}/>Usuń procedurę</button>}
        <button className={editing ? "primary-button" : "secondary-button"} onClick={() => setEditing(!editing)}>{editing ? <><Check size={14}/>Gotowe</> : <><Pencil size={14}/>Edytuj</>}</button></span>
    </div>
    <div className="workspace-card proc-intro">
      {editing ? <>
        <input className="proc-title-input" value={current.title} onChange={(event) => patch((procedure) => ({ ...procedure, title: event.target.value }))} placeholder="Nazwa procedury"/>
        <input value={current.area ?? ""} onChange={(event) => patch((procedure) => ({ ...procedure, area: event.target.value || undefined }))} placeholder="Dział, np. BOK"/>
        <textarea rows={3} value={current.description ?? ""} onChange={(event) => patch((procedure) => ({ ...procedure, description: event.target.value || undefined }))} placeholder="Krótko: kiedy i po co to robimy"/>
      </> : <>
        <h3><SourceBadge source={current.source} onToggle={() => setItems((list) => list.map((item) => (item.id === current.id ? { ...item, source: nextSource(item.source) } : item)))}/>{current.title}{current.area && <small>{current.area}</small>}</h3>
        {current.description && <p>{current.description}</p>}
      </>}
    </div>
    <ol className="proc-steps">{current.steps.map((step, index) => <li key={step.id} className="workspace-card proc-step" tabIndex={0} onPaste={onPaste(step.id)}>
      <span className="proc-step-no">{index + 1}</span>
      <div className="proc-step-body">
        {editing ? <>
          <textarea rows={2} value={step.title} onChange={(event) => patchStep(step.id, (item) => ({ ...item, title: event.target.value }))} placeholder="Co robimy w tym kroku"/>
          <textarea rows={2} value={step.text ?? ""} onChange={(event) => patchStep(step.id, (item) => ({ ...item, text: event.target.value || undefined }))} placeholder="Szczegóły (opcjonalnie)"/>
          <input value={step.link ?? ""} onChange={(event) => patchStep(step.id, (item) => ({ ...item, link: event.target.value.trim() || undefined }))} placeholder="Link (opcjonalnie) https://…"/>
        </> : <>
          <strong>{step.title || "Krok bez opisu"}</strong>
          {step.text && <p>{step.text}</p>}
          {step.link && <a href={step.link} target="_blank" rel="noreferrer"><ExternalLink size={12}/>{step.link.replace(/^https?:\/\//, "").slice(0, 60)}</a>}
        </>}
        {step.images.length > 0 && <div className="proc-images">{step.images.map((src) => <span key={src} className="proc-image-wrap"><ProcImage src={src} onOpen={setLightbox}/>
          <button type="button" className="proc-image-remove" onClick={() => removeImage(step.id, src)} aria-label="Usuń zdjęcie" title="Usuń zdjęcie"><Trash2 size={13}/></button></span>)}</div>}
        <div className="proc-step-tools">
          <button type="button" className="secondary-button compact-button" onClick={() => pick(step.id)} disabled={busy === step.id}><ImagePlus size={13}/>{busy === step.id ? "Zapisuję…" : "Dodaj zdjęcie"}</button>
          <small>albo kliknij krok i wklej zrzut Ctrl+V</small>
          {editing && <span className="row-actions">
            <button className="icon-button" disabled={index === 0} onClick={() => moveStep(index, -1)} aria-label="W górę"><ArrowUp size={14}/></button>
            <button className="icon-button" disabled={index === current.steps.length - 1} onClick={() => moveStep(index, 1)} aria-label="W dół"><ArrowDown size={14}/></button>
            <button className="icon-button" onClick={() => removeStep(step)} aria-label="Usuń krok"><Trash2 size={14}/></button></span>}
        </div>
      </div>
    </li>)}</ol>
    {editing && <button className="secondary-button proc-add-step" onClick={() => patch((procedure) => ({ ...procedure, steps: [...procedure.steps, { id: newId(), title: "", images: [] }] }))}><Plus size={14}/>Dodaj krok</button>}
    {box}
  </section>;
}
