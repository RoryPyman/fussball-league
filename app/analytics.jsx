"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  Search,
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  ListFilter,
  ChartSpline,
  ChartBar,
  Crown,
  Users,
  Trophy,
  Handshake,
  Zap,
  Shield,
  Swords,
  User,
  ChevronRight,
} from "lucide-react";
import { roles, key, formatElo, wholeElo } from "../lib/league.mjs";
import { trend, activity, partnerships, sortPartnerships } from "../lib/trends.mjs";
import { Dropdown, DropdownSearch } from "./dropdown";

const colors = ["#007c65", "#e25027", "#7450cb", "#1775bc", "#b32d73"];
const percentage = (r) => Math.round((100 * r.w) / r.n) + "%";
const shortDate = (time, format) =>
  new Date(time).toLocaleString(
    "en-GB",
    format || { day: "numeric", month: "short" },
  );
function Spark({ r }) {
  if (!r.n) return <span className="muted">—</span>;
  const a = r.history.slice(-14),
    lo = Math.min(...a),
    span = Math.max(1, Math.max(...a) - lo);
  return (
    <span className="spark">
      <b title={formatElo(r.elo) + " Elo"}>{wholeElo(r.elo)}</b>
      <svg viewBox="0 0 62 24" aria-label={"Recent Elo history for " + r.name}>
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          points={a
            .map((v, i) =>
              [(i * 60) / (a.length - 1) + 1, 21 - ((v - lo) * 18) / span].join(
                ",",
              ),
            )
            .join(" ")}
        />
      </svg>
    </span>
  );
}

export const spreadHelp = "Gap between Attack and Defence Elo as a percentage of their average. The icon shows the higher role.";

export function Spread({ value }) {
  if (!value) return <span className="muted" title="Play both doubles positions to compare them">—</span>;
  const { stronger, percent } = value;
  const label = percent && percent < 0.05 ? "<0.1%" : percent.toFixed(1) + "%";
  const Icon = stronger === "Attack" ? Swords : Shield;
  const help = stronger ? stronger + " is higher · " + label + " spread" : "Equal Attack and Defence Elo";
  return (
    <span className="role-spread" title={help}>
      {stronger && <Icon className={stronger === "Attack" ? "red" : "green"} aria-label={stronger + " higher"} />}
      {label}
    </span>
  );
}

