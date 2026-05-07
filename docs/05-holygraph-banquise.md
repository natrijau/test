# 05 — Holygraph banquise

Vision originale, pas une copie de l'intra. L'identité visuelle Bankiz (banquise, bleus froids, accent aurora, serif pour le contenu) s'applique pleinement.

## Métaphore visuelle

Le cursus 42 est représenté comme **un archipel sur la banquise** :

- Chaque **projet est une île de glace** (icône hexagonale émergeant de la mer arctique).
- Les **prérequis sont des ponts de glace** entre les îles.
- L'**aurore boréale** au-dessus de la carte change selon l'heure (jour : ciel pâle, nuit : aurora en mouvement).
- Le **niveau de l'eau** monte/descend selon la maîtrise globale de l'utilisateur (visuel, pas fonctionnel).
- Les **îles validées émettent une lueur** (cercle aurora pulsant doux).
- Les **îles verrouillées** (prérequis non remplis) sont **immergées partiellement** dans la brume.
- Les **îles "en cours"** ont des **fissures de glace dorées** (work in progress).

L'effet recherché : on ouvre l'onglet et on a envie de progresser, sans tableau austère.

## Données visuelles

### Statut d'une île (combiné central + API 42)

```ts
type IslandState =
  | 'locked'      // prérequis non validés
  | 'available'   // prérequis OK, jamais commencé
  | 'in_progress' // 42 dit projects_user.status = 'in_progress' ou 'waiting_for_correction'
  | 'completed'   // validated? = true, final_mark < 100
  | 'mastered';   // validated? = true, final_mark >= 100, ou bonus

type IslandData = {
  project: Project;                   // depuis /library/projects
  state: IslandState;
  user_mark: number | null;           // depuis API 42
  cards_imported: number;             // local (IndexedDB)
  cards_mastered: number;             // local : cartes avec interval >= 21j
  cards_total_in_library: number;     // central
};
```

### Layout

Pas de calcul de layout dynamique : on **fige les positions** dans `projects.metadata.coords = { x, y }` et on les édite à la main pour avoir une carte cohérente. Le DAG des prérequis sert uniquement à valider que les arêtes ne se croisent pas trop.

Format dans la DB :

```json
{
  "coords": { "x": 320, "y": 480 },
  "size": "small" | "medium" | "large" | "boss",
  "biome": "shore" | "ice_field" | "deep_arctic" | "summit"
}
```

`biome` détermine le style visuel (couleur de glace, particules, halo).

## Stack technique

| Couche | Choix | Raison |
|---|---|---|
| Rendu | **Canvas 2D + React** (pas SVG) | Performances avec aurora animée |
| Graph | Pas de lib (les positions sont fixes) | Pas besoin de force-directed |
| Animation | `requestAnimationFrame` direct | Aurora, particules, pulsations |
| Interaction | React state + hit-test custom | Cliquer sur île → ouvrir panneau latéral |

Alternative envisagée puis rejetée : **D3-force / Cytoscape**. Lourd, et on perd le contrôle artistique.

## Composants à créer

```
src/views/HolygraphView.tsx          # vue principale
src/holygraph/
  ├── canvas.ts                       # boucle de rendu
  ├── layers/
  │   ├── sky.ts                      # ciel + aurora
  │   ├── water.ts                    # mer + reflets
  │   ├── ice.ts                      # îles
  │   ├── bridges.ts                  # ponts entre îles
  │   └── particles.ts                # neige, brume
  ├── hit-test.ts                     # mapping coord souris → île
  ├── tween.ts                        # easing pour les transitions
  └── theme.ts                        # palette, breakpoints
src/components/
  ├── IslandPanel.tsx                 # panneau latéral d'une île
  ├── QuestList.tsx                   # quêtes actives
  └── XpHud.tsx                       # HUD XP / streak
```

## Gamification — fonctionnalités V1

### XP

Calculé **localement** depuis `reviews` (IndexedDB). Aucune remontée serveur.

```
XP par révision :
  qualité 1 (Encore)     →  +1 XP
  qualité 2 (Difficile)  →  +3 XP
  qualité 3 (Bien)       →  +5 XP
  qualité 4 (Facile)     →  +8 XP

Bonus :
  +10 XP par carte qui passe interval >= 21 (mastered)
  +25 XP par île passée à state = 'completed'
  +50 XP par île 'mastered'
```

