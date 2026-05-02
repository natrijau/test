# Bankiz

**Bankiz** (Anki + Bank + kiz/quiz) — une plateforme **web** d'apprentissage par répétition espacée, 100% locale, en français. Toutes les données restent dans le navigateur (IndexedDB).

## Démarrage rapide

### Avec Make (recommandé)
```bash
# Installer les dépendances et lancer le serveur de développement
make dev

# Autres commandes utiles :
make install      # Installer les dépendances
make test         # Exécuter les tests
make build        # Construire la version production
make clean        # Nettoyer les fichiers générés
make fclean       # Nettoyer les fichiers et images générés 
make docker-build # Construire l'image Docker
make docker-run   # Lancer le conteneur Docker
make help         # Afficher l'aide complète
```

## Démarrage sans Make

```bash
npm install
npm run dev     # serveur Vite sur http://localhost:5173
npm test        # tests unitaires SM-2 et parseur de tags
npm run build   # build production → dist/

```
## Docker

```bash
docker run --rm -p 5173:5173 -it bankiz  # dev with docker
docker build -t bankiz .    # build with docker
```

## Commandes disponibles

| Commande Make       | Équivalent NPM/Docker                     | Description                          |
|---------------------|-------------------------------------------|--------------------------------------|
| `make install`      | `npm install`                             | Installe les dépendances             |
| `make dev`          | `npm run dev`                             | Lance le serveur de développement    |
| `make test`         | `npm test`                                | Exécute les tests unitaires          |
| `make build`        | `npm run build`                           | Construit la version production      |
| `make clean`        | -                                         | Nettoie `node_modules` et `dist`     |
| `make fclean`       | `docker image prune -f `                  | Suppression des images Docker        |
| `make docker-build` | `docker build -t bankiz .`                | Construit l'image Docker             |
| `make docker-run`   | `docker run --rm -p 5173:5173 -it bankiz` | Lance le conteneur Docker            |
| `make docker-clean` | -                                         | Nettoie les conteneurs Docker        |
| `make help`         | -                                         | Affiche l'aide complète              |

## Fonctionnalités

- **Création de cartes riches** : recto/verso en Markdown, images, sons, vidéos et formules mathématiques LaTeX (KaTeX).
- **Tags obligatoires** à chaque carte, avec filtrage par expression `AND` / `OR` / `NOT` (et synonymes français `ET` / `OU` / `NON`).
- **Répétition espacée SM-2** basée sur la courbe d'oubli d'Ebbinghaus. L'utilisateur évalue la maîtrise après chaque carte via 4 boutons : **Encore / Difficile / Bien / Facile**.
- **Révision active** : le recto seul est affiché, l'utilisateur essaie de se remémorer la réponse avant de la révéler.
- **Import / Export Markdown** unifié, avec portée variable : carte sélectionnée, un tag, expression de tags, ou tout. Images/sons inlinés en base64 — un seul fichier porte tout.
- **Éditeur Markdown + aperçu côte à côte** dans la vue Navigation, et mode **Modifier** en plein milieu d'une session d'étude.
- **Badge de maîtrise en Markdown enrichi** (niveau, intervalle, facilité, prochaine échéance).
- **100% local** : toutes les données restent dans IndexedDB de votre navigateur — rien ne quitte la machine.


## Interpréteur de code (mode web)

Le panneau latéral en révision exécute le code directement dans le navigateur — aucune installation locale ni serveur :

- **HTML / CSS** — rendu en `<iframe>` isolé.
- **Python** — [Pyodide](https://pyodide.org) chargé à la demande depuis un CDN (~10 Mo, mis en cache après le premier run).
- **C / C++** — [JSCPP](https://github.com/felixhao28/JSCPP), interpréteur JavaScript d'un sous-ensemble de C/C++ (printf, scanf, cin, cout, STL de base).
- **Bash** — mini-shell embarqué (echo, affectations `VAR=val`, expansion `$VAR`, séparateurs `;` et `\n`, commentaires).

Les sous-ensembles C/C++ et Bash couvrent la plupart des extraits pédagogiques mais ne remplacent pas un terminal réel.

## Raccourcis clavier

| Touche | Action |
|---|---|
| `Espace` / `Entrée` | Révéler la réponse |
| `1` | Encore |
| `2` | Difficile |
| `3` | Bien |
| `4` | Facile |

## Expressions de tags

La barre de filtrage et l'export par expression acceptent :

```
#math
#math AND #algebra
math OR physique
(debutant OR intermediaire) AND NOT archivé
```

- `AND` (ou `ET`), `OR` (ou `OU`), `NOT` (ou `NON`, ou `!`).
- Le `#` est optionnel.
- L'accolement implicite `#math #algebra` équivaut à un `AND`.

## Format d'export Markdown

```markdown
# Export Bankiz — 2026-04-20
<!-- bankiz:version=1 -->

## Card 7f3e...
<!-- bankiz:id=7f3e... ease=2.50 interval=6 reps=3 lapses=0 due=2026-04-26 -->
**Tags:** #math #algebra

### Recto
Résoudre $x^2 - 5x + 6 = 0$.

### Verso
$x = 2$ ou $x = 3$.

---
```

L'import reconnaît ce format. Les cartes avec un `id` connu sont mises à jour, les autres sont créées.

## Architecture

```
src/
├── db/          IndexedDB via Dexie (cartes, médias, settings)
├── srs/         Algorithme SM-2
├── tags/        Parseur d'expressions AND/OR/NOT + évaluateur
├── markdown/    Renderer (KaTeX + résolution media/<id>), Editor, import/export
├── components/  TagFilterBar, RatingButtons, Sidebar, MasteryBadge, TagsInput
├── views/       StudyView, BrowseView, IOView
└── store/       Zustand (vue active, filtre, carte sélectionnée, thème)
```

## Licence

Usage personnel.
