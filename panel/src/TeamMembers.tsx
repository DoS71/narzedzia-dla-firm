import { useContext, useState } from "react";
import { Pencil, Plus, X } from "lucide-react";
import { DataScopeContext, useStoredState } from "./store";
import { demoMembers, realMembers, type Member } from "./team";
import "./team.css";
function ClaudeMark() {
    return <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">{Array.from({ length: 12 }, (_, index) => <rect key={index} x="11" y="2.5" width="2" height="8" rx="1" fill="currentColor" transform={`rotate(${index * 30} 12 12)`}/>)}</svg>;
}
export function TeamMembers() {
    const demo = useContext(DataScopeContext) === "demo";
    const [members, setMembers] = useStoredState<Member[]>("team:members-v2", demo ? demoMembers : realMembers);
    const [adding, setAdding] = useState<Record<string, string>>({});
    const change = (id: string, skills: (current: string[]) => string[]) => setMembers((current) => current.map((member) => member.id === id ? { ...member, skills: skills(member.skills) } : member));
    const add = (id: string) => { const skill = (adding[id] ?? "").trim(); if (skill)
        change(id, (current) => [...current, skill]); setAdding((current) => ({ ...current, [id]: "" })); };
    const edit = (id: string, index: number, skill: string) => { const next = window.prompt("Popraw umiejętność:", skill)?.trim(); if (next)
        change(id, (current) => current.map((item, position) => position === index ? next : item)); };
    return <div className="team-members">{members.map((member) => <article key={member.id} className={`team-member is-${member.avatar}`}>
    <header>
      <span className="team-member-avatar">{member.avatar === "dawid" ? "D" : <ClaudeMark />}</span>
      <div><h3>{member.name}</h3>{member.account && <small>{member.account}</small>}</div>
    </header>
    <p className="team-member-label">Czym się zajmuje</p>
    <ul>{member.skills.map((skill, index) => <li key={`${skill}-${index}`}>
      <span>{skill}</span>
      <button onClick={() => edit(member.id, index, skill)} aria-label={`Edytuj: ${skill}`}><Pencil size={11}/></button>
      <button onClick={() => change(member.id, (current) => current.filter((_, position) => position !== index))} aria-label={`Usuń: ${skill}`}><X size={12}/></button>
    </li>)}</ul>
    <form onSubmit={(event) => { event.preventDefault(); add(member.id); }}><input value={adding[member.id] ?? ""} onChange={(event) => setAdding((current) => ({ ...current, [member.id]: event.target.value }))} placeholder="Dodaj umiejętność…"/><button className="icon-button" aria-label="Dodaj umiejętność"><Plus size={14}/></button></form>
  </article>)}</div>;
}
