import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Bot, ChevronDown, Plus, Trash2, X } from "lucide-react";
import { isoDate, newId, useStoredState } from "./store";
import { useImports, type ImportBatch } from "./imports";
type AiMessage = {
    id: string;
    from: "my" | "ai";
    time?: string;
    text: string;
};
type AiChat = {
    id: string;
    date: string;
    title: string;
    summary?: string;
    messages: AiMessage[];
};
const chatImports: ImportBatch<AiChat>[] = [];
export function AiChatsView({ marketId }: {
    marketId: string;
}) {
    const key = `${marketId}:rozmowy-ai`;
    const [chats, setChats, ready] = useStoredState<AiChat[]>(key, []);
    useImports(key, marketId === "amazon" ? chatImports : [], chats, setChats, ready);
    const [openId, setOpenId] = useState<string | null>(null);
    const [adding, setAdding] = useState(false);
    const sorted = [...chats].sort((a, b) => b.date.localeCompare(a.date));
    const opened = chats.find((chat) => chat.id === openId);
    const patch = (id: string, change: Partial<AiChat>) => setChats((list) => list.map((chat) => (chat.id === id ? { ...chat, ...change } : chat)));
    const add = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const title = String(form.get("title") ?? "").trim();
        if (!title)
            return;
        const text = String(form.get("text") ?? "").trim();
        const chat: AiChat = { id: newId(), date: String(form.get("date") || isoDate()), title, summary: String(form.get("summary") ?? "").trim() || undefined, messages: text ? [{ id: newId(), from: "ai", text }] : [] };
        setChats((list) => [...list, chat]);
        setAdding(false);
    };
    return <section className="workspace-card inv ai-chats">
    <div className="workspace-toolbar"><h3><Bot size={16}/>Rozmowy z AI (Seller Assistant)</h3><button className="secondary-button compact-button" onClick={() => setAdding(true)}><Plus size={14}/>Dodaj rozmowę</button></div>
    <p className="tiny-note">Zapis rozmów z asystentem AI w Seller Central — osobno od case’ów, bo to nie jest wsparcie sprzedawcy.</p>
    {sorted.length ? <ul className="inv-list">{sorted.map((chat) => <li key={chat.id} className="case-row" onClick={() => setOpenId(chat.id)}>
      <span className="case-status is-ai is-on"><Bot size={12}/>AI</span>
      <div><strong>{chat.title}</strong>{chat.summary && <span className="case-row-summary">{chat.summary.split("\n")[0].slice(0, 140)}</span>}<small>{chat.date.split("-").reverse().join(".")} · {chat.messages.length} wiad.</small></div>
      <ChevronDown size={15} style={{ transform: "rotate(-90deg)" }}/>
    </li>)}</ul> : <p className="tiny-note">Brak zapisanych rozmów.</p>}
    {opened && createPortal(<div className="modal-layer" onMouseDown={() => setOpenId(null)}><div className="form-modal wide-modal ai-chat-modal" onMouseDown={(event) => event.stopPropagation()}>
      <div className="form-modal-head"><input className="todo-detail-title" value={opened.title} onChange={(event) => patch(opened.id, { title: event.target.value })} aria-label="Temat"/><button type="button" onClick={() => setOpenId(null)} aria-label="Zamknij"><X size={18}/></button></div>
      <label className="ai-chat-sum">Najważniejsze<textarea className="kt-note" rows={Math.max(4, (opened.summary ?? "").split("\n").length + 1)} value={opened.summary ?? ""} onChange={(event) => patch(opened.id, { summary: event.target.value || undefined })}/></label>
      <div className="case-chat">{opened.messages.map((message, index) => {
                const same = opened.messages[index - 1]?.from === message.from;
                return <div key={message.id} className={`case-bubble-row is-${message.from === "my" ? "my" : "amazon"}`}>
          {!same && <small className="case-bubble-who">{message.from === "my" ? "Ja" : "Seller Assistant"}<span>{message.time ?? ""}</span></small>}
          <div className="case-bubble"><p>{message.text}</p></div></div>;
            })}</div>
      <div className="form-actions"><button type="button" className="mini-link danger-link" onClick={() => { if (window.confirm(`Usunąć rozmowę „${opened.title}”?`)) {
            setChats((list) => list.filter((chat) => chat.id !== opened.id));
            setOpenId(null);
        } }}><Trash2 size={12}/>usuń rozmowę</button></div>
    </div></div>, document.body)}
    {adding && createPortal(<div className="modal-layer" onMouseDown={() => setAdding(false)}><form className="form-modal compact-modal" onMouseDown={(event) => event.stopPropagation()} onSubmit={add}>
      <div className="form-modal-head"><h3>Nowa rozmowa z AI</h3><button type="button" onClick={() => setAdding(false)} aria-label="Zamknij"><X size={18}/></button></div>
      <label>Temat<input name="title" required autoFocus placeholder="np. Dlaczego nie ma plakietki promocji"/></label>
      <label>Data<input name="date" type="date" defaultValue={isoDate()}/></label>
      <label>Najważniejsze<textarea name="summary" rows={3}/></label>
      <label>Treść rozmowy (wklej)<textarea name="text" rows={6}/></label>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setAdding(false)}>Anuluj</button><button type="submit" className="primary-button"><Plus size={14}/>Dodaj</button></div>
    </form></div>, document.body)}
  </section>;
}
