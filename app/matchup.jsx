"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, Scale, Shield, Swords, UserRound, Users } from "lucide-react";
import { balanceMatchup, predictMatchup } from "../lib/matchup.mjs";
import { formatElo, formatWinChance, key, pairKey, roles, STARTING_ELO } from "../lib/league.mjs";
import { difference, smallSample } from "../lib/chemistry.mjs";
import { Dropdown } from "./dropdown";

function TeamChemistry({ names, pairs }) {
  if (names.some((n) => !n)) return null;
  const id = pairKey(names);
  const pair = pairs.find((p) => p.id === id);
  return (
    <p className="team-chemistry" aria-live="polite">
      {pair ? (
        <>
          <b>Pair chemistry {difference(pair.chemistry)}</b>
          <span>{pair.w}W · {pair.n - pair.w}L · {pair.expected.toFixed(1)} expected wins
            {pair.n < smallSample && " · Small sample"}</span>
        </>
      ) : "No games together in these positions."}
    </p>
  );
}

export default function MatchupLab({ names, people, pairs }) {
  const [format, setFormat] = useState(names.length >= 4 ? "Doubles" : "Singles");
  const [selected, setSelected] = useState([]);
  const [notice, setNotice] = useState("");
  const size = format === "Doubles" ? 2 : 1;
  const ratingsByName = useMemo(() => new Map(people.map((player) => [key(player.name), player.ratings])), [people]);
  const players = [...names].sort((a, b) => a.localeCompare(b));
  const available = new Set(players);
  const lineup = Array.from({ length: size * 2 }, (_, i) => available.has(selected[i]) ? selected[i] : null);
  const prediction = predictMatchup(lineup, ratingsByName);
  const selectedCount = lineup.filter(Boolean).length;
  const sideLabels = size === 1 ? ["Player A", "Player B"] : ["Team A", "Team B"];

  function change(next) {
    setSelected(next);
    setNotice("");
  }

  function swap(side) {
    const first = side * size;
    const next = [...lineup];
    [next[first], next[first + 1]] = [next[first + 1], next[first]];
    change(next);
  }

  function balance() {
    const best = balanceMatchup(lineup, ratingsByName);
    setSelected(best);
    setNotice(best === lineup ? "This is already the closest matchup." : "Lineup updated to the closest matchup.");
  }

  return (
    <article className="matchup-lab">
      <div className="matchup-header">
        <span className="matchup-emblem"><Scale aria-hidden="true" /></span>
        <div>
          <h2>Build a lineup</h2>
          <p>Compare players using their current Elo.</p>
        </div>
        <div className="switch" role="group" aria-label="Match format">
          {[["Singles", UserRound], ["Doubles", Users]].map(([label, Icon]) => (
            <button
              key={label}
              type="button"
              className={format === label ? "on" : ""}
              aria-pressed={format === label}
              onClick={() => {
                if (format === label) return;
                setFormat(label);
                change([]);
              }}
            >
              <Icon aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
      </div>
      {players.length < size * 2 ? (
        <p className="matchup-empty">{format} needs {size * 2} players with display names. {players.length} {players.length === 1 ? "is" : "are"} available.</p>
      ) : (
        <div className="matchup-body">
          <div className="matchup-teams">
            {sideLabels.map((side, i) => (
              <div key={side} className={`matchup-team matchup-team-${i}`}>
                <h3>{side}</h3>
                {Array.from({ length: size }, (_, j) => {
                  const slot = i * size + j;
                  const position = size === 1 ? 0 : j + 1;
                  const name = lineup[slot];
                  const rating = name ? ratingsByName.get(key(name))?.[position] : null;
                  const Icon = [UserRound, Shield, Swords][position];
                  const choices = players.filter((player) => player === name || !lineup.includes(player));
                  return (
                    <div key={position} className="matchup-slot">
                      <div className="matchup-slot-label">
                        <span>{size === 1 ? "Player" : roles[position]}</span>
                        {name && <small>{formatElo(rating?.elo ?? STARTING_ELO)} Elo{!rating?.n && " · starting"}</small>}
                      </div>
                      <Dropdown
                        label={size === 1 ? side : `${side} ${roles[position]}`}
                        placeholder="Choose a player"
                        value={name}
                        onChange={(value) => change(lineup.map((player, index) => index === slot ? value : player))}
                        options={choices.map((player) => ({ value: player, label: player }))}
                        icon={Icon}
                      />
                    </div>
                  );
                })}
                {size === 2 && (
                  <TeamChemistry names={lineup.slice(i * size, i * size + size)} pairs={pairs} />
                )}
                {size === 2 && (
                  <button type="button" className="matchup-swap" aria-label={`Swap ${side} positions`} disabled={!lineup[i * size] || !lineup[i * size + 1]} onClick={() => swap(i)}>
                    <ArrowUpDown aria-hidden="true" /> Swap positions
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="matchup-actions">
            <button type="button" disabled={selectedCount === 0} onClick={() => change([])}>Clear lineup</button>
            {size === 2 && (
              <button type="button" className="primary" disabled={!prediction} onClick={balance}>
                <Scale aria-hidden="true" /> Balance teams
              </button>
            )}
          </div>
          {notice && <p className="matchup-notice" role="status">{notice}</p>}
          <div className="matchup-result" aria-live="polite">
            <h3>Win probability</h3>
            {prediction ? (
              <>
                <div className="matchup-rates">
                  {[prediction.winChanceA, 1 - prediction.winChanceA].map((chance, i) => (
                    <div key={sideLabels[i]}>
                      <span>{sideLabels[i]}</span>
                      <strong>{formatWinChance(chance)}</strong>
                      <small>{formatElo(prediction.teams[i])} Elo</small>
                    </div>
                  ))}
                </div>
                <div className="ratio" aria-hidden="true"><i style={{ width: `${prediction.winChanceA * 100}%` }} /></div>
                <p>{size === 2 ? "Uses each team’s average attack and defence Elo." : "Uses each player’s current singles Elo."}</p>
              </>
            ) : (
              <p>Choose {size * 2 - selectedCount} more {size * 2 - selectedCount === 1 ? "player" : "players"} to see the odds.</p>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
