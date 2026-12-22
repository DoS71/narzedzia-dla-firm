import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./store";
import type { SaOrder, SaState } from "./stock";
const POLL = 30000;
const POLL_WAITING = 3000;
const WAIT_LIMIT = 150000;
const withSeconds = (value: string) => (value.length === 16 ? `${value}:00` : value);
const message = (failure: unknown, fallback: string) => (failure instanceof Error ? failure.message : fallback);
export function useSellasist(since: string | null) {
    const [state, setState] = useState<SaState | null>(null);
    const [orders, setOrders] = useState<SaOrder[]>([]);
    const [error, setError] = useState("");
    const [waitingSince, setWaitingSince] = useState<number | null>(null);
    const waiting = useRef<number | null>(null);
    const seen = useRef<{
        at: string | null;
        since: string | null;
    } | null>(null);
    const check = useCallback(async () => {
        const next = await api<SaState>("sa_status");
        setState(next);
        const at = next.lastIngest?.at ?? null;
        const before = seen.current;
        if (!before || before.at !== at || before.since !== since) {
            seen.current = { at, since };
            if (since)
                setOrders((await api<{
                    orders: SaOrder[];
                }>("sa_orders", "GET", undefined, { from: withSeconds(since) })).orders);
            if (before && before.at !== at && waiting.current) {
                waiting.current = null;
                setWaitingSince(null);
            }
        }
        if (waiting.current && Date.now() - waiting.current > WAIT_LIMIT) {
            waiting.current = null;
            setWaitingSince(null);
            setError("n8n nie przysłał zamówień w 2,5 minuty — sprawdź w n8n zakładkę Executions.");
        }
    }, [since]);
    useEffect(() => {
        let cancelled = false;
        const tick = () => { check().catch((failure) => { if (!cancelled)
            setError(message(failure, "Brak połączenia z serwerem panelu.")); }); };
        queueMicrotask(tick);
        const timer = window.setInterval(tick, waitingSince ? POLL_WAITING : POLL);
        return () => { cancelled = true; window.clearInterval(timer); };
    }, [check, waitingSince]);
    const refreshNow = useCallback(async () => {
        setError("");
        try {
            setState(await api<SaState>("sa_trigger", "POST", {}));
            waiting.current = Date.now();
            setWaitingSince(waiting.current);
        }
        catch (failure) {
            setError(message(failure, "Nie udało się uruchomić n8n."));
        }
    }, []);
    return { state, setState, orders, error, waiting: waitingSince !== null, refreshNow };
}
