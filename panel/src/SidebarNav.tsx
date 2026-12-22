import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { GripVertical, Plus, X } from "lucide-react";
import { newId } from "./store";
import { customPath, flatOrder, nextStatus, statusText, type NavLayout, type ResolvedGroup, type ResolvedItem } from "./navLayout";
export function SidebarNav({ groups, setLayout, editing, collapsed, onClose }: {
    groups: ResolvedGroup[];
    setLayout: (next: (current: NavLayout) => NavLayout) => void;
    editing: boolean;
    collapsed: boolean;
    onClose: () => void;
}) {
    const navigate = useNavigate();
    const [draft, setDraft] = useState<{
        path: string;
        group: string;
    }[] | null>(null);
    const [dragging, setDragging] = useState<string | null>(null);
    const draftRef = useRef<{
        path: string;
        group: string;
    }[] | null>(null);
    const byPath = new Map(groups.flatMap((group) => group.items).map((item) => [item.path, item]));
    const shown: ResolvedGroup[] = draft ? groups.map((group) => ({ ...group, items: draft.filter((entry) => entry.group === group.key).map((entry) => byPath.get(entry.path)).filter((item): item is ResolvedItem => Boolean(item)) })) : groups;
    const commitOrder = (order: {
        path: string;
        group: string;
    }[]) => setLayout((current) => ({ ...current, order }));
    const draggingRef = useRef<string | null>(null);
    const moveDrag = (event: PointerEvent) => {
        const path = draggingRef.current;
        const current = draftRef.current;
        if (!path || !current)
            return;
        const target = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
        const nav = document.querySelector(".sidebar-nav");
        const box = nav?.getBoundingClientRect();
        if (nav && box) {
            if (event.clientY < box.top + 36)
                nav.scrollBy(0, -14);
            else if (event.clientY > box.bottom - 36)
                nav.scrollBy(0, 14);
        }
        const row = target?.closest<HTMLElement>("[data-nav-path]");
        const groupBox = target?.closest<HTMLElement>("[data-nav-group]");
        const moving = current.find((entry) => entry.path === path);
        if (!moving)
            return;
        let next: {
            path: string;
            group: string;
        }[] | null = null;
        if (row && row.dataset.navPath !== path) {
            const over = current.find((entry) => entry.path === row.dataset.navPath);
            if (!over)
                return;
            const rect = row.getBoundingClientRect();
            const before = event.clientY < rect.top + rect.height / 2;
            const rest = current.filter((entry) => entry.path !== path);
            const index = rest.findIndex((entry) => entry.path === over.path);
            next = [...rest.slice(0, before ? index : index + 1), { path, group: over.group }, ...rest.slice(before ? index : index + 1)];
        }
        else if (!row && groupBox && groupBox.dataset.navGroup !== moving.group) {
            const group = groupBox.dataset.navGroup!;
            const rest = current.filter((entry) => entry.path !== path);
            const last = rest.map((entry) => entry.group).lastIndexOf(group);
            next = [...rest.slice(0, last + 1), { path, group }, ...rest.slice(last + 1)];
        }
        if (next && next.map((entry) => entry.path + entry.group).join() !== current.map((entry) => entry.path + entry.group).join()) {
            draftRef.current = next;
            setDraft(next);
        }
    };
    const endDrag = () => {
        window.removeEventListener("pointermove", moveDrag);
        window.removeEventListener("pointerup", endDrag);
        window.removeEventListener("pointercancel", endDrag);
        if (draftRef.current && draggingRef.current)
            commitOrder(draftRef.current);
        draftRef.current = null;
        draggingRef.current = null;
        setDraft(null);
        setDragging(null);
    };
    const startDrag = (event: ReactPointerEvent, path: string) => {
        event.preventDefault();
        draftRef.current = flatOrder(groups);
        draggingRef.current = path;
        setDraft(draftRef.current);
        setDragging(path);
        window.addEventListener("pointermove", moveDrag);
        window.addEventListener("pointerup", endDrag);
        window.addEventListener("pointercancel", endDrag);
    };
    const addTab = (groupKey: string) => {
        const label = window.prompt("Nazwa nowej karty:")?.trim();
        if (!label)
            return;
        const id = newId().slice(0, 8);
        const order = flatOrder(groups);
        const last = order.map((entry) => entry.group).lastIndexOf(groupKey);
        setLayout((current) => ({ ...current, custom: [...(current.custom ?? []), { id, label }], status: { ...current.status, [customPath(id)]: "red" }, order: [...order.slice(0, last + 1), { path: customPath(id), group: groupKey }, ...order.slice(last + 1)] }));
        navigate(customPath(id));
        onClose();
    };
    const removeTab = (item: ResolvedItem) => {
        if (!item.custom || !window.confirm(`Usunąć kartę „${item.label}” razem z jej opisem?`))
            return;
        setLayout((current) => ({ ...current, custom: current.custom.filter((tab) => tab.id !== item.custom!.id), order: current.order.filter((entry) => entry.path !== item.path) }));
    };
    const cycleStatus = (item: ResolvedItem) => setLayout((current) => ({ ...current, status: { ...current.status, [item.path]: nextStatus[item.status] } }));
    const dotClass = (item: ResolvedItem) => `nav-status-dot ${item.status === "green" ? "is-done" : item.status === "orange" ? "is-working" : ""}`;
    const rename = (item: ResolvedItem, value: string) => {
        const clean = value.trim();
        if (!clean || clean === item.label)
            return;
        setLayout((current) => (item.custom ? { ...current, custom: current.custom.map((tab) => (tab.id === item.custom!.id ? { ...tab, label: clean } : tab)) } : { ...current, labels: { ...(current.labels ?? {}), [item.path]: clean } }));
    };
    const label = (item: ResolvedItem) => statusText[item.status][0].toUpperCase() + statusText[item.status].slice(1);
    return <nav className={`sidebar-nav ${editing ? "is-editing" : ""}`}>
    {shown.map((group) => <div className="nav-group" key={group.key} data-nav-group={group.key}>
      {group.label && <div className="nav-group-label">{group.label}</div>}
      {group.items.map((item) => {
                const Icon = item.icon;
                if (editing && !collapsed)
                    return <div key={item.path} data-nav-path={item.path} className={`nav-link nav-edit-row ${dragging === item.path ? "is-dragging" : ""}`}>
          <span className="nav-grip" onPointerDown={(event) => startDrag(event, item.path)} aria-label={`Przesuń ${item.label}`} role="button"><GripVertical size={15}/></span>
          <Icon size={16} strokeWidth={1.9}/><input className="nav-rename" key={item.label} defaultValue={item.label} aria-label={`Nazwa karty ${item.label}`} onBlur={(event) => rename(item, event.target.value)} onKeyDown={(event) => { if (event.key === "Enter")
                        (event.target as HTMLInputElement).blur(); if (event.key === "Escape") {
                        (event.target as HTMLInputElement).value = item.label;
                        (event.target as HTMLInputElement).blur();
                    } }}/>
          {item.custom && <button className="nav-remove" onClick={() => removeTab(item)} aria-label={`Usuń ${item.label}`}><X size={12}/></button>}
          <button className={`${dotClass(item)} nav-dot-button`} onClick={() => cycleStatus(item)} title={`${label(item)} — kliknij, żeby zmienić`} aria-label={`Status ${item.label}: ${statusText[item.status]}. Zmień`}/>
        </div>;
                return <NavLink key={item.path} to={item.path} onClick={onClose} title={collapsed ? `${item.label} — ${statusText[item.status]}` : label(item)} aria-label={`${item.label} — ${statusText[item.status]}`} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
          <Icon size={17} strokeWidth={1.9}/><span>{item.label}</span><i className={dotClass(item)} aria-hidden="true"/>
        </NavLink>;
            })}
      {editing && !collapsed && <button className="nav-add" onClick={() => addTab(group.key)}><Plus size={13}/>Dodaj kartę</button>}
    </div>)}
  </nav>;
}
