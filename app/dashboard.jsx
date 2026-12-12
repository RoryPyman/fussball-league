"use client";
import { useState, useEffect, useMemo, useRef } from "react";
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
  ChevronRight,
  LogOut,
} from "lucide-react";
import { roles, league, examples, key, valid } from "../lib/league.mjs";

const tabs = ["Rankings", "Games", "Players", "Stats", "Admin"];
const icons = [Medal, History, Users, ChartNoAxesCombined, ShieldCheck];
const pct = (p) => (p.n ? Math.round((100 * p.w) / p.n) + "%" : "–");
const date = (t) =>
  new Date(t).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const localTime = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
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
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="row">
          <h2>{title}</h2>
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
function Log({ people, save, busy }) {
  const [dbl, set] = useState(true),
    [message, warn] = useState(""),
    [id] = useState(() => crypto.randomUUID());
  function submit(e) {
    e.preventDefault();
    const data = new FormData(e.target);
    const g = {
      id,
      players: data.getAll("player").map((s) => s.trim()),
      a: +data.get("a"),
      b: +data.get("b"),
      played: new Date(data.get("played")).getTime(),
    };
    if (!valid(g, Date.now()))
      return warn(
        "Enter distinct player names, a past or current time and a winning score. Draws aren’t supported.",
      );
    warn("");
    save(g);
  }
  return (
    <form onSubmit={submit}>
      <div className="switch">
        {["Doubles", "Singles"].map((s, i) => (
          <button
            type="button"
            key={s}
            className={dbl === !i ? "on" : ""}
            onClick={() => set(!i)}
          >
            {s}
          </button>
        ))}
      </div>
      <datalist id="names">
        {people.map((p) => (
          <option key={p.name}>{p.name}</option>
        ))}
      </datalist>
      <p>Choose a player or enter a new name.</p>
      <div className="teams" key={String(dbl)}>
        {["a", "b"].map((t, i) => (
          <div key={t}>
            <strong>
              {dbl ? "Team" : "Player"} {t.toUpperCase()}
            </strong>
            {(dbl ? roles.slice(1) : ["Name"]).map((r) => (
              <label key={r}>
                {r}
                <input
                  name="player"
                  required
                  list="names"
                  placeholder="Player name"
                  autoComplete="off"
                  maxLength="32"
                />
              </label>
            ))}
            <label>
              Goals
              <input
                type="number"
                min="0"
                max="99"
                name={t}
                required
                placeholder="0"
                inputMode="numeric"
              />
            </label>
          </div>
        ))}
      </div>
      <label>
        Played at
        <input
          type="datetime-local"
          required
          name="played"
          max={localTime()}
          defaultValue={localTime()}
        />
      </label>
      {message && <p role="alert">{message}</p>}
      <button className="primary wide" disabled={busy}>
        {busy ? "Saving…" : "Save game"}
      </button>
    </form>
  );
}
function Profile({ p, matches }) {
  return (
    <>
      <p>
        {p.w} wins · {p.n - p.w} losses · {pct(p)} win rate · {p.clean} clean
        sheets
      </p>
      {[1, 2, 0].map((i) => {
        const r = p.ratings[i];
        const low = Math.min(...r.history) - 5,
          high = Math.max(...r.history) + 5;
        return (
          <div className="profile" key={i}>
            <div className="row">
              <b>{roles[i]}</b>
              <strong>{r.n ? r.elo + " Elo" : "Unranked"}</strong>
            </div>
            {r.n > 0 && (
              <>
                <svg
                  width="100%"
                  height="54"
                  viewBox="0 0 300 54"
                  preserveAspectRatio="none"
                  aria-label="Elo history"
                >
                  <polyline
                    fill="none"
                    stroke={i === 2 ? "#d44124" : "#00816a"}
                    strokeWidth="2"
                    points={r.history
                      .map((y, j) =>
                        [
                          (j * 300) / r.n,
                          52 - (50 * (y - low)) / (high - low),
                        ].join(","),
                      )
                      .join(" ")}
                  />
                </svg>
                <small>
                  {r.n} played · {pct(r)} wins · Peak {r.peak} · Best streak{" "}
                  {r.best}
                </small>
              </>
            )}
          </div>
        );
      })}
      <p>
        Team goals for {p.gf} · Against {p.ga} · Difference {p.gf - p.ga}
      </p>
    </>
  );
}
export default function Dashboard() {
  const [data, set] = useState(null),
    [tab, go] = useState(0),
    [role, choose] = useState(1),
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
      const res = await fetch("/api/games", { cache: "no-store" });
      if (!res.ok) throw Error();
      const body = await res.json();
      if (n === seq.current) {
        set(body);
        if (body.status !== "approved") {
          open(null);
          go(0);
        }
        err("");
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
      const r = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw Error();
      open(null);
      if (body.players) {
        go(0);
        choose(body.players.length === 2 ? 0 : 1);
        show(false);
      }
      await refresh();
    } catch {
      err("Couldn’t save this change. Check your access and try again.");
    } finally {
      spin(false);
    }
  }
  const demo = sample && data?.games?.length === 0;
  const [now] = useState(() => Date.now());
  const { people, matches, pairs } = useMemo(
    () => league(demo ? examples(now) : data?.games || []),
    [demo, data, now],
  );

  const selected = matches.filter((g) => g.players.length === (role ? 4 : 2));
  const teams = [...pairs].sort((a, b) => b.w - a.w || a.n - b.n);
  const activePlayers = people.filter((p) =>
    role ? p.ratings[1].n + p.ratings[2].n : p.ratings[0].n,
  );
  function board(index) {
    const Icon = [User, Shield, Swords][index];
    const ranked = people
      .map((p) => p.ratings[index])
      .filter((r) => r.n)
      .sort((a, b) => b.elo - a.elo || b.w - a.w);
    return (
      <article
        key={index}
        className={"board role" + index + (role === index ? " selected" : "")}
      >
        <div className="banner">
          <Icon />
          <h2>{roles[index]}</h2>
          <span>
            {ranked.length} {ranked.length === 1 ? "player" : "players"}
          </span>
          <img src={index === 2 ? "/striker.svg" : "/keeper.svg"} alt="" />
        </div>
        <table aria-label={roles[index] + " Elo rankings"}>
          <thead>
            <tr>
              {["#", "Player", "Elo", "P", "Win %", "Last 5"].map((h) => (
                <th title={h === "P" ? "Games played" : undefined} key={h}>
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
                    {i === 0 ? <Trophy aria-label="First place" /> : i + 1}
                  </em>
                </td>
                <td>
                  <button>
                    <Avatar name={r.name} />
                    <span>{r.name}</span>
                  </button>
                </td>
                <td>
                  <strong>{r.elo}</strong>
                  <small className={r.delta > 0 ? "green" : "red"}>
                    {r.delta > 0 ? "+" : ""}
                    {r.delta}
                  </small>
                </td>
                <td>{r.n}</td>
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
        </table>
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
  if (data?.status !== "approved") {
    const s = data?.status;
    return (
      <main className="entry">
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
                    : "Join the league"}
            </h1>
            <p>
              {!s
                ? ""
                : s === "pending"
                  ? "Your request is waiting for admin approval. Come back here to check your access."
                  : s === "declined"
                    ? "Contact the league admin to review your access."
                    : "Pair up, log your games and chase the top spot in attack or defence."}
            </p>
            {s === "guest" && (
              <a
                className="primary"
                target="_top"
                href="/signin-with-chatgpt?return_to=%2F"
              >
                Sign in with ChatGPT
              </a>
            )}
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
                <a href="/signout-with-chatgpt?return_to=%2F" target="_top">
                  Sign out
                </a>
              </p>
            )}
            {alert}
            <small>
              <LockKeyhole /> Only approved members can see league data.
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
    [
      Trophy,
      "Highest ever Elo",
      best(
        people.flatMap((p) => p.ratings),
        (p) => p.peak,
      ),
      (p) => p.peak,
    ],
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
            {tabs.slice(0, data.admin ? 5 : 4).map((t, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={t}
                  className={tab === i ? "active" : ""}
                  onClick={() => change(i)}
                >
                  <Icon />
                  {t}
                  {i === 4 &&
                    data.members.some((m) => m.status === "pending") &&
                    " •"}
                </button>
              );
            })}
          </nav>
          {action}
          <a
            className="logout"
            title={"Sign out " + data.email}
            href="/signout-with-chatgpt?return_to=%2F"
            target="_top"
          >
            <LogOut />
          </a>
        </div>
      </header>
      <main className="wrap">
        {!modal && alert}

        <div className="toolbar">
          <div className="title">
            <h1>{tab === 0 ? "Leaderboards" : tabs[tab]}</h1>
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
          {!data.games.length && tab !== 4 && (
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
              <button className={role ? "on" : ""} onClick={() => choose(1)}>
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
                {[1, 2].map((i) => (
                  <button
                    key={i}
                    aria-pressed={role === i}
                    className={role === i ? "current" : ""}
                    onClick={() => choose(i)}
                  >
                    {roles[i]}
                    <img
                      src={i === 1 ? "/keeper.svg" : "/striker.svg"}
                      alt=""
                    />
                  </button>
                ))}
              </div>
            )}
            <div className={role ? "boards" : "solo"}>
              {(role ? [1, 2] : [0]).map(board)}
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
              {!!role && (
                <article>
                  <div className="heading">
                    <Handshake />
                    <h2>Top partnerships</h2>
                    <button onClick={() => change(3)}>View stats</button>
                  </div>
                  <div className="duos labels">
                    <span>Defence</span>
                    <span>Attack</span>
                    <span>Wins</span>
                    <span>Win %</span>
                  </div>
                  {teams.slice(0, 5).map((p, i) => (
                    <div className="duos" key={i}>
                      <span>{p.names[0]}</span>
                      <span>{p.names[1]}</span>
                      <b>{p.w}</b>
                      <span>{pct(p)}</span>
                    </div>
                  ))}
                  {!teams.length && (
                    <p className="blank">
                      Your first doubles result will appear here.
                    </p>
                  )}
                </article>
              )}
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
              <select value={mode} onChange={(e) => filter(e.target.value)}>
                {["All games", "Singles", "Doubles"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            {results(games)}
          </article>
        )}
        {tab === 2 && (
          <div className="cards">
            {people.map((p) => (
              <article key={p.name}>
                <button className="player" onClick={() => open(p)}>
                  <Avatar name={p.name} />
                  <div>
                    {p.name}
                    <small>
                      {p.n} games · {pct(p)} wins
                    </small>
                  </div>
                  <ChevronRight />
                </button>
              </article>
            ))}
            {!people.length && <p>Add players by logging a game.</p>}
          </div>
        )}
        {tab === 3 && (
          <>
            <div className="cards">
              {stats.map(([Icon, title, p, get]) => (
                <article key={title}>
                  <section>
                    <small>
                      <Icon />
                      {title}
                    </small>
                    <h2>{p ? get(p) : "–"}</h2>
                    {p?.name || "No results yet"}
                  </section>
                </article>
              ))}
            </div>
            {upset && (
              <article className="extra">
                <div className="heading">
                  <Activity />
                  <h2>Biggest surprise</h2>
                </div>
                <p>
                  The winners had a {Math.round(upset.upset * 100)}% pre-game
                  chance.
                </p>
                {results([upset])}
              </article>
            )}
            <article className="extra">
              <section>
                <h2>Doubles partnerships</h2>
                <p>Defender first, attacker second. Ranked by wins.</p>
                {pairs
                  .sort((a, b) => b.w - a.w)
                  .map((p) => (
                    <div className="row line" key={p.name}>
                      <b>{p.name}</b>
                      <small>
                        {p.w} / {p.n} wins · {pct(p)}
                      </small>
                    </div>
                  ))}
              </section>
            </article>
          </>
        )}
        {tab === 4 && data.admin && (
          <article>
            <section>
              <h2>League access</h2>
              <p>
                Signed in as {data.email}. Share the site link for colleagues to
                request access. Only approved members can view results and log
                games.
              </p>
              <button
                className="primary"
                onClick={async (e) => {
                  const el = e.currentTarget;
                  try {
                    await navigator.clipboard.writeText(location.origin);
                    el.textContent = "Link copied";
                  } catch {
                    window.prompt("Copy this link", location.origin);
                  }
                }}
              >
                Copy join link
              </button>
              {["pending", "approved", "declined"].map((s) => (
                <div key={s}>
                  <h3>
                    {
                      {
                        pending: "Join requests",
                        approved: "Members",
                        declined: "Declined or removed",
                      }[s]
                    }
                  </h3>
                  {!data.members.some((m) => m.status === s) && <p>None</p>}
                  {data.members
                    .filter((m) => m.status === s)
                    .map((m) => (
                      <div className="row line" key={m.email}>
                        {m.email}
                        <div className="row">
                          {["approved", "declined"]
                            .filter((v) => v !== s)
                            .map((v) => (
                              <button
                                className={v === "approved" ? "green" : "red"}
                                disabled={busy}
                                key={v}
                                onClick={() => {
                                  if (
                                    confirm(
                                      (v === "approved" ? "Grant" : "Deny") +
                                        " league access for " +
                                        m.email +
                                        "?",
                                    )
                                  )
                                    save({
                                      action: "membership",
                                      email: m.email,
                                      status: v,
                                    });
                                }}
                              >
                                {v === "approved"
                                  ? "Approve"
                                  : s === "pending"
                                    ? "Decline"
                                    : "Remove"}
                              </button>
                            ))}
                        </div>
                      </div>
                    ))}
                </div>
              ))}
            </section>
          </article>
        )}
      </main>
      {modal && (
        <Modal
          title={
            modal === "log"
              ? "Log game"
              : modal === "info"
                ? "How Elo works"
                : profile?.name || "Game details"
          }
          close={() => open(null)}
        >
          {alert}
          {modal === "log" && (
            <Log people={demo ? [] : people} busy={busy} save={save} />
          )}
          {modal === "info" && (
            <>
              <p>
                Singles, doubles defence and doubles attack each start at 1,000.
                In doubles the average of the two active roles determines each
                team’s chance of winning.
              </p>
              <p>
                Each player gains or loses 32 × the winners’ predicted loss
                probability, rounded to at least one point. The margin doesn’t
                affect Elo.
              </p>
              <p>
                Changes show the last game in this role. Form runs from oldest
                to newest. Select any player to explore their history.
              </p>
            </>
          )}
          {profile && <Profile p={profile} />}
          {detail && (
            <>
              <p>
                {date(detail.played)} ·{" "}
                {detail.players.length === 4 ? "Doubles" : "Singles"}
              </p>
              {detail.players.map((n, i) => {
                const a = i < detail.players.length / 2;
                return (
                  <div key={n} className="row line">
                    <div>
                      {n}
                      <small>
                        {detail.players.length === 2
                          ? "Singles"
                          : roles[1 + (i % 2)]}{" "}
                        · Team {a ? "A" : "B"} · {a ? detail.a : detail.b} goals
                      </small>
                    </div>
                    <b>
                      {(a === detail.a > detail.b ? "+" : "−") + detail.delta}{" "}
                      Elo
                    </b>
                  </div>
                );
              })}
              {!demo && (data.admin || detail.mine) && (
                <button
                  className="red wide"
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
