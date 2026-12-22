export type SaLine = {
    sku?: string;
    cat?: string;
    ean?: string;
    offer?: string;
    pid?: number;
    vid?: number;
    name?: string;
    qty: number;
};
export type SaOrder = {
    id: number;
    date: string;
    status: number;
    statusName?: string;
    source?: string;
    account?: string;
    payment?: string;
    gone?: boolean;
    lines: SaLine[];
};
export type SaStatusName = {
    id: number;
    name: string;
};
export type SaState = {
    connected: boolean;
    tokenCreated: string | null;
    hookHost: string;
    every: number;
    lastIngest: {
        at: string;
        from: string;
        to: string;
        count: number;
        trigger: string;
    } | null;
    triggeredAt: string | null;
    syncedAt: string | null;
    coverage: {
        from: string;
        to: string;
    } | null;
    since: string | null;
    orders: number;
    statuses: SaStatusName[];
    lastError: {
        at: string;
        message: string;
    } | null;
    log: {
        at: string;
        what: string;
        ok: boolean;
        detail?: string;
    }[];
};
export type Link = {
    sku: string;
    per: number;
    label?: string;
};
export type StockSettings = {
    links: Record<string, Link>;
    statusOn: Record<string, boolean>;
    skipped: number[];
};
export const emptySettings: StockSettings = { links: {}, statusOn: {}, skipped: [] };
export type MoveKind = "dostawa" | "reczna" | "zwrot" | "korekta";
export type Move = {
    id: string;
    date: string;
    sku: string;
    qty: number;
    kind: MoveKind;
    note?: string;
};
export const moveKinds: {
    id: MoveKind;
    label: string;
    sign: 1 | -1 | 0;
}[] = [
    { id: "dostawa", label: "Dostawa (+)", sign: 1 }, { id: "reczna", label: "Sprzedaż ręczna (−)", sign: -1 },
    { id: "zwrot", label: "Zwrot (+)", sign: 1 }, { id: "korekta", label: "Korekta (±)", sign: 0 },
];
const notSold = /anul|nieopł|nieopl|zwrot|zwróc|usuni|odrzuc|duplikat|test|scalon|oczekuj\w* na (?:wpłat|płat|zapłat)/i;
export const statusCounts = (id: number, name: string | undefined, settings: StockSettings) => settings.statusOn[id] ?? !notSold.test(name ?? "");
const namedPacks: Record<string, Record<number, number>> = { mini: { 40: 50, 42: 50, 50: 25, 60: 25 }, mikro: { 40: 25, 42: 25, 50: 10 } };
const norm = (value: string) => value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]/g, "");
export const lineCode = (line: SaLine) => line.sku || line.cat || "";
export const lineKeys = (line: SaLine) => [lineCode(line) && `c:${norm(lineCode(line))}`, line.offer && `o:${line.offer}`, line.name && `n:${norm(line.name)}`].filter(Boolean) as string[];
export const lineKey = (line: SaLine) => lineKeys(line)[0] ?? "n:";
export function autoLink(code: string, bases: string[]): (Link & {
    how: string;
}) | null {
    const value = norm(code);
    if (!value)
        return null;
    const base = [...bases].sort((a, b) => b.length - a.length).find((sku) => value.startsWith(norm(sku)));
    if (!base)
        return null;
    const rest = value.slice(norm(base).length);
    if (!rest)
        return { sku: base, per: 1, how: "SKU" };
    if (/^\d+$/.test(rest))
        return { sku: base, per: Number(rest), how: `paczka ${rest}` };
    const size = Number(base.match(/\d+/)?.[0]);
    const per = namedPacks[rest]?.[size];
    return per ? { sku: base, per, how: `${rest} = ${per}` } : null;
}
export type Resolved = Link & {
    how: string;
};
export function resolveLine(line: SaLine, bases: string[], settings: StockSettings): Resolved | null {
    for (const key of lineKeys(line)) {
        const link = settings.links[key];
        if (link)
            return { ...link, how: "powiązanie" };
    }
    return autoLink(lineCode(line), bases);
}
const categoryHints: Record<string, {
    code: RegExp;
    name: RegExp;
}> = { Pizza: { code: /^p\d{2}/i, name: /pizz/i } };
export const looksLike = (line: SaLine, category: string) => { const hint = categoryHints[category]; return !!hint && (hint.code.test(lineCode(line)) || hint.name.test(line.name ?? "")); };
export const channelOf = (order: SaOrder) => {
    const source = (order.source || order.account?.split("/")[0] || "").toLowerCase();
    return source || "inne";
};
const channelNames: Record<string, string> = { allegro: "Allegro", amazon: "Amazon", ebay: "eBay", erli: "Erli", empik: "Empik", kaufland: "Kaufland", shop: "Sklep", shoper: "Sklep", temu: "Temu", emag: "eMAG", marketplace: "Marketplace", inne: "inne" };
export const channelName = (channel: string) => channelNames[channel] ?? channel.charAt(0).toUpperCase() + channel.slice(1);
export type LiveRow = {
    sold: number;
    amazon: number;
    moves: number;
    orders: number;
};
export type CountedLine = {
    line: SaLine;
    link: Resolved | null;
    pieces: number;
};
export type CountedOrder = {
    order: SaOrder;
    lines: CountedLine[];
    counts: boolean;
    why?: string;
};
export type Unmatched = {
    key: string;
    line: SaLine;
    quantity: number;
    orders: number[];
};
export type LiveResult = {
    rows: Record<string, LiveRow>;
    orders: CountedOrder[];
    unmatched: Unmatched[];
    outside: Record<string, number>;
    statusUse: Record<number, number>;
};
export function computeLive(since: string, skus: string[], category: string, orders: SaOrder[], moves: Move[], settings: StockSettings): LiveResult {
    const from = since.length === 16 ? `${since}:00` : since;
    const rows: Record<string, LiveRow> = Object.fromEntries(skus.map((sku) => [sku, { sold: 0, amazon: 0, moves: 0, orders: 0 }]));
    const unmatched = new Map<string, Unmatched>();
    const outside: Record<string, number> = {};
    const statusUse: Record<number, number> = {};
    const counted: CountedOrder[] = [];
    for (const order of orders) {
        if (order.date < from)
            continue;
        const lines = order.lines.map((line): CountedLine => { const link = resolveLine(line, skus, settings); return { line, link, pieces: link ? line.qty * link.per : 0 }; });
        const relevant = lines.filter((item) => (item.link && item.link.per > 0) || (!item.link && looksLike(item.line, category)));
        if (!relevant.length)
            continue;
        statusUse[order.status] = (statusUse[order.status] ?? 0) + 1;
        const why = order.gone ? "usunięte w Sellasist" : settings.skipped.includes(order.id) ? "pominięte ręcznie" : !statusCounts(order.status, order.statusName, settings) ? `status: ${order.statusName || order.status}` : undefined;
        counted.push({ order, lines: relevant, counts: !why, why });
        const touched = new Set<string>();
        for (const item of relevant) {
            if (!item.link) {
                const key = lineKey(item.line);
                const entry = unmatched.get(key) ?? { key, line: item.line, quantity: 0, orders: [] };
                entry.quantity += item.line.qty;
                entry.orders.push(order.id);
                unmatched.set(key, entry);
                continue;
            }
            if (why)
                continue;
            const row = rows[item.link.sku];
            if (!row) {
                outside[item.link.sku] = (outside[item.link.sku] ?? 0) + item.pieces;
                continue;
            }
            row.sold += item.pieces;
            if (channelOf(order) === "amazon")
                row.amazon += item.pieces;
            touched.add(item.link.sku);
        }
        touched.forEach((sku) => { rows[sku].orders += 1; });
    }
    for (const move of moves)
        if (rows[move.sku])
            rows[move.sku].moves += move.qty;
    return { rows, orders: counted, unmatched: [...unmatched.values()].sort((a, b) => b.orders.length - a.orders.length), outside, statusUse };
}
const colorWords: [
    RegExp,
    string
][] = [
    [/bia[łl]|white|wei(?:ß|ss)|blanc|bianc|blanco|b[ií]l[aá]|feh[eé]r/i, "biały"],
    [/br[aą]z|brown|braun|brun|marr[oó]n|marrone|szar|grau|gr[ae]y|kraft|natur|hn[eě]d/i, "brązowy"],
    [/czarn|black|schwarz|noir|ner[oa]\b|negr/i, "czarny"],
    [/czerw|\bred\b|\brot\b|rouge|rosso|rojo/i, "czerwony"],
    [/granat|blue|blau|bleu|\bblu\b|azul|navy/i, "granatowy"],
];
const cutWords = /ści[eę]t|sciet|abgeschr|abgeschnitt|cut corner|chamfer|angles? coup|angoli|smussat|esquinas? cortad/i;
const packWords = /(\d{1,4})\s*(?:szt|stk|st[üu]ck|pcs|pc\b|pieces|pezzi|pz\b|uds|unidades|unit[eé]s|ks\b|db\b|er[\s-]?(?:pack|set))|(?:pack|set|zestaw|packung|lot)\s*(?:of|z|mit|de|di)?\s*(\d{1,4})/i;
export type RowInfo = {
    sku: string;
    size: string;
    corners: string;
    color: string;
};
export function suggest(line: SaLine, rows: RowInfo[]): {
    candidates: RowInfo[];
    per?: number;
} {
    const name = line.name ?? "";
    const cm = name.match(/(?<!\d)(\d{2})\s*(?:cm)?\s*[x×*]\s*\d{2}(?!\d)/i)?.[1] ?? name.match(/(?<!\d)(\d{3})\s*(?:mm)?\s*[x×*]\s*\d{3}(?!\d)/i)?.[1]?.slice(0, 2);
    const color = colorWords.find(([pattern]) => pattern.test(name))?.[1];
    const corners = cutWords.test(name) ? "ścięte" : undefined;
    const candidates = rows.filter((row) => (!cm || parseInt(row.size, 10) === Number(cm)) && (!color || row.color === color) && (!corners || row.corners === corners));
    const pack = name.match(packWords);
    const per = Number(pack?.[1] ?? pack?.[2]) || undefined;
    return { candidates: cm ? candidates : [], per };
}
