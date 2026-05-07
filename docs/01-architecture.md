# 01 — Architecture

## Vue d'ensemble

Bankiz se scinde en deux mondes qui ne se mélangent jamais sauf par import explicite :

```
┌──────────────────────────────────────┐      ┌─────────────────────────────────┐
│  NAVIGATEUR (client React + Vite)    │      │  CLOUD (backend léger)          │
│                                      │      │                                 │
│  ┌────────────────────────────────┐  │      │  ┌───────────────────────────┐  │
│  │  IndexedDB (Dexie)             │  │      │  │  Postgres                 │  │
│  │  - cards (perso, SRS state)    │  │      │  │  - library_cards (publi.) │  │
│  │  - reviews                     │  │      │  │  - projects (42 cursus)   │  │
│  │  - settings                    │  │      │  │  - contributors           │  │
│  │  - media (base64)              │  │      │  │  - submissions            │  │
│  └────────────────────────────────┘  │      │  └───────────────────────────┘  │
│              ▲                       │      │           ▲                     │
│              │ import                │ HTTPS │           │                     │
│  ┌───────────┴────────────────────┐  │ ◄──► │  ┌────────┴──────────────────┐  │
│  │  Vue Atelier / Étude (existant)│  │      │  │  API (Hono / Fastify)     │  │
│  │  Vue Bibliothèque 42 (NEW)     │  │      │  │  /auth/42/* (OAuth)       │  │
│  │  Vue Holygraph banquise (NEW)  │  │      │  │  /library/* (lecture)     │  │
│  └────────────────────────────────┘  │      │  │  /admin/* (écriture)      │  │
└──────────────────────────────────────┘      │  └───────────────────────────┘  │
                                              │           ▲                     │
                                              │           │                     │
                                              │  ┌────────┴──────────────────┐  │
                                              │  │  API 42 (intra)           │  │
                                              │  │  /v2/me/projects_users    │  │
                                              │  └───────────────────────────┘  │
                                              └─────────────────────────────────┘
                                                          ▲
                                                          │ POST /admin/submissions
                                                          │
                                              ┌───────────┴─────────────────────┐
                                              │  n8n (séparé, voir 07)          │
                                              │  cron → scrape → LLM → admin    │
                                              └─────────────────────────────────┘
```

## Frontières

### Ce qui reste local (IndexedDB)

- **`cards`** personnelles : `front`, `back`, `tags`, état SM-2 (`easeFactor`, `interval`, `repetitions`, `dueDate`, `lapses`).
- **`reviews`** : log complet des révisions (timestamps, qualités).
- **`media`** : blobs images/audio inlinés.
- **`settings`** : préférences (`newPerDay`, thème, onboarding).

**Aucune** donnée SRS personnelle ne remonte au backend. Ni stats, ni télémétrie, ni progression.

### Ce qui vit côté serveur (Postgres)

- **`library_cards`** : cartes publiques liées aux projets 42, en markdown brut.
- **`projects`** : référentiel des projets 42 (slug, nom, cursus, prérequis, position dans le holygraph).
- **`contributors`** : utilisateurs avec droits d'écriture (login 42 → rôle).
- **`submissions`** : cartes en attente de revue (sortie de n8n ou dépôts manuels).
- **`audit_log`** : trace des modifications éditoriales.

Détails dans [03 — Base de données](03-database.md).

### Ce qui transite via l'API 42

- Identité de l'utilisateur (`login`, `id`).
- Statuts de projets (`projects_users` : `validated?`, `final_mark`, `status`).
- Cursus suivis.

Aucune donnée 42 n'est **persistée** côté backend. On vérifie en live à chaque requête sensible (révéler une carte solution).

## Composants

### Frontend (existant + extensions)

| Vue | Statut | Source des données |
|---|---|---|
| Étude / Atelier / Stats / Aujourd'hui | Existant | IndexedDB |
| **Bibliothèque 42** | À créer | `GET /library/*` + IndexedDB (statut "importé") |
| **Holygraph banquise** | À créer | `GET /library/projects` + API 42 (statut perso) |

La vue Bibliothèque liste les cartes publiques avec filtre (projet/domaine/langage). Bouton "Importer" → copie dans IndexedDB locale, où le SRS prend le relais. Une carte importée garde une référence `sourceLibraryId` pour permettre la mise à jour ultérieure si l'auteur publique modifie sa carte.

