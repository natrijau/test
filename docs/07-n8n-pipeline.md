# 07 — Pipeline n8n (intégration)

> Le workflow exécutable et son setup détaillé vivent dans [`/n8n`](../n8n/README.md). Ce document décrit l'**intégration** entre n8n et Bankiz.

## Pourquoi n8n séparé de Bankiz

- **Découplage** : la génération de cartes est un pipeline batch occasionnel (cron mensuel ou ad-hoc), pas une fonctionnalité produit.
- **Réversibilité** : si on change de pipeline (passer à un script Python, à GitHub Actions, à un autre orchestrateur), le contrat n'est pas Bankiz.
- **Sécurité** : n8n détient des credentials puissants (LLM API + ingestion token). On limite la surface en l'isolant.
- **Fail-soft** : si n8n est cassé, Bankiz tourne. Si Bankiz est down, n8n peut rejouer plus tard.

## Surface d'intégration

n8n parle au backend Bankiz uniquement via :

```
POST https://api.bankiz.example/admin/submissions
Header: X-Ingestion-Token: <token-révocable>
Body: { items: SubmissionPayload[] }
```

C'est tout. n8n :

- N'accède **jamais** à Postgres directement.
- Ne parle **jamais** à l'API 42 (pas besoin pour générer des cartes).
- Ne déploie **jamais** une carte directement publiée — toujours `pending`.

## Cycle de vie d'un batch

```
   ┌──────────────────────┐
   │  Cron mensuel        │
   │  ou trigger manuel   │
   └──────────┬───────────┘
              │
              ▼
   ┌──────────────────────┐
   │  Charge la liste     │
   │  des projets ciblés  │
   │  (config dans n8n)   │
   └──────────┬───────────┘
              │
              ▼
   ┌──────────────────────────────┐
   │  Pour chaque projet :        │
   │  - Récupère le sujet         │
   │  - Découpe en sections       │
   │  - Génère N cartes via LLM   │
   │  - Valide structure JSON     │
   └──────────┬───────────────────┘
              │
              ▼
   ┌──────────────────────────────┐
   │  POST /admin/submissions     │
   │  par batch de 50             │
   │  source: "n8n:libft"         │
   └──────────┬───────────────────┘
              │
              ▼
   ┌──────────────────────────────┐
   │  Submissions en pending      │
   │  → revue humaine côté UI     │
   └──────────────────────────────┘
```

## Format de soumission produit par n8n

Strictement le même `SubmissionPayload` que pour les soumissions manuelles (cf [04](04-library-api.md)). Exemple sortant de n8n pour Libft :

```json
{
  "items": [
    {
      "project_slug": "libft",
      "kind": "concept",
      "front_md": "## Prototype\n\nQuel est le prototype standard de `ft_strjoin` selon le sujet Libft ?",
      "back_md": "```c\nchar *ft_strjoin(char const *s1, char const *s2);\n```\n\nAlloue `(strlen(s1) + strlen(s2) + 1)` octets et concatène. Retourne `NULL` si l'allocation échoue ou si `s1`/`s2` sont `NULL`.",
      "tags": ["libft", "c", "string", "memory", "alloc"],
      "difficulty": 2,
      "language": "c",
      "domain": "c-basics",
      "source": "n8n:libft"
    },
    {
      "project_slug": "libft",
      "kind": "exercise",
      "front_md": "## Exercice — `ft_strlen`\n\nÉcris une implémentation de `ft_strlen` qui passe ces tests :\n\n```c\nassert(ft_strlen(\"\") == 0);\nassert(ft_strlen(\"hello\") == 5);\n```",
      "back_md": "Indices :\n- Pas de `NULL` à gérer (le sujet le précise).\n- Boucle `while (s[i])` la plus simple.\n- Type retour `size_t`.",
      "exercise_runner": "c",
      "tags": ["libft", "c", "string", "exercise"],
      "difficulty": 1,
      "language": "c",
      "domain": "c-basics",
      "source": "n8n:libft"
    }
  ]
}
```

## Sources de sujets utilisées par n8n

Ordre de préférence pour récupérer le contenu d'un sujet :

1. **Repo communautaire markdown** (ex: `gmlewis/42` ou similaires) — on charge un fichier `.md` direct via `raw.githubusercontent.com`.
2. **PDF du sujet** (ex: `https://cdn.intra.42.fr/pdf/...`) — extraction texte via le node `Extract from File` de n8n.
3. **API 42 `/v2/projects/:id`** — donne le titre/description courte mais pas le sujet complet.
4. **Saisie manuelle** dans le node "Configuration" (variable `subject_md`).

