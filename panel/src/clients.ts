import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Hammer, MountainSnow, Shapes, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { useImports, type ImportBatch } from "./imports";
import { api, loadBlob, saveBlob, useStoredState } from "./store";
export type ClientEntry = {
    id: string;
    date: string;
    text: string;
};
export type Country = "PL" | "DE";
export type Topic = "gory" | "catering" | "remonty" | "inne";
export type ClientStatus = "W realizacji" | "Zakończony";
type LegacyStatus = "Aktywny" | "Potencjalny" | "Do kontaktu";
export const normStatus = (status: string): ClientStatus => (status === "Zakończony" ? "Zakończony" : "W realizacji");
export type Client = {
    id: string;
    nr: number;
    name: string;
    url?: string;
    status: ClientStatus | LegacyStatus;
    contact?: string;
    note?: string;
    paid?: number;
    history?: ClientEntry[];
    country?: Country;
    topic?: Topic;
    source?: string;
    finalUrl?: string;
};
export const statuses: ClientStatus[] = ["W realizacji", "Zakończony"];
export const countries: {
    id: Country;
    label: string;
}[] = [{ id: "PL", label: "Polska" }, { id: "DE", label: "Niemcy" }];
export const topics: {
    id: Topic;
    label: string;
    hint: string;
    icon: LucideIcon;
}[] = [
    { id: "gory", label: "Góry", hint: "Zakopane i noclegi", icon: MountainSnow },
    { id: "catering", label: "Catering", hint: "catering firmowy, eventowy, dla szkół", icon: UtensilsCrossed },
    { id: "remonty", label: "Remonty", hint: "firmy remontowe, Małopolska", icon: Hammer },
    { id: "inne", label: "Inne", hint: "inne branże (arkusz „Inne”, np. Lekkerei)", icon: Shapes },
];
export const statusClass = (status: string) => `is-${status.toLowerCase().replace(/\s+/g, "-")}`;
export type LeadSheet = {
    id: string;
    name: string;
    sheetId: string;
    gid: string;
    topic: Topic;
    country: Country;
};
export const leadSheetSeeds: ImportBatch<LeadSheet>[] = [];
export const sheetUrl = (sheet: LeadSheet, row?: number) => `https://docs.google.com/spreadsheets/d/${sheet.sheetId}/edit#gid=${sheet.gid}${row !== undefined ? `&range=A${row + 1}` : ""}`;
export function parseSheetUrl(url: string): {
    sheetId: string;
    gid: string;
} | null {
    const match = url.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/);
    if (!match || match[1] === "e")
        return null;
    return { sheetId: match[1], gid: url.match(/[#&?]gid=(\d+)/)?.[1] ?? "0" };
}
export type Field = "name" | "category" | "demo" | "sent" | "called" | "waiting" | "country" | "branch" | "phone" | "demoUrl" | "message" | "portal" | "photos" | "demoState" | "site" | "rating" | "address" | "note" | "decision";
const fieldTests: [
    Field,
    (head: string) => boolean
][] = [
    ["category", (h) => h.startsWith("kategoria")],
    ["demo", (h) => h.startsWith("strona zrobiona")],
    ["sent", (h) => h.startsWith("wiadomość wysłana") || h.startsWith("wiadomosc wyslana")],
    ["called", (h) => h.startsWith("dzwoni")],
    ["waiting", (h) => h.startsWith("czekam")],
    ["country", (h) => h.startsWith("kraj")],
    ["branch", (h) => h.startsWith("branża") || h.startsWith("branza")],
    ["phone", (h) => h.startsWith("nr tel") || h.startsWith("telefon")],
    ["demoUrl", (h) => h.startsWith("link do strony")],
    ["message", (h) => h.startsWith("wiadomość") || h.startsWith("wiadomosc")],
    ["portal", (h) => h.startsWith("link do")],
    ["photos", (h) => h.startsWith("ma zdj")],
    ["demoState", (h) => h.startsWith("stan dema")],
    ["site", (h) => h.startsWith("obecna strona")],
    ["rating", (h) => h.startsWith("ocena")],
    ["address", (h) => h.startsWith("adres")],
    ["note", (h) => h.startsWith("uwagi")],
    ["decision", (h) => h.startsWith("decyzja")],
];
export function mapColumns(head: string[]): Partial<Record<Field, number>> {
    const map: Partial<Record<Field, number>> = { name: 0 };
    head.forEach((raw, index) => { if (index === 0)
        return; const label = raw.trim().toLowerCase(); const hit = fieldTests.find(([field, test]) => map[field] === undefined && test(label)); if (hit)
        map[hit[0]] = index; });
    return map;
}
export type Stage = "do-napisania" | "napisane" | "czekam" | "dzwonilem" | "chce" | "odmowa";
export const stages: {
    id: Stage;
    label: string;
}[] = [
    { id: "do-napisania", label: "Do napisania" }, { id: "napisane", label: "Napisane" }, { id: "czekam", label: "Czekam na odp." }, { id: "dzwonilem", label: "Dzwoniłem" },
    { id: "chce", label: "Chce (V)" }, { id: "odmowa", label: "Odmowa (X)" },
];
export const siteCategories = ["nie ma nic", "słaba strona", "dobra strona"];
export type Lead = {
    key: string;
    sheet: LeadSheet;
    row: number;
    cols: Partial<Record<Field, number>>;
    name: string;
    category: string;
    demo: boolean;
    demoUrl: string;
    phone: string;
    sent: boolean;
    called: boolean;
    waiting: boolean;
    country: Country;
    branch: string;
    decision: "V" | "X" | "";
    message: string;
    portal: string;
    site: string;
    demoState: string;
    ratingText: string;
    rating?: number;
    reviews: number;
    address: string;
    city: string;
    note: string;
    stage: Stage;
};
const yes = (value?: string) => /^(true|prawda|tak|1)$/i.test((value ?? "").trim());
export const leadKey = (sheetId: string, name: string) => `${sheetId}:${name.trim().toLowerCase().replace(/\s+/g, " ")}`;
const cityOf = (address: string) => { const parts = address.split(",").map((part) => part.trim()).filter(Boolean); if (parts.length === 1 && !/\d/.test(parts[0]))
    return parts[0]; if (parts.length < 2)
    return ""; return parts[parts.length - 1].replace(/^\d{2}-\d{3}\s*/, "").trim(); };
const isLink = (value: string) => /^https?:\/\//i.test(value.trim());
export function parseLeads(sheet: LeadSheet, rows: string[][]): Lead[] {
    const cols = mapColumns(rows[0] ?? []);
    const get = (row: string[], field: Field) => { const index = cols[field]; return index === undefined ? "" : String(row[index] ?? "").trim(); };
    return rows.slice(1).flatMap((row, offset) => {
        const name = get(row, "name");
        if (!name)
            return [];
        const decisionRaw = get(row, "decision").toUpperCase();
        const decision = decisionRaw === "V" || decisionRaw === "X" ? decisionRaw : "";
        const sent = yes(get(row, "sent"));
        const called = yes(get(row, "called"));
        const waiting = yes(get(row, "waiting"));
        const countryRaw = get(row, "country").toUpperCase();
        const country: Country = countryRaw.startsWith("DE") || countryRaw.startsWith("NIEM") ? "DE" : countryRaw.startsWith("PL") || countryRaw.startsWith("POL") ? "PL" : sheet.country;
        const ratingText = get(row, "rating");
        const ratingMatch = ratingText.match(/^(\d+(?:[.,]\d+)?)\s*\((\d+)\)/);
        const address = get(row, "address");
        const demoUrl = get(row, "demoUrl");
        const stage: Stage = decision === "V" ? "chce" : decision === "X" ? "odmowa" : waiting ? "czekam" : called ? "dzwonilem" : sent ? "napisane" : "do-napisania";
        return [{
                key: leadKey(sheet.id, name), sheet, row: offset + 1, cols, name, category: get(row, "category"), demo: yes(get(row, "demo")) || isLink(demoUrl), demoUrl: isLink(demoUrl) ? demoUrl : "",
                phone: get(row, "phone").replace(/^'/, ""), sent, called, waiting, country, branch: get(row, "branch"), decision, message: get(row, "message"), portal: get(row, "portal"), site: get(row, "site"), demoState: get(row, "demoState"),
                ratingText, rating: ratingMatch ? Number(ratingMatch[1].replace(",", ".")) : undefined, reviews: ratingMatch ? Number(ratingMatch[2]) : 0,
                address, city: cityOf(address), note: get(row, "note"), stage,
            }];
    });
}
export const smsLink = (phone: string, text: string) => `sms:${phone.replace(/[^\d+]/g, "")}${text ? `?&body=${encodeURIComponent(text)}` : ""}`;
export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
export const firstLink = (text: string) => text.match(/https?:\/\/\S+/)?.[0] ?? "";
export type GoogleStatus = {
    configured: boolean;
    connected: boolean;
    needsReconnect: boolean;
    sheetsGranted?: boolean;
};
const POLL_MS = 60000;
const cacheKey = (sheet: LeadSheet) => `klienci:arkusz:${sheet.id}:${sheet.sheetId}:${sheet.gid}`;
export function useLeadSheets() {
    const [sheets, setSheets, sheetsReady] = useStoredState<LeadSheet[]>("klienci:arkusze", []);
    useImports("klienci:arkusze", leadSheetSeeds, sheets, setSheets, sheetsReady);
    const [status, setStatus] = useState<GoogleStatus | null>(null);
    const [rows, setRows] = useState<Record<string, string[][]>>({});
    const [fetchedAt, setFetchedAt] = useState<Record<string, string>>({});
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const saved = useRef<Record<string, string>>({});
    const lastEdit = useRef(0);
    const google = !!status?.sheetsGranted;
    useEffect(() => { api<GoogleStatus>("yt_status").then(setStatus).catch(() => setStatus({ configured: false, connected: false, needsReconnect: false })); }, []);
    useEffect(() => {
        let alive = true;
        sheets.forEach((sheet) => {
            loadBlob(cacheKey(sheet)).then((text) => {
                if (!alive || !text)
                    return;
                let value: unknown;
                try {
                    value = JSON.parse(text);
                }
                catch {
                    return;
                }
                if (Array.isArray(value)) {
                    saved.current[sheet.id] = text;
                    setRows((now) => (now[sheet.id] ? now : { ...now, [sheet.id]: value as string[][] }));
                }
            }).catch(() => undefined);
        });
        return () => { alive = false; };
    }, [sheets]);
    const load = useCallback(async (quiet = false) => {
        if (!google || !sheets.length)
            return;
        if (!quiet)
            setBusy(true);
        await Promise.all(sheets.map(async (sheet) => {
            try {
                const result = await api<{
                    values: string[][];
                    fetchedAt: string;
                }>("yt_sheet_get", "GET", undefined, { id: sheet.sheetId, gid: sheet.gid });
                const values = (result.values ?? []).map((row) => row.map((value) => String(value ?? "")));
                setRows((now) => ({ ...now, [sheet.id]: values }));
                setFetchedAt((now) => ({ ...now, [sheet.id]: result.fetchedAt }));
                setErrors((now) => { if (!now[sheet.id])
                    return now; const copy = { ...now }; delete copy[sheet.id]; return copy; });
                const text = JSON.stringify(values);
                if (text.length < 950000 && saved.current[sheet.id] !== text) {
                    saved.current[sheet.id] = text;
                    void saveBlob(cacheKey(sheet), text).catch(() => undefined);
                }
            }
            catch (problem) {
                setErrors((now) => ({ ...now, [sheet.id]: problem instanceof Error ? problem.message : "Nie udało się pobrać arkusza." }));
            }
        }));
        if (!quiet)
            setBusy(false);
    }, [google, sheets]);
    useEffect(() => {
        if (!google)
            return;
        const tick = () => { if (document.visibilityState === "visible" && Date.now() - lastEdit.current > 5000)
            void load(true); };
        const first = window.setTimeout(() => void load(), 0);
        const timer = window.setInterval(tick, POLL_MS);
        document.addEventListener("visibilitychange", tick);
        return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
    }, [google, load]);
    const leads = useMemo(() => sheets.flatMap((sheet) => parseLeads(sheet, rows[sheet.id] ?? [])), [sheets, rows]);
    const setCell = useCallback(async (lead: Lead, field: Field, value: string | boolean) => {
        const col = lead.cols[field];
        if (col === undefined)
            throw new Error(`W arkuszu „${lead.sheet.name}” nie ma kolumny na to pole.`);
        const text = typeof value === "boolean" ? (value ? "TRUE" : "FALSE") : value;
        lastEdit.current = Date.now();
        setRows((now) => {
            const list = (now[lead.sheet.id] ?? []).map((row) => [...row]);
            if (!list[lead.row])
                return now;
            while (list[lead.row].length <= col)
                list[lead.row].push("");
            list[lead.row][col] = text;
            return { ...now, [lead.sheet.id]: list };
        });
        try {
            await api("yt_sheet_set", "POST", { id: lead.sheet.sheetId, gid: lead.sheet.gid, row: lead.row, col, value: text, ...(typeof value === "boolean" ? { bool: value } : {}) });
        }
        catch (problem) {
            void load(true);
            throw problem;
        }
    }, [load]);
    return { sheets, setSheets, status, google, leads, rows, fetchedAt, errors, busy, reload: () => void load(), setCell };
}
