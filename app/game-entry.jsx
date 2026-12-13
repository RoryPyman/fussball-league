"use client";
import { useEffect, useId, useRef, useState } from "react";
import {
  Users,
  User,
  Shield,
  Swords,
  Plus,
  Minus,
  Check,
  X,
  Search,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Trophy,
  ArrowUpDown,
} from "lucide-react";
import { key, validScore, WIN_SCORE } from "../lib/league.mjs";
import { Dropdown } from "./dropdown";

const scoreOptions = Array.from({ length: WIN_SCORE + 1 }, (_, value) => ({
  value,
  label: String(value),
}));

function PlayerPicker({ name, roster, label, icon: Icon, change, Avatar }) {
  const [query, type] = useState(""),
    [active, show] = useState(false),
    [index, highlight] = useState(0);
  const input = useRef(null),
    menu = useRef(null),
    id = useId();
  const options = roster.filter((n) => key(n).includes(key(query)));
  const current = Math.min(index, options.length - 1);
  useEffect(() => {
    if (active)
      menu.current?.children[current]?.scrollIntoView({ block: "nearest" });
  }, [current, active]);
  function select(n) {
    change(n);
    type("");
    show(false);
    highlight(0);
  }
  function keys(e) {
    if (e.key === "Escape" && active) {
      e.preventDefault();
      e.stopPropagation();
      show(false);
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      show(true);
      highlight(
        active && options.length
          ? (current + (e.key === "ArrowUp" ? -1 : 1) + options.length) %
              options.length
          : 0,
      );
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (active && options[current]) select(options[current]);
    }
  }
  return (
    <div
      className="player-pick"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
    >
      <label htmlFor={id}>
        <Icon />
        {label}
      </label>
      {name ? (
        <div className="selection">
          <Avatar name={name} />
          <b>{name}</b>
          <button
            type="button"
            aria-label={"Remove " + name}
            onClick={() => {
              select("");
              requestAnimationFrame(() => input.current?.focus());
            }}
          >
            <X />
          </button>
        </div>
      ) : (
        <div className="search-slot dropdown-search">
          <Search aria-hidden="true" />
          <input
            id={id}
            ref={input}
            type="text"
            role="combobox"
            aria-expanded={active}
            aria-autocomplete="list"
            aria-controls={id + "-list"}
            aria-activedescendant={
              active && current >= 0 ? id + "-" + current : undefined
            }
            autoComplete="off"
            placeholder="Find player"
            value={query}
            onChange={(e) => {
              type(e.target.value);
              highlight(0);
              show(true);
            }}
            onFocus={() => show(true)}
            onClick={() => show(true)}
            onKeyDown={keys}
          />
          <ChevronDown className="dropdown-chevron" aria-hidden="true" />
        </div>
      )}
      {!name && active && (
        <div
          className="suggestions dropdown-panel"
          id={id + "-list"}
          role="listbox"
          ref={menu}
        >
          {options.map((n, i) => (
            <button
              key={n}
              id={id + "-" + i}
              type="button"
              className="dropdown-option"
              role="option"
              aria-selected={i === current}
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(n)}
            >
              <Avatar name={n} />
              {n}
            </button>
          ))}
          {!options.length && (
            <small className="dropdown-empty">
              {query ? "No matching players" : "No players available"}
            </small>
          )}
        </div>
      )}
    </div>
  );
}

