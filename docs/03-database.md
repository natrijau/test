# 03 — Base de données

## Choix : Postgres pour le central, IndexedDB pour le local

| Couche | Technologie | Justification |
|---|---|---|
| Local (perso, SRS) | IndexedDB via Dexie | Existant, fonctionne, garantit la confidentialité totale |
| Central (bibliothèque, contributeurs) | **PostgreSQL 15+** | Lectures massives, recherche full-text, tableaux de tags natifs, JSONB pour les métadonnées 42 |

### Pourquoi pas une autre DB

- **MongoDB** : pas de gain (les cartes ne sont pas vraiment des documents arbitraires) et FTS moins mature.
- **SQLite (Turso/LiteFS)** : excellent à l'échelle d'un mono-utilisateur, mais les écritures concurrentes des contributeurs et de n8n se heurtent au verrou global. Possible mais sous-optimal.
- **Supabase** : c'est juste Postgres avec auth/storage. On peut l'utiliser comme provider Postgres managé sans en utiliser l'auth (qu'on remplace par OAuth 42).
- **Recommandation provider** : Neon (branching gratuit, scale-to-zero) ou Supabase. Self-hosting sur VPS est OK aussi pour démarrer.

## Schéma central (Postgres)

```sql
-- Référentiel des projets 42 (ingéré une fois depuis l'API + corrections manuelles).
CREATE TABLE projects (
  slug              TEXT PRIMARY KEY,                  -- "libft", "ft_printf"
  ft_id             INTEGER UNIQUE,                    -- id retourné par l'API 42
  name              TEXT NOT NULL,                     -- "Libft"
  cursus            TEXT NOT NULL,                     -- "42cursus"
  position          INTEGER,                           -- ordre dans le cursus (pour holygraph)
  difficulty        SMALLINT,                          -- 1..7 (estimé)
  domain            TEXT,                              -- "c-basics", "graphics", "web", "system"
  language          TEXT,                              -- "c", "cpp", "shell", "go"
  prerequisites     TEXT[] DEFAULT '{}',               -- slugs prérequis
  description       TEXT,                              -- résumé court (une phrase)
  metadata          JSONB DEFAULT '{}'::jsonb,         -- coords holygraph, couleurs, etc.
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_projects_cursus ON projects (cursus);
CREATE INDEX idx_projects_domain ON projects (domain);

-- Cartes publiques.
CREATE TYPE card_kind AS ENUM ('concept', 'exercise', 'solution_aware');
CREATE TYPE card_status AS ENUM ('published', 'archived');

CREATE TABLE library_cards (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_slug      TEXT REFERENCES projects(slug) ON DELETE SET NULL,
  kind              card_kind NOT NULL DEFAULT 'concept',
  status            card_status NOT NULL DEFAULT 'published',
  front_md          TEXT NOT NULL,
  back_md           TEXT NOT NULL,
  solution_md       TEXT,                              -- NULL pour 'concept', non-NULL pour 'solution_aware'
  exercise_runner   TEXT,                              -- 'c' | 'python' | 'bash' | 'html' | NULL
  tags              TEXT[] NOT NULL DEFAULT '{}',
  difficulty        SMALLINT,                          -- 1..5
  language          TEXT,                              -- override projects.language si besoin
  domain            TEXT,
  version           INTEGER NOT NULL DEFAULT 1,        -- incrémenté à chaque édition
  source            TEXT NOT NULL DEFAULT 'manual',    -- 'manual' | 'n8n:libft' | 'import'
  author_login      TEXT,                              -- login 42 du dernier contributeur
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),

  -- Vecteur full-text généré, en français + anglais.
  search_tsv        TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('french', coalesce(front_md, '')), 'A') ||
    setweight(to_tsvector('french', coalesce(back_md, '')),  'B')
  ) STORED
);

CREATE INDEX idx_cards_project   ON library_cards (project_slug);
CREATE INDEX idx_cards_tags      ON library_cards USING GIN (tags);
CREATE INDEX idx_cards_search    ON library_cards USING GIN (search_tsv);
CREATE INDEX idx_cards_status    ON library_cards (status) WHERE status = 'published';

-- Soumissions en attente de revue (sortie n8n + manuelles).
CREATE TYPE submission_status AS ENUM ('pending', 'approved', 'rejected', 'needs_changes');

CREATE TABLE submissions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payload           JSONB NOT NULL,                    -- même forme que library_cards (front_md, back_md, ...)
  status            submission_status NOT NULL DEFAULT 'pending',
  source            TEXT NOT NULL,                     -- 'n8n:libft' | 'manual:<login>'
  submitted_by      TEXT,                              -- login 42 ou 'n8n'
  reviewed_by       TEXT,                              -- login 42
  review_notes      TEXT,
  approved_card_id  UUID REFERENCES library_cards(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_submissions_status ON submissions (status, created_at);

-- Contributeurs.
CREATE TYPE contributor_role AS ENUM ('contributor', 'reviewer', 'admin');

CREATE TABLE contributors (
  login             TEXT PRIMARY KEY,
  ft_id             INTEGER UNIQUE NOT NULL,
  role              contributor_role NOT NULL DEFAULT 'contributor',
  notes             TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Tokens de refresh OAuth 42 (un par utilisateur).
CREATE TABLE oauth_refresh (
  sub               TEXT PRIMARY KEY,                  -- ft_id en string
  refresh_token     TEXT NOT NULL,
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Tokens d'ingestion (utilisés par n8n).
CREATE TABLE ingestion_tokens (
  token_hash        TEXT PRIMARY KEY,                  -- SHA-256 du token
  label             TEXT NOT NULL,                     -- "n8n-prod", "n8n-dev"
  scope             TEXT[] NOT NULL DEFAULT '{submissions:write}',
  last_used_at      TIMESTAMPTZ,
  expires_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Audit log éditorial.
CREATE TABLE audit_log (
  id                BIGSERIAL PRIMARY KEY,
  ts                TIMESTAMPTZ DEFAULT NOW(),
  actor_login       TEXT,
  action            TEXT NOT NULL,                     -- 'card.create' | 'card.edit' | 'card.archive' | 'submission.approve' | ...
  target_type       TEXT NOT NULL,
  target_id         TEXT NOT NULL,
  diff              JSONB
);

CREATE INDEX idx_audit_ts ON audit_log (ts DESC);
CREATE INDEX idx_audit_target ON audit_log (target_type, target_id);
```

