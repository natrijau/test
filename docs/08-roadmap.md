# 08 — Roadmap d'implémentation

Ordre proposé. Chaque étape est livrable indépendamment et fournit de la valeur.

## Étape 0 — Préparation (cette PR)

- [x] Documentation complète (`docs/`)
- [x] Workflow n8n exportable + setup (`n8n/`)
- [ ] Décisions à valider avant Étape 1 :
  - Provider Postgres (Neon vs Supabase vs self-host)
  - Hébergeur backend (Cloudflare Workers vs Node sur VPS)
  - Repo backend séparé (`bankiz-api`) confirmé
  - Modèle LLM pour n8n (Sonnet 4.6 par défaut)

## Étape 1 — Backend minimal + Auth 42

**Objectif** : un utilisateur peut se connecter avec son login 42 sur Bankiz et voir son `login` afficher en haut.

- Repo `bankiz-api` créé, déployé en preview.
- Schéma Postgres initial (`projects`, `library_cards`, `contributors`, `oauth_refresh`).
- OAuth 42 complet (login, callback, refresh, logout).
- Endpoint `GET /me`.
- Frontend Bankiz : bouton "Se connecter avec 42" (composant `LoginButton`), affichage du login dans la sidebar.

**Critères de fin** :
- Login fonctionnel en prod.
- Cookie HttpOnly correctement posé.
- Logout efface tout.
- Aucune donnée personnelle persistée hors `oauth_refresh`.

## Étape 2 — Bibliothèque (lecture seule)

**Objectif** : la vue "Bibliothèque 42" liste des cartes, on peut filtrer et importer.

- Endpoints `GET /library/projects`, `GET /library/cards`, `GET /library/cards/:id`, `GET /library/cards/versions`, `GET /library/tags`.
- Frontend : nouvelle vue `LibraryView` avec filtres (projet, tags, langue, recherche full-text).
- Bouton "Importer" → copie dans IndexedDB avec `sourceLibraryId`.
- Migration Dexie v4 (champ `sourceLibraryId`, table `importedRefs`).
- Seed manuel : ~30-50 cartes Libft insérées en SQL pour avoir du contenu réel.

**Critères de fin** :
- Filtres fonctionnels.
- Import → la carte apparaît dans Atelier et entre dans le SRS.
- Cache HTTP correct (ETag, max-age).

## Étape 3 — Pipeline n8n en prod

**Objectif** : le pipeline génère un batch de cartes pour 1 projet et arrive en file de revue.

- Endpoints `POST /admin/submissions`, `GET /admin/submissions`.
- Workflow n8n importé sur instance n8n (cloud ou self-host).
- Token d'ingestion généré, configuré côté n8n.
- Premier run sur Libft → batch de soumissions visible côté backend.

**Critères de fin** :
- Batch de 30 cartes sur Libft visibles dans la table `submissions` avec `status = pending`.
- Aucune fuite de credentials.
- Logs n8n exploitables.

## Étape 4 — UI admin (revue)

**Objectif** : un reviewer peut traiter les soumissions depuis Bankiz.

- Endpoints d'approbation/rejet/edit (`/admin/submissions/:id/approve|reject|request-changes`).
- Vue `/admin` avec :
  - Liste des soumissions pendantes (filtre source).
  - Vue détaillée + édition + boutons d'action.
  - Liste "Mes soumissions" pour les contributeurs.
- Migration : seed du premier admin (le créateur).

**Critères de fin** :
- 1 reviewer peut traiter 30 soumissions en moins de 30 min.
- `audit_log` rempli pour chaque action.
- Cartes approuvées sortent dans `library_cards` avec `version = 1`.

## Étape 5 — Holygraph banquise V1

**Objectif** : la vue holygraph affiche les ~30 projets du cursus principal avec statut perso et ouverture de panneau.

- Endpoint `GET /me/projects` (proxy API 42).
- Composants holygraph : `HolygraphView`, layers Canvas (`sky`, `water`, `ice`, `bridges`).
- Panneau d'île basique (statut, compteurs, lien vers cartes du projet).
- Mock data si l'API n'est pas seed → affichage fonctionnel.

