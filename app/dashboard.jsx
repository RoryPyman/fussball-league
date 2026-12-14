"use client";
import { Login, leagueFetch, logout } from "./login";
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  Medal,
  History,
  Users,
  ChartNoAxesCombined,
  ShieldCheck,
  Plus,
  Trophy,
  Clock3,
  X,
  Info,
  Shield,
  Swords,
  User,
  Trash2,
  Flame,
  Target,
  Handshake,
  Activity,
  LockKeyhole,
  LogOut,
  ListFilter,
  StickyNote,
  Scale,
  CalendarDays,
  Zap,
} from "lucide-react";
import {
  roles,
  rankOrder,
  league,
  examples,
  key,
  formatElo,
  wholeElo,
  dailyElo,
  formatWinChance,
} from "../lib/league.mjs";

import { Roster, Analytics, Spread, spreadHelp } from "./analytics";
import { playerReport } from "../lib/player.mjs";
import { weeklyRecap } from "../lib/trends.mjs";
import GameEntry from "./game-entry";
import AdminPanel from "./admin";
import { Dropdown } from "./dropdown";
import { GameNote } from "./game-note";
import MatchupLab from "./matchup";
import Chemistry from "./chemistry";
const matchupTab = 4;
const adminTab = 5;
const overallRole = 3;
const doublesRoles = [1, 2, overallRole];
const visibleLeaderboardRows = 10;
const tabs = ["Rankings", "Games", "Players", "Stats", "Matchups", "Admin"];
const gameFormats = ["All games", "Singles", "Doubles"].map((label) => ({ value: label, label }));
const icons = [Medal, History, Users, ChartNoAxesCombined, Scale, ShieldCheck];
const pct = (p) => (p.n ? Math.round((100 * p.w) / p.n) + "%" : "–");
const date = (t) =>
  new Date(t).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
