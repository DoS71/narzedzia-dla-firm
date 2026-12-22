import { useRef } from "react";
import { Highlighter } from "lucide-react";
const HIGHLIGHT = /==([\s\S]+?)==/g;
const highlightsOf = (text: string) => [...text.matchAll(HIGHLIGHT)].map((match) => match[1].trim()).filter(Boolean);
function RichText({ text }: {
    text: string;
}) {
    return <p className="meeting-rich">{text.split(/(==[\s\S]+?==)/g).map((part, index) => /^==[\s\S]+==$/.test(part) ? <mark key={index}>{part.slice(2, -2)}</mark> : <span key={index}>{part}</span>)}</p>;
}
export function NoteArea({ label, value, onChange, rows = 12, placeholder }: {
    label: string;
    value: string;
    onChange: (next: string) => void;
    rows?: number;
    placeholder?: string;
}) {
    const area = useRef<HTMLTextAreaElement>(null);
    const toggleHighlight = () => {
        const field = area.current;
        if (!field)
            return;
        let { selectionStart: start, selectionEnd: end } = field;
        if (start === end)
            return;
        while (start < end && /\s/.test(value[start]))
            start++;
        while (end > start && /\s/.test(value[end - 1]))
            end--;
        const before = value.slice(0, start), chosen = value.slice(start, end), after = value.slice(end);
        const next = before.endsWith("==") && after.startsWith("==")
            ? `${before.slice(0, -2)}${chosen}${after.slice(2)}`
            : /^==[\s\S]*==$/.test(chosen) ? `${before}${chosen.slice(2, -2)}${after}` : `${before}==${chosen}==${after}`;
        onChange(next);
        requestAnimationFrame(() => field.focus());
    };
    return <>
    <div className="meeting-editor-bar"><span>{label}</span><button type="button" className="secondary-button compact-button" onMouseDown={(event) => event.preventDefault()} onClick={toggleHighlight}><Highlighter size={13}/>Zakreśl zaznaczone</button></div>
    <textarea ref={area} className="meeting-area" rows={rows} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "e") {
        event.preventDefault();
        toggleHighlight();
    } }}/>
    {highlightsOf(value).length > 0 && <div className="meeting-preview"><small>Podgląd zakreśleń</small><RichText text={value}/></div>}
  </>;
}
