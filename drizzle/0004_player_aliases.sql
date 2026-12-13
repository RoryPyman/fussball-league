CREATE TABLE player_aliases (
  name_key TEXT PRIMARY KEY,
  email TEXT NOT NULL REFERENCES roster(email) ON UPDATE CASCADE
);
