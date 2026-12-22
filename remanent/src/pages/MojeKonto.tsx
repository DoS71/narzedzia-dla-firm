import { useState } from "react";
import { api } from "../api";
import { Sekcja } from "../ui";
import type { Ctx } from "../ui";

/** Każdy: zmiana własnego hasła. */
export default function MojeKonto({ dane, info, blad }: Ctx) {
  const [stare, setStare] = useState("");
  const [nowe, setNowe] = useState("");

  async function zmien() {
    try {
      await api("haslo", { stare, nowe });
      info("Hasło zmienione.");
      setStare("");
      setNowe("");
    } catch (e) {
      blad(e);
    }
  }

  return (
    <Sekcja tytul={dane.user.imie} opis={`Login: ${dane.user.login}`}>
      <div className="edit-box">
        <label>Obecne hasło<input type="password" value={stare} onChange={(e) => setStare(e.target.value)} autoComplete="current-password" /></label>
        <label>Nowe hasło (min. 8 znaków)<input type="password" value={nowe} onChange={(e) => setNowe(e.target.value)} autoComplete="new-password" /></label>
        <div className="order-foot"><button className="btn primary" onClick={zmien}>Zmień hasło</button></div>
      </div>
    </Sekcja>
  );
}
