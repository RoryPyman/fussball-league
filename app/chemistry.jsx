"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp, ChevronLeft, ChevronRight, Users, ArrowDownWideNarrow, ArrowUpNarrowWide, ChevronDown, ChevronUp, CircleHelp, Grid3X3, Handshake,
  ListOrdered, Shield, Swords, X,
} from "lucide-react";
import { formatWinChance, pairKey } from "../lib/league.mjs";
import { columnPage, difference, expectedRange, smallSample, tone } from "../lib/chemistry.mjs";
import { partnerships, sortPartnerships } from "../lib/trends.mjs";
import { Dropdown, DropdownSearch } from "./dropdown";

const minimums = [1, 3, 5, 10, 20].map((value) => ({
  value, label: value === 1 ? "All games" : value + "+ games",
}));
const columns = [
  ["games", "Games"], ["wins", "Wins"], ["rate", "Win %"],
  ["expected", "Expected"], ["chemistry", "Chemistry"], ["perTen", "Per 10"],
];
const namesFor = (pairs, i) =>
  [...new Set(pairs.map((p) => p.names[i]))].sort((a, b) => a.localeCompare(b, "en-GB"));
const description = (p) =>
  p.names[0] + " defending, " + p.names[1] + " attacking, " +
  p.w + (p.w === 1 ? " win in " : " wins in ") + p.n + (p.n === 1 ? " game" : " games") +
  ", chemistry " + difference(p.chemistry);

function PairNames({ pair }) {
  return (
    <span className="chem-names">
      <span><Shield aria-label="Defence" />{pair.names[0]}</span>
      <span><Swords aria-label="Attack" />{pair.names[1]}</span>
    </span>
  );
}

function Rankings({ rows, selected, choose, scale, sort, setSort }) {
  const [limit, setLimit] = useState(25);
  return (
    <div className="chem-scroll" data-order={sort.column}>
      <div className="chem-line chem-labels">
        <span aria-live="polite">{rows.length} {rows.length === 1 ? "pair" : "pairs"}</span>
        {columns.map(([column, label]) => {
          const active = column === sort.column;
          const Icon = !active ? ArrowDownUp : sort.ascending ? ChevronUp : ChevronDown;
          return (
            <button key={column} aria-pressed={active} data-stat={column}
              aria-label={"Sort by " + label + (active ? sort.ascending ? ", ascending" : ", descending" : "")}
              onClick={() => {
                setSort({ column, ascending: active && !sort.ascending });
              }}>
              {column === "expected" ? <><span className="chem-full">Expected</span><span className="chem-short">Exp.</span></> : label} <Icon />
            </button>
          );
        })}
      </div>
      {rows.slice(0, limit).map((p) => (
        <button key={p.id} className="chem-line chem-row" aria-pressed={p === selected}
          onClick={() => choose(p)} aria-label={description(p)}>
          <PairNames pair={p} />
          <span data-stat="games">{p.n}</span>
          <span data-stat="wins">{p.w}<span className="compact-games">/{p.n}</span></span>
          <span data-stat="rate">{Math.round(p.w * 100 / p.n)}%</span>
          <span data-stat="expected">{p.expected.toFixed(1)}</span>
          <span data-stat="chemistry" className={"chem-score " + tone(p.chemistry)}>
            <span className="chem-meter" aria-hidden="true">
              <i style={{ width: Math.abs(p.chemistry) / scale * 50 + "%" }} />
            </span>
            <b>{difference(p.chemistry)}</b>
          </span>
          <span data-stat="perTen">{difference(10 * p.chemistry / p.n)}</span>
        </button>
      ))}
      {rows.length > limit && (
        <button className="more" onClick={() => setLimit(limit + 25)}>
          Show {Math.min(25, rows.length - limit)} more pairs
        </button>
      )}
    </div>
  );
}

function HeatCell({ pair, selected, choose, scale, children }) {
  return (
    <button onClick={() => choose(pair)} className={"heat-cell " + tone(pair.chemistry)}
      title={description(pair)} aria-label={description(pair)} aria-pressed={pair === selected}
      style={{ "--heat": 10 + 90 * Math.abs(pair.chemistry) / scale + "%" }}>
      {children}
      <b>{difference(pair.chemistry)}</b>
    </button>
  );
}