## Schéma local (IndexedDB / Dexie) — extensions

Le schéma actuel reste compatible. On ajoute deux champs optionnels et une table d'index pour les imports :

```ts
// src/db/schema.ts (delta)

export interface Card {
  // ... champs existants ...
  sourceLibraryId?: string;       // UUID de library_cards si carte importée
  sourceLibraryVersion?: number;  // version au moment de l'import (pour détecter les MAJ)
}

export interface ImportedLibraryRef {
  libraryId: string;     // PK
  cardId: string;        // FK locale
  importedAt: number;
  importedVersion: number;
}

// version(4) ajoute le store
this.version(4).stores({
  cards: 'id, dueDate, *tags, sourceLibraryId, createdAt, updatedAt',
  media: 'id',
  settings: 'id',
  reviews: 'id, cardId, ts',
  importedRefs: 'libraryId, cardId',
});
```

## Synchronisation IndexedDB ↔ central

**Principe** : pas de sync bidirectionnelle. Les données circulent dans un seul sens à la fois.

### Import (central → local)

1. L'utilisateur clique "Importer" sur une carte de la bibliothèque.
2. Le client appelle `GET /library/cards/:id` (renvoie le markdown sans solution).
3. Le client crée une `Card` locale avec `sourceLibraryId = id`, `sourceLibraryVersion = version`, état SM-2 vierge.
4. Une entrée `importedRefs` est ajoutée pour pouvoir détecter les MAJ ultérieures.

