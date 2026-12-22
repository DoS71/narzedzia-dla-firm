import type { CSSProperties } from "react";

/** Kolory paneli: osoba od zakupów i Hala 1 — odcienie niebieskiego, Produkcja i Hala 2 — odcienie zieleni, Admin — pomarańcz firmy.
 *  kolor = wypełnienie (przyciski), tekst = napis na nim, jasny = napisy/ikony na ciemnym tle, tlo = aktywna zakładka. */
export type Kolor = { kolor: string; tekst: string; jasny: string; tlo: string; ramka: string };
export const KOLORY: Record<string, Kolor> = {
  Zakupy: { kolor: "#38bdf8", tekst: "#04131c", jasny: "#5ccaf9", tlo: "rgba(56, 189, 248, .16)", ramka: "rgba(56, 189, 248, .45)" },
  "Hala 1": { kolor: "#3f51d6", tekst: "#ffffff", jasny: "#8d9bff", tlo: "rgba(63, 81, 214, .28)", ramka: "rgba(63, 81, 214, .7)" },
  Produkcja: { kolor: "#9bdc4b", tekst: "#0d1604", jasny: "#a9e86a", tlo: "rgba(155, 220, 75, .16)", ramka: "rgba(155, 220, 75, .45)" },
  "Hala 2": { kolor: "#0e8a6a", tekst: "#ffffff", jasny: "#2fc9a0", tlo: "rgba(14, 138, 106, .28)", ramka: "rgba(14, 138, 106, .7)" },
  Admin: { kolor: "#f17c00", tekst: "#ffffff", jasny: "#f17c00", tlo: "rgba(241, 124, 0, .10)", ramka: "rgba(241, 124, 0, .35)" },
};
export const zmienne = (k: Kolor, przedrostek: string) =>
  ({ [`--${przedrostek}`]: k.kolor, [`--${przedrostek}-ink`]: k.tekst, [`--${przedrostek}-text`]: k.jasny, [`--${przedrostek}-soft`]: k.tlo, [`--${przedrostek}-line`]: k.ramka }) as CSSProperties;
export const kolorGrupy = (g: string) => KOLORY[g] ?? KOLORY.Admin;
