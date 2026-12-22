export type Theme = "ciemny" | "jasny";
const KEY = "dos-os:motyw";
export function readTheme(): Theme { try {
    return window.localStorage.getItem(KEY) === "jasny" ? "jasny" : "ciemny";
}
catch {
    return "ciemny";
} }
export function applyTheme(theme: Theme) {
    document.documentElement.classList.toggle("theme-light", theme === "jasny");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "jasny" ? "#f5f3ec" : "#0a0c13");
    try {
        window.localStorage.setItem(KEY, theme);
    }
    catch { }
}