**Critères de fin** :
- Carte de la banquise navigable au desktop (souris) et mobile (touch).
- Statut 42 affiché en live.
- Mode `reduced-motion` testable.
- Vue alternative liste accessible.

## Étape 6 — Solutions et exercices gatés

**Objectif** : une carte `kind = solution_aware` révèle sa solution si l'utilisateur a validé le projet.

- Endpoint `GET /library/cards/:id/solution` avec gate API 42.
- Frontend : 3e volet "Solution" sur les cartes idoines, fetch on-demand.
- Composant exercise runner pour `kind = exercise` (réutilise les runners existants).
- Charte éditoriale pour les contributeurs (rédaction des solutions).

**Critères de fin** :
- Solution non révélée pour un compte test non-validé.
- Solution révélée pour un compte validé.
- Pas de leak réseau (vérifier dans DevTools que le `solution_md` n'arrive pas en réponse 403).

## Étape 7 — Gamification couches

**Objectif** : XP, streak, quêtes, achievements vivent dans le holygraph et la sidebar.

- Composants `XpHud`, `QuestList`, `AchievementsView`.
- Calculs côté client à partir des `reviews` IndexedDB.
- Génération automatique de quêtes selon le contexte.
- Animations célébration (validation d'île, déblocage achievement) — respect du mode reduced-motion.

**Critères de fin** :
- XP cohérent avec les révisions.
- Streak fiable (UTC, change-of-day correct).
- Achievements débloquables et persistants.

## Étape 8 — Multi-contributeurs en production

**Objectif** : ouvrir l'écriture à plusieurs contributeurs externes.

- Self-service : premier login → entrée auto en `contributors` après acceptation des CGU.
- UI admin pour la gestion des rôles.
- Page "Charte éditoriale" publique.
- Politique de sécurité pour les abus.
- Documentation utilisateur "Comment contribuer".

**Critères de fin** :
- 3+ contributeurs réels onboardés.
- Première carte communautaire publiée.
- 0 incident de sécurité.

## Étape 9+ — Évolutions

Liste indicative, à prioriser selon usage réel :

- Service Worker / PWA pour la bibliothèque hors ligne.
- Mode "diff" / "gap" pour n8n.
- Tests automatisés des `kind = exercise`.
- Internationalisation (anglais).
- Stats publiques anonymisées (top 10 cartes les plus difficiles, par projet).
- Mobile native (PWA suffit probablement).

## Estimation effort (rough)

| Étape | Effort indicatif |
|---|---|
| 1 — Backend + Auth | 3-5 jours |
| 2 — Bibliothèque | 3-4 jours |
| 3 — n8n prod | 1-2 jours |
| 4 — UI admin | 4-5 jours |
| 5 — Holygraph V1 | 5-7 jours |
| 6 — Solutions gatées | 2-3 jours |
| 7 — Gamification | 3-5 jours |
| 8 — Multi-contributeurs | 2-3 jours |

Total V1 complet : **~25-35 jours-personne** sur 6-10 semaines en mode part-time.

## Risques identifiés

| Risque | Mitigation |
|---|---|
| API 42 indisponible / rate-limited | Cache 5 min côté serveur sur `projects_users`, fallback vue Bibliothèque sans gate |
| Qualité des cartes générées par n8n insuffisante | Revue humaine obligatoire, prompts itérables, taux de rejet suivi |
| Compromission token ingestion | Rotation 90j, scope minimal (`submissions:write` uniquement), révocation immédiate possible |
| Charge Postgres en croissance | Postgres scale facilement à plusieurs millions de cartes ; Neon scale-to-zero gratuit en dev |
| Conflit éditorial entre contributeurs | Audit log + version + 409 sur PATCH |
| Spam de soumissions par n8n boguée | Rate limit `30/min` sur `/admin/submissions`, taille batch max 50 |
| Perte de la promesse "100% local" perçue par les anciens utilisateurs | Communication claire : la bibliothèque est **opt-in**. Sans connexion 42, Bankiz fonctionne identiquement. |
