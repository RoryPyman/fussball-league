CREATE TABLE members (email TEXT PRIMARY KEY, status TEXT NOT NULL CHECK(status IN ('pending','approved','declined')), updated INTEGER NOT NULL);
