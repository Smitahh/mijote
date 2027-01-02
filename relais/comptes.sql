CREATE TABLE IF NOT EXISTS recettes (compte TEXT NOT NULL, id TEXT NOT NULL, contenu TEXT, numero INTEGER NOT NULL, PRIMARY KEY (compte, id));
CREATE INDEX IF NOT EXISTS recettes_numero ON recettes (compte, numero);
CREATE TABLE IF NOT EXISTS connexions (empreinte TEXT PRIMARY KEY, compte TEXT NOT NULL, expire INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS connexions_compte ON connexions (compte);
