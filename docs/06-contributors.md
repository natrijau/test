# 06 — Workflow multi-contributeurs

## Principe

Toute carte publique passe par une file de revue avant d'être visible. Personne — pas même un admin — ne peut publier directement sans que ce soit tracé.

## Rôles

| Rôle | Octroi | Permissions |
|---|---|---|
| `contributor` | Self-service au premier login (création auto en `contributor` après acceptation des CGU) | Soumettre des cartes (POST submission), éditer ses soumissions tant que `pending`, voir ses propres soumissions |
| `reviewer` | Promu par un admin | + Approuver / rejeter / demander modifications sur n'importe quelle soumission, éditer des `library_cards` publiées |
| `admin` | Bootstrap manuel (premier admin = créateur du projet), ensuite promu par admin | + Gérer les rôles, archiver des cartes, créer/éditer des projets, gérer les ingestion tokens |

## Cycle de vie d'une carte

```
        ┌─────────────────────┐
        │  Auteur ou n8n      │
        │  rédige une carte   │
        └──────────┬──────────┘
                   │ POST /admin/submissions
                   ▼
        ┌─────────────────────┐
        │  submissions        │
        │  status: pending    │
        └──────────┬──────────┘
                   │
       ┌───────────┴────────────┐
       │                        │
       ▼                        ▼
  reviewer approve       reviewer needs_changes
       │                        │
       │                        │ auteur édite
       │                        │ (si manuel)
       │                        └──┐
       │                           │ ou n8n re-soumet
       ▼                           ▼
  library_cards             submissions
  status: published         status: pending
       │                    (cycle)
       │
       ▼
  reviewer édite                 reviewer reject
  → version++                    → status: rejected
  → audit_log                    → fin (pas de re-soumission auto)
       │
       ▼
  reviewer archive
  → status: archived
  → cartes importées localement
    deviennent orphelines
    (mais fonctionnelles)
```

## UI admin (frontend Bankiz)

Nouvelle vue accessible aux rôles ≥ `contributor` : `/admin`.

### Pour `contributor`

- **Mes soumissions** : liste de mes propositions avec leur statut.
- **Nouvelle carte** : formulaire (project, kind, front_md, back_md, [solution_md], tags, difficulty).
  - Éditeur côte à côte (réutilise `src/markdown/Editor.tsx`).
  - Bouton "Tester l'interpréteur" si `kind === 'exercise'`.
  - Validation côté client : tags non vides, markdown non vide, project_slug existant.
- **Brouillons locaux** : sauvegarde dans IndexedDB (`drafts` store) avant envoi serveur. Permet de continuer hors ligne.

### Pour `reviewer`

- Tout ce qui précède, plus :
- **File de revue** : liste des `submissions` pendantes, triée par date, filtrable par `source` (manuel vs n8n).
- **Vue de revue** : carte rendue + diff par rapport au précédent si édition, boutons Approuver / Demander modifs / Rejeter, champ notes.
  - **Édition avant approbation** : peut modifier le payload puis approuver. Les modifs sont créditées au reviewer dans `audit_log`, pas à l'auteur initial.
- **Édition de cartes publiées** : modifier `front_md`/`back_md`/tags d'une carte vivante. Incrémente `version`, log audit, déclenche notification client (banner "Mise à jour disponible" pour les utilisateurs ayant importé la carte).

### Pour `admin`

- Tout ce qui précède, plus :
- **Gestion des rôles** : promouvoir/rétrograder via login 42.
- **Gestion des projets** : créer/éditer `projects` (slug, nom, coords holygraph, prerequisites, etc.).
- **Tokens d'ingestion** : créer/révoquer tokens API pour n8n.
- **Archivage** : `status = 'archived'` sur des cartes publiées (rare, journalisé).

## Bootstrap des admins

- Premier admin : insertion SQL manuelle au moment du déploiement initial.
- Aucun mécanisme "le premier login devient admin" — risque évident.
- Documenté dans `bankiz-api/README.md` : commande `npm run admin:promote -- --login=yvann`.

## Conventions éditoriales

À documenter dans une page **Charte éditoriale** accessible depuis l'UI admin (markdown stocké dans `library_cards` avec `project_slug = NULL` et `tags = ['meta', 'charte']`, ou plus simple : fichier statique dans le repo frontend).

Points clés :

1. **Une carte = une idée.** Pas de cartes "fourre-tout" qui expliquent tout un projet.
2. **Recto = question / mise en situation.** Pas de "Qu'est-ce que X ?" → préférer "Quelle est la complexité de X ? Justifie."
3. **Verso = réponse minimale + nuance.** Le strict nécessaire pour vérifier sa réponse, plus une nuance ou un piège typique.
4. **Code dans des blocs `lang`.** Toujours indiquer le langage pour le surlignage.
5. **Tags : au moins un tag projet (`libft`), un tag domaine (`c-basics`), un tag concept (`pointers`).**
6. **Pas de spoilers de solution dans `back_md`.** Si une carte tombe sous `kind = solution_aware`, mettre la solution dans `solution_md`. Sinon, formuler la carte pour qu'elle ne révèle pas la solution complète.
7. **Difficulté 1-5** : 1 = trivial après lecture du sujet, 5 = piège vicieux du correcteur.

## Diff / merge des éditions concurrentes

Cas rare mais possible : deux reviewers éditent la même carte.

- L'API renvoie le `version` actuel dans chaque GET.
- PATCH inclut `If-Match: <version>` (ou champ `expected_version` dans le body).
- Si la version a changé entretemps : `409 Conflict` + body avec version actuelle. Le client affiche un message "modifié par X il y a 2 min, recharger ?".
- Pas de merge automatique — la résolution est manuelle.

## Notifications

Pas de système d'email/push pour V1. À la place :

- L'UI admin affiche un badge "N soumissions en attente" en permanence pour les reviewers.
- L'auteur d'une soumission voit son statut quand il ouvre `/admin`.
- Une carte importée localement avec `version` désynchronisée déclenche un bandeau "Mise à jour disponible" dans la vue Atelier.

## Audit log : ce qui est tracé

Toute mutation passe par l'écriture d'une ligne `audit_log` :

- `card.create` (depuis approbation)
- `card.edit` (avec diff JSONB)
- `card.archive`
- `submission.create`
- `submission.approve`
- `submission.reject`
- `submission.request_changes`
- `role.grant`
- `role.revoke`
- `project.create`
- `project.edit`
- `ingestion_token.create`
- `ingestion_token.revoke`

Vue admin "Activité" affiche les 200 dernières entrées avec recherche par actor/target. Pas d'export CSV V1 (peut être ajouté).

## Quoi faire si un contributeur abuse

- `contributor` peut être rétrogradé en `none` (suppression de la ligne `contributors`) → ses soumissions futures sont rejetées.
- Ses soumissions passées restent visibles dans l'historique (avec `submitted_by` intact).
- Ses cartes publiées ne sont pas supprimées en bloc — chaque cas est jugé via la file de revue / archivage.
- **Pas de bannissement IP / device.** L'identité 42 est l'unique vecteur.

## Volumétrie attendue

Hypothèse de travail :

- ~30 projets dans le cursus principal.
- ~20-50 cartes / projet pour un bon niveau de couverture → 600-1500 cartes publiques V1.
- ~5-10 contributeurs actifs.
- ~50-200 soumissions pendantes en moyenne (bursts à la sortie d'un batch n8n).

Le schéma scale 100x sans broncher (Postgres + GIN tags), ce n'est pas une contrainte.
