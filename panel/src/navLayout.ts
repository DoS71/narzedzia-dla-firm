import type { LucideIcon } from "lucide-react";
export type NavStatus = "red" | "orange" | "green";
export type NavItem = {
    label: string;
    path: string;
    icon: LucideIcon;
};
export type NavGroup = {
    label?: string;
    items: NavItem[];
};
export type CustomTab = {
    id: string;
    label: string;
};
export type NavLayout = {
    order: {
        path: string;
        group: string;
    }[];
    status: Record<string, NavStatus>;
    custom: CustomTab[];
    moved?: Record<string, string>;
    labels?: Record<string, string>;
    regrouped?: string[];
};
export type ResolvedItem = NavItem & {
    status: NavStatus;
    custom?: CustomTab;
};
export type ResolvedGroup = {
    key: string;
    label?: string;
    items: ResolvedItem[];
};
export const emptyNavLayout: NavLayout = { order: [], status: {}, custom: [] };
export const mainGroup = "__main";
export const customPath = (id: string) => `/karta/${id}`;
export const statusText: Record<NavStatus, string> = { red: "do dopracowania", orange: "w trakcie prac", green: "gotowe" };
export const nextStatus: Record<NavStatus, NavStatus> = { red: "orange", orange: "green", green: "red" };
export function resolveNav(groups: NavGroup[], layout: NavLayout, defaultStatus: (path: string) => NavStatus, customIcon: LucideIcon, customGroup: string): ResolvedGroup[] {
    const keys = groups.map((group) => group.label ?? mainGroup);
    const items = new Map<string, {
        item: NavItem;
        group: string;
        custom?: CustomTab;
    }>();
    groups.forEach((group, index) => group.items.forEach((item) => items.set(item.path, { item, group: keys[index] })));
    (layout.custom ?? []).forEach((tab) => items.set(customPath(tab.id), { item: { label: tab.label || "Nowa karta", path: customPath(tab.id), icon: customIcon }, group: customGroup, custom: tab }));
    const result: ResolvedGroup[] = groups.map((group, index) => ({ key: keys[index], label: group.label, items: [] }));
    const byKey = new Map(result.map((group) => [group.key, group]));
    const placed = new Set<string>();
    const place = (path: string, groupKey: string) => {
        const entry = items.get(path);
        if (!entry || placed.has(path))
            return;
        const status = layout.status?.[path] ?? defaultStatus(path);
        const label = entry.custom ? entry.item.label : layout.labels?.[path] ?? entry.item.label;
        (byKey.get(groupKey) ?? byKey.get(entry.group))?.items.push({ ...entry.item, label, status, custom: entry.custom });
        placed.add(path);
    };
    (layout.order ?? []).forEach((entry) => place(entry.path, entry.group));
    groups.forEach((group) => group.items.forEach((item, index) => {
        if (placed.has(item.path))
            return;
        const before = group.items[index - 1]?.path;
        place(item.path, items.get(item.path)!.group);
        const target = result.find((candidate) => candidate.items.some((entry) => entry.path === before));
        if (!before || !target)
            return;
        const owner = result.find((candidate) => candidate.items.some((entry) => entry.path === item.path))!;
        const moved = owner.items.splice(owner.items.findIndex((entry) => entry.path === item.path), 1)[0];
        target.items.splice(target.items.findIndex((entry) => entry.path === before) + 1, 0, moved);
    }));
    items.forEach((entry, path) => place(path, entry.group));
    return result;
}
export const flatOrder = (groups: ResolvedGroup[]) => groups.flatMap((group) => group.items.map((item) => ({ path: item.path, group: group.key })));
