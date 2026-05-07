# Makefile pour Bankiz
# Variables
NPM ?= npm
DOCKER ?= docker compose
PORT ?= 5173
NODE_ENV ?= development

.PHONY: install dev test build clean docker-build docker-run docker-clean

# Installation des dépendances
install:
	$(NPM) install

# Lancement du serveur de développement
dev:
	@echo "Assurez-vous d'avoir toutes les dépendances avec 'make install'"
	$(NPM) run dev

# Exécution des tests
test: install
	$(NPM) run test

# Construction de la version de production
build:
	@echo "Assurez-vous d'avoir toutes les dépendances avec 'make install'"
	$(NPM) run build

# Nettoyage des dossiers générés
clean:
	@echo "Nettoyage des dossiers node_modules et dist..."
	rm -rf node_modules dist


# Build des images Docker
docker-build:
	$(DOCKER) build --no-cache

# Lancement des conteneurs Docker
docker-up:
	$(DOCKER) up --remove-orphans --menu

# Affichage des logs des conteneurs Docker
docker-logs:
	$(DOCKER) logs -f

# Arrêt des conteneurs Docker
docker-stop:
	$(DOCKER) stop

# Arrêt et suppression des conteneurs Docker
docker-down:
	@echo "Arrêt et suppression des conteneurs Docker..."
	$(DOCKER) down

# Nettoyage des conteneurs et images Docker
docker-clean:
	@echo "Nettoyage des conteneurs, images et volumes Docker..."
	$(DOCKER) down -v --rmi local


# Cible par défaut (affiche l'aide)
help:
	@echo "\n# Makefile pour Bankiz - Commandes disponibles :\n"
	@echo "  make help          - Affiche cette aide"
	@echo "\n## Installation et développement local avec npm :\n"
	@echo "  make install       - Installe les dépendances"
	@echo "  make dev           - Lance le serveur de développement"
	@echo "  make test          - Exécute les tests unitaires"
	@echo "  make build         - Construit la version de production"
	@echo "  make clean         - Nettoie les dossiers générés"
	@echo "\n## Installation et développement avec Docker :\n"
	@echo "  make docker-build  - Build les images Docker sans cache"
	@echo "  make docker-up     - Lance les conteneurs Docker"
	@echo "  make docker-logs   - Affiche les logs des conteneurs Docker"
	@echo "  make docker-stop   - Arrête les conteneurs Docker"
	@echo "  make docker-down   - Arrête et supprime les conteneurs Docker"
	@echo "  make docker-clean  - Nettoie les conteneurs, images et volumes Docker"

.DEFAULT_GOAL := help
