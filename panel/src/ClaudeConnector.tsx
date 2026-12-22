import { useCallback, useEffect, useState } from "react";
import { Bot, Check, ClipboardCopy, KeyRound, Power, ShieldCheck, TriangleAlert } from "lucide-react";
import { api } from "./store";
type Status = {
    enabled: boolean;
    write: boolean;
    created: string;
    log: {
        at: string;
        tool: string;
    }[];
};
const toolNames: Record<string, string> = {
    amazon_podsumowanie: "podsumowanie", amazon_asortyment: "asortyment", amazon_cennik: "cennik", amazon_zmiany_cen: "zmiany cen", amazon_baza_wiedzy: "baza wiedzy",
    amazon_todo: "to do", amazon_spotkania: "spotkania", amazon_regularne: "regularne", amazon_zespol_i_linki: "zespół i linki", amazon_procedury: "procedury", amazon_ustalenia: "ustalenia",
    amazon_dodaj_todo: "dodanie to do", amazon_odhacz_sku: "odhaczenie SKU", amazon_dodaj_zmiane_ceny: "dodanie zmiany ceny", amazon_dodaj_notatke: "notatka w wiedzy", amazon_odhacz_regularne: "odhaczenie regularnego",
};
export function ClaudeConnector() {
    const dev = import.meta.env.DEV;
    const [status, setStatus] = useState<Status | null>(null);
    const [url, setUrl] = useState("");
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState("");
    const load = useCallback(() => { if (!dev)
        api<Status>("mcp_status").then(setStatus).catch((problem) => setError(problem instanceof Error ? problem.message : String(problem))); }, [dev]);
    useEffect(load, [load]);
    const run = async (task: () => Promise<void>) => { setError(""); try {
        await task();
        load();
    }
    catch (problem) {
        setError(problem instanceof Error ? problem.message : "Coś poszło nie tak.");
    } };
    const enable = (write: boolean) => { if (status?.enabled && !window.confirm("Nowy adres wyłączy poprzedni — tamten Claude straci dostęp, dopóki nie wkleisz nowego. Dalej?"))
        return; void run(async () => { const result = await api<{
        url: string;
    }>("mcp_enable", "POST", { write }); setUrl(result.url); setCopied(false); }); };
    const copy = () => { void navigator.clipboard?.writeText(url).then(() => setCopied(true)); };
    return <section className="claude-mcp">
    <div className="workspace-card claude-mcp-card">
      <header><span className="claude-mcp-icon"><Bot size={20}/></span><div><h3>Konektor dla Claude</h3><p>Inny projekt w Claude może czytać dane tej zakładki: asortyment z listami SKU, cennik, zmiany cen, bazę wiedzy, to do, spotkania z notatkami, zadania regularne, procedury, ustalenia, zespół i linki. Nic spoza zakładki Amazon.</p></div></header>
      {dev && <p className="claude-mcp-note"><TriangleAlert size={14}/>W wersji lokalnej konektor nie działa — włączysz go na panel.twojadomena.pl.</p>}
      {error && <p className="claude-mcp-note is-error"><TriangleAlert size={14}/>{error}</p>}
      {status && <div className="claude-mcp-status">
        <span className={status.enabled ? "is-on" : ""}><Power size={13}/>{status.enabled ? `włączony od ${new Date(status.created).toLocaleDateString("pl-PL")}` : "wyłączony"}</span>
        {status.enabled && <label className="claude-mcp-write"><input type="checkbox" checked={status.write} onChange={(event) => void run(() => api("mcp_write", "POST", { write: event.target.checked }).then(() => undefined))}/>Claude może też zmieniać dane (dodać to do, odhaczyć SKU i regularne, dopisać zmianę ceny i notatkę)</label>}
      </div>}
      {url ? <div className="claude-mcp-url"><small><KeyRound size={12}/>Adres konektora — pokazuje się tylko teraz. Skopiuj go i nie wysyłaj nikomu.</small><code>{url}</code><button className="primary-button compact-button" onClick={copy}>{copied ? <Check size={14}/> : <ClipboardCopy size={14}/>}{copied ? "Skopiowano" : "Kopiuj adres"}</button></div>
            : <div className="claude-mcp-actions">
          <button className="primary-button" disabled={dev} onClick={() => enable(false)}><ShieldCheck size={15}/>{status?.enabled ? "Nowy adres (tylko odczyt)" : "Włącz — tylko odczyt"}</button>
          <button className="secondary-button" disabled={dev} onClick={() => enable(true)}>{status?.enabled ? "Nowy adres z zapisem" : "Włącz z możliwością zapisu"}</button>
          {status?.enabled && <button className="secondary-button danger" onClick={() => { if (window.confirm("Wyłączyć konektor? Claude od razu straci dostęp."))
                void run(() => api("mcp_disable", "POST", {}).then(() => { setUrl(""); })); }}><Power size={14}/>Wyłącz</button>}
        </div>}
    </div>
    <div className="workspace-card claude-mcp-card">
      <h3>Jak podłączyć w Claude</h3>
      <ol className="claude-mcp-steps">
        <li>Kliknij „Włącz” powyżej i skopiuj adres.</li>
        <li>W claude.ai: <b>Ustawienia → Konektory → Dodaj własny konektor</b> (Add custom connector). Nazwa np. „Panel — Amazon”, adres: wklejony. Bez OAuth.</li>
        <li>W tamtym projekcie, w nowej rozmowie, włącz konektor w menu narzędzi (ikona suwaków / „+”).</li>
        <li>Zapytaj np. „Ile SKU z Kartonów na pizzę jest jeszcze do wystawienia?” albo „Co z regularnych zostało na dziś?”.</li>
      </ol>
      <p className="tiny-note">Zmiany zrobione przez Claude zobaczysz po odświeżeniu tej strony. Jeśli masz zakładkę otwartą i coś w niej zmieniasz w tym samym czasie, odśwież ją najpierw, żeby nie nadpisać zmian Claude.</p>
    </div>
    {status && status.log.length > 0 && <div className="workspace-card claude-mcp-card"><h3>Ostatnio Claude czytał</h3>
      <ul className="claude-mcp-log">{status.log.map((entry, index) => <li key={`${entry.at}-${index}`}><time>{new Date(entry.at).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time><span>{toolNames[entry.tool] ?? entry.tool}</span></li>)}</ul></div>}
  </section>;
}
