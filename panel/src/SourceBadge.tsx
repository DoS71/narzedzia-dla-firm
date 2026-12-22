export type Source = "notion" | "claude" | "updated";
export const isClaude = (source?: Source) => source === "claude";
export const needsNotion = (source?: Source) => source === "claude" || source === "updated";
export const nextSource = (source?: Source): Source => (needsNotion(source) ? "notion" : "claude");
export const touchedSource = (source?: Source): Source => (source === "claude" ? "claude" : "updated");
const titles: Record<Source, string> = {
    notion: "N — wpis z Notion",
    claude: "C — nowy wpis (Claude / panel), jeszcze nie ma go w Notion",
    updated: "N+C — wpis z Notion zaktualizowany przez Claude, do ponownego wgrania do Notion",
};
export function SourceBadge({ source, onToggle }: {
    source?: Source;
    onToggle?: () => void;
}) {
    const kind: Source = source ?? "notion";
    const title = onToggle ? `${titles[kind]}. Kliknij, żeby przełączyć.` : titles[kind];
    const letters = kind === "updated" ? <><i className="src-n">N</i><i className="src-c">C</i></> : <i className={kind === "claude" ? "src-c" : "src-n"}>{kind === "claude" ? "C" : "N"}</i>;
    if (!onToggle)
        return <span className={`src-badge is-${kind}`} title={title}>{letters}</span>;
    return <button type="button" className={`src-badge is-${kind}`} title={title} onClick={(event) => { event.stopPropagation(); onToggle(); }} onMouseDown={(event) => event.stopPropagation()}>{letters}</button>;
}
