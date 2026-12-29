-- day: visitors (uv) and page loads (pv) per Korean day
CREATE TABLE IF NOT EXISTS day  (d TEXT PRIMARY KEY, uv INTEGER NOT NULL DEFAULT 0, pv INTEGER NOT NULL DEFAULT 0);
-- term: counts per day · kind = topic (interest) | src (where from) | q (search words)
CREATE TABLE IF NOT EXISTS term (d TEXT NOT NULL, kind TEXT NOT NULL, t TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (kind, t, d)) WITHOUT ROWID;
-- seen / salt: only today's rows are kept, so nobody can be followed from one day to the next
CREATE TABLE IF NOT EXISTS seen (d TEXT NOT NULL, h TEXT NOT NULL, k TEXT NOT NULL, PRIMARY KEY (d, h, k)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS salt (d TEXT PRIMARY KEY, s TEXT NOT NULL);
