# Pipeline n8n — Génération de cartes Bankiz

Workflow n8n qui transforme un sujet de projet 42 en lot de cartes Bankiz, prêtes à être revues par un·e contributeur·rice.

> Ce dossier est **séparé** du frontend Bankiz. Il peut vivre dans son propre repo plus tard. Pour l'instant on le garde ici pour la cohérence pendant la phase initiale.

## Contenu

```
n8n/
├── README.md                              ← ce fichier
├── .env.example                           ← variables à configurer
├── workflows/
│   └── subject-to-cards.json              ← workflow exportable
└── prompts/
    ├── system.md                          ← prompt système (rôle de l'IA)
    └── user-template.md                   ← template du prompt utilisateur
```

## Vue d'ensemble du workflow

```
Manual Trigger
   ↓
Config (Set node)            ← project_slug, source_url, max_cards, model
   ↓
Fetch Subject (HTTP)         ← télécharge le markdown du sujet
   ↓
Split Sections (Code)        ← découpe par ## headers
   ↓
SplitInBatches (size=1)      ← une section à la fois
   ↓
Generate Cards (HTTP→Claude) ← appel Anthropic Messages API
   ↓
Parse & Validate (Code)      ← extrait JSON, valide structure
   ↓
Dedupe (Code)                ← hash front_md, élimine doublons
   ↓
Submit (HTTP→Bankiz API)     ← POST /admin/submissions
   ↓
Aggregate (Code)             ← stats finales du run
```

## Prérequis

- **n8n** ≥ 1.50 (cloud ou self-host).
- **Une clé API Anthropic** avec budget — pour générer les cartes.
- **Un token d'ingestion Bankiz** — créé par un admin via `POST /admin/ingestion_tokens`.
- Un sujet 42 disponible en markdown brut accessible par HTTPS (repo communautaire ou raw GitHub).

## Installation

### 1. Configurer les credentials n8n

Dans l'UI n8n, créer **deux** credentials :

#### Credential 1 — Anthropic API

- Type : **HTTP Header Auth**
- Name : `Anthropic API`
- Header Name : `x-api-key`
- Header Value : `<votre clé Anthropic>`

(Alternativement le node officiel Anthropic peut être utilisé, mais le HTTP custom rend le workflow portable sur des forks de n8n qui n'auraient pas le node.)

#### Credential 2 — Bankiz Ingestion

- Type : **HTTP Header Auth**
- Name : `Bankiz Ingestion`
- Header Name : `X-Ingestion-Token`
- Header Value : `<token bki_n8n_prod_...>`

### 2. Importer le workflow

UI n8n → **Workflows** → **Import from File** → sélectionner `workflows/subject-to-cards.json`.

### 3. Brancher les credentials

Ouvrir le workflow importé. Sur les deux nodes HTTP qui en ont besoin :

- **Generate Cards (Claude)** → Authentication : `Anthropic API`
- **Submit to Bankiz** → Authentication : `Bankiz Ingestion`

### 4. Configurer la cible Bankiz

Sur le node **Config**, modifier les valeurs par défaut :

```
bankiz_api_url   = https://api.bankiz.example     (ou votre instance)
anthropic_model  = claude-sonnet-4-6
max_cards_per_section = 5
```

## Exécution

### Mode manuel (recommandé pour les premiers runs)

1. Ouvrir le workflow.
2. Modifier les inputs sur le node **Config** :
   - `project_slug` : `libft`
   - `source_url` : URL raw du markdown du sujet (voir [Sources de sujets](#sources-de-sujets))
3. Cliquer **Execute Workflow**.
4. Surveiller les exécutions étape par étape.
5. Vérifier sur Bankiz que les `submissions` sont bien arrivées en `pending`.

### Mode dry-run (sans soumission réelle)

Sur le node **Config**, mettre `dry_run = true`. Le node **Submit to Bankiz** loguera le payload sans l'envoyer (utile pour itérer sur les prompts sans pollluer la DB).

### Mode planifié

Pour activer un cron mensuel : remplacer **Manual Trigger** par un **Schedule Trigger** (`0 0 1 * *`) et alimenter `project_slug` depuis une liste itérable. Désactivé par défaut — la revue humaine derrière n'est pas illimitée.

## Sources de sujets

Le workflow lit le markdown via une URL. Sources testées :

| Type | Exemple URL | Notes |
|---|---|---|
| Repo communautaire | `https://raw.githubusercontent.com/.../libft/README.md` | Préféré, format propre |
| Sujet maintenu par un contributeur | URL de votre choix | Format markdown attendu |
| Saisie inline | Cocher `inline_subject = true` et coller dans `subject_md` | Pour itérer rapidement |

⚠️ **Ne pas pointer vers le PDF officiel hébergé par 42** : la copie/redistribution n'est pas claire. Préférer un résumé/notes reformulés.

## Sécurité

- Le token Bankiz a le scope `submissions:write` uniquement. Il ne peut pas approuver, ni lire, ni éditer.
- Le token est stocké chiffré côté n8n (credentials manager).
- En cas de compromission : `POST /admin/ingestion_tokens/:id/revoke` côté backend → token immédiatement HS.
- La clé Anthropic est sensible (facturation) — surveiller les coûts via le dashboard Anthropic, configurer un budget cap.

## Rotation du token

Tous les 90 jours, ou immédiatement si compromission soupçonnée :

1. Admin Bankiz : `POST /admin/ingestion_tokens` avec un nouveau label → récupérer le nouveau token clair.
2. n8n : éditer la credential `Bankiz Ingestion` → coller le nouveau token.
3. Tester un dry-run.
4. Admin Bankiz : `POST /admin/ingestion_tokens/:old_id/revoke`.

## Limites du workflow actuel

- **Une langue à la fois.** Le prompt cible le français. Pour générer en anglais, dupliquer le prompt et basculer via une variable.
- **Pas de tests des cartes `kind = exercise`.** Les exercices générés ne sont pas exécutés avant soumission. La revue humaine doit le faire.
- **Pas de génération de `solution_md`.** Décision politique (cf [docs/07](../docs/07-n8n-pipeline.md)). Les cartes `solution_aware` sont rédigées à la main.
- **Doublons inter-runs** : le workflow déduplique seulement à l'intérieur d'un run. Le backend doit aussi rejeter les doublons à l'ingestion (TODO côté API).

## Itérer sur les prompts

Les prompts vivent dans `prompts/system.md` et `prompts/user-template.md`. Modifier ces fichiers, **puis copier le contenu dans les nodes correspondants** du workflow (le JSON exportable n'a pas de mécanisme d'inclusion de fichier externe).

Pour un cycle de feedback rapide :

1. Modifier `prompts/system.md`.
2. Coller dans le node **Generate Cards (Claude)** → champ `system`.
3. Run avec `dry_run = true` sur 1 section.
4. Inspecter le JSON sorti.
5. Itérer.
6. Quand satisfait·e, exporter le workflow et écraser `workflows/subject-to-cards.json` dans le repo.

## Évolutions prévues

Voir [docs/07 — Évolutions possibles](../docs/07-n8n-pipeline.md#évolutions-possibles-v2).