Le workflow propose les 4 modes via une variable `source_mode` dans le trigger.

## Garanties qualité

Avant POST, n8n applique des filtres locaux :

- `front_md`/`back_md` non vides, longueur 20-2000 chars.
- `tags.length >= 3`.
- JSON parsé : refus si Claude renvoie du texte non parsable.
- Doublons : hash SHA-256 de `front_md` normalisé, comparé avec les hash en cache (KV n8n) pour éviter de re-soumettre un doublon connu de la dernière exécution.
- Backend rejette les payloads incomplets avec `400 validation_error` → n8n log et continue avec les items valides.

## Tokens d'ingestion : gestion

Génération côté backend :

```
POST /admin/ingestion_tokens (admin only)
Body: { label: "n8n-prod", expires_in_days: 90 }
→ 201 { token: "bki_n8n_prod_<random>", expires_at: "..." }
```

Le token clair n'est montré qu'**une fois** à la création. Stocké en hash (`token_hash` SHA-256) côté DB.

Rotation : créer le nouveau token, mettre à jour la credential n8n, révoquer l'ancien après confirmation. Documenté dans [`n8n/README.md`](../n8n/README.md#rotation-du-token).

## Coût attendu

Hypothèses : 30 projets × 30 cartes générées × 4k tokens en sortie en moyenne via `claude-haiku-4-5` ou `claude-sonnet-4-6`.

| Modèle | Tokens entrée (cumul) | Tokens sortie (cumul) | Coût indicatif |
|---|---|---|---|
| `claude-haiku-4-5` | ~150k | ~120k | ~0.50 $ |
| `claude-sonnet-4-6` | ~150k | ~120k | ~3 $ |

Pour la qualité ciblée (cartes pédagogiques précises), **Sonnet 4.6** recommandé. Haiku peut gérer le découpage en sections.

## Limites volontaires

- **Pas de génération de `solution_md` par l'IA.** Trop risqué qualité/sécurité (l'IA pourrait halluciner une solution incorrecte étiquetée "officielle" et débloquée seulement après validation). Les cartes `kind = solution_aware` sont rédigées **manuellement** par les contributeurs.
- **Pas de re-génération automatique** si un sujet 42 change. Trigger manuel + revue humaine.
- **Pas de génération de cartes "exam"** (les exams de pool sont par nature confidentiels — politique éditoriale).

## Monitoring

n8n log dans son propre store. Pour les erreurs :

- Taux d'échec > 20 % sur un batch → notification (Discord/Email node de n8n).
- Backend 5xx persistant → n8n stoppe le batch et écrit dans son log d'exécution.
- Statistiques par run : nb cartes générées, nb soumis, nb rejetés validation locale, nb rejetés backend, durée totale.

## Évolutions possibles (V2+)

- **Mode "diff"** : régénérer un batch et comparer avec les cartes existantes du même projet pour proposer des mises à jour ciblées.
- **Mode "gap"** : analyser les tags actuels d'un projet, identifier les sous-thèmes peu couverts, prompter Claude pour générer des cartes ciblées sur ces gaps.
- **Tests automatisés** sur les cartes `kind = exercise` : exécuter le code attendu via une sandbox avant soumission.