### Détection de mises à jour

Un check léger toutes les 24h (ou au démarrage de l'app) :

```
GET /library/cards/versions?ids=uuid1,uuid2,...
→ { uuid1: 3, uuid2: 1, ... }
```

Le client compare avec ses `importedRefs.importedVersion`. Si écart, propose à l'utilisateur de "rafraîchir le contenu" (remplace `front_md`/`back_md`/`tags` mais préserve l'état SM-2).

### Pas d'export local → central

Une carte personnelle ne devient publique que via le flux **soumission** (`POST /admin/submissions`). C'est une opération explicite, pas une sync automatique.

## Format des cartes : markdown brut, JSON en transport

**Stockage** : `front_md`, `back_md`, `solution_md` sont du **markdown brut**. Aucune pré-compilation.

**Transport** : JSON pour l'API (cohérent, simple à parser côté n8n). Le format Markdown enrichi existant (avec frontmatter HTML comments) reste utilisé uniquement pour l'export utilisateur.

**Conversion bidirectionnelle Markdown ↔ DB** :

- Le format export Bankiz actuel est déjà parsable. La fonction d'import existante (`src/markdown/import.ts`) peut être réutilisée pour ingérer un dump de la bibliothèque sous forme de gros fichier markdown.
- Symétriquement, `src/markdown/export.ts` produit ce même format.
- Pour les contributeurs qui veulent éditer hors-ligne : exporter une sélection en markdown → éditer → réimporter via l'UI admin → crée des `submissions`.

```
[Auteur édite en markdown]              [DB Postgres]
        │                                      ▲
        │ POST /admin/submissions              │
        │ payload: { front_md, back_md, ... }  │ approve
        ▼                                      │
   submissions ─────────────────────► library_cards
```

## Recherche

`search_tsv` est un `TSVECTOR` généré qui combine `front_md` (poids A) et `back_md` (poids B). Recherche typique :

```sql
SELECT id, project_slug, ts_rank(search_tsv, query) AS rank
FROM library_cards, plainto_tsquery('french', 'pointeur fonction') AS query
WHERE status = 'published'
  AND search_tsv @@ query
  AND tags @> ARRAY['c']
ORDER BY rank DESC
LIMIT 50;
```

Index GIN sur `search_tsv` rend la requête sub-milliseconde jusqu'à plusieurs centaines de milliers de cartes.

## Optimisations de stockage

- Le markdown brut compresse extrêmement bien (Postgres TOAST + LZ4 sur les colonnes texte). Une bibliothèque de 10 000 cartes ≈ 50 Mo, négligeable.
- Pas de stockage d'images en base : on hébergera les médias des cartes publiques sur un object storage (R2/S3) avec URL stable, et le markdown référence des `https://media.bankiz.example/<sha256>.png`. **Pas de base64 en base** pour les cartes publiques (lourd à transporter, mauvais cache HTTP).
- Pour les cartes locales : on garde le base64 inline (existant) car c'est la promesse "tout dans un fichier markdown".

## Migrations

- Outil : **node-pg-migrate** ou **Drizzle Kit**. Préférer Drizzle si on choisit Drizzle ORM côté backend.
- Migrations dans le repo backend, pas dans Bankiz frontend.
- Politique : jamais de `DROP COLUMN` sur `library_cards` sans migration de données + dépréciation 1 release.

## Exemple : ajout d'une carte à la main

```sql
INSERT INTO library_cards (project_slug, kind, front_md, back_md, tags, difficulty, language, domain, source, author_login)
VALUES (
  'libft',
  'concept',
  '## ft_strdup\n\nQuel est le prototype standard de `strdup(3)` ?',
  '```c\nchar *strdup(const char *s);\n```\nRetourne une copie allouée avec `malloc(3)`. À libérer avec `free(3)`.',
  ARRAY['libft', 'c', 'string', 'memory'],
  2,
  'c',
  'c-basics',
  'manual',
  'yvann'
);
```
