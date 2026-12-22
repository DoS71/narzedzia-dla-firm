import { loadBlob, saveBlob } from "./store";
export type DeckFile = {
    key: string;
    name: string;
    size: number;
    chunks: number;
};
const CHUNK = 900000;
export const MAX_DECK_BYTES = 25 * 1024 * 1024;
export async function saveDeckFile(key: string, file: File): Promise<DeckFile> {
    const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
    const chunks = Math.ceil(data.length / CHUNK);
    for (let index = 0; index < chunks; index += 1)
        await saveBlob(`${key}:${index}`, data.slice(index * CHUNK, (index + 1) * CHUNK));
    return { key, name: file.name, size: file.size, chunks };
}
export async function deleteDeckFile(file: DeckFile) {
    for (let index = 0; index < file.chunks; index += 1)
        await saveBlob(`${file.key}:${index}`, null).catch(() => undefined);
}
export async function loadDeckBytes(source: DeckFile | string): Promise<Uint8Array> {
    if (typeof source === "string")
        return new Uint8Array(await (await fetch(source)).arrayBuffer());
    const parts: string[] = [];
    for (let index = 0; index < source.chunks; index += 1) {
        const part = await loadBlob(`${source.key}:${index}`);
        if (part === null)
            throw new Error("missing");
        parts.push(part);
    }
    const binary = atob(parts.join("").split(",")[1] ?? "");
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1)
        bytes[index] = binary.charCodeAt(index);
    return bytes;
}
