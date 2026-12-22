export type Priority = "niski" | "sredni" | "wysoki";
export const priorities: {
    id: Priority;
    label: string;
}[] = [{ id: "niski", label: "Niski" }, { id: "sredni", label: "Średni" }, { id: "wysoki", label: "Wysoki" }];
const rank: Record<Priority, number> = { wysoki: 0, sredni: 1, niski: 2 };
export const byPriority = (a: {
    priority?: Priority;
}, b: {
    priority?: Priority;
}) => (a.priority ? rank[a.priority] : 3) - (b.priority ? rank[b.priority] : 3);
export function PriorityDots({ value, onChange }: {
    value?: Priority;
    onChange: (next: Priority | undefined) => void;
}) {
    return <span className="prio-dots" role="group" aria-label="Priorytet">
    {priorities.map((item) => <button key={item.id} type="button" className={`prio-dot prio-${item.id} ${value === item.id ? "is-on" : ""}`} onClick={() => onChange(value === item.id ? undefined : item.id)} title={`Priorytet: ${item.label.toLowerCase()}`} aria-label={`Priorytet ${item.label.toLowerCase()}`} aria-pressed={value === item.id}/>)}
  </span>;
}
