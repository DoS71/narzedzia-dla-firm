import { Navigate, useParams, useNavigate } from "react-router-dom";
import { useState } from "react";
import { ArrowDown, ArrowUp, ClipboardCopy, Plus, StickyNote, Trash2 } from "lucide-react";
import { Empty } from "./WorkspacePages";
import { newId, useStoredState } from "./store";
import { customPath, type NavLayout } from "./navLayout";
type Block = {
    id: string;
    title: string;
    text: string;
};
type Props = {
    layout: NavLayout;
    setLayout: (next: (current: NavLayout) => NavLayout) => void;
};
export function CustomPage(props: Props) { const { id = "" } = useParams(); return <CustomPageBody key={id} id={id} {...props}/>; }
function CustomPageBody({ id, layout, setLayout }: Props & {
    id: string;
}) {
    const navigate = useNavigate();
    const [copied, setCopied] = useState(false);
    const tab = layout.custom?.find((item) => item.id === id);
    const [blocks, setBlocks, ready] = useStoredState<Block[]>(`karta:${id}`, []);
    if (!tab && layout.moved?.[id])
        return <Navigate to={layout.moved[id]} replace/>;
    if (!tab)
        return <div className="page workspace-page"><Empty title="Nie ma takiej karty">Mogła zostać usunięta z menu.</Empty></div>;
    const rename = (label: string) => { const clean = label.trim(); if (clean && clean !== tab.label)
        setLayout((current) => ({ ...current, custom: current.custom.map((item) => (item.id === id ? { ...item, label: clean } : item)) })); };
    const update = (blockId: string, fields: Partial<Block>) => setBlocks((current) => current.map((block) => (block.id === blockId ? { ...block, ...fields } : block)));
    const move = (index: number, delta: number) => setBlocks((current) => { const next = [...current]; const [block] = next.splice(index, 1); next.splice(index + delta, 0, block); return next; });
    const remove = () => { if (!window.confirm(`Usunąć kartę „${tab.label}”?`))
        return; setBlocks([]); setLayout((current) => ({ ...current, custom: current.custom.filter((item) => item.id !== id), order: current.order.filter((entry) => entry.path !== customPath(id)) })); navigate("/"); };
    const copyForClaude = async () => {
        const text = `# Karta „${tab.label}” — opis od Dawida\n\n${blocks.map((block, index) => `## ${block.title.trim() || `Blok ${index + 1}`}\n${block.text.trim()}`).join("\n\n")}\n`;
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
        catch {
            window.prompt("Skopiuj opis:", text);
        }
    };
    return <div className="page workspace-page custom-page">
    <div className="workspace-header"><div className="workspace-icon"><StickyNote size={23}/></div><div className="custom-title">
      <input key={tab.label} defaultValue={tab.label} onBlur={(event) => rename(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter")
        (event.target as HTMLInputElement).blur(); }} aria-label="Nazwa karty"/>
      <p>Nowa karta. Opisz w blokach, co ma się na niej znaleźć — potem ją zbudujemy. Kropkę statusu zmienisz w „Edytuj menu”.</p></div>
      <div className="workspace-header-action custom-actions"><button className="secondary-button compact-button" disabled={!blocks.length} onClick={copyForClaude}><ClipboardCopy size={14}/>{copied ? "Skopiowano — wklej Claude" : "Kopiuj opis dla Claude"}</button><button className="icon-button" onClick={remove} aria-label="Usuń kartę"><Trash2 size={15}/></button></div></div>
    {ready && blocks.length === 0 && <div className="workspace-card"><Empty title="Pusta karta">Dodaj pierwszy blok z opisem, np. „Lista treningów z datą i ciężarem”.</Empty></div>}
    <div className="custom-blocks">{blocks.map((block, index) => <section key={block.id} className="workspace-card custom-block">
      <div className="custom-block-head">
        <input defaultValue={block.title} placeholder="Tytuł bloku" onBlur={(event) => update(block.id, { title: event.target.value })}/>
        <span className="row-actions"><button className="icon-button" disabled={index === 0} onClick={() => move(index, -1)} aria-label="W górę"><ArrowUp size={13}/></button><button className="icon-button" disabled={index === blocks.length - 1} onClick={() => move(index, 1)} aria-label="W dół"><ArrowDown size={13}/></button><button className="icon-button" onClick={() => setBlocks((current) => current.filter((item) => item.id !== block.id))} aria-label="Usuń blok"><Trash2 size={13}/></button></span>
      </div>
      <textarea defaultValue={block.text} rows={5} placeholder="Opisz, co ma tu być i jak ma działać…" onBlur={(event) => update(block.id, { text: event.target.value })}/>
    </section>)}</div>
    <button className="primary-button custom-add" onClick={() => setBlocks((current) => [...current, { id: newId(), title: "", text: "" }])}><Plus size={15}/>Dodaj blok z opisem</button>
  </div>;
}