const pad = (n) => String(n).padStart(2, "0");
const dayString = (d) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
const timeString = (d) => pad(d.getHours()) + ":" + pad(d.getMinutes());
const parseDay = (s) => new Date(s + "T12:00");
function MatchDate({ day, setDay, time, setTime }) {
  const [expanded, toggle] = useState(false),
    [month, setMonth] = useState(parseDay(day));
  const root = useRef(null),
    opener = useRef(null),
    calendarId = useId();
  const now = new Date(),
    today = dayString(now),
    yesterday = dayString(
      new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1),
    );
  const year = month.getFullYear(),
    m = month.getMonth(),
    start = new Date(year, m, 1);
  const offset = (start.getDay() + 6) % 7,
    total = new Date(year, m + 1, 0).getDate();
  function select(s) {
    setDay(s);
    if (s === today && time > timeString(now)) setTime(timeString(now));
    toggle(false);
  }
  useEffect(() => {
    if (expanded) root.current?.scrollIntoView({ block: "nearest" });
  }, [expanded]);
  return (
    <div
      className="when"
      ref={root}
      onKeyDown={(e) => {
        if (expanded && e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          toggle(false);
          opener.current?.focus();
        }
      }}
    >
      <div className="when-head">
        <b>Played at</b>
        <button
          type="button"
          onClick={() => {
            select(today);
            setTime(timeString(new Date()));
          }}
        >
          Use now
        </button>
      </div>
      <div className="when-fields">
        <button
          type="button"
          className="date-open dropdown-trigger"
          ref={opener}
          aria-expanded={expanded}
          aria-controls={expanded ? calendarId : undefined}
          onClick={() => {
            setMonth(parseDay(day));
            toggle(!expanded);
          }}
        >
          <CalendarDays />
          {day === today ? "Today, " : day === yesterday ? "Yesterday, " : ""}
          {parseDay(day).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
          <ChevronDown className="dropdown-chevron" aria-hidden="true" />
        </button>
        <div>
          <input
            type="time"
            aria-label="Match time"
            value={time}
            required
            max={day === today ? timeString(now) : undefined}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
      </div>
      {expanded && (
        <div className="match-calendar dropdown-panel" id={calendarId}>
          <div className="month">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setMonth(new Date(year, m - 1, 1))}
            >
              <ChevronLeft />
            </button>
            <b>
              {start.toLocaleDateString("en-GB", {
                month: "long",
                year: "numeric",
              })}
            </b>
            <button
              type="button"
              aria-label="Next month"
              disabled={new Date(year, m + 1, 1) > now}
              onClick={() => setMonth(new Date(year, m + 1, 1))}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="days">
            {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((s) => (
              <span key={s}>{s}</span>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <span key={"blank" + i} />
            ))}
            {Array.from({ length: total }, (_, i) => {
              const date = dayString(new Date(year, m, i + 1));
              return (
                <button
                  type="button"
                  aria-label={date}
                  aria-pressed={day === date}
                  className={today === date ? "today" : ""}
                  disabled={date > today}
                  onClick={() => select(date)}
                  key={date}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <div className="quick-days">
            <button type="button" onClick={() => select(yesterday)}>
              Yesterday
            </button>
            <button type="button" onClick={() => select(today)}>
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
export default function GameEntry({ roster, save, busy, manage, Avatar }) {
  const [doubles, setDoubles] = useState(true),
    [names, setNames] = useState(["", "", "", ""]),
    [scores, setScores] = useState([0, 0]),
    [message, warn] = useState("");
  const [day, setDay] = useState(() => dayString(new Date())),
    [time, setTime] = useState(() => timeString(new Date())),
    [id] = useState(() => crypto.randomUUID());
  const active = doubles ? [0, 1, 2, 3] : [0, 2];
  const players = active.map((i) => names[i]);
  const available = roster.filter((n) => !players.includes(n));
  function score(i, n) {
    const next = [...scores];
    next[i] = n;
    if (n === WIN_SCORE && next[1 - i] === WIN_SCORE) next[1 - i] = scores[i];
    setScores(next);
    warn("");
  }
  function submit(e) {
    e.preventDefault();
    if (
      !players.every((n) => n && roster.includes(n)) ||
      new Set(players).size !== players.length
    )
      return warn("Select a different approved player for each position.");
    if (!validScore(...scores)) return warn("Set the winning score to 8.");
    const played = new Date(day + "T" + time).getTime();
    if (!Number.isFinite(played) || played > Date.now())
      return warn("Choose a match time that isn’t in the future.");
    warn("");
    save({ id, players, played, a: scores[0], b: scores[1] });
  }
  return (
    <form className="game-entry" onSubmit={submit}>
      <div className="switch">
        {["Doubles", "Singles"].map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={doubles === !i}
            className={doubles === !i ? "on" : ""}
            onClick={() => {
              setDoubles(!i);
              setNames([names[0], "", names[2], ""]);
              warn("");
            }}
          >
            {i ? <User /> : <Users />}
            {label}
          </button>
        ))}
      </div>
      {roster.length < active.length && (
        <div className="roster-hint">
          Only {roster.length} of {active.length} required players available.{" "}
          {manage ? (
            <button type="button" onClick={manage}>
              Manage roster
            </button>
          ) : (
            "Ask your admin to set names for approved players."
          )}
        </div>
      )}
      <div className="lineups">
        {[0, 1].map((i) => {
          const side = (doubles ? "Team " : "Player ") + (i ? "B" : "A"),
            won = scores[i] === WIN_SCORE;
          return (
            <div className={"side side-" + i} key={i}>
              <div className="side-name">
                <b>{side}</b>
                {doubles && (
                  <button
                    type="button"
                    aria-label={"Swap positions on " + side}
                    title="Swap positions"
                    onClick={() => {
                      const copy = [...names];
                      [copy[i * 2], copy[i * 2 + 1]] = [
                        copy[i * 2 + 1],
                        copy[i * 2],
                      ];
                      setNames(copy);
                    }}
                  >
                    <ArrowUpDown />
                  </button>
                )}
              </div>
              {(doubles ? [0, 1] : [0]).map((j) => {
                const idx = 2 * i + j;
                return (
                  <PlayerPicker
                    key={idx + String(doubles)}
                    Avatar={Avatar}
                    label={doubles ? (j ? "Attack" : "Defence") : "Name"}
                    icon={doubles ? (j ? Swords : Shield) : User}
                    name={roster.includes(names[idx]) ? names[idx] : ""}
                    roster={available}
                    change={(n) => {
                      const copy = [...names];
                      copy[idx] = n;
                      setNames(copy);
                      warn("");
                    }}
                  />
                );
              })}
              <div className="score-box">
                <button
                  type="button"
                  aria-label={"Subtract goal from " + side}
                  disabled={!scores[i]}
                  onClick={() => score(i, scores[i] - 1)}
                >
                  <Minus />
                </button>
                <Dropdown
                  label={side + " goals"}
                  value={scores[i]}
                  onChange={(value) => score(i, value)}
                  options={scoreOptions}
                  score
                />
                <button
                  type="button"
                  aria-label={"Add goal to " + side}
                  disabled={won}
                  onClick={() => score(i, scores[i] + 1)}
                >
                  <Plus />
                </button>
              </div>
              <button
                type="button"
                className="winner"
                aria-label={"Set " + side + " as winner"}
                aria-pressed={won}
                onClick={() => score(i, WIN_SCORE)}
              >
                <Trophy />
                {won ? "Winner" : "Set winner · 8"}
              </button>
            </div>
          );
        })}
      </div>
      <MatchDate day={day} setDay={setDay} time={time} setTime={setTime} />
      {message && <p role="alert">{message}</p>}
      <button
        className="primary wide"
        disabled={busy || roster.length < active.length}
      >
        <Check />
        {busy ? "Saving…" : "Save game"}
      </button>
    </form>
  );
}
export function MemberName({ member, save, busy, locked }) {
  const [editing, edit] = useState(!member.name),
    [name, type] = useState(member.name || "");
  if (!editing || locked)
    return (
      <div className="member-name">
        <b>{member.name}</b>
        {!locked && <button onClick={() => edit(true)}>Edit name</button>}
      </div>
    );
  return (
    <form
      className="member-name"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await save({ action: "name", email: member.email, name }))
          edit(false);
      }}
    >
      <input
        aria-label={"Player name for " + member.email}
        placeholder="Player display name"
        maxLength={32}
        value={name}
        required
        onChange={(e) => type(e.target.value)}
      />
      <button disabled={busy || !name.trim()} className="green">
        Save name
      </button>
      {member.name && (
        <button
          type="button"
          onClick={() => {
            type(member.name);
            edit(false);
          }}
        >
          Cancel
        </button>
      )}
    </form>
  );
}
