import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Download, KeyRound, Link2, ListChecks, PackagePlus, ShoppingCart, Trash2, TriangleAlert, Workflow, X } from "lucide-react";
import { api, isoDate, newId } from "./store";
import { channelName, channelOf, lineCode, moveKinds, statusCounts, suggest, type LiveResult, type Move, type MoveKind, type RowInfo, type SaState, type StockSettings, type Unmatched } from "./stock";
type SetSettings = (next: (current: StockSettings) => StockSettings) => void;
const plDateTime = (value: string) => `${value.slice(8, 10)}.${value.slice(5, 7)} ${value.slice(11, 16)}`;
const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "0");
function UnmatchedRow({ item, rows, onSave }: {
    item: Unmatched;
    rows: RowInfo[];
    onSave: (sku: string, per: number) => void;
}) {
    const hint = useMemo(() => suggest(item.line, rows), [item.line, rows]);
    const [sku, setSku] = useState(hint.candidates.length === 1 ? hint.candidates[0].sku : "");
    const [per, setPer] = useState(hint.per ? String(hint.per) : "");
    const code = lineCode(item.line);
    const label = (row: RowInfo) => `${row.sku} · ${row.size} ${row.corners} ${row.color}`;
    return <tr>
    <td className="mg-wrap"><b>{item.line.name || "(bez nazwy)"}</b><small>{[code && `SKU ${code}`, item.line.offer && `oferta ${item.line.offer}`, item.line.ean && `EAN ${item.line.ean}`].filter(Boolean).join(" · ") || "bez SKU i oferty"}</small></td>
    <td>{item.orders.length}</td><td>{item.quantity}</td>
    <td><select value={sku} onChange={(event) => setSku(event.target.value)} aria-label="SKU z remanentu">
      <option value="">— wybierz SKU —</option>
      {hint.candidates.length > 0 && <optgroup label="Pasują do nazwy">{hint.candidates.map((row) => <option key={row.sku} value={row.sku}>{label(row)}</option>)}</optgroup>}
      <optgroup label="Wszystkie">{rows.filter((row) => !hint.candidates.includes(row)).map((row) => <option key={row.sku} value={row.sku}>{label(row)}</option>)}</optgroup>
    </select></td>
    <td><input className="mg-num" inputMode="numeric" value={per} placeholder="szt." onChange={(event) => setPer(event.target.value.replace(/\D/g, ""))} aria-label="Sztuk w jednej pozycji"/></td>
    <td className="mg-actions"><button className="secondary-button compact-button" disabled={!sku || !(Number(per) > 0)} onClick={() => onSave(sku, Number(per))}>Zapisz</button><button className="mini-link" onClick={() => onSave("", 0)}>nie liczyć</button></td>
  </tr>;
}
export function UnmatchedSection({ items, rows, setSettings }: {
    items: Unmatched[];
    rows: RowInfo[];
    setSettings: SetSettings;
}) {
    if (!items.length)
        return null;
    const save = (item: Unmatched, sku: string, per: number) => setSettings((current) => ({ ...current, links: { ...current.links, [item.key]: { sku, per, label: (item.line.name || lineCode(item.line)).slice(0, 90) } } }));
    return <details className="mg-section is-alert" open>
    <summary><TriangleAlert size={14}/>Do przypisania <span className="mg-badge is-warn">{items.length}</span></summary>
    <p className="tiny-note">Pozycje z zamówień, których SKU nie pasuje do remanentu (np. brak SKU w Sellasist, nazwa w innym języku). Wybierz SKU i ile sztuk z remanentu to jedna sztuka pozycji (paczka 5 = 5). Powiązanie zapamiętuje się i liczy też wstecz.</p>
    <div className="ot-wrap"><table className="rm-table is-static mg-table">
      <thead><tr><th>Pozycja w Sellasist</th><th>Zamówień</th><th>Ilość</th><th>SKU z remanentu</th><th>Szt. w 1 poz.</th><th /></tr></thead>
      <tbody>{items.map((item) => <UnmatchedRow key={item.key} item={item} rows={rows} onSave={(sku, per) => save(item, sku, per)}/>)}</tbody>
    </table></div>
  </details>;
}
export function OrdersSection({ result, settings, setSettings, sku, clearSku, open, setOpen }: {
    result: LiveResult;
    settings: StockSettings;
    setSettings: SetSettings;
    sku: string;
    clearSku: () => void;
    open: boolean;
    setOpen: (open: boolean) => void;
}) {
    const [channel, setChannel] = useState("");
    const [mode, setMode] = useState<"all" | "yes" | "no">("all");
    const [limit, setLimit] = useState(100);
    const channels = useMemo(() => [...new Set(result.orders.map((item) => channelOf(item.order)))].sort(), [result.orders]);
    const shown = result.orders.filter((item) => (!channel || channelOf(item.order) === channel) && (mode === "all" || (mode === "yes") === item.counts) && (!sku || item.lines.some((line) => line.link?.sku === sku)));
    const counted = result.orders.filter((item) => item.counts).length;
    const toggle = (id: number) => setSettings((current) => ({ ...current, skipped: current.skipped.includes(id) ? current.skipped.filter((value) => value !== id) : [...current.skipped, id] }));
    return <details className="mg-section" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary><ShoppingCart size={14}/>Zamówienia z Sellasist <span className="mg-badge">{counted} liczonych{result.orders.length > counted ? ` · ${result.orders.length - counted} nie` : ""}</span></summary>
    <div className="mg-filters">
      <div className="pill-row">{["", ...channels].map((name) => <button key={name || "all"} className={channel === name ? "selected" : ""} onClick={() => setChannel(name)}>{name ? channelName(name) : "Wszystkie kanały"}</button>)}</div>
      <select value={mode} onChange={(event) => setMode(event.target.value as typeof mode)} aria-label="Które zamówienia"><option value="all">liczone i nieliczone</option><option value="yes">tylko liczone</option><option value="no">tylko nieliczone</option></select>
      {sku && <button className="mg-chip" onClick={clearSku}>SKU {sku}<X size={12}/></button>}
    </div>
    {!shown.length ? <p className="amazon-empty small">Brak zamówień{sku ? ` z ${sku}` : ""} od początku remanentu.</p> : <div className="ot-wrap"><table className="rm-table is-static mg-table">
      <thead><tr><th>Data</th><th>Nr</th><th>Kanał</th><th>Status</th><th>Pozycje → sztuki</th><th /></tr></thead>
      <tbody>{shown.slice(0, limit).map(({ order, lines, counts, why }) => <tr key={order.id} className={counts ? "" : "is-off"}>
        <td>{plDateTime(order.date)}</td><td><b>{order.id}</b></td><td title={order.account}>{channelName(channelOf(order))}</td>
        <td className="mg-wrap">{order.statusName || order.status}{why && <small>nie liczone — {why}</small>}</td>
        <td className="mg-wrap">{lines.map((line, index) => <div key={index} className="mg-line">{line.link
                        ? <><b>{line.link.sku}</b> × {line.pieces}{line.link.per !== 1 && <small> ({line.line.qty} × {line.link.per}, {line.link.how})</small>}</>
                        : <span className="mg-warn" title={line.line.name}>do przypisania: {(line.line.name || lineCode(line.line)).slice(0, 50)} × {line.line.qty}</span>}</div>)}</td>
        <td>{!order.gone && <button className="mini-link" onClick={() => toggle(order.id)}>{settings.skipped.includes(order.id) ? "przywróć" : "pomiń"}</button>}</td>
      </tr>)}</tbody>
    </table>{shown.length > limit && <button className="mini-link" onClick={() => setLimit((value) => value + 200)}>pokaż więcej ({shown.length - limit})</button>}</div>}
  </details>;
}
export function MovesSection({ moves, rows, onChange }: {
    moves: Move[];
    rows: RowInfo[];
    onChange: (moves: Move[]) => void;
}) {
    const [kind, setKind] = useState<MoveKind>("dostawa");
    const add = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const amount = Number(String(form.get("qty") ?? "").replace(",", ".").replace("−", "-"));
        const sign = moveKinds.find((item) => item.id === kind)?.sign ?? 0;
        const sku = String(form.get("sku") ?? "");
        if (!sku || !amount)
            return;
        onChange([...moves, { id: newId(), date: String(form.get("date") || isoDate()), sku, kind, qty: sign === 0 ? amount : sign * Math.abs(amount), note: String(form.get("note") ?? "").trim() || undefined }]);
        event.currentTarget.reset();
        setKind("dostawa");
    };
    return <details className="mg-section" open={moves.length > 0}>
    <summary><PackagePlus size={14}/>Ruchy ręczne <span className="mg-badge">{moves.length}</span></summary>
    <p className="tiny-note">Wszystko, czego nie ma w Sellasist: dostawa od producenta, sprzedaż ręczna, zwrot, korekta po liczeniu.</p>
    <form className="mg-move-form" onSubmit={add}>
      <input name="date" type="date" defaultValue={isoDate()} aria-label="Data"/>
      <select name="sku" required defaultValue="" aria-label="SKU"><option value="" disabled>SKU…</option>{rows.map((row) => <option key={row.sku} value={row.sku}>{row.sku} · {row.size} {row.corners} {row.color}</option>)}</select>
      <select value={kind} onChange={(event) => setKind(event.target.value as MoveKind)} aria-label="Rodzaj">{moveKinds.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
      <input name="qty" className="mg-num" inputMode="numeric" required placeholder={kind === "korekta" ? "np. −20" : "sztuk"} aria-label="Ilość"/>
      <input name="note" placeholder="Notatka (np. KMP BOX, zam. 69510)" aria-label="Notatka"/>
      <button className="secondary-button compact-button" type="submit">Dodaj</button>
    </form>
    {moves.length > 0 && <div className="ot-wrap"><table className="rm-table is-static mg-table">
      <thead><tr><th>Data</th><th>SKU</th><th>Rodzaj</th><th>Sztuk</th><th>Notatka</th><th /></tr></thead>
      <tbody>{[...moves].sort((a, b) => b.date.localeCompare(a.date)).map((move) => <tr key={move.id}>
        <td>{move.date.split("-").reverse().join(".")}</td><td><b>{move.sku}</b></td><td>{moveKinds.find((item) => item.id === move.kind)?.label.replace(/ \(.\)$/, "")}</td>
        <td className={move.qty < 0 ? "mg-minus" : "mg-plus"}>{signed(move.qty)}</td><td className="mg-wrap">{move.note}</td>
        <td><button className="mini-link danger-link" onClick={() => { if (window.confirm(`Usunąć ruch ${move.sku} ${signed(move.qty)}?`))
                onChange(moves.filter((item) => item.id !== move.id)); }} aria-label="Usuń ruch"><Trash2 size={12}/></button></td>
      </tr>)}</tbody>
    </table></div>}
  </details>;
}
export function StatusSection({ state, result, settings, setSettings }: {
    state: SaState | null;
    result: LiveResult;
    settings: StockSettings;
    setSettings: SetSettings;
}) {
    const known = state?.statuses ?? [];
    const seen = result.orders.map((item) => ({ id: item.order.status, name: item.order.statusName ?? String(item.order.status) }));
    const statuses = [...new Map([...known, ...seen].map((item) => [item.id, item])).values()].sort((a, b) => a.id - b.id);
    const set = (id: number, on: boolean) => setSettings((current) => ({ ...current, statusOn: { ...current.statusOn, [id]: on } }));
    return <details className="mg-section">
    <summary><ListChecks size={14}/>Statusy, które liczę jako sprzedaż</summary>
    <p className="tiny-note">Domyślnie bez anulowanych, nieopłaconych i zwrotów. Liczba obok = zamówienia z tym towarem od początku remanentu.</p>
    {!statuses.length ? <p className="amazon-empty small">Lista statusów pojawi się po połączeniu z Sellasist.</p> : <div className="mg-statuses">{statuses.map((item) => <label key={item.id}>
      <input type="checkbox" checked={statusCounts(item.id, item.name, settings)} onChange={(event) => set(item.id, event.target.checked)}/>{item.name}<small>{result.statusUse[item.id] ?? 0}</small>
    </label>)}</div>}
  </details>;
}
export function LinksSection({ settings, setSettings }: {
    settings: StockSettings;
    setSettings: SetSettings;
}) {
    const links = Object.entries(settings.links);
    if (!links.length)
        return null;
    const remove = (key: string) => setSettings((current) => { const next = { ...current.links }; delete next[key]; return { ...current, links: next }; });
    return <details className="mg-section">
    <summary><Link2 size={14}/>Zapisane powiązania <span className="mg-badge">{links.length}</span></summary>
    <p className="tiny-note">Pozycje Sellasist przypisane ręcznie. Reszta rozpoznaje się sama po SKU (P40BP5 = 5 × P40BP; Mini i Mikro według rozmiaru).</p>
    <div className="ot-wrap"><table className="rm-table is-static mg-table">
      <thead><tr><th>Pozycja</th><th>Liczę jako</th><th /></tr></thead>
      <tbody>{links.map(([key, link]) => <tr key={key}><td className="mg-wrap">{link.label || key.slice(2)}<small>{key.startsWith("c:") ? "po SKU" : key.startsWith("o:") ? "po ofercie" : "po nazwie"}</small></td>
        <td>{link.per > 0 ? <><b>{link.sku}</b> × {link.per}</> : <span className="mg-muted">nie liczę</span>}</td>
        <td><button className="mini-link danger-link" onClick={() => remove(key)} aria-label="Usuń powiązanie"><Trash2 size={12}/></button></td></tr>)}</tbody>
    </table></div>
  </details>;
}
const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const clock = (time: number) => new Date(time).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
export function NextRefresh({ every, last }: {
    every: number;
    last: string | null | undefined;
}) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
    const step = every * 60000;
    const next = Math.ceil((now + 1000) / step) * step;
    const left = Math.max(0, Math.round((next - now) / 1000));
    const late = !!last && now - Date.parse(last) > 2 * step + 120000;
    return <span className="mg-next" title={`n8n pobiera zamówienia co ${every} min`}>
    następne odświeżenie za <b>{String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</b> (o {clock(next)})
    {late && <em className="mg-late"> · n8n nic nie przysłał od {when(last)}</em>}
  </span>;
}
export function N8nConnection({ state, onState }: {
    state: SaState | null;
    onState: (state: SaState) => void;
}) {
    const [token, setToken] = useState("");
    const [copied, setCopied] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const run = async (work: () => Promise<void>) => { setBusy(true); setError(""); try {
        await work();
    }
    catch (failure) {
        setError(failure instanceof Error ? failure.message : "Nie udało się.");
    }
    finally {
        setBusy(false);
    } };
    const newToken = () => {
        if (state?.connected && !window.confirm("Nowy klucz unieważni obecny — trzeba go będzie podmienić w poświadczeniu w n8n. Dalej?"))
            return;
        void run(async () => { const result = await api<SaState & {
            token: string;
        }>("sa_token", "POST", {}); setToken(result.token); setCopied(false); onState(result); });
    };
    const copy = async () => { try {
        await navigator.clipboard.writeText(token);
        setCopied(true);
    }
    catch {
        setCopied(false);
    } };
    const saveHook = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const url = String(new FormData(event.currentTarget).get("url") ?? "").trim();
        void run(async () => onState(await api<SaState>("sa_hook", "POST", { url })));
    };
    const download = () => void run(async () => {
        const text = JSON.stringify({ name: "Sellasist → panel (szablon do uzupełnienia)", nodes: [], connections: {} }, null, 2);
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        link.download = "firma-magazyn-sellasist.json";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
    const connected = !!state?.connected;
    const ready = connected && !!state?.hookHost;
    return <details className="mg-section" open={state !== null && !ready}>
    <summary><Workflow size={14}/>Połączenie z n8n <span className={`mg-badge ${ready ? "is-ok" : connected ? "is-warn" : ""}`}>{state === null ? "…" : ready ? "połączono" : connected ? "brak adresu webhooka" : "niepołączono"}</span></summary>
    <p className="tiny-note">Zamówienia z Sellasist pobiera n8n (to samo poświadczenie „Sellasist API” co BOK) i co {state?.every ?? 15} minut wysyła je tutaj. Panel tylko je przyjmuje i liczy stany — w Sellasist nic się nie zmienia, dane klientów nie trafiają do panelu.</p>
    <ol className="mg-steps">
      <li><button className="secondary-button compact-button" onClick={download} disabled={busy}><Download size={13}/>Pobierz przepływ n8n</button> i w n8n wybierz <b>Import from File</b>.</li>
      <li><button className="secondary-button compact-button" onClick={newToken} disabled={busy}><KeyRound size={13}/>{connected ? "Nowy klucz dla n8n" : "Wygeneruj klucz dla n8n"}</button>
        {token && <span className="mg-token"><code>{token}</code><button className="mini-link" onClick={() => void copy()}>{copied ? "skopiowano" : "kopiuj"}</button><small>Skopiuj teraz — później panel go nie pokaże.</small></span>}
        <br />W n8n: Credentials → Add → <b>Header Auth</b>, nazwa „Panel DOS OS — magazyn”, Name <code>X-Panel-Token</code>, Value = klucz. Wybierz je w węzłach „Odśwież z panelu”, „Okno z panelu” i „Do panelu”.</li>
      <li>Włącz przepływ (<b>Active</b>), skopiuj <b>Production URL</b> z węzła „Odśwież z panelu” i wklej tutaj — wtedy działa „Odśwież teraz”.
        <form className="mg-key-form" onSubmit={saveHook} autoComplete="off"><input name="url" type="url" placeholder={state?.hookHost ? `zapisany: ${state.hookHost} — wklej nowy, żeby zmienić` : "https://…/webhook/firma-magazyn-sellasist"} spellCheck={false} aria-label="Adres webhooka n8n"/><button className="secondary-button compact-button" type="submit" disabled={busy}>Zapisz</button></form></li>
    </ol>
    {state && <p className="tiny-note">Klucz: {connected ? `utworzony ${when(state.tokenCreated)}` : "brak"} · webhook: {state.hookHost || "brak"} · ostatnia paczka z n8n: {state.lastIngest ? `${when(state.lastIngest.at)} (${state.lastIngest.count} zam., ${state.lastIngest.trigger})` : "jeszcze nie było"} · w panelu {state.orders} zamówień{state.coverage ? ` od ${state.coverage.from.slice(8, 10)}.${state.coverage.from.slice(5, 7)}` : ""}</p>}
    {error && <p className="mg-error">{error}</p>}
    {state?.lastError && <p className="mg-error">Ostatni błąd ({when(state.lastError.at)}): {state.lastError.message}</p>}
    {!!state?.log?.length && <ul className="mg-log">{state.log.map((entry, index) => <li key={index} className={entry.ok ? "" : "is-bad"}>{when(entry.at)} · {entry.what}{entry.detail ? ` · ${entry.detail}` : ""}</li>)}</ul>}
  </details>;
}
