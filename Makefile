# Makefile pour Bankiz
# Variables
NPM ?= npm
DOCKER ?= docker
PORT ?= 5173
NODE_ENV ?= development

.PHONY: install dev test build clean docker-build docker-run docker-clean fclean help

# Installation des dépendances
install:
	@echo "Installation des dépendances..."
	$(NPM) install
	@echo "Installation terminée."

# Lancement du serveur de développement
dev: install
	@echo "Lancement du serveur de développement sur www.localhost:5173"
	$(NPM) run dev

# Exécution des tests
test: install
	@echo "Exécution des tests..."
	$(NPM) test

# Construction de la version de production
build: install
	@echo "Construction de la version de production..."
	$(NPM) run build

# Nettoyage des dossiers générés
clean:
	@echo "Nettoyage des dossiers node_modules et dist..."
	rm -rf node_modules dist

# Construction de l'image Docker
docker-build:
	@echo "Construction de l'image Docker..."
	$(DOCKER) build -t bankiz .

# Lancement du conteneur Docker en mode développement
docker-run:
	@echo "Lancement du conteneur Docker sur le port $(PORT)..."
	$(DOCKER) run --rm -p $(PORT):$(PORT) -it bankiz

# Nettoyage des conteneurs et images Docker
docker-clean:
	@echo "Nettoyage des conteneurs et images Docker..."
	$(DOCKER) stop $$($(DOCKER) ps -q --filter ancestor=bankiz) 2>/dev/null || true
	$(DOCKER) rm $$($(DOCKER) ps -aq --filter ancestor=bankiz) 2>/dev/null || true
	$(DOCKER) rmi bankiz 2>/dev/null || true

# Nettoyage complet (conteneurs, images Bankiz + prune Docker)
fclean: docker-clean
	@echo "Suppression des images Docker non utilisées..."
	$(DOCKER) image prune -f
	@echo "Nettoyage complet terminé."

# Cible par défaut (affiche l'aide)
help:
	@echo "Makefile pour Bankiz - Commandes disponibles :"
	@echo "  make install       - Installe les dépendances"
	@echo "  make dev           - Lance le serveur de développement"
	@echo "  make test          - Exécute les tests unitaires"
	@echo "  make build         - Construit la version de production"
	@echo "  make clean         - Nettoie les dossiers générés"
	@echo "  make docker-build  - Construit l'image Docker"
	@echo "  make docker-run    - Lance le conteneur Docker"
	@echo "  make docker-clean  - Nettoie les conteneurs et images Docker"
	@echo "  make fclean        - Nettoyage complet + prune des images Docker"
	@echo "  make help          - Affiche cette aide"

.DEFAULT_GOAL := help
