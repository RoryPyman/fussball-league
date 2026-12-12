CREATE TABLE roster (
  email TEXT PRIMARY KEY REFERENCES members(email),
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE
);
