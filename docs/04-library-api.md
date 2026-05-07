# 04 — API Bibliothèque

## Conventions

- Base URL : `https://api.bankiz.example` (prod) — `http://localhost:8787` (dev).
- Toutes les réponses sont JSON.
- Erreurs : `{ "error": { "code": "string", "message": "string", "details"?: ... } }` + status HTTP.
- Auth : cookie `bankiz_session` (HttpOnly) sauf endpoints publics.
- Versionning : pas de `/v1/`. On versionne via `Bankiz-Api-Version` header si besoin de breaking changes.
- Pagination : `?cursor=<opaque>&limit=<n>` (n ≤ 100). Réponse contient `next_cursor` ou `null`.

## Endpoints

### Auth (voir [02](02-auth-42.md))

```
POST   /auth/42/login            → 302
GET    /auth/42/callback         → 302 + Set-Cookie
POST   /auth/42/refresh          → 204
POST   /auth/logout              → 204
GET    /me                       → 200 { login, role } | 401
```

### Bibliothèque (lecture publique)

```
GET    /library/projects
       → 200 { projects: Project[] }

GET    /library/projects/:slug
       → 200 { project: Project, card_count: number }

GET    /library/cards
       Query: project, tags (csv), q (full-text), domain, language, difficulty, cursor, limit
       → 200 { cards: PublicCard[], next_cursor: string | null }

GET    /library/cards/:id
       → 200 { card: PublicCard }
       Note: solution_md JAMAIS inclus ici, même si l'utilisateur a validé.

GET    /library/cards/versions
       Query: ids (csv, max 200)
       → 200 { versions: { [id]: number } }
       Utilisé par le client pour détecter les MAJ de cartes importées.

GET    /library/tags
       Query: project (optionnel)
       → 200 { tags: { name: string, count: number }[] }
```

#### Endpoint sensible : révélation de solution

```
GET    /library/cards/:id/solution
       Cookie: bankiz_session (requis)
       → 200 { solution_md: string }
       → 401 si non authentifié
       → 403 { error: { code: "project_not_validated", required_project: "libft" } }
       → 404 si carte sans solution
```

Logique côté backend :

```ts
async function getSolution(c) {
  const card = await db.cards.findById(c.req.param('id'));
  if (!card || card.kind !== 'solution_aware') return c.json({ error: { code: 'no_solution' }}, 404);

  const session = c.get('session');
  if (!session) return c.json({ error: { code: 'auth_required' }}, 401);

  const project = await db.projects.findBySlug(card.project_slug);
  const ftRes = await fetch(
    `https://api.intra.42.fr/v2/me/projects_users?filter[project_id]=${project.ft_id}`,
    { headers: { Authorization: `Bearer ${session.ft_token}` } }
  );
  const projectsUsers = await ftRes.json();
  const validated = projectsUsers.some(pu => pu['validated?'] === true);

  if (!validated) {
    return c.json({
      error: {
        code: 'project_not_validated',
        message: `Cette solution se débloque après validation de ${project.name}.`,
        required_project: project.slug,
      }
    }, 403);
  }

  return c.json({ solution_md: card.solution_md });
}
```

### Admin (réservé `reviewer` / `admin`)

```
POST   /admin/submissions
       Auth: cookie session (role >= contributor) OU header `X-Ingestion-Token`
       Body: { items: SubmissionPayload[] }
       → 201 { ids: string[] }

GET    /admin/submissions
       Query: status, source, cursor, limit
       → 200 { submissions: Submission[], next_cursor }

GET    /admin/submissions/:id
       → 200 { submission: Submission }

POST   /admin/submissions/:id/approve
       Body: { edits?: Partial<SubmissionPayload>, review_notes?: string }
       → 200 { card: PublicCard }
       Crée une library_card depuis le payload (avec edits éventuels).

POST   /admin/submissions/:id/reject
       Body: { review_notes: string }
       → 200 { submission: Submission }

