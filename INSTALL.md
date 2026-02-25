# Installation — FakeBook TP OWASP

## Prérequis

- [Docker](https://docs.docker.com/get-docker/) ≥ 20
- [Docker Compose](https://docs.docker.com/compose/install/) ≥ 2
- Git

Vérifier que Docker tourne :

```bash
docker info
```

---

## 1. Récupérer le projet

```bash
git clone <url-du-dépôt>
cd tp-owasp
git checkout nodejs
```

---

## 2. Lancer les conteneurs

```bash
docker-compose up -d
```

Docker va construire et démarrer trois services :

| Service | Description | Port exposé |
|---------|-------------|-------------|
| `app` | Application Node.js/Express | 3100 |
| `db` | MySQL 8.0 | 3306 |
| `phpmyadmin` | Interface BDD | 8080 |

> La base de données est initialisée automatiquement au premier démarrage via `src/init.sql` (schéma + données de test).

---

## 3. Vérifier que tout tourne

```bash
docker-compose ps
```

Tous les services doivent afficher l'état `running`. Si le service `app` redémarre en boucle, attendre quelques secondes que la base de données soit prête (healthcheck en place).

Consulter les logs si nécessaire :

```bash
docker-compose logs app
docker-compose logs db
```

---

## 4. Accéder à l'application

| URL | Description |
|-----|-------------|
| http://127.0.0.1:3100 | Application FakeBook |
| http://127.0.0.1:8080 | phpMyAdmin |

---

## 5. Comptes de test

| Email | Mot de passe | Rôle |
|-------|-------------|------|
| admin@example.com | admin123 | admin |
| alice@example.com | alice456 | user |
| bob@example.com | bob789 | user |

---

## Commandes utiles

| Commande | Description |
|----------|-------------|
| `docker-compose up -d` | Démarrer tous les services en arrière-plan |
| `docker-compose down` | Arrêter et supprimer les conteneurs |
| `docker-compose down -v` | Arrêter et supprimer les conteneurs + la BDD |
| `docker-compose restart app` | Redémarrer uniquement l'application |
| `docker-compose logs -f app` | Suivre les logs de l'application en temps réel |
| `docker-compose build app` | Reconstruire l'image de l'application |

---

## Réinitialiser la base de données

Pour repartir d'une BDD vierge :

```bash
docker-compose down -v
docker-compose up -d
```

Le volume `db_data` est supprimé, MySQL réimporte `src/init.sql` au redémarrage.
