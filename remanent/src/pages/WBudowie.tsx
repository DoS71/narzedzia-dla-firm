import { Sekcja } from "../ui";

/** Zakładka zaplanowana, jeszcze nie zrobiona — opisuje, co tu będzie. */
export default function WBudowie({ tytul, punkty }: { tytul: string; punkty: string[] }) {
  return (
    <Sekcja tytul={tytul} opis="Ta zakładka jest w przygotowaniu. Tak będzie działać:">
      <ul className="plan">{punkty.map((p) => <li key={p}>{p}</li>)}</ul>
    </Sekcja>
  );
}