function Avatar({ name }) {
  const color = [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 6;
  return (
    <span className={"avatar c" + color}>
      {name
        .split(" ")
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
function Modal({ title, close, children, player, game }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={
        player
          ? "player-sheet"
          : game
            ? "player-sheet match-sheet"
            : title === "Log game"
              ? "game-sheet"
              : undefined
      }
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="row">
          {player ? (
            <div className="identity">
              <Avatar name={player.name} />
              <div>
                <h2>{title}</h2>
                <small>
                  Debut{" "}
                  {new Date(player.times[0]).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </small>
              </div>
            </div>
          ) : game ? (
            <div className="identity">
              <span className="avatar" aria-hidden="true">
                {game.players.length === 4 ? <Users /> : <User />}
              </span>
              <div>
                <h2>{title}</h2>
                <small>
                  {game.players.length === 4 ? "Doubles" : "Singles"} ·{" "}
                  <time dateTime={new Date(game.played).toISOString()}>
                    {date(game.played)}
                  </time>
                </small>
              </div>
            </div>
          ) : (
            <h2>{title}</h2>
          )}
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
function GameDetails({ game }) {
  const size = game.players.length / 2;
  const aWon = game.a > game.b;
  const chance = [game.winChanceA, 1 - game.winChanceA];
  const margin = Math.abs(game.a - game.b);
  let result = game.upset === 0.5 ? "Even matchup" : "Favourite won";
  if (game.upset < 0.5) result = "Upset";
  else if (Math.min(game.a, game.b) === 0) result = "Clean sheet";
  else if (margin === 1) result = "One-goal game";
  return (
    <div className="personal match-details">
      <div className="match-scoreboard">
        {[game.a, game.b].map((score, side) => {
          const won = side === 0 ? aWon : !aWon;
          return (
            <div
              className={won ? "match-side is-winner" : "match-side"}
              key={side}
            >
              <div className="match-side-label">
                <span>Team {side === 0 ? "A" : "B"}</span>
                {won && (
                  <span className="match-winner">
                    <Trophy aria-hidden="true" /> Winner
                  </span>
                )}
              </div>
              <strong className="match-score">{score}</strong>
              <ul className="match-lineup">
                {game.players
                  .slice(side * size, (side + 1) * size)
                  .map((name, i) => (
                    <li key={name}>
                      <span aria-hidden="true"><Avatar name={name} /></span>
                      <span>
                        <b>{name}</b>
                        {size === 2 && <small>{roles[1 + i]}</small>}
                      </span>
                    </li>
                  ))}
              </ul>
              <div className="match-rating">
                <span>{formatElo(game.preMatchElo[side])} pre-match Elo</span>
                <b className={won ? "green" : "red"}>
                  {won ? "+" : "−"}{formatElo(game.delta)} Elo
                  {size === 2 ? " each" : ""}
                </b>
              </div>
            </div>
          );
        })}
      </div>
      <div className="split match-odds">
        <h3>Pre-match win probability</h3>
        <div>
          <span>Team A <b>{formatWinChance(chance[0])}</b></span>
          <span>Team B <b>{formatWinChance(chance[1])}</b></span>
        </div>
        <div className="ratio" aria-hidden="true">
          <i style={{ width: `${chance[0] * 100}%` }} />
        </div>
        <small>
          {size === 2
            ? "Uses each pair’s average pre-match Elo across attack and defence."
            : "Uses each player’s pre-match singles Elo."}
        </small>
      </div>
      <div className="personal-strip match-facts">
        <div>
          <small>Total goals</small>
          <b>{game.a + game.b}</b>
        </div>
        <div>
          <small>Winning margin</small>
          <b>{margin}</b>
        </div>
        <div>
          <small>Result</small>
          <b>{result}</b>
        </div>
      </div>
    </div>
  );
}

function MyProfile({ displayName, save, busy }) {
  const [name, setName] = useState(displayName);
  return (
    <form className="my-profile" onSubmit={(event) => {
      event.preventDefault();
      save({ action: "profile-name", name });
    }}>
      <label>
        Display name
        <input value={name} maxLength={32} required onChange={(event) => setName(event.target.value)} />
      </label>
      <p>Your display name appears in the roster, standings and past results.</p>
      <button className="primary" disabled={busy || !name.trim() || name.trim() === displayName}>
        {busy ? "Saving…" : "Save display name"}
      </button>
    </form>
  );
}
const winDifference = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

function Profile({ p, matches }) {
  const { recent, teammate, rival, streak, firstWon, closeWins, closeLosses, form } =
    playerReport(p.name, matches);
  const defence = p.ratings[1].n,
    attack = p.ratings[2].n,
    doubles = attack + defence;
  const share = doubles ? Math.round((100 * defence) / doubles) : 0;
  const versusExpected = form.actual - form.expected;
  return (
    <div className="personal">
      <div className="personal-strip">
        <div>
          <small>Current run</small>
          <b className={firstWon ? "green" : "red"}>
            {streak}{" "}
            {firstWon
              ? streak === 1
                ? "win"
                : "wins"
              : streak === 1
                ? "loss"
                : "losses"}
          </b>
        </div>
        <div>
          <small>One-goal games</small>
          <b>
            {closeWins}W · {closeLosses}L
          </b>
        </div>
        <div>
          <small>Goals for / against</small>
          <b>
            {p.gf} / {p.ga}
          </b>
        </div>
      </div>
      <div className="profile-form-stats">
        <div className="profile-form-heading">
          <h3><Activity aria-hidden="true" /> Form vs Expectations</h3>
          <small>Last {form.games} {form.games === 1 ? "game" : "games"}</small>
        </div>
        <dl>
          <div><dt>Actual wins</dt><dd>{form.actual}</dd></div>
          <div><dt>Expected wins</dt><dd>{form.expected.toFixed(1)}</dd></div>
          <div>
            <dt>Wins vs expected</dt>
            <dd className={Math.abs(versusExpected) < 0.05 ? "muted" : versusExpected > 0 ? "green" : "red"}>
              {winDifference.format(versusExpected)}
            </dd>
          </div>
        </dl>
        <p>Expected wins add up your side’s Elo win chances before each game.</p>
      </div>
      <div className="wash-summary">
        <span>
          <Shield />
          Whitewashes
        </span>
        <b className="green">{p.whitewashWins} won</b>
        <b className="red">{p.whitewashLosses} lost</b>
      </div>
      {doubles > 0 && (
        <div className="split">
          <div>
            <span>
              <Shield />
              Defence <b>{share}%</b>
            </span>
            <span>
              <Swords />
              Attack <b>{100 - share}%</b>
            </span>
          </div>
          <div className="ratio">
            <i style={{ width: share + "%" }} />
          </div>
        </div>
      )}
      {(teammate || rival) && (
        <div className="connections">
          {[
            [teammate, "Most frequent partner", Handshake],
            [rival, "Most losses against", Swords],
          ].map(
            ([person, label, Icon]) =>
              person && (
                <div key={label}>
                  <small>
                    <Icon />
                    {label}
                  </small>
                  <b>{person.name}</b>
                  <small>
                    {person.w}W · {person.l}L
                  </small>
                </div>
              ),
          )}
        </div>
      )}
      <h3>Recent games</h3>
      {recent.map((g) => (
        <div key={g.id} className="personal-game">
          <strong className={g.x > g.y ? "W" : "L"}>
            {g.x}–{g.y}
          </strong>
          <div>
            <b>vs {g.rivals.join(" & ")}</b>
            <small>
              {g.role}
              {g.partner ? " with " + g.partner : ""}
            </small>
          </div>
          <div>
            <b className={g.delta > 0 ? "green" : "red"}>
              {g.delta > 0 ? "+" : ""}
              {formatElo(g.delta)} Elo
            </b>
            <small>
              {new Date(g.played).toLocaleDateString("en-GB", {
                month: "short",
                day: "numeric",
              })}
            </small>
          </div>
        </div>
      ))}
    </div>
  );
}
function LeaderboardTable({ label, playerCount, children }) {
  const viewport = useRef(null);
  const scrollable = playerCount > visibleLeaderboardRows;

  useLayoutEffect(() => {
    const scroller = viewport.current;
    if (!scroller) return;
    const table = scroller.querySelector("table");
    const firstRows = Array.from(table.tBodies[0].rows).slice(0, visibleLeaderboardRows);
    const lastVisibleRow = firstRows.at(-1);

    function fitRows() {
      const tableTop = table.getBoundingClientRect().top;
      const visibleHeight = lastVisibleRow.getBoundingClientRect().bottom - tableTop;
      if (visibleHeight > 0) {
        scroller.style.maxHeight = `${visibleHeight}px`;
        scroller.style.scrollPaddingTop = `${table.tHead.offsetHeight}px`;
      }
    }

    fitRows();
    let frame;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fitRows);
    });
    observer.observe(table.tHead);
    firstRows.forEach((row) => observer.observe(row));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [children]);

  const table = <table aria-label={label + " Elo rankings"}>{children}</table>;
  if (!scrollable) return table;

  return (
    <>
      <div
        className="board-scroll"
        ref={viewport}
        role="region"
        aria-label={label + " leaderboard"}
        tabIndex={0}
      >
        {table}
      </div>
      <div className="board-scroll-note">Scroll to see all {playerCount} players</div>
    </>
  );
}

function WeeklyRecap({ recap, open }) {
  const [copyStatus, setCopyStatus] = useState("");
  const { games, goals, upset, gain, partnership } = recap;
  const summary = `${games} ${games === 1 ? "game" : "games"} · ${goals} ${goals === 1 ? "goal" : "goals"}`;
  const highlights = [];

  if (upset) {
    const size = upset.players.length / 2;
    const a = upset.players.slice(0, size).join(" & ");
    const b = upset.players.slice(size).join(" & ");
    const result = upset.a > upset.b ? `${a} beat ${b} ${upset.a}–${upset.b}` : `${b} beat ${a} ${upset.b}–${upset.a}`;
    highlights.push({
      Icon: Zap,
      label: "Biggest upset",
      detail: result,
      value: `${formatWinChance(upset.upset)} win chance`,
      action: () => open(upset),
    });
  }

  if (gain) {
    highlights.push({ Icon: Activity, label: "Biggest Elo gain", detail: `${gain.name} · ${gain.role}`, value: `+${formatElo(gain.elo)} Elo` });
  }
  if (partnership) {
    highlights.push({
      Icon: Handshake,
      label: "Most doubles wins as a pair",
      detail: partnership.names.join(" & "),
      value: `${partnership.w} ${partnership.w === 1 ? "win" : "wins"}`,
    });
  }

  async function copyRecap() {
    const lines = highlights.map(({ label, detail, value }) => `${label} — ${detail} (${value})`);
    try {
      await navigator.clipboard.writeText(["Fußball League weekly recap · Past 7 days", summary, ...lines].join("\n"));
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Copy unavailable");
    }
  }

  return (
    <article className="weekly-recap">
      <div className="heading">
        <CalendarDays aria-hidden="true" />
        <h2>Weekly recap</h2>
        {!!games && <button onClick={copyRecap}>Copy recap</button>}
      </div>
      {games ? (
        <>
          <div className="recap-summary">
            <b>{summary}</b>
            <span>Past 7 days</span>
          </div>
          <ul className="recap-highlights">
            {highlights.map(({ Icon, label, detail, value, action }) => (
              <li key={label}>
                <Icon aria-hidden="true" />
                <div>
                  <span>{label}</span>
                  {action ? <button onClick={action}>{detail}</button> : <b>{detail}</b>}
                </div>
                <strong>{value}</strong>
              </li>
            ))}
          </ul>
          <p className="recap-status" role="status">{copyStatus}</p>
        </>
      ) : (
        <p className="blank">No games in the past 7 days.</p>
      )}
    </article>
  );
}

export default function Dashboard() {
  const [data, set] = useState(null),
    [guestView, setGuestView] = useState(false),
    [tab, go] = useState(0),
    [chemistry, setChemistry] = useState(false),
    [role, choose] = useState(doublesRoles[0]),
    [modal, open] = useState(null),
    [error, err] = useState(""),
    [busy, spin] = useState(false),
    [search, find] = useState(""),
    [mode, filter] = useState("All games"),
    [sample, show] = useState(true);
  const seq = useRef(0);
  async function refresh() {
    const n = ++seq.current;
    try {
      const res = await leagueFetch({ cache: "no-store" });
      if (!res.ok) throw Error();
      const body = await res.json();
      if (n === seq.current) {
        set(body);
        if (body.status !== "approved") {
          open((current) => current === "log" ? null : current);
        }
        if (!body.admin) go((current) => current === adminTab ? 0 : current);
        err("");
        return body.status;
      }
    } catch {
      if (n === seq.current)
        err("Couldn’t load the league. Refresh to try again.");
    }
  }
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  async function save(body) {
    spin(true);
    err("");
    try {
      const r = await leagueFetch({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const reason = await r.json().catch(() => ({}));
        if (reason.error) {
          err(reason.error);
          return false;
        }
        throw Error();
      }
      if (body.action !== "game-note") open(null);
      if (body.players) {
        go(0);
        choose(body.players.length === 2 ? 0 : doublesRoles[0]);
        show(false);
      }
      await refresh();
      return true;
    } catch {
      err("Couldn’t save this change. Check your access and try again.");
    } finally {
      spin(false);
    }
  }
  const member = data?.status === "approved" && !guestView;
  const demo = guestView || (member && sample && data.games.length === 0);
  const [now] = useState(() => Date.now());
  const { people, matches, pairs } = useMemo(
    () => league(demo ? examples(now) : member ? data.games : []),
    [demo, member, data, now],
  );

  const selected = matches.filter((g) => g.players.length === (role ? 4 : 2));
  const recap = useMemo(() => weeklyRecap(matches, Date.now()), [matches]);
  const activePlayers = people.filter((p) =>
    role ? p.ratings[1].n + p.ratings[2].n : p.ratings[0].n,
  );
  function board(index) {
    const overall = index === overallRole;
    const label = overall ? "Overall" : roles[index];
    const Icon = overall ? Handshake : [User, Shield, Swords][index];
    const ranked = people
      .map((p) => overall ? p.doubles : p.ratings[index])
      .filter((r) => r.n)
      .sort(rankOrder);
    return (
      <article
        key={index}
        className={
          "board" +
          (overall ? " overall" : " role" + index) +
          (role === index ? " selected" : "")
        }
      >
        <div className="banner">
          <Icon />
          <h2>{label}</h2>
          <span>
            {ranked.length} {ranked.length === 1 ? "player" : "players"}
          </span>
          {!overall && (
            <img
              src={index === 2 ? "/striker.svg" : "/keeper.svg"}
              alt=""
            />
          )}
        </div>
        <LeaderboardTable label={label} playerCount={ranked.length}>
          <thead>
            <tr>
              {["#", "Player", "Elo", "P", ...(overall ? ["Spread"] : []), "Win %", "Last 5"].map((h) => (
                <th
                  title={
                    h === "P"
                      ? "Games played"
                      : h === "Elo"
                        ? overall
                          ? "Average of Defence and Attack Elo"
                          : "Elo and today’s change (UK time)"
                        : h === "Spread" ? spreadHelp : undefined
                  }
                  key={h}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ranked.map((r, i) => (
              <tr key={r.name} onClick={() => open(r)}>
                <td>
                  <em>
                    {rankOrder(r, ranked[0]) === 0 ? (
                      <Trophy aria-label="First place" />
                    ) : (
                      i + 1
                    )}
                  </em>
                </td>
                <td>
                  <button>
                    <Avatar name={r.name} />
                    <span>{r.name}</span>
                  </button>
                </td>
                <td>
                  <strong title={formatElo(r.elo) + " Elo"}>{wholeElo(r.elo)}</strong>
                  {r.today !== null && (
                    <small
                      title={formatElo(r.today) + " Elo today · UK time"}
                      className={
                        Math.abs(r.today) < 0.5 ? "muted" : r.today > 0 ? "green" : "red"
                      }
                    >
                      {dailyElo(r.today)}
                    </small>
                  )}
                </td>
                <td>{r.n}</td>
                {overall && <td><Spread value={r.spread} /></td>}
                <td>{pct(r)}</td>
                <td>
                  <div className="form">
                    {r.form.slice(-5).map((x, j) => (
                      <span
                        title={x === "W" ? "Win" : "Loss"}
                        className={x}
                        key={j}
                      >
                        {x}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </LeaderboardTable>
        {!ranked.length && (
          <div className="blank">
            Log a {index ? "doubles" : "singles"} game to start this
            leaderboard.
          </div>
        )}
      </article>
    );
  }
  const change = (i) => {
    go(i);
    find("");
    filter("All games");
    window.scrollTo(0, 0);
  };
  const brand = (
    <div className="brand">
      <img src="/favicon.svg" width="35" alt="" />
      <span>
        Fußball <i>League</i>
      </span>
    </div>
  );
  const action = (
    <button className="primary" onClick={() => open("log")}>
      <Plus /> Log game
    </button>
  );
  const alert = error && <p role="alert">{error}</p>;
  if (!data || (!member && !guestView)) {
    const s = data?.status;
    return (
      <main className={data?.config ? "entry multi" : "entry"}>
        <article>
          <div className="poster">
            {brand}
            <img src="/duo.svg" alt="" />
          </div>
          <section>
            <h1>
              {!s
                ? "Opening league…"
                : s === "pending"
                  ? "Request sent"
                  : s === "declined"
                    ? "Access restricted"
                    : s === "guest" && data.config
                      ? "Sign in"
                      : "Join the league"}
            </h1>
            <p>
              {!s
                ? ""
                : s === "pending"
                  ? "Your request is waiting for admin approval. Come back here to check your access."
                  : s === "declined"
                    ? "Contact the league admin to review your access."
                    : s === "guest"
                      ? "Sign in or create an account to request access to the league."
                      : "Request access to view league results after an admin approves your account."}
            </p>
            {s === "guest" && <Login config={data.config} refresh={refresh} />}
            {s === "new" && (
              <button
                className="primary"
                disabled={busy}
                onClick={() => save({ action: "join" })}
              >
                Request to join
              </button>
            )}
            {data?.email && (
              <p>
                {data.email} ·{" "}
                <a
                  href={
                    data.external ? "/" : "/signout-with-chatgpt?return_to=%2F"
                  }
                  onClick={data.external ? logout : undefined}
                  target="_top"
                >
                  Sign out
                </a>
              </p>
            )}
            {alert}
            {s && (
              <button
                className="guest-link"
                onClick={() => setGuestView(true)}
              >
                Continue as a guest
              </button>
            )}
            <small>
              <LockKeyhole /> Only approved members can view real league results.
            </small>
          </section>
        </article>
      </main>
    );
  }
  const games = matches.filter(
    (g) =>
      (mode === "All games" ||
        (mode === "Singles" ? 2 : 4) === g.players.length) &&
      g.players.some((n) => key(n).includes(key(search))),
  );
  function results(list) {
    return list.length ? (
      list.map((g) => {
        const mid = g.players.length / 2;
        return (
          <button className="match" key={g.id} onClick={() => open(g)}>
            <small>
              {mid === 1 ? <User /> : <Users />}
              {mid === 1 ? "Singles" : "Doubles"}
              <time>{date(g.played)}</time>
            </small>
            {[g.a, g.b].map((x, i) => (
              <div key={i} className={x === Math.max(g.a, g.b) ? "won" : ""}>
                <i />
                {g.players.slice(i * mid, i * mid + mid).join(" & ")}
                <b>{x}</b>
              </div>
            ))}
            {g.note && (
              <span className="game-note-preview">
                <StickyNote aria-hidden="true" />
                <span>{g.note}</span>
              </span>
            )}
          </button>
        );
      })
    ) : (
      <p className="blank">No games to show.</p>
    );
  }
  function best(list, get) {
    return [...list].sort((a, b) => get(b) - get(a))[0];
  }
  const upset = best(matches, (g) => -g.upset);
  const stats = [
    [
      Flame,
      "Longest win streak",
      best(people, (p) => p.best),
      (p) => p.best + " wins",
    ],
    [Shield, "Most clean sheets", best(people, (p) => p.clean), (p) => p.clean],
    [
      Handshake,
      "Most wins as a pair",
      best(pairs, (p) => p.w),
      (p) => p.w + " wins",
    ],
    [
      Target,
      "Best goal difference",
      best(people, (p) => p.gf - p.ga),
      (p) => p.gf - p.ga,
    ],
    [Activity, "Most active", best(people, (p) => p.n), (p) => p.n + " games"],
    ...[1, 2, 0].map((i) => {
      const played = people.map((p) => p.ratings[i]).filter((r) => r.n);
      const peak = best(played, (r) => r.peak)?.peak;
      const holders = played.filter((r) => r.peak === peak);
      return [
        [User, Shield, Swords][i],
        "Peak Elo · " + roles[i],
        holders.length
          ? { name: holders.map((r) => r.name).join(", "), peak }
          : null,
        (r) => formatElo(r.peak),
      ];
    }),
  ];
  const detail = modal?.players ? matches.find((m) => m.id === modal.id) : null;
  const profile = modal?.name
    ? people.find((p) => p.name === modal.name)
    : null;
  return (
    <>
      <header>
        <div className="wrap">
          {brand}
          <nav>
            {tabs.slice(0, member && data.admin ? tabs.length : adminTab).map((t, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={t}
                  aria-label={i === matchupTab ? "Matchup Lab" : undefined}
                  className={tab === i ? "active" : ""}
                  onClick={() => change(i)}
                >
                  <Icon />
                  {t}
                  {i === adminTab &&
                    data.members.some((m) => m.status === "pending") &&
                    " •"}
                </button>
              );
            })}
          </nav>
          {member ? (
            action
          ) : (
            <button
              className="primary"
              onClick={() => {
                change(0);
                open(null);
                setGuestView(false);
              }}
            >
              {data.status === "guest"
                ? "Sign in"
                : data.status === "approved"
                  ? "View league"
                  : "Membership"}
            </button>
          )}
          {member && (
            <div className="account-actions">
              <button type="button" className="account-profile" title="My profile" aria-label="My profile" onClick={() => open("my-profile")}>
                <User aria-hidden="true" />
              </button>
              <a
                className="logout"
                title={"Sign out " + data.email}
                href={data.external ? "/" : "/signout-with-chatgpt?return_to=%2F"}
                onClick={data.external ? logout : undefined}
                target="_top"
              >
                <LogOut />
              </a>
            </div>
          )}
        </div>
      </header>
      <main className="wrap">
        {!modal && alert}

        <div className="toolbar">
          <div className="title">
            <h1>{tab === 0 ? "Leaderboards" : tab === matchupTab ? "Matchup Lab" : tabs[tab]}</h1>
            {!tab && (
              <button
                title="How Elo works"
                aria-label="How Elo works"
                onClick={() => open("info")}
              >
                <Info />
              </button>
            )}
          </div>
          {guestView && <span className="sample">Sample data</span>}
          {tab === 3 && (
            <div className="switch" role="group" aria-label="Stats view">
              <button className={!chemistry ? "on" : ""} aria-pressed={!chemistry} onClick={() => setChemistry(false)}>
                <ChartNoAxesCombined /> Overview
              </button>
              <button className={chemistry ? "on" : ""} aria-pressed={chemistry} onClick={() => setChemistry(true)}>
                <Handshake /> Chemistry
              </button>
            </div>
          )}
          {member && !data.games.length && tab !== adminTab && (
            <button
              className="sample"
              title={demo ? "Hide sample data" : "Show sample data"}
              onClick={() => show(!demo)}
            >
              {demo ? (
                <>
                  Sample data <X />
                </>
              ) : (
                "Show sample"
              )}
            </button>
          )}
          {!tab && (
            <div className="meta">
              <span>{selected.length} games</span>
              <span>{activePlayers.length} players</span>
              <span>
                {selected
                  .reduce((n, g) => n + g.a + g.b, 0)
                  .toLocaleString("en-GB")}{" "}
                goals
              </span>
            </div>
          )}
          {!tab && (
            <div className="switch">
              <button className={role ? "on" : ""} onClick={() => choose(doublesRoles[0])}>
                <Users />
                Doubles
              </button>
              <button className={!role ? "on" : ""} onClick={() => choose(0)}>
                <User />
                Singles
              </button>
            </div>
          )}
        </div>
        {!tab && (
          <>
            {!!role && (
              <div className="positions">
                {doublesRoles.map((i) => (
                  <button
                    key={i}
                    aria-pressed={role === i}
                    className={role === i ? "current" : ""}
                    onClick={() => choose(i)}
                  >
                    {i === overallRole ? "Overall" : roles[i]}
                    {i !== overallRole && (
                      <img
                        src={i === 1 ? "/keeper.svg" : "/striker.svg"}
                        alt=""
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
            <div className={role ? "boards" : "solo"}>
              {(role ? doublesRoles : [0]).map(board)}
            </div>
            <div className={role ? "below" : "solo below"}>
              <article>
                <div className="heading">
                  <Clock3 />
                  <h2>Latest games</h2>
                  <button
                    onClick={() => {
                      change(1);
                      filter(role ? "Doubles" : "Singles");
                    }}
                  >
                    View all
                  </button>
                </div>
                {results(selected.slice(0, 4))}
              </article>
              <WeeklyRecap recap={recap} open={open} />
            </div>
          </>
        )}
        {tab === 1 && (
          <article>
            <div className="filters">
              <input
                placeholder="Search players"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              <Dropdown
                label="Game format"
                value={mode}
                onChange={filter}
                options={gameFormats}
                icon={ListFilter}
              />
            </div>
            {results(games)}
          </article>
        )}

        {tab === 2 && <Roster people={people} open={open} Avatar={Avatar} />}
        {tab === 3 && chemistry && (
          <Chemistry key={demo ? "sample" : "league"} pairs={pairs} matches={matches} open={open} />
        )}
        {tab === 3 && !chemistry && (
          <Analytics
            showChemistry={() => {
              setChemistry(true);
              window.scrollTo(0, 0);
            }}
            people={people}
            stats={stats}
            teams={pairs}
            upset={upset}
            results={results}
            open={open}
          />
        )}
        {tab === matchupTab && (
          <MatchupLab
            key={demo ? "sample" : "league"}
            names={demo ? people.map((player) => player.name) : data.roster ?? []}
            people={people}
            pairs={pairs}
          />
        )}
        {tab === adminTab && member && data.admin && (
          <AdminPanel data={data} save={save} busy={busy} />
        )}
      </main>
      {modal && (
        <Modal
          player={profile}
          game={detail}
          title={
            modal === "log"
              ? "Log game"
              : modal === "info"
                ? "How Elo works"
                : modal === "my-profile"
                  ? "My profile"
                  : profile?.name || "Game details"
          }
          close={() => open(null)}
        >
          {alert}
          {member && modal === "my-profile" && (
            <MyProfile displayName={data.displayName ?? ""} save={save} busy={busy} />
          )}
          {member && modal === "log" && (
            <GameEntry
              roster={data.roster || []}
              Avatar={Avatar}
              busy={busy}
              save={save}
              manage={
                data.admin
                  ? () => {
                      open(null);
                      change(adminTab);
                    }
                  : null
              }
            />
          )}
          {modal === "info" && (
            <>
              <p>
                Singles, doubles defence and doubles attack each start at 1,000.
                In doubles the average of the two active roles determines each
                team’s chance of winning.
              </p>
              <p>
                Spread measures the gap between Attack and Defence Elo as a
                percentage of their average. The shield marks higher Defence
                and the swords mark higher Attack. A dash means one role is unplayed.
              </p>
              <p>
                Each player gains or loses 32 × the winners’ predicted loss
                probability, rounded to one decimal place with a minimum of one
                point. The margin doesn’t affect Elo.
              </p>
              <p>
                Changes show today’s net Elo in this role since midnight UK
                time. No change is shown if you haven’t played this role today.
                Form runs from oldest to newest. Select any player to explore
                their history.
              </p>
            </>
          )}
          {profile && <Profile p={profile} matches={matches} />}
          {detail && (
            <>
              <GameDetails game={detail} />
              <GameNote key={detail.id} game={detail} editable={member && !demo && (data.admin || detail.mine)} save={save} busy={busy} />
              {member && !demo && (data.admin || detail.mine) && (
                <button
                  className="red match-delete"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm("Delete this game and recalculate all ratings?")
                    )
                      save({ id: detail.id, remove: true });
                  }}
                >
                  <Trash2 /> Delete game
                </button>
              )}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
