"use client";

import { useState } from "react";
import { StickyNote } from "lucide-react";
import { MAX_GAME_NOTE_LENGTH } from "../lib/league.mjs";

export function GameNoteField({ value, onChange }) {
  return (
    <label className="game-note-field">
      <span>Game note <span className="muted">Optional</span></span>
      <textarea
        rows={3}
        maxLength={MAX_GAME_NOTE_LENGTH}
        value={value}
        placeholder="Add a detail about the game"
        onChange={(event) => onChange(event.target.value)}
      />
      <small>{value.length} / {MAX_GAME_NOTE_LENGTH}</small>
    </label>
  );
}

export function GameNote({ game, editable, busy, save }) {
  const [draft, setDraft] = useState(null);
  if (!game.note && !editable) return null;
  return (
    <div className="game-note-card">
      {draft !== null && editable ? (
        <form onSubmit={async (event) => {
          event.preventDefault();
          if (await save({ id: game.id, action: "game-note", note: draft.text, previous: draft.previous })) {
            setDraft(null);
          }
        }}>
          <GameNoteField value={draft.text} onChange={(text) => setDraft({ ...draft, text })} />
          <div className="game-note-actions">
            <button type="button" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
            <button className="primary" disabled={busy || draft.text.trim() === draft.previous}>Save note</button>
          </div>
        </form>
      ) : (
        <>
          <div className="game-note-heading">
            <h3><StickyNote aria-hidden="true" /> Game note</h3>
            {editable && (
              <button type="button" disabled={busy} onClick={() => {
                const previous = game.note ?? "";
                setDraft({ text: previous, previous });
              }}>
                {game.note ? "Edit note" : "Add note"}
              </button>
            )}
          </div>
          {game.note && <p>{game.note}</p>}
        </>
      )}
    </div>
  );
}