### Backend (à créer)

Stack recommandée :

- **Runtime** : Cloudflare Workers + Hono, ou Node 20 + Fastify. Préférer Workers : déploiement gratuit, cold-start < 50 ms, Postgres via Hyperdrive.
- **DB** : Postgres managé (Neon, Supabase, ou self-hosted). Voir [03](03-database.md).
- **Auth** : sessions HTTP-only cookie (signature JWT), pas de stockage côté DB pour les sessions courtes.
- **Pas de SDK lourd** : `node-postgres` ou `postgres.js`, fetch natif pour l'API 42.

Surface API minimale (détail dans [04](04-library-api.md)) :

```
POST   /auth/42/login            → redirige vers OAuth 42
GET    /auth/42/callback         → reçoit le code, pose le cookie
POST   /auth/logout
GET    /me                       → { login, role }

GET    /library/projects         → liste des projets 42
GET    /library/cards            → ?project=&tags=&q=
GET    /library/cards/:id        → carte publique (sans solution)
GET    /library/cards/:id/solution → soumis à validation API 42

POST   /admin/submissions        → ingestion (utilisé par n8n + UI)
GET    /admin/submissions        → file de modération
POST   /admin/submissions/:id/approve
POST   /admin/submissions/:id/reject
PATCH  /library/cards/:id        → édition par contributeur
```

### Pipeline n8n (séparé)

Décrit en [07](07-n8n-pipeline.md). Communique avec le backend uniquement via `POST /admin/submissions` avec un token d'API dédié. n8n n'a **jamais** d'accès direct à Postgres.

## Flux clés

### 1. Utilisateur découvre une carte de la bibliothèque

1. Frontend appelle `GET /library/cards?project=libft` (pas d'auth requise pour les cartes publiques sans solution).
2. Backend lit Postgres, renvoie les `front`/`back`/`tags`/`difficulty`.
3. Utilisateur clique "Importer" → frontend copie dans IndexedDB avec `sourceLibraryId`.
4. La carte rejoint le SRS local immédiatement.

### 2. Utilisateur révèle la solution d'une carte

1. Frontend appelle `GET /library/cards/:id/solution` avec cookie de session.
2. Backend lit le projet associé à la carte.
3. Backend appelle `GET /v2/me/projects_users?filter[project_id]=X` sur l'API 42 avec le token de l'utilisateur.
4. Si `validated? === true` → renvoie `solution_md`. Sinon 403.
5. Frontend affiche la solution comme un troisième volet de la carte.

### 3. n8n publie de nouvelles cartes

1. Cron mensuel déclenche le workflow.
2. n8n scrape un sujet (ex: `libft`), génère 30 brouillons via Claude.
3. n8n `POST /admin/submissions` avec batch JSON + token d'ingestion.
4. Submissions arrivent en file `pending_review`.
5. Un contributeur les valide via la vue admin (à créer côté frontend).
6. Approbation → migration vers `library_cards`, visible publiquement.

## Décisions architecturales clés

- **Pas de profil utilisateur en base.** Le `login` 42 est traité comme un identifiant de contributeur uniquement. Aucun champ `email`, `display_name`, `avatar` stocké.
- **Pas de copie de cartes côté serveur par utilisateur.** L'import est une opération côté client. Le serveur ne sait pas qui a importé quoi.
- **Solutions : gate stricte serveur.** Jamais transmises tant que l'API 42 ne confirme pas la validation. Même un attaquant qui inspecte le réseau ne voit pas la solution avant validation.
- **Versionning des cartes publiques.** `library_cards.version` incrémenté à chaque édition ; le client peut détecter les mises à jour disponibles pour ses cartes importées.
- **Pas de WebSocket / temps réel.** Polling léger côté holygraph (rafraîchit le statut projets toutes les 5 min). Suffisant pour l'usage cible.

## Hors scope (volontaire)

- Synchronisation cross-device des révisions personnelles. Si l'utilisateur veut transférer, l'export Markdown existant fait le job.
- Notifications push.
- Décompte de cartes "vues" / analytics utilisateur. Toute télémétrie nominative est exclue.
- Mode hors-ligne pour la bibliothèque (V1). On peut l'ajouter via Service Worker en V2.