POST   /admin/submissions/:id/request-changes
       Body: { review_notes: string }
       → 200 { submission: Submission }
```

### Édition (réservé `reviewer` / `admin`)

```
PATCH  /library/cards/:id
       Body: Partial<{ front_md, back_md, solution_md, tags, difficulty, status, ... }>
       → 200 { card: PublicCard }
       Incrémente version, écrit audit_log.

DELETE /library/cards/:id
       → 204
       Soft delete (status = 'archived'). Pas de DELETE physique.

POST   /library/projects
       Body: Project
       → 201
```

## Types TypeScript

```ts
interface Project {
  slug: string;
  ft_id: number | null;
  name: string;
  cursus: string;
  position: number | null;
  difficulty: number | null;
  domain: string | null;
  language: string | null;
  prerequisites: string[];
  description: string | null;
}

interface PublicCard {
  id: string;
  project_slug: string | null;
  kind: 'concept' | 'exercise' | 'solution_aware';
  front_md: string;
  back_md: string;
  exercise_runner: 'c' | 'python' | 'bash' | 'html' | null;
  has_solution: boolean;          // remplace solution_md côté client
  tags: string[];
  difficulty: number | null;
  language: string | null;
  domain: string | null;
  version: number;
  updated_at: string;             // ISO 8601
}

interface SubmissionPayload {
  project_slug: string | null;
  kind: 'concept' | 'exercise' | 'solution_aware';
  front_md: string;
  back_md: string;
  solution_md?: string;
  exercise_runner?: 'c' | 'python' | 'bash' | 'html';
  tags: string[];
  difficulty?: number;
  language?: string;
  domain?: string;
  source?: string;                 // 'n8n:libft' | 'manual:<login>'
}

interface Submission {
  id: string;
  payload: SubmissionPayload;
  status: 'pending' | 'approved' | 'rejected' | 'needs_changes';
  source: string;
  submitted_by: string;
  reviewed_by: string | null;
  review_notes: string | null;
  approved_card_id: string | null;
  created_at: string;
  updated_at: string;
}
```

## CORS

```
Access-Control-Allow-Origin: <origin matchant la regex>
Access-Control-Allow-Credentials: true
Access-Control-Allow-Headers: Content-Type, X-Ingestion-Token, Bankiz-Api-Version
Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS
Access-Control-Max-Age: 86400
```

Whitelist :

- Production : `https://bankiz.example`
- Preview : `https://*.bankiz-preview.example`
- Dev : `http://localhost:5173`

## Rate limiting

| Catégorie | Limite |
|---|---|
| `/auth/*` (par IP) | 60 / min |
| `/library/*` (par IP non-auth) | 120 / min |
| `/library/*` (par session) | 600 / min |
| `/library/cards/:id/solution` (par session) | 30 / min |
| `/admin/*` avec ingestion token | 30 / min, burst 60 |
| `/admin/*` avec session | 120 / min |

Implémentation : Cloudflare Workers KV avec sliding window simple (`key = ip|session, val = count, ttl = 60s`).

## Codes d'erreur normalisés

| Code | HTTP | Sens |
|---|---|---|
| `auth_required` | 401 | Pas de session valide |
| `forbidden` | 403 | Authentifié mais rôle insuffisant |
| `project_not_validated` | 403 | Solution réservée aux validés |
| `not_found` | 404 | Ressource inconnue |
| `validation_error` | 400 | Body invalide (détails dans `details`) |
| `rate_limited` | 429 | Quota dépassé, header `Retry-After` |
| `internal_error` | 500 | Bug serveur, pas de détail leaké |

## Headers utiles

- `ETag` sur `GET /library/cards/:id` (basé sur `version`) — permet `If-None-Match` côté client.
- `Cache-Control: public, max-age=60, stale-while-revalidate=300` sur les listings publics. Désactivé pour les solutions.
- `Bankiz-Api-Version: 2026-05-03` (date) en réponse, pour faciliter le debugging cross-version.
