import { useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type SyntheticEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Copy, ExternalLink, KeyRound, Link2, MessageSquareText, PlaySquare, RefreshCw, Search, TriangleAlert, Unplug } from "lucide-react";
import { api, ChannelContext, DataScopeContext } from "./store";
import { demoYouTubeData, fetchYouTubeData, formatClock as clock, formatNumber as number, type YtData, type YtStatus, type YtVideo, type YtWindow, ytParams } from "./youtubeData";
import "./youtube.css";
type YtLogEntry = {
    at: string;
    what: string;
    ok: boolean;
    detail: string;
};
type Busy = "" | "config" | "connect" | "sync" | "disconnect";
const logLabels: Record<string, string> = { polaczenie: "połączenie", odswiezenie: "odświeżenie dostępu", konfiguracja: "klucz klienta", rozlaczenie: "rozłączenie", synchronizacja: "synchronizacja" };
const date = (value: string | null) => (value ? new Date(value).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" }) : "—");
const dateTime = (value: string | null) => (value ? new Date(value).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
function privacyLabel(video: YtVideo): string {
    if (video.publishAt && video.privacy === "private")
        return "zaplanowany";
    return ({ public: "publiczny", unlisted: "niepubliczny", private: "prywatny" } as Record<string, string>)[video.privacy] ?? video.privacy;
}
function WindowCell({ value }: {
    value: YtWindow;
}) {
    if (!value)
        return <span className="yt-muted">—</span>;
    const until = value.until.split("-").reverse().slice(0, 2).join(".");
    if (!value.complete && !value.views)
        return <span className="yt-muted" title={`YouTube Analytics ma dane tylko do ${until}`}>czeka na dane<em> · do {until}</em></span>;
    return <span title={`dane do ${value.until}${value.complete ? "" : " · okres jeszcze trwa"}`}><b>{number(value.views)}</b> wyśw. · {clock(value.averageViewDuration)}{value.complete ? "" : <em> w toku · do {until}</em>}</span>;
}
type Snapshot = {
    status: YtStatus;
    data: YtData;
};
type SyncResult = {
    videos: number;
    comments: number;
    analyticsError: string | null;
    commentsError: string | null;
};
const fetchSnapshotFor = (kanal: string) => Promise.all([api<YtStatus>("yt_status", "GET", undefined, ytParams(kanal)), fetchYouTubeData(kanal)]).then(([status, data]): Snapshot => ({ status, data }));
const failure = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);
export default function YouTubeChannelPage() {
    const isDev = import.meta.env.DEV;
    const kanal = useContext(ChannelContext);
    const fetchSnapshot = useCallback(() => fetchSnapshotFor(kanal), [kanal]);
    const [params, setParams] = useSearchParams();
    const [returned] = useState(() => ({ result: params.get("youtube"), reason: params.get("powod") ?? "" }));
    const justConnected = returned.result === "polaczono" && !isDev;
    const [status, setStatus] = useState<YtStatus | null>(null);
    const [data, setData] = useState<YtData | null>(null);
    const [busy, setBusy] = useState<Busy>(justConnected ? "sync" : "");
    const [error, setError] = useState(returned.result && returned.result !== "polaczono" ? returned.reason || "Nie udało się połączyć z YouTube." : "");
    const [notice, setNotice] = useState(justConnected ? "Kanał połączony. Pobieram filmy…" : "");
    const [editKeys, setEditKeys] = useState(false);
    const [query, setQuery] = useState("");
    const [copied, setCopied] = useState(false);
    const [log, setLog] = useState<YtLogEntry[] | null>(null);
    const started = useRef(false);
    const demo = useContext(DataScopeContext) === "demo";
    const [demoData] = useState(() => (demo ? demoYouTubeData() : null));
    const apply = useCallback((snapshot: Snapshot) => { setStatus(snapshot.status); setData(snapshot.data); }, []);
    const runSync = useCallback(() => api<SyncResult>("yt_sync", "POST", {}, ytParams(kanal))
        .then((result) => fetchSnapshot().then((snapshot) => {
        apply(snapshot);
        setNotice(demo ? "Kanał zsynchronizowany." : `Pobrano ${number(result.videos)} filmów i ${number(result.comments)} komentarzy.`);
        if (result.analyticsError)
            setError(`Wyniki po 7 i 28 dniach niedostępne: ${result.analyticsError}`);
    }))
        .catch((reason) => {
        setError(failure(reason, "Synchronizacja nie powiodła się."));
        return fetchSnapshot().then(apply).catch(() => undefined);
    })
        .finally(() => setBusy("")), [apply, demo, fetchSnapshot, kanal]);
    const sync = () => { setBusy("sync"); setError(""); setNotice(""); void runSync(); };
    useEffect(() => {
        if (started.current)
            return;
        started.current = true;
        if (returned.result)
            setParams({}, { replace: true });
        if (isDev)
            return;
        if (justConnected)
            void runSync();
        else
            fetchSnapshot().then(apply).catch((reason) => setError(failure(reason, "Nie udało się wczytać stanu YouTube.")));
    }, [apply, fetchSnapshot, isDev, justConnected, returned.result, runSync, setParams]);
    const saveKeys = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy("config");
        setError("");
        setNotice("");
        try {
            setStatus(await api<YtStatus>("yt_config", "POST", { clientId: String(form.get("clientId") || ""), clientSecret: String(form.get("clientSecret") || "") }));
            setEditKeys(false);
            setNotice("Klucz klienta zapisany na serwerze. Teraz połącz kanał.");
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : "Nie udało się zapisać klucza.");
        }
        finally {
            setBusy("");
        }
    };
    const connect = async () => {
        setBusy("connect");
        setError("");
        try {
            const { url } = await api<{
                url: string;
            }>("yt_connect", "POST", {}, ytParams(kanal));
            window.location.assign(url);
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : "Nie udało się rozpocząć połączenia.");
            setBusy("");
        }
    };
    const disconnect = async () => {
        if (!window.confirm("Rozłączyć kanał YouTube? Pobrane dane zostaną, ale panel przestanie je odświeżać."))
            return;
        setBusy("disconnect");
        setError("");
        try {
            setStatus(await api<YtStatus>("yt_disconnect", "POST", {}, ytParams(kanal)));
            setNotice("Kanał rozłączony. Dostęp w Google został cofnięty.");
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : "Nie udało się rozłączyć.");
        }
        finally {
            setBusy("");
        }
    };
    const openLog = (event: SyntheticEvent<HTMLDetailsElement>) => {
        if (!event.currentTarget.open)
            return;
        api<{
            log: YtLogEntry[];
        }>("yt_log", "GET", undefined, ytParams(kanal)).then((result) => setLog(result.log)).catch(() => setLog([]));
    };
    const copyRedirect = async () => {
        if (!status)
            return;
        try {
            await navigator.clipboard.writeText(status.redirectUri);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
        }
        catch { }
    };
    const realChannel = status?.channel ?? null;
    const shown = useMemo(() => (demoData?.channel ? { ...demoData, channel: { ...demoData.channel, title: realChannel?.title ?? demoData.channel.title, url: realChannel?.url ?? demoData.channel.url } } : data), [data, demoData, realChannel]);
    const videos = useMemo(() => {
        const phrase = query.trim().toLowerCase();
        return (shown?.videos ?? []).filter((video) => !phrase || video.title.toLowerCase().includes(phrase));
    }, [shown, query]);
    const channel = shown?.channel ?? status?.channel ?? null;
    const state = !status ? "loading" : !status.configured ? "keys" : status.needsReconnect ? "reconnect" : status.connected ? "connected" : "connect";
    const stateLabel = { loading: "Sprawdzam połączenie…", keys: "Niepołączono — brak klucza klienta Google", connect: "Klucz zapisany — połącz kanał", reconnect: "Wymaga ponownego połączenia", connected: `Połączono${channel ? `: ${channel.title}` : ""}` }[state];
    const showKeysForm = status !== null && (!status.configured || editKeys);
    return (<div className="page yt-page">
      <div className="module-intro"><span><PlaySquare size={20}/></span><div><h2>YouTube · kanał</h2><p>Filmy, wyniki po 7 i 28 dniach i komentarze z Twojego kanału. Tylko odczyt — panel niczego nie publikuje.</p></div></div>

      {isDev && <div className="content-connection"><TriangleAlert size={18}/><span>Połączenie z YouTube działa na serwerze panelu (Hostido). W wersji lokalnej nie ma serwera PHP, więc tu nic się nie połączy.</span></div>}
      {notice && <div className="yt-banner yt-ok" role="status">{notice}</div>}
      {error && <div className="yt-banner yt-err" role="alert"><TriangleAlert size={16}/>{error}</div>}

      <section className="card yt-connection">
        <div className="yt-connection-head">
          <span className={`integration-dot ${state === "connected" ? "green" : state === "connect" ? "blue" : ""}`}/>
          <strong>{stateLabel}</strong>
          {status?.connected && <small>od {date(status.connectedAt)} · ostatnia synchronizacja {dateTime(status.lastSync)}</small>}
        </div>

        {showKeysForm && (<div className="yt-setup">
            <ol>
              <li>W <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">Google Cloud</a> utwórz projekt i włącz <b>YouTube Data API v3</b> oraz <b>YouTube Analytics API</b>.</li>
              <li>Ekran zgody OAuth: typ <b>External</b>, dodaj swój Gmail (konto z kanałem) jako użytkownika testowego.</li>
              <li>Utwórz klienta OAuth typu <b>Web application</b> z tym adresem przekierowania:</li>
            </ol>
            <div className="yt-redirect"><code>{status?.redirectUri}</code><button type="button" className="secondary-button" onClick={copyRedirect}><Copy size={14}/>{copied ? "Skopiowano" : "Kopiuj"}</button></div>
            <form className="yt-keys" onSubmit={saveKeys} autoComplete="off">
              <label>Client ID<input name="clientId" required placeholder="123…-abc….apps.googleusercontent.com" spellCheck={false}/></label>
              <label>Client Secret<input name="clientSecret" type="password" required placeholder="GOCSPX-…" spellCheck={false}/></label>
              <div className="yt-actions">
                <button className="primary-button" disabled={busy !== ""}><KeyRound size={15}/>{busy === "config" ? "Zapisuję…" : "Zapisz na serwerze"}</button>
                {editKeys && <button type="button" className="secondary-button" onClick={() => setEditKeys(false)}>Anuluj</button>}
              </div>
              <p className="yt-muted">Klucz trafia tylko do ukrytego katalogu danych na serwerze. Panel nigdy go nie pokazuje ani nie wysyła do przeglądarki.</p>
            </form>
          </div>)}

        {status && !showKeysForm && (<div className="yt-actions">
            {(state === "connect" || state === "reconnect") && <button className="primary-button" onClick={connect} disabled={busy !== ""}><Link2 size={15}/>{busy === "connect" ? "Otwieram Google…" : state === "reconnect" ? "Połącz ponownie" : "Połącz z YouTube"}</button>}
            {state === "connected" && <button className="primary-button" onClick={sync} disabled={busy !== ""}><RefreshCw size={15} className={busy === "sync" ? "yt-spin" : ""}/>{busy === "sync" ? "Pobieram…" : "Synchronizuj teraz"}</button>}
            {status.connected && <button className="secondary-button" onClick={disconnect} disabled={busy !== ""}><Unplug size={15}/>Rozłącz</button>}
            <button className="secondary-button" onClick={() => setEditKeys(true)} disabled={busy !== ""}><KeyRound size={15}/>Zmień klucz klienta</button>
            {status.clientId && <small className="yt-muted">klient {status.clientId}</small>}
          </div>)}
        {status?.connected && !status.analyticsGranted && <p className="yt-warn">Brak zgody na YouTube Analytics — wyników po 7 i 28 dniach nie będzie. Połącz ponownie i zaznacz wszystkie uprawnienia.</p>}
        {status?.lastError && <p className="yt-warn">Ostatni błąd ({dateTime(status.lastError.at)}): {status.lastError.message}</p>}
        {status?.configured && (<details className="yt-log" onToggle={openLog}>
            <summary>Dziennik połączenia</summary>
            {log === null ? <p className="yt-muted">Wczytuję…</p> : log.length === 0 ? <p className="yt-muted">Brak wpisów.</p> : (<ul>{log.slice(0, 15).map((entry, index) => <li key={`${entry.at}-${index}`} className={entry.ok ? "" : "yt-log-bad"}><time>{dateTime(entry.at)}</time><b>{logLabels[entry.what] ?? entry.what}</b><span>{entry.ok ? entry.detail || "ok" : entry.detail || "błąd"}</span></li>)}</ul>)}
          </details>)}
      </section>

      {channel && (<div className="metric-grid yt-metrics">
          <section className="card"><span>Kanał</span><strong className="yt-channel-name">{channel.title}</strong><a href={channel.url} target="_blank" rel="noreferrer" className="yt-link">Otwórz na YouTube <ExternalLink size={12}/></a></section>
          <section className="card"><span>Subskrybenci</span><strong>{channel.subscribers === null ? "ukryte" : number(channel.subscribers)}</strong><small>wyświetlenia kanału: {number(channel.views)}</small></section>
          <section className="card"><span>Filmy</span><strong>{number(channel.videos)}</strong><small>synchronizacja: {dateTime(shown?.syncedAt ?? null)}</small></section>
        </div>)}

      {shown?.syncedAt && (<section className="card yt-table-card">
          <div className="yt-table-head"><h3>Filmy{demo && <span className="yt-demo-tag">dane pokazowe</span>}</h3><label className="yt-search"><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj filmu"/></label></div>
          {shown.analyticsError && <p className="yt-warn yt-inset">Wyniki po 7 i 28 dniach niedostępne: {shown.analyticsError}</p>}
          <div className="yt-table">
            <div className="yt-row yt-row-head"><span>Film</span><span>Publikacja</span><span>Status</span><span>Wyświetlenia</span><span>Polubienia</span><span>Komentarze</span><span>Pierwsze 7 dni</span><span>Pierwsze 28 dni</span></div>
            {videos.map((video) => (<div className="yt-row" key={video.id}>
                <span className="yt-video">{video.thumbnail ? <img src={video.thumbnail} alt="" loading="lazy"/> : <i />}<a href={video.url} target="_blank" rel="noreferrer">{video.title}</a><small>{clock(video.duration)}</small></span>
                <span>{date(video.publishedAt)}</span>
                <span><em className={`yt-privacy yt-${video.privacy}`}>{privacyLabel(video)}</em></span>
                <span>{number(video.views)}</span>
                <span>{number(video.likes)}</span>
                <span>{number(video.comments)}</span>
                <span><WindowCell value={video.w7}/></span>
                <span><WindowCell value={video.w28}/></span>
              </div>))}
            {videos.length === 0 && <div className="content-empty">{shown.videos.length ? "Żaden film nie pasuje do wyszukiwania." : "Na kanale nie ma jeszcze filmów."}</div>}
          </div>
          <p className="tiny-note yt-inset">Skąd różnice z YouTube Studio: „Wyświetlenia” to stan z ostatniej synchronizacji ({dateTime(shown.syncedAt)}), a YouTube podaje je przez API z kilkugodzinnym opóźnieniem — Studio liczy na żywo, więc świeży film ma tam więcej. „Pierwsze 7 / 28 dni” idą z YouTube Analytics, które ma dane dopiero po 2–3 dniach (stąd „do dd.mm”).</p>
        </section>)}

      {shown?.syncedAt && (<section className="card yt-comments">
          <div className="yt-table-head"><h3><MessageSquareText size={15}/>Najnowsze komentarze</h3></div>
          {shown.commentsError && <p className="yt-warn yt-inset">Komentarze niedostępne: {shown.commentsError}</p>}
          {shown.comments.slice(0, 20).map((comment) => (<article key={comment.id}>
              <header><strong>{comment.author}</strong><span>{dateTime(comment.publishedAt)}</span>{comment.videoTitle && <em>{comment.videoTitle}</em>}</header>
              <p>{comment.text}</p>
              <footer><span>♥ {number(comment.likes)}</span><span>odpowiedzi: {number(comment.replies)}</span><a href={comment.url} target="_blank" rel="noreferrer">Odpowiedz na YouTube <ExternalLink size={11}/></a></footer>
            </article>))}
          {shown.comments.length === 0 && !shown.commentsError && <div className="content-empty">Brak komentarzy.</div>}
        </section>)}

      {status?.connected && !shown?.syncedAt && <div className="empty-state"><RefreshCw size={30}/><strong>Kanał połączony, dane jeszcze niepobrane</strong><p>Kliknij „Synchronizuj teraz”, żeby pobrać filmy, wyniki i komentarze.</p></div>}
    </div>);
}
