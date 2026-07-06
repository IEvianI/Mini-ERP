# Mini ERP - Gestion de stocks

Application web de gestion de stocks : catalogue produits, mouvements de stock, alertes de réapprovisionnement et commandes fournisseurs.

## Fonctionnalités

- **Dashboard** : indicateurs clés (produits référencés, unités en stock, valeur du stock, alertes), graphique des entrées/sorties sur 7 jours, derniers mouvements
- **Produits** : CRUD complet, recherche par nom ou référence, filtre par catégorie, export CSV du catalogue
- **Mouvements de stock** : entrées, sorties et ajustements d'inventaire avec motif et historique filtrable — le stock ne peut jamais devenir négatif
- **Alertes stock bas** : chaque produit a un seuil d'alerte configurable, les produits sous le seuil remontent sur le dashboard
- **Commandes fournisseurs** : création avec plusieurs lignes, suivi du statut (en attente / reçue / annulée), la réception incrémente automatiquement le stock et trace un mouvement d'entrée
- **Catégories & fournisseurs** : gestion complète avec compteur de produits associés

## Stack technique

| Côté | Techno |
|---|---|
| Frontend | React 19 + Vite, React Router |
| Backend | Node.js / Express |
| Base de données | SQLite via le module natif `node:sqlite` (zéro dépendance native) |
| Tests | `node --test` + Supertest |

## Prérequis

- Node.js **24 ou plus** (le projet utilise le module natif `node:sqlite`)

## Installation

```bash
git clone https://github.com/IEvianI/Mini-ERP.git
cd Mini-ERP

# Backend
cd server
npm install
npm run seed   # données de démonstration
npm run dev    # API sur http://localhost:3001

# Frontend (dans un second terminal)
cd client
npm install
npm run dev    # interface sur http://localhost:5173
```

Le frontend proxifie les appels `/api` vers le backend (voir `client/vite.config.js`).

## Tests

```bash
cd server
npm test
```

Les tests d'intégration couvrent le CRUD produits, les règles de gestion des mouvements (stock insuffisant, types invalides) et le cycle de vie complet d'une commande fournisseur. Ils tournent sur une base SQLite en mémoire.

## API

| Méthode | Route | Description |
|---|---|---|
| GET | `/api/products` | Liste des produits (`?search=`, `?category_id=`, `?low_stock=true`) |
| POST / PUT / DELETE | `/api/products(/:id)` | CRUD produit |
| GET | `/api/products/export/csv` | Export CSV du catalogue |
| GET / POST | `/api/movements` | Historique et création de mouvements (IN / OUT / ADJUST) |
| GET / POST / PUT / DELETE | `/api/categories(/:id)` | CRUD catégories |
| GET / POST / PUT / DELETE | `/api/suppliers(/:id)` | CRUD fournisseurs |
| GET / POST | `/api/orders` | Commandes fournisseurs |
| POST | `/api/orders/:id/receive` | Réception : met à jour le stock |
| POST | `/api/orders/:id/cancel` | Annulation d'une commande en attente |
| GET | `/api/stats` | Indicateurs du dashboard |

## Structure du projet

```
├── client/          # Frontend React (Vite)
│   └── src/
│       ├── components/   # Layout, Modal
│       └── pages/        # Dashboard, Produits, Mouvements, Commandes…
└── server/          # API Express
    ├── src/
    │   ├── routes/       # Un routeur par ressource
    │   ├── db.js         # Connexion + schéma SQLite
    │   └── seed.js       # Données de démonstration
    └── tests/            # Tests d'intégration
```

## Pistes d'amélioration

- Authentification et gestion des rôles (admin / opérateur)
- Pagination côté serveur pour les gros catalogues
- Historique de valorisation du stock dans le temps
- Import CSV de produits