const columns = [
  ["Player", (p) => p.name],
  ["Games", (p) => p.n],
  ["W–L", (p) => p.w],
  ["Win %", (p) => p.w / p.n],
  ["Defence", (p) => (p.ratings[1].n ? p.ratings[1].elo : null)],
  ["Attack", (p) => (p.ratings[2].n ? p.ratings[2].elo : null)],
  ["Singles", (p) => (p.ratings[0].n ? p.ratings[0].elo : null)],
  ["Spread", (p) => p.doubles.spread?.percent],
  ["Last played", (p) => p.times.at(-1)],
  ["Last 5", (p) => p.form.slice(-5).filter((s) => s === "W").length],
];
const sortOptions = columns.map(([label], value) => ({ value, label }));
const formatOptions = ["All", "Doubles", "Defence", "Attack", "Singles"].map(
  (value) => ({ value, label: value === "All" ? "All games" : value }),
);
export function Roster({ people, open, Avatar }) {
  const [query, setQuery] = useState(""),
    [sort, order] = useState(1),
    [desc, reverse] = useState(true);
  const value = columns[sort][1];
  const visible = people
    .filter((p) => key(p.name).includes(key(query)))
    .sort((a, b) => {
      const x = value(a),
        y = value(b);
      if (x == null || y == null) return Number(x == null) - Number(y == null);
      return (
        (desc ? -1 : 1) *
          (typeof x === "string" ? x.localeCompare(y) : x - y) ||
        a.name.localeCompare(b.name)
      );
    });
  function choose(i) {
    reverse(i === sort ? !desc : i !== 0);
    order(i);
  }
  return (
    <article className="roster">
      <div className="row tools">
        <h2>
          <Users />
          {visible.length} {visible.length === 1 ? "player" : "players"}
        </h2>
        <label className="lookup">
          <Search />
          <input
            type="search"
            aria-label="Find a player"
            placeholder="Find a player"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <Dropdown
          label="Sort players"
          value={sort}
          onChange={choose}
          options={sortOptions}
          icon={ArrowDownUp}
        />
        <button
          className="direction"
          aria-label="Reverse sort order"
          onClick={() => reverse(!desc)}
        >
          {desc ? <ChevronDown /> : <ChevronUp />}
        </button>
      </div>
      <div className="list-head player-row">
        {columns.map(([label], i) => (
          <button
            key={label}
            title={label === "Spread" ? spreadHelp : undefined}
            className={sort === i ? "sorted" : ""}
            onClick={() => choose(i)}
            aria-pressed={sort === i}
          >
            {label}
            {sort === i ? (
              desc ? (
                <ChevronDown />
              ) : (
                <ChevronUp />
              )
            ) : (
              <ArrowDownUp />
            )}
          </button>
        ))}
      </div>
      {visible.map((p) => (
        <button
          className="player-row person"
          onClick={() => open(p)}
          key={p.name}
        >
          <span>
            <Avatar name={p.name} />
            {p.name}
          </span>
          <b>{p.n}</b>
          <span>
            {p.w}–{p.n - p.w}
          </span>
          <span className="percent">
            <i>
              <i style={{ width: percentage(p) }} />
            </i>
            {percentage(p)}
          </span>
          {[1, 2, 0].map((i) => (
            <span key={i}>
              <Spark r={p.ratings[i]} />
            </span>
          ))}
          <span><Spread value={p.doubles.spread} /></span>
          <span>{shortDate(p.times.at(-1))}</span>
          <span className="form">
            {p.form.slice(-5).map((outcome, i) => (
              <span key={i} className={outcome}>
                {outcome}
              </span>
            ))}
          </span>
          <ChevronRight />
        </button>
      ))}
      {!visible.length && (
        <p className="blank">
          {people.length
            ? "No players match your search."
            : "Log a game to add players."}
        </p>
      )}
    </article>
  );
}
function Plot({ series, rate, games }) {
  const ref = useRef(null),
    [width, setWidth] = useState(560),
    [cursor, select] = useState(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(210, entry.contentRect.width)),
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const lines = useMemo(
    () =>
      series.map((r, i) => ({
        name: r.name,
        color: colors[i],
        points: trend(r, rate, games),
      })),
    [series, rate, games],
  );
  const times = [
    ...new Set(lines.flatMap((l) => l.points.map((p) => p.time))),
  ].sort((a, b) => a - b);
  const first = times[0],
    last = times.at(-1),
    range = last - first || 1;
  const left = games || rate ? 40 : 51,
    right = width - 14,
    bottom = 191,
    top = 14;
  const x = (t) =>
    first === last
      ? (left + right) / 2
      : left + ((t - first) / range) * (right - left);
  let low = 1000,
    high = 1000;
  for (const line of lines)
    for (const p of line.points) {
      low = Math.min(low, p.value);
      high = Math.max(high, p.value);
    }
  const step = games
    ? Math.max(1, Math.ceil(Math.max(...series.map((r) => r.n)) / 4))
    : rate
      ? 25
      : Math.max(10, Math.ceil((high - low + 10) / 30) * 10);
  const min = games || rate ? 0 : Math.floor((low - 5) / step) * step;
  const max = rate ? 100 : min + step * 4;
  const y = (v) => bottom - ((v - min) / (max - min)) * (bottom - top);
  const format = (v) => (games ? String(v) : rate ? v + "%" : formatElo(v));
  const ticks = Math.min(times.length, width < 435 ? 3 : 5);
  const time =
    cursor === null ? null : times[Math.min(times.length - 1, cursor)];
  const at = (line) => line.points.findLast((p) => p.time <= time);
  const labelFormat =
    range < 86400000
      ? { hour: "2-digit", minute: "2-digit" }
      : range > 31536000000
        ? { month: "short", year: "2-digit" }
        : undefined;
  function inspect(e) {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    for (let i = 1; i < times.length; i++)
      if (Math.abs(x(times[i]) - px) < Math.abs(x(times[nearest]) - px))
        nearest = i;
    select(nearest);
  }
  return (
    <div
      className="plot"
      ref={ref}
      tabIndex={0}
      aria-label="Player history. Use left and right keys to inspect results."
      onKeyDown={(e) => {
        if (e.key === "Escape") select(null);
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          select(
            Math.max(
              0,
              Math.min(
                times.length - 1,
                (cursor ?? times.length - 1) + (e.key === "ArrowLeft" ? -1 : 1),
              ),
            ),
          );
        }
      }}
      onBlur={() => select(null)}
      onPointerDown={inspect}
      onPointerMove={inspect}
      onPointerLeave={(e) => {
        if (e.pointerType !== "touch") select(null);
      }}
    >
      <svg
        viewBox={["0 0", width, 222].join(" ")}
        width={width}
        height="222"
        aria-label={
          games
            ? "Cumulative games played"
            : rate
              ? "Cumulative win rate over time"
              : "Elo over time"
        }
      >
        {Array.from({ length: 5 }, (_, i) => {
          const v = min + i * step;
          return (
            <g key={i}>
              <text x={left - 8} y={y(v) + 4} textAnchor="end">
                {format(v)}
              </text>
              <line
                x1={left}
                x2={right}
                y1={y(v)}
                y2={y(v)}
                stroke={v === (rate ? 50 : 1000) ? "#94a59a" : "#e1e5de"}
                strokeDasharray={i ? "4 4" : undefined}
              />
            </g>
          );
        })}
        {Array.from({ length: ticks }, (_, i) => {
          const t = ticks === 1 ? first : first + (range * i) / (ticks - 1);
          return (
            <text
              key={i}
              x={x(t)}
              y={214}
              textAnchor={
                ticks === 1
                  ? "middle"
                  : i === 0
                    ? "start"
                    : i === ticks - 1
                      ? "end"
                      : "middle"
              }
            >
              {shortDate(t, labelFormat)}
            </text>
          );
        })}
        {lines.map(({ name, color, points }) => (
          <g key={name}>
            <polyline
              points={points
                .map((p) => [x(p.time), y(p.value)].join(","))
                .join(" ")}
              stroke={color}
              strokeWidth="2.5"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {points.map((p, i) =>
              i === points.length - 1 || points.length < 36 ? (
                <circle
                  key={i}
                  cx={x(p.time)}
                  cy={y(p.value)}
                  r={i === points.length - 1 ? 4 : 2.6}
                  fill={color}
                  stroke="#fffefa"
                  strokeWidth="1"
                />
              ) : null,
            )}
          </g>
        ))}
        {time !== null && (
          <g>
            <line
              x1={x(time)}
              x2={x(time)}
              y1={top}
              y2={bottom}
              stroke="#79958c"
            />
            {lines.map((l) => {
              const p = at(l);
              return (
                p && (
                  <circle
                    key={l.name}
                    cx={x(p.time)}
                    cy={y(p.value)}
                    r="5"
                    stroke="white"
                    strokeWidth="2"
                    fill={l.color}
                  />
                )
              );
            })}
          </g>
        )}
      </svg>
      {time !== null && (
        <div
          className="readout"
          style={x(time) > width * 0.55 ? { left: 4 } : { right: 0 }}
        >
          <b>
            {shortDate(time, {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </b>
          {lines.map((l) => (
            <div key={l.name}>
              <i style={{ background: l.color }} />
              {l.name}
              <strong>{at(l) ? format(at(l).value) : "—"}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
function Compare({ people }) {
  const [position, pick] = useState(
    () => [1, 2, 0].find((i) => people.some((p) => p.ratings[i].n)) ?? 1,
  );
  const [measure, metric] = useState(0),
    [scope, changeScope] = useState("All"),
    [names, choose] = useState(null),
    [popup, show] = useState(false),
    [query, search] = useState("");
  const root = useRef(null);
  useEffect(() => {
    const close = (e) => {
      if (!root.current?.contains(e.target)) show(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const rate = measure === 1,
    games = measure === 2;
  const rows = people
    .map((p) => {
      if (!games) return p.ratings[position];
      if (scope === "All") return p;
      if (scope === "Doubles")
        return {
          ...p.doubles,
          times: [...p.ratings[1].times, ...p.ratings[2].times].sort(
            (a, b) => a - b,
          ),
        };
      return p.ratings[roles.indexOf(scope)];
    })
    .filter((r) => r.n)
    .sort((a, b) => (games ? b.n - a.n : b.elo - a.elo));
  const defaults = rows.slice(0, 3);
  const chosen = names
    ? names.map((n) => rows.find((p) => p.name === n)).filter(Boolean)
    : defaults;
  const selected = chosen.length ? chosen : defaults;
  const selectedNames = selected.map((r) => r.name);
  function toggle(name) {
    if (selectedNames.includes(name)) {
      if (selected.length > 1) choose(selectedNames.filter((n) => n !== name));
    } else if (selected.length < colors.length)
      choose([...selectedNames, name]);
  }
  const options = rows.filter((r) => key(r.name).includes(key(query)));
  return (
    <article className="compare">
      <div className="chart-title">
        <h2>
          <ChartSpline />
          {games
            ? "Games played"
            : rate
              ? "Win rate over time"
              : "Elo over time"}
        </h2>
        <div className="selector">
          {["Elo", "Win rate", "Games"].map((label, i) => (
            <button
              key={label}
              aria-pressed={measure === i}
              onClick={() => metric(i)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="choices">
        {games ? (
          <FormatFilter
            value={scope}
            set={changeScope}
            label="Games chart format"
          />
        ) : (
          <div className="role-filter">
            {[1, 2, 0].map((i) => {
              const Icon = [User, Shield, Swords][i];
              return (
                <button
                  key={i}
                  aria-pressed={position === i}
                  onClick={() => pick(i)}
                >
                  <Icon />
                  {roles[i]}
                </button>
              );
            })}
          </div>
        )}
        <div
          ref={root}
          className="picker"
          onKeyDown={(e) => {
            if (e.key === "Escape") show(false);
          }}
        >
          <button
            className="pick dropdown-trigger"
            aria-label="Compare players"
            disabled={!rows.length}
            aria-expanded={popup}
            onClick={() => {
              show(!popup);
              search("");
            }}
          >
            <Users className="dropdown-symbol" aria-hidden="true" />
            Players
            <ChevronDown className="dropdown-chevron" aria-hidden="true" />
          </button>
          {popup && (
            <div className="options dropdown-panel">
              <label className="dropdown-search">
                <Search aria-hidden="true" />
                <input
                  autoFocus
                  type="search"
                  aria-label="Search comparison players"
                  placeholder="Find a player"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <div className="dropdown-list">
                {options.map((r) => {
                  const marked = selectedNames.includes(r.name);
                  return (
                    <button
                      key={r.name}
                      className="dropdown-option"
                      disabled={
                        marked
                          ? selected.length === 1
                          : selected.length >= colors.length
                      }
                      aria-pressed={marked}
                      onClick={() => toggle(r.name)}
                    >
                      <span
                        style={{
                          background: colors[selectedNames.indexOf(r.name)],
                        }}
                      >
                        {marked && <Check />}
                      </span>
                      {r.name}
                    </button>
                  );
                })}
                {!options.length && <small className="dropdown-empty">No players found</small>}
              </div>
              <footer>
                <small>Choose 1–5 players</small>
                <button onClick={() => show(false)}>Done</button>
              </footer>
            </div>
          )}
        </div>
      </div>
      {selected.length ? (
        <>
          <Plot
            key={position + "-" + measure + scope + selectedNames.join()}
            games={games}
            series={selected}
            rate={rate}
          />
          <div className="legend">
            {selected.map((r, i) => (
              <button
                key={r.name}
                disabled={selected.length === 1}
                aria-label={"Remove " + r.name}
                onClick={() => toggle(r.name)}
              >
                <i style={{ background: colors[i] }} />
                {r.name}
                <b>{games ? r.n : rate ? percentage(r) : formatElo(r.elo)}</b>
                {selected.length > 1 && <X />}
              </button>
            ))}
          </div>
          <small className="help">
            {games
              ? "Running total of games played."
              : rate
                ? "Cumulative wins divided by games played."
                : "Ratings after each game in this role."}{" "}
            Select a date to inspect results.
          </small>
        </>
      ) : (
        <p className="blank">No games recorded for this role.</p>
      )}
    </article>
  );
}
function FormatFilter({ value, set, label }) {
  return (
    <Dropdown
      value={value}
      label={label}
      onChange={set}
      options={formatOptions}
      icon={ListFilter}
    />
  );
}
function BarList({ people, open }) {
  const [scope, set] = useState("All"),
    [sort, order] = useState("n");
  const rows = activity(people, scope).sort(
    (a, b) => b[sort] - a[sort] || b.n - a.n,
  );
  const ranks = new Map();
  rows.forEach((r, i) => {
    if (!ranks.has(r[sort])) ranks.set(r[sort], i + 1);
  });
  const max = sort === "rate" ? 1 : Math.max(...rows.map((p) => p.n), 1);
  return (
    <article className="bars">
      <div className="chart-title">
        <h2>
          <ChartBar />
          Games by player
        </h2>
        <FormatFilter value={scope} set={set} label="Game type" />
      </div>
      <div className="bar-grid bar-title">
        <span>
          <i />
          Wins
          <i />
          Losses
        </span>
        <button
          className={sort === "n" ? "ordered" : ""}
          onClick={() => order("n")}
        >
          Games
        </button>
        <button
          className={sort === "rate" ? "ordered" : ""}
          onClick={() => order("rate")}
        >
          Win %
        </button>
      </div>
      <div className="bar-body" key={scope + sort}>
        {rows.map((p) => (
          <button
            key={p.name}
            className="bar-grid"
            title={p.w + " wins, " + (p.n - p.w) + " losses"}
            onClick={() => open(p)}
          >
            <span>
              <span className="place">{ranks.get(p[sort])}</span>
              {p.name}
            </span>
            <span className="rail">
              <i
                style={{
                  width: (100 * (sort === "n" ? p.w : p.rate)) / max + "%",
                }}
              />
              <i
                style={{
                  width:
                    (100 * (sort === "n" ? p.n - p.w : 1 - p.rate)) / max + "%",
                }}
              />
            </span>
            <b>{p.n}</b>
            <span>{percentage(p)}</span>
          </button>
        ))}
        {!rows.length && <p className="blank">No games in this format yet.</p>}
      </div>
    </article>
  );
}
export function Analytics({ people, stats, teams, upset, results, open, showChemistry }) {
  if (!people.length)
    return (
      <article className="blank">
        Log a game to start tracking player stats.
      </article>
    );
  return (
    <div className="analytics">
      <Compare people={people} />
      <BarList people={people} open={open} />
      <Leaders people={people} open={open} />
      <Whitewashes people={people} open={open} />
      <article className="records">
        <h2>
          <Trophy />
          League records
        </h2>
        {stats.map(([Icon, label, p, format]) => (
          <div className="record" key={label}>
            <Icon />
            <span>{label}</span>
            <b>{p?.name || "—"}</b>
            <strong>{p ? format(p) : "—"}</strong>
          </div>
        ))}
        {upset && (
          <>
            <div className="surprise">
              <Zap /> Biggest upset{" "}
              <span>{Math.round(100 * upset.upset)}% win chance</span>
            </div>
            {results([upset])}
          </>
        )}
      </article>
      <Partnerships teams={teams} showChemistry={showChemistry} />
    </div>
  );
}

const partnershipColumns = [
  ["defence", "Defence", true],
  ["attack", "Attack", true],
  ["wins", "Wins", false],
  ["rate", "Win %", false],
];

function Partnerships({ teams, showChemistry }) {
  const [filters, setFilters] = useState(["", ""]);
  const [all, expand] = useState(false);
  const [sort, setSort] = useState({ column: "wins", ascending: false });
  const viewport = useRef(null);
  const [defence, attack] = filters;
  const searching = !!(key(defence) || key(attack));
  const rows = sortPartnerships(partnerships(teams, defence, attack), sort.column, sort.ascending);
  function setRole(i, value) {
    setFilters(i === 0 ? [value, attack] : [defence, value]);
  }
  return (
    <article className="pairs" id="partnerships">
      <h2>
        <Handshake />
        Doubles partnerships{" "}
        <small aria-live="polite">
          {rows.length} {rows.length === 1 ? "pair" : "pairs"}
        </small>
        {searching ? (
          <button onClick={() => setFilters(["", ""])}>Clear</button>
        ) : <button onClick={showChemistry}>Chemistry</button>}
      </h2>
      <div className="partner-tools">
        {["Defence", "Attack"].map((role, i) => {
          const options = partnerships(
            teams,
            i === 0 ? "" : defence,
            i === 1 ? "" : attack,
          );
          const names = Array.from(
            new Set(options.map((p) => p.names[i])),
          ).sort((a, b) => a.localeCompare(b));
          return (
            <label key={role}>
              <span>
                {i === 0 ? <Shield /> : <Swords />}
                {role}
              </span>
              <DropdownSearch
                placeholder={i === 0 ? "Any defender" : "Any attacker"}
                value={filters[i]}
                onChange={(name) => setRole(i, name)}
                options={names}
              />
            </label>
          );
        })}
      </div>
      <div className="pair-scroll" ref={viewport} key={JSON.stringify(filters)}>
        <table className="pair-table" aria-label="Doubles partnerships">
          <thead>
            <tr>
              {partnershipColumns.map(([column, label, firstAscending]) => {
                const active = column === sort.column;
                const direction = active ? (sort.ascending ? "ascending" : "descending") : undefined;
                const Icon = active ? (sort.ascending ? ChevronUp : ChevronDown) : ArrowDownUp;
                return (
                  <th key={column} scope="col" aria-sort={direction}>
                    <button onClick={() => {
                      setSort({ column, ascending: active ? !sort.ascending : firstAscending });
                      viewport.current.scrollTop = 0;
                    }}>
                      {label} <Icon aria-hidden="true" />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, searching || all ? undefined : 6).map((p) => (
              <tr key={JSON.stringify(p.names)}>
                {p.names.map((name, i) => (
                  <td key={i}>
                    <button
                      title={"Filter " + (i ? "attack" : "defence") + " by " + name}
                      onClick={() => setRole(i, name)}
                    >
                      {name}
                    </button>
                  </td>
                ))}
                <td><b>{p.w}/{p.n}</b></td>
                <td>{percentage(p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="blank">
            {teams.length
              ? "No games found with those players in these roles."
              : "No doubles results yet."}
          </p>
        )}
        {!searching && teams.length > 6 && (
          <button className="more" onClick={() => expand(!all)}>
            {all ? "Show six pairs" : "Show all " + teams.length + " pairs"}
            {all ? <ChevronUp /> : <ChevronDown />}
          </button>
        )}
      </div>
    </article>
  );
}

function duration(ms) {
  const minutes = Math.floor(ms / 60000);
  if (!ms) return "—";
  if (!minutes) return "<1m";
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return Math.floor(hours / 24) + "d " + (hours % 24) + "h";
  if (hours) return hours + "h " + (minutes % 60) + "m";
  return minutes + "m";
}
function Leaders({ people, open }) {
  const [sort, order] = useState(people.some((p) => p.doubles.n) ? 0 : 3);
  const columns = ["Doubles", "Defence", "Attack", "Singles"];
  const rows = people
    .map((p) => ({
      name: p.name,
      totals: [p.doubles, p.ratings[1], p.ratings[2], p.ratings[0]].map(
        (r) => r.leading,
      ),
    }))
    .filter((r) => r.totals.some(Boolean))
    .sort(
      (a, b) => b.totals[sort] - a.totals[sort] || a.name.localeCompare(b.name),
    );
  return (
    <article className="leaders">
      <div className="chart-title">
        <h2>
          <Crown />
          Time at #1
        </h2>
      </div>
      <div className="leaders-row standing-head">
        <span>Player</span>
        {columns.map((label, i) => (
          <button key={i} aria-pressed={i === sort} onClick={() => order(i)}>
            {label}
          </button>
        ))}
      </div>
      <div className="standing-list" key={sort}>
        {rows.map((r, i) => (
          <button key={r.name} className="leaders-row" onClick={() => open(r)}>
            <span>{r.name}</span>
            {r.totals.map((ms, j) => (
              <span
                key={j}
                title={columns[j] + " · " + Math.floor(ms / 60000) + " min"}
                className={
                  ms && ms === rows[0].totals[sort] && j === sort
                    ? "top-time"
                    : ""
                }
              >
                {duration(ms)}
              </span>
            ))}
          </button>
        ))}
        {!rows.length && (
          <small className="help">Time starts with the first result.</small>
        )}
      </div>
      <small className="help">
        Total time in first place, including the current run. Doubles averages
        both role ratings. Wins break Elo ties, then tied players share first
        place.
      </small>
    </article>
  );
}
function Whitewashes({ people, open }) {
  const [scope, set] = useState("All"),
    [sort, order] = useState("whitewashWins");
  const rows = people
    .map((p) => {
      const entries =
        scope === "All"
          ? [p]
          : scope === "Doubles"
            ? p.ratings.slice(1)
            : [p.ratings[roles.indexOf(scope)]];
      const total = (field) => entries.reduce((sum, r) => sum + r[field], 0);
      return {
        name: p.name,
        n: total("n"),
        whitewashWins: total("whitewashWins"),
        whitewashLosses: total("whitewashLosses"),
      };
    })
    .filter((p) => p.n)
    .sort((a, b) => b[sort] - a[sort] || a.name.localeCompare(b.name));
  const max = Math.max(
    1,
    ...rows.map((r) => Math.max(r.whitewashWins, r.whitewashLosses)),
  );
  return (
    <article className="bars washes">
      <div className="chart-title">
        <h2>
          <Shield />
          Whitewashes
        </h2>
        <FormatFilter value={scope} set={set} label="Whitewash format" />
      </div>
      <div className="wash-row standing-head">
        <span>Player</span>
        <button
          aria-pressed={sort === "whitewashWins"}
          onClick={() => order("whitewashWins")}
        >
          Won
        </button>
        <button
          aria-pressed={sort === "whitewashLosses"}
          onClick={() => order("whitewashLosses")}
        >
          Lost
        </button>
      </div>
      <div className="standing-list" key={scope + sort}>
        {rows.map((r) => (
          <button key={r.name} className="wash-row" onClick={() => open(r)}>
            <span>{r.name}</span>
            {[r.whitewashWins, r.whitewashLosses].map((n, i) => (
              <span key={i}>
                <i style={{ width: (100 * n) / max + "%" }} />
                {n}
              </span>
            ))}
          </button>
        ))}
        {!rows.length && (
          <small className="help">No games in this format yet.</small>
        )}
      </div>
    </article>
  );
}
