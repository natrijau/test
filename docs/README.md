# Documentation Bankiz

Documentation technique de la plateforme Bankiz et de son extension 42.

## Sommaire

| # | Document | Sujet |
|---|---|---|
| 01 | [Architecture](01-architecture.md) | Vue d'ensemble : noyau local + extension 42 hybride |
| 02 | [Authentification 42](02-auth-42.md) | OAuth via l'intra, backend proxy, sessions |
| 03 | [Base de données](03-database.md) | Schéma Postgres, indexation, synchronisation IndexedDB ↔ central |
| 04 | [API Bibliothèque](04-library-api.md) | Endpoints REST pour la bibliothèque publique de cartes |
| 05 | [Holygraph banquise](05-holygraph-banquise.md) | Visualisation gamifiée des cursus 42 |
| 06 | [Contributeurs](06-contributors.md) | Workflow multi-contributeurs, modération, rôles |
| 07 | [Pipeline n8n](07-n8n-pipeline.md) | Génération automatisée de cartes depuis les sujets |
| 08 | [Roadmap](08-roadmap.md) | Plan de mise en œuvre par étapes |

## Principes directeurs

1. **Le SRS reste 100% local.** Les intervalles, ease, échéances, logs de revue ne quittent pas le navigateur. La promesse initiale de Bankiz est tenue.
2. **La bibliothèque 42 est lue, pas synchronisée.** L'utilisateur **importe** une carte de la bibliothèque centrale dans son IndexedDB local. Une fois importée, elle vit sa vie locale.
3. **Backend minimal, surface réduite.** Auth 42 + lecture de la bibliothèque + endpoint admin pour l'ingestion. Pas de profil utilisateur côté serveur.
4. **n8n est externe.** Pipeline de génération de cartes complètement séparé, ne parle au backend que via une API admin.
5. **Banquise partout.** L'identité visuelle (bleus froids, accent aurora, serif pour le contenu de cartes) s'applique à la bibliothèque et au holygraph original.
