type ZipEntry = {
    name: string;
    method: number;
    compressedSize: number;
    offset: number;
};
function zipEntries(data: Uint8Array): ZipEntry[] {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    let end = data.length - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50)
        end--;
    if (end < 0)
        throw new Error("To nie jest plik .xlsx (brak archiwum ZIP).");
    const count = view.getUint16(end + 10, true);
    let pointer = view.getUint32(end + 16, true);
    const entries: ZipEntry[] = [];
    const decoder = new TextDecoder();
    for (let index = 0; index < count; index++) {
        if (view.getUint32(pointer, true) !== 0x02014b50)
            break;
        const method = view.getUint16(pointer + 10, true);
        const compressedSize = view.getUint32(pointer + 20, true);
        const nameLength = view.getUint16(pointer + 28, true);
        const extraLength = view.getUint16(pointer + 30, true);
        const commentLength = view.getUint16(pointer + 32, true);
        const offset = view.getUint32(pointer + 42, true);
        const name = decoder.decode(data.subarray(pointer + 46, pointer + 46 + nameLength));
        entries.push({ name, method, compressedSize, offset });
        pointer += 46 + nameLength + extraLength + commentLength;
    }
    return entries;
}
async function readEntry(data: Uint8Array, entry: ZipEntry): Promise<string> {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const start = entry.offset + 30 + view.getUint16(entry.offset + 26, true) + view.getUint16(entry.offset + 28, true);
    const raw = data.slice(start, start + entry.compressedSize);
    if (entry.method === 0)
        return new TextDecoder().decode(raw);
    const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(stream).text();
}
const decodeXml = (text: string) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code))).replace(/&amp;/g, "&");
const columnIndex = (ref: string) => { let index = 0; for (const char of ref.replace(/\d+/g, ""))
    index = index * 26 + char.charCodeAt(0) - 64; return index - 1; };
export type SheetCell = string | number | null;
export type Workbook = {
    sheets: {
        name: string;
        rows: SheetCell[][];
    }[];
};
export async function readXlsx(file: File, only?: (name: string) => boolean): Promise<Workbook> {
    const data = new Uint8Array(await file.arrayBuffer());
    const entries = zipEntries(data);
    const byName = new Map(entries.map((entry) => [entry.name, entry]));
    const text = async (name: string) => { const entry = byName.get(name); return entry ? readEntry(data, entry) : ""; };
    const shared: string[] = [];
    const sharedXml = await text("xl/sharedStrings.xml");
    for (const match of sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g))
        shared.push(decodeXml([...match[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((part) => part[1]).join("")));
    const workbookXml = await text("xl/workbook.xml");
    const relsXml = await text("xl/_rels/workbook.xml.rels");
    const targets = new Map([...relsXml.matchAll(/<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)].map((match) => [match[1], match[2].replace(/^\/?(xl\/)?/, "xl/")]));
    const sheets: Workbook["sheets"] = [];
    for (const match of workbookXml.matchAll(/<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)) {
        const name = decodeXml(match[1]);
        if (only && !only(name))
            continue;
        const xml = await text(targets.get(match[2]) ?? "");
        const rows: SheetCell[][] = [];
        for (const row of xml.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
            const cells: SheetCell[] = [];
            for (const cell of row[2].matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
                const type = /t="([^"]+)"/.exec(cell[2])?.[1];
                const body = cell[3] ?? "";
                const value = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
                let result: SheetCell = null;
                if (type === "s" && value !== undefined)
                    result = shared[Number(value)] ?? null;
                else if (type === "inlineStr")
                    result = decodeXml([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((part) => part[1]).join(""));
                else if (type === "str" || type === "e")
                    result = value !== undefined ? decodeXml(value) : null;
                else if (type === "b")
                    result = value === "1" ? "TRUE" : "FALSE";
                else if (value !== undefined)
                    result = Number.isNaN(Number(value)) ? value : Number(value);
                cells[columnIndex(cell[1])] = result;
            }
            rows[Number(row[1]) - 1] = cells;
        }
        sheets.push({ name, rows: Array.from(rows, (row) => row ?? []) });
    }
    return { sheets };
}
