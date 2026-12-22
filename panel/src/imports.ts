import { useContext, useEffect, useRef } from "react";
import { DataScopeContext, useStoredState } from "./store";
export type ImportPatch<T> = Partial<T> | ((item: T) => Partial<T>);
export type ImportBatch<T> = {
    id: string;
    entries: T[];
    updates?: Record<string, ImportPatch<T>>;
    removes?: string[];
    removeIf?: (item: T) => boolean;
};
export type ImportChange<T> = {
    added: T[];
    changed: {
        before: T;
        after: T;
    }[];
};
export function useImports<T extends {
    id: string;
}>(key: string, batches: ImportBatch<T>[], entries: T[], setEntries: (next: (current: T[]) => T[]) => void, entriesReady: boolean, onApplied?: (change: ImportChange<T>) => void) {
    const scope = useContext(DataScopeContext);
    const [applied, setApplied, appliedReady] = useStoredState<string[]>(`imports:${key}`, []);
    const handled = useRef(new Set<string>());
    useEffect(() => {
        if (scope === "demo" || !entriesReady || !appliedReady)
            return;
        const pending = batches.filter((batch) => !applied.includes(batch.id) && !handled.current.has(batch.id));
        if (!pending.length)
            return;
        pending.forEach((batch) => handled.current.add(batch.id));
        const updates: Record<string, ImportPatch<T>[]> = {};
        pending.forEach((batch) => Object.entries(batch.updates ?? {}).forEach(([id, patch]) => { (updates[id] ??= []).push(patch); }));
        const removes = new Set(pending.flatMap((batch) => batch.removes ?? []));
        const removeIf = pending.flatMap((batch) => (batch.removeIf ? [batch.removeIf] : []));
        const gone = (item: T) => removes.has(item.id) || removeIf.some((test) => test(item));
        const patch = (item: T) => (updates[item.id] ?? []).reduce<T>((next, change) => ({ ...next, ...(typeof change === "function" ? change(next) : change) }), item);
        const fresh = [...new Map(pending.flatMap((batch) => batch.entries).map((entry) => [entry.id, entry])).values()];
        const added = fresh.filter((entry) => !entries.some((item) => item.id === entry.id) && !gone(entry)).map(patch);
        const changed = entries.filter((item) => updates[item.id]).map((before) => ({ before, after: patch(before) }));
        setEntries((current) => [...current.map(patch), ...added.filter((entry) => !current.some((item) => item.id === entry.id))].filter((item) => !gone(item)));
        setApplied([...applied, ...pending.map((batch) => batch.id)]);
        if (added.length || changed.length)
            onApplied?.({ added, changed });
    }, [scope, entriesReady, appliedReady, applied, batches, setEntries, setApplied, entries, onApplied]);
}
