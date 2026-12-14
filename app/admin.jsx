"use client";

import { useState } from "react";
import { ChevronDown, Link2, Search, ShieldCheck, UserRound } from "lucide-react";
import { Dropdown } from "./dropdown";
import { key } from "../lib/league.mjs";

const sections = [
  ["pending", "Join requests"],
  ["approved", "Members"],
  ["declined", "Declined or removed"],
];

function MemberSettings({ member, locked, profiles, hasHistory, save, busy }) {
  const [name, setName] = useState(member.name || "");
  const [email, setEmail] = useState(member.email);
  const [profile, setProfile] = useState(null);
  const changeRole = () => {
    const admin = member.role !== "Admin";
    const message = admin
      ? `Make ${member.email} an admin? They can approve members, manage player profiles, and delete results.`
      : `Remove admin access for ${member.email}? They will remain a member.`;
    if (window.confirm(message)) save({ action: "role", memberId: member.id, admin }, admin ? "Admin role granted." : "Admin role removed.");
  };

  return (
    <div className="admin-settings">
      {member.status !== "declined" && (
        <form onSubmit={(event) => {
          event.preventDefault();
          save({ action: "name", memberId: member.id, name }, "Player name saved.");
        }}>
          <label>
            Display name
            <input maxLength={32} required value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <small>Renames the player across past results.</small>
          <button className="admin-button" disabled={busy || !name.trim() || name.trim() === member.name}>Save name</button>
        </form>
      )}
      {!locked && !member.accountBound && (
        <form onSubmit={(event) => {
          event.preventDefault();
          if (window.confirm(`Move this league membership to ${email.trim()}? The member will need to sign in with that verified email.`)) {
            save({ action: "email", memberId: member.id, nextEmail: email }, "League email updated.");
          }
        }}>
          <label>
            Sign-in email
            <input type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <small>The member must verify the new address with their sign-in provider.</small>
          <button className="admin-button" disabled={busy || email.trim().toLowerCase() === member.email}>Save email</button>
        </form>
      )}
      {member.status !== "declined" && !hasHistory && profiles.length > 0 && (
        <form onSubmit={async (event) => {
          event.preventDefault();
          if (profile && await save({ action: "link", memberId: member.id, name: profile }, `${profile} linked to this account.`)) setProfile(null);
        }}>
          <Dropdown label="Existing player profile" placeholder="Choose a player" value={profile} onChange={setProfile} options={profiles} icon={Link2} />
          <small>Use an existing player’s name, games and stats for this account.</small>
          <button className="admin-button" disabled={busy || !profile}>Link existing player</button>
        </form>
      )}
      {!locked && member.status === "approved" && (
        <div className="admin-role-action">
          <strong>Admin access</strong>
          <small>Admins can manage members and remove any result.</small>
          <button type="button" className="admin-button" disabled={busy} onClick={changeRole}>
            {member.role === "Admin" ? "Remove admin role" : "Make admin"}
          </button>
        </div>
      )}
    </div>
  );
}

export default function AdminPanel({ data, save, busy }) {
  const [filter, setFilter] = useState(data.members.some((person) => person.status === "pending") ? "pending" : "approved");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const claimed = new Set(data.members.filter((person) => person.name).map((person) => key(person.name)));
  const history = new Map();
  for (const game of data.games) {
    for (const name of game.players) {
      const playerKey = key(name);
      const player = history.get(playerKey) ?? { name, count: 0 };
      player.count++;
      history.set(playerKey, player);
    }
  }
  const profiles = Array.from(history)
    .filter(([name]) => !claimed.has(name))
    .map(([, { name, count }]) => ({ value: name, label: `${name} · ${count} ${count === 1 ? "game" : "games"}` }))
    .sort((a, b) => a.value.localeCompare(b.value));
  const visible = data.members.filter((person) => person.status === filter && (
    key(person.email).includes(key(search)) || key(person.name ?? "").includes(key(search))
  ));

  async function update(change, message) {
    setNotice("");
    if (!await save(change)) return false;
    setNotice(message);
    return true;
  }

  function changeAccess(person, status, label) {
    const accountCheck = status === "approved" && person.accountBound ? " Confirm this password account with the player before approving." : "";
    if (window.confirm(`${label} ${person.email}?${accountCheck}`)) {
      update({ action: "membership", memberId: person.id, status }, status === "approved" ? "Member approved." : "League access removed.");
    }
  }

  return (
    <article className="admin-panel">
      <div className="admin-header">
        <span className="admin-emblem"><ShieldCheck aria-hidden="true" /></span>
        <div>
          <h2>League access</h2>
          <p>{profiles.length} unlinked {profiles.length === 1 ? "player profile" : "player profiles"}</p>
        </div>
        <button type="button" className="admin-button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(location.origin);
            setNotice("Join link copied.");
          } catch {
            window.prompt("Copy this join link", location.origin);
          }
        }}><Link2 aria-hidden="true" /> Copy join link</button>
      </div>
      <div className="admin-body">
        <div className="admin-controls">
          <div className="admin-tabs" role="group" aria-label="Membership status">
            {sections.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
                {label} <span>{data.members.filter((person) => person.status === value).length}</span>
              </button>
            ))}
          </div>
          <label className="dropdown-search admin-search">
            <Search aria-hidden="true" />
            <input type="search" aria-label="Search members" placeholder="Search name or email" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
        </div>
        {notice && <p className="admin-notice" role="status">{notice}</p>}
        {!visible.length && <p className="admin-empty">{search ? "No matching accounts." : "No accounts in this group."}</p>}
        <ul className="admin-list">
          {visible.map((person) => {
            const expanded = editing === person.id;
            const locked = person.role === "Owner" || person.id === data.memberId;
            const player = person.name && history.get(key(person.name));
            return (
              <li key={person.id}>
                <div className="admin-member">
                  <span className="admin-person-icon"><UserRound aria-hidden="true" /></span>
                  <div className="admin-member-name">
                    <strong>{person.name || person.email}</strong>
                    {person.name && <small>{person.email}</small>}
                    {person.accountBound && <small>Password account · email supplied at sign-up</small>}
                    <small>{player ? `${player.count} ${player.count === 1 ? "game" : "games"} linked` : person.name ? "No games recorded" : "No player profile"}</small>
                  </div>
                  {person.status === "approved" && <span className="admin-badge" data-role={person.role}>{person.role}</span>}
                  <div className="admin-actions">
                    {!locked && person.status !== "approved" && (
                      <button type="button" className="admin-button admin-approve" disabled={busy} onClick={() => changeAccess(person, "approved", "Approve")}>Approve</button>
                    )}
                    {!locked && person.status !== "declined" && (
                      <button type="button" className="admin-button" disabled={busy} onClick={() => changeAccess(person, "declined", person.status === "pending" ? "Decline" : "Remove access for")}>
                        {person.status === "pending" ? "Decline" : "Remove access"}
                      </button>
                    )}
                    <button type="button" className="admin-button" aria-expanded={expanded} aria-label={`Manage ${person.name || person.email}`} onClick={() => setEditing(expanded ? null : person.id)}>
                      Manage <ChevronDown aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {expanded && <MemberSettings key={person.name} member={person} locked={locked} profiles={profiles} hasHistory={!!player} save={update} busy={busy} />}
              </li>
            );
          })}
        </ul>
      </div>
    </article>
  );
}