Affichage : barre fine en haut du holygraph, niveau = `floor(sqrt(total_xp / 50))`.

### Streak

Compteur de jours consécutifs avec ≥ 1 révision. Reset si gap. Affiché en haut à droite avec une icône flocon.

### Quêtes

Stockées dans `settings.quests` (IndexedDB). Générées automatiquement à partir du contexte :

| Trigger | Quête |
|---|---|
| Île passée en `available` | "Importer 5 cartes de Libft" |
| Île `in_progress` | "Réviser 10 cartes de Libft cette semaine" |
| Streak < 3 jours | "Réviser 3 jours de suite" |
| Aucune révision aujourd'hui | "Quotidien : réviser 20 cartes" |

Récompense : XP. Pas d'objets, pas de monnaie virtuelle.

### Achievements

Cosmétiques uniquement. Stockés localement.

| Nom | Condition |
|---|---|
| Première glace | Importer ta première carte |
| Polaire | 7 jours de streak |
| Habitant de la banquise | 30 jours de streak |
| Architecte | 100 cartes mastered |
| Cartographe | Toutes les îles visitées au moins une fois |
| Ours blanc | Réviser de 0h à 4h du matin |
| Pilier de glace | 1000 cartes mastered |

Pas plus. La liste reste courte pour rester signifiante.

### Pas de classement / pas de social

Décision claire : **pas de leaderboard**. La gamification reste personnelle. L'utilisateur compare avec son passé, pas avec d'autres.

## Interaction

### Vue d'ensemble (zoom out)

- Vue de la banquise complète, ~50-60 îles visibles.
- Hover île → infobulle (nom, statut, % cartes maîtrisées).
- Clic île → ouvre le **panneau d'île** (slide depuis la droite).

### Panneau d'île

```
┌──────────────────────────────┐
│  Libft                       │
│  ★★★☆☆  c-basics  C          │
│                              │
│  [✓ validé le 12 mars]       │
│                              │
│  📊 Cartes                   │
│   Bibliothèque: 42 cartes    │
│   Importées:    18 / 42      │
│   Maîtrisées:   12 / 18      │
│                              │
│  [ Voir les cartes →  ]      │
│  [ Importer toutes →  ]      │
│  [ Réviser ces cartes → ]    │
│                              │
│  📜 Description              │
│   Ta première bibliothèque…  │
│                              │
│  🔓 Solutions disponibles    │
│   (visible car validé)       │
└──────────────────────────────┘
```

### Vue zoom

Molette / pinch : zoom continu. À fort zoom, les îles révèlent des **détails** (texture de glace, petites cartes flottantes représentant les cartes Bankiz).

## Synchronisation des statuts 42

- Au chargement du holygraph : `GET /me/projects` (endpoint à créer côté backend, proxy vers `/v2/me/projects_users`).
- Réponse cachée 5 min côté client.
- Bouton "Rafraîchir" manuel disponible.

```
GET /me/projects
→ 200 {
  projects: {
    [slug]: {
      status: 'finished' | 'in_progress' | 'waiting_for_correction',
      validated: boolean,
      final_mark: number | null,
      retried: number
    }
  }
}
```

## Performance

- 50 îles × Canvas 60 fps : trivial même sur mobile.
- Aurora animée : un seul shader-like via gradient + sin/cos sur 1 frame sur 2 (30 fps suffit pour un effet doux).
- Particules : pool de 200 max, pas de création/destruction par frame.
- Désactivable via `settings.reducedMotion` (déjà dans le schema). En mode réduit, l'aurora devient statique et les particules disparaissent.

## Accessibilité

- Pour le clavier / lecteur d'écran : une **vue alternative en liste** (`?view=list`) avec exactement les mêmes données et actions. Toggle dans les paramètres ou détecté automatiquement (`prefers-reduced-motion`, `nav-via-keyboard`).
- Contraste WCAG AA respecté pour le texte des panneaux.
- Tab order : îles dans l'ordre du cursus.

## Mock data pour développer sans backend

Un fichier `src/holygraph/__mock__/projects.ts` exporte ~10 projets fixtures avec coords. Permet de développer le rendu avant que l'API backend existe.