function Heatmap({ rows, selected, choose, scale, focus, position, setFocus }) {
  const defence = namesFor(rows, 0);
  const attack = namesFor(rows, 1);
  const byId = new Map(rows.map((p) => [p.id, p]));
  const container = useRef(null);
  const [width, setWidth] = useState(320);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const { index, pages, start, end } = columnPage(attack.length, width, page);
  const first = attack.map((name) => name.split(" ")[0]);
  const partners = focus && rows.filter((p) => p.names[position] === focus);
  const cells = { selected, choose, scale };
  return (
    <div ref={container}>
      <div className="chem-key">
        {focus && <b>{position ? "Defending" : "Attacking"} partners</b>}
        <span><i />Below</span><span><i />As expected</span><span><i />Above</span>
      </div>
      {focus ? (
        partners.length ? (
          <div className="partner-tiles">
            {partners.map((p) => (
              <HeatCell key={p.id} pair={p} {...cells}>
                <span>{p.names[1 - position]}</span>
                <small>{p.w}W · {p.n - p.w}L</small>
              </HeatCell>
            ))}
          </div>
        ) : <p className="blank">No partners for this position and game minimum. Try switching roles or lowering the minimum.</p>
      ) : (
        <>
          {pages > 1 && (
            <div className="chem-pages">
              <span aria-live="polite">Attack {start + 1}–{end} of {attack.length}</span>
              <button aria-label="Previous attackers" disabled={!index} onClick={() => setPage(index - 1)}><ChevronLeft /></button>
              <button aria-label="Next attackers" disabled={index + 1 === pages} onClick={() => setPage(index + 1)}><ChevronRight /></button>
            </div>
          )}
          <div className="chem-scroll chem-matrix" tabIndex={0} role="region" aria-label="League heatmap">
            <table aria-label="Defenders in rows and attackers in columns">
              <thead><tr>
                <th><span><Swords /> Attack</span><span><Shield /> Defence</span></th>
                {attack.slice(start, end).map((name, i) => {
                  const short = first[start + i];
                  return (
                    <th key={name} scope="col">
                      <button title={name} aria-label={"Focus on attacker " + name} onClick={() => setFocus(name, 1)}>
                        {first.indexOf(short) === first.lastIndexOf(short) ? short : name}
                      </button>
                    </th>
                  );
                })}
              </tr></thead>
              <tbody>
                {defence.map((d) => (
                  <tr key={d}>
                    <th scope="row">
                      <button aria-label={"Focus on defender " + d} onClick={() => setFocus(d, 0)}>{d}</button>
                    </th>
                    {attack.slice(start, end).map((a) => {
                      const p = byId.get(pairKey([d, a]));
                      return <td key={a}>{p ? <HeatCell pair={p} {...cells} /> : d !== a ? "–" : null}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function History({ pair }) {
  const id = useId();
  const values = [0, ...pair.results.map((r) => r.total)];
  const high = values.reduce((a, b) => Math.max(a, b), 0.1);
  const low = values.reduce((a, b) => Math.min(a, b), -0.1);
  const y = (v) => 7 + 76 * (high - v) / (high - low);
  const points = values.map((v, i) => (i * 300 / pair.n) + "," + y(v)).join(" ");
  const zero = y(0);
  return (
    <div className="chem-graph">
      <div><b>Wins vs expected</b><span>After {pair.n} games</span></div>
      <svg viewBox="0 0 300 90" preserveAspectRatio="none" role="img"
        aria-label={"Cumulative chemistry, from 0 to " + difference(pair.chemistry)}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset={zero / 90} stopColor="var(--jade)" />
            <stop offset={zero / 90} stopColor="var(--red)" />
          </linearGradient>
        </defs>
        <polygon points={points + " 300," + zero} fill={"url(#" + id + ")"} opacity=".12" />
        <path d={"M0 " + zero + "h300"} stroke="#91a59a" strokeDasharray="4 3" />
        <polyline points={points} stroke={"url(#" + id + ")"} fill="none" strokeLinejoin="round" strokeWidth="2.5" />
        <circle cx="300" cy={y(pair.chemistry)} r="3.5" fill="currentColor" />
      </svg>
    </div>
  );
}

function Breakdown({ pair, reverse, games, open, swap, close }) {
  const [low, high] = useMemo(() => expectedRange(pair.results), [pair]);
  return (
    <>
      <div className="chem-hero">
        {close && <button aria-label="Close partnership details" className="chem-close" onClick={close}><X /></button>}
        <PairNames pair={pair} />
        <div><strong>{difference(pair.chemistry)}</strong><span>chemistry</span></div>
      </div>
      <div className="chem-facts">
        <div><span>Record</span><b>{pair.w}W · {pair.n - pair.w}L</b></div>
        <div><span>Expected wins</span><b>{pair.expected.toFixed(1)}</b></div>
        <div><span>Per 10 games</span><b>{difference(10 * pair.chemistry / pair.n)}</b></div>
      </div>
      <p className="chem-context">
        {pair.n < smallSample && <strong>Small sample. </strong>}
        {pair.n === 1 ? "Only one game together." :
          <>Typical range for these games · {low === high ? low : low + "–" + high} {high === 1 && low === 1 ? "win" : "wins"}</>}
      </p>
      {pair.n > 1 && <History pair={pair} />}
      <div className="chem-reverse">
        <b>Swapped positions</b>
        {reverse ? (
          <button onClick={() => swap(reverse)} title="View the reversed partnership">
            {reverse.w}W · {reverse.n - reverse.w}L
            <span className={tone(reverse.chemistry)}>{difference(reverse.chemistry)}</span>
          </button>
        ) : <span>No games yet</span>}
      </div>
      <div className="chem-games" key={pair.id}>
        <div><b>Game history</b><span>Win chance</span><span>Change</span></div>
        {pair.results.slice().reverse().map(({ gameId, side, chance }) => {
          const game = games.get(gameId);
          const [x, y] = side ? [game.b, game.a] : [game.a, game.b];
          const change = Number(x > y) - chance;
          const opposition = game.players.slice(side ? 0 : 2, side ? 2 : 4).join(" & ");
          return (
            <button key={gameId} onClick={() => open(game)}>
              <span>
                <b className={x > y ? "above" : "chem-negative"}>{x}–{y}</b>
                <span>{opposition}</span>
              </span>
              <span>{formatWinChance(chance)}</span>
              <b className={tone(change)}>{difference(change)}</b>
            </button>
          );
        })}
      </div>
    </>
  );
}

function PairDialog({ children, close }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label="Partnership details" className="chem-sheet"
      onCancel={close} onClick={(e) => { if (e.target === ref.current) close(); }}>
      <div>{children}</div>
    </dialog>
  );
}

export default function Chemistry({ pairs, matches, open }) {
  const [filters, setFilters] = useState(["", ""]);
  const [minimum, setMinimum] = useState(1);
  const [matrix, setMatrix] = useState(false);
  const [player, setPlayer] = useState(null);
  const [position, setPosition] = useState(0);
  const [sort, setSort] = useState({ column: "chemistry", ascending: false });
  const [selectedId, select] = useState(null);
  const [sheet, setSheet] = useState(false);
  const games = useMemo(() => new Map(matches.map((g) => [g.id, g])), [matches]);
  const eligible = pairs.filter((p) => p.n >= minimum);
  const players = useMemo(() => [...new Set(pairs.flatMap((p) => p.names))].sort((a, b) => a.localeCompare(b)), [pairs]);
  const focus = players.includes(player) ? player : "";
  const heatRows = matrix ? sortPartnerships(eligible, "chemistry") : [];
  const rows = matrix
    ? heatRows.filter((p) => !focus || p.names[position] === focus)
    : sortPartnerships(partnerships(eligible, ...filters), sort.column, sort.ascending);
  const selected = rows.find((p) => p.id === selectedId) || rows[0];
  const reverseId = selected && pairKey([selected.names[1], selected.names[0]]);
  const reverse = selected && pairs.find((p) => p.id === reverseId);
  const scale = eligible.reduce((v, p) => Math.max(v, Math.abs(p.chemistry)), 0.5);
  const minimumPicker = (
    <Dropdown label="Minimum games together" value={minimum} options={minimums}
      onChange={(n) => { setMinimum(n); select(null); }} />
  );

  function filterName(i, name) {
    setFilters(i === 0 ? [name, filters[1]] : [filters[0], name]);
    setPlayer(null);
    select(null);
  }
  function setFocus(name, role) {
    setPlayer(name);
    setPosition(role);
    select(null);
  }
  function showMap() {
    if (matrix) return;
    const role = !filters[0] && filters[1] ? 1 : 0;
    const compact = window.matchMedia("(max-width: 700px)").matches;
    const name = selected?.names[role];
    if (player === null) {
      setPlayer((filters.some(Boolean) || compact) && name ? name : "");
      setPosition(role);
    }
    setMatrix(true);
  }

  function choose(p) {
    select(p.id);
    if (window.matchMedia("(max-width: 960px)").matches) setSheet(true);
  }
  function swap(pair) {
    if (matrix && focus) setPosition(1 - position);
    if (!matrix && filters.some(Boolean)) setFilters(pair.names);
    if (pair.n < minimum) setMinimum(1);
    select(pair.id);
  }
  function reset() {
    setFilters(["", ""]);
    setMinimum(1);
    setPlayer("");
    select(null);
  }
  const details = { pair: selected, reverse, games, open, swap };
  const closeSheet = () => setSheet(false);

  return (
    <div className="chemistry">
      <article className="chem-board">
        <div className="chem-heading">
          <div>
            <h2><Handshake /> Partnership chemistry</h2>
            <p>Wins above or below Elo expectations.</p>
          </div>
          <div className="selector" role="group" aria-label="Chemistry view">
            <button aria-pressed={!matrix} onClick={() => setMatrix(false)}><ListOrdered /> Rankings</button>
            <button aria-pressed={matrix} onClick={showMap}><Grid3X3 /> Heatmap</button>
          </div>
        </div>
        {!pairs.length ? <p className="blank">Log a doubles game to see partnership chemistry.</p> : (
          <>
            {matrix ? (
              <div className="map-tools">
                <Dropdown label="Heatmap player" icon={Users} value={focus}
                  options={[{ value: "", label: "All players" }, ...players.map((name) => ({ value: name, label: name }))]}
                  onChange={(name) => setFocus(name, position)} />
                {focus && <div className="selector" role="group" aria-label="Selected player’s position">
                  {["Defence", "Attack"].map((name, i) => (
                    <button key={name} aria-pressed={position === i}
                      onClick={() => setFocus(focus, i)}>
                      {i ? <Swords /> : <Shield />}{name}
                    </button>
                  ))}
                </div>}
                {minimumPicker}
                {focus && <button className="league-grid" onClick={() => setFocus("", 0)}><Grid3X3 /> Full grid</button>}
              </div>
            ) : (
              <div className="rank-tools">
                {["Defender", "Attacker"].map((role, i) => (
                  <div key={role} className="chem-search">
                    <DropdownSearch icon={i ? Swords : Shield} label={role} placeholder={role}
                      value={filters[i]} onChange={(name) => filterName(i, name)}
                      options={namesFor(partnerships(eligible, i ? filters[0] : "", i ? "" : filters[1]), i)} />
                    {filters[i] && <button aria-label={"Clear " + role.toLowerCase()} onClick={() => filterName(i, "")}><X /></button>}
                  </div>
                ))}
                {minimumPicker}
                <div className="chem-order">
                  <Dropdown label="Sort partnerships by" value={sort.column}
                    options={columns.map(([value, label]) => ({ value, label }))}
                    onChange={(column) => { setSort({ column, ascending: false }); select(null); }} />
                  <button aria-label={sort.ascending ? "Sort descending" : "Sort ascending"}
                    onClick={() => { setSort({ ...sort, ascending: !sort.ascending }); select(null); }}>
                    {sort.ascending ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />}
                  </button>
                </div>
              </div>
            )}
            {!(matrix ? eligible : rows).length ? (
              <div className="blank">No pairs match these filters.<button className="more" onClick={reset}>Clear filters</button></div>
            ) : matrix ? (
              <Heatmap rows={heatRows} {...{ selected, choose, scale, focus, position, setFocus }} />
            ) : (
              <Rankings key={JSON.stringify([filters, minimum, sort])} {...{ rows, selected, choose, scale, sort }}
                setSort={(order) => { setSort(order); select(null); }} />
            )}
          </>
        )}
        <details className="chem-help">
          <summary><CircleHelp /> How chemistry works <ChevronDown /></summary>
          <p>For each game we subtract the pair’s chance of winning from the result (1 for a win, 0 for a loss).
            A win at 30% adds 0.7. A loss at 30% subtracts 0.3. We add these differences before rounding.</p>
          <p>Per 10 scales that total to ten games. It can swing sharply over fewer than five games.
            Swapping positions starts a separate record. Chemistry never changes Elo.</p>
          <p>The typical range runs from the 5th to the 95th percentile of wins if the games were independent
            at their recorded odds. It shows how much results can vary by chance. For over 500 games we use a normal approximation.</p>
        </details>
      </article>
      {selected && <article className="chem-detail" aria-label="Selected partnership"><Breakdown {...details} /></article>}
      {selected && sheet && (
        <PairDialog close={closeSheet}><Breakdown {...details} close={closeSheet} /></PairDialog>
      )}
    </div>
  );
}
