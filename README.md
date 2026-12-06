# SPADS — Backend de gestion des stocks

API d'aide à la décision pour le suivi des stocks, développée avec Node.js, TypeScript, Express 5 et Prisma 7 (MariaDB/MySQL).

## Configuration

Créer un fichier `.env` local, non versionné, avec les paramètres de connexion utilisés par l'application et Prisma :

```dotenv
PORT=3000
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_USER=...
DATABASE_PASSWORD=...
DATABASE_NAME=...
DATABASE_URL="mysql://..."
SESSION_INACTIVITY_MS=1800000
SESSION_MAX_AGE_MS=28800000
```

`DATABASE_URL` sert aux commandes Prisma. L'application se connecte avec `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD` et `DATABASE_NAME`. Les durées de session sont exprimées en millisecondes : 30 minutes d'inactivité et 8 heures de durée absolue par défaut.

Installer les dépendances et appliquer les migrations existantes :

```bash
npm install
npx prisma migrate deploy
npx prisma generate
```

## Initialiser les accès

Sur une première installation, définir temporairement `BOOTSTRAP_SUPERADMIN_NAME`, `BOOTSTRAP_SUPERADMIN_EMAIL` et `BOOTSTRAP_SUPERADMIN_PASSWORD` dans le `.env` local ou dans l'environnement du processus, puis lancer :

```bash
npm run seed:auth
```

Le mot de passe doit contenir au moins 8 caractères, une majuscule, un chiffre et un caractère spécial. Le script transactionnel prépare les rôles `Superadministrateur`, `Administrateur` et `visiteur`, les permissions de gestion des accès, puis crée le compte Superadministrateur initial. Il n'écrase aucun compte et refuse d'en créer un second. Après l'initialisation, retirez les variables `BOOTSTRAP_SUPERADMIN_*`. Pour les tests locaux et les essais HTTPie, vous pouvez conserver `SPADS_SUPERADMIN_EMAIL` et `SPADS_SUPERADMIN_PASSWORD` dans le `.env`; ces identifiants sont ignorés par Git et ne doivent jamais être copiés dans le dépôt.

Le rôle `visiteur` doit exister pour créer un utilisateur sans fournir de `roleId`. À défaut, l'API refuse la création.

## Authentification et autorisations

L'API utilise des jetons opaques persistés dans la table `Session`, transmis avec `Authorization: Bearer <jeton>`. Les sessions sont révoquées à la déconnexion, à la désactivation du compte, à l'expiration absolue ou après inactivité.

Les permissions effectives réunissent les permissions héritées des rôles actifs (RBAC) et les permissions attribuées directement à l'utilisateur (ABAC). Les routes de gestion des utilisateurs, rôles et permissions exigent également le rôle actif `Superadministrateur` et la permission de gestion correspondante. Les rôles `Superadministrateur` et `Administrateur` sont uniques; le rôle Superadministrateur ne peut pas être désactivé ni renommé.

### Routes disponibles — Phase 1

| Méthode | Route | Accès |
| --- | --- | --- |
| `POST` | `/auth/login` | Public; crée une session |
| `POST` | `/auth/logout` | Session authentifiée; révoque la session |
| `GET` | `/auth/me` | Session authentifiée; retourne le profil et les permissions effectives |
| `GET`, `POST` | `/users` | Superadministrateur + `gérer les utilisateurs` |
| `GET` | `/users/search?name=...` | Superadministrateur + `gérer les utilisateurs` |
| `GET`, `PUT` | `/users/:idUser` | Superadministrateur + `gérer les utilisateurs` |
| `PATCH` | `/users/:idUser/disable`, `/users/:idUser/enable` | Superadministrateur + `gérer les utilisateurs` |
| `POST`, `DELETE` | `/users/:idUser/roles`, `/users/:idUser/roles/:roleId` | Superadministrateur + `gérer les utilisateurs` |
| `POST`, `DELETE` | `/users/:idUser/permissions`, `/users/:idUser/permissions/:permissionId` | Superadministrateur + `gérer les utilisateurs` |
| `GET`, `POST`, `PUT`, `PATCH` | `/roles` et `/roles/:idRole/...` | Superadministrateur + `gérer les rôles` |
| `GET`, `POST`, `PUT` | `/permissions` et `/permissions/:idPerm` | Superadministrateur + `gérer les permissions` |

Les associations de permissions à un rôle utilisent `POST /roles/:idRole/permissions` avec `{ "permissionId": "..." }` et `DELETE /roles/:idRole/permissions/:permissionId`.

Les erreurs d'accès renvoient `401` si la session est absente ou invalide, et `403` si le rôle ou la permission exigés manquent. Les entrées sont validées avec Zod.

## Développement et vérifications

```bash
npm run dev
npm run build
npm test
npm run test:integration
```

`npm test` compile le projet puis exécute les tests unitaires d'authentification et d'autorisation. `npm run test:integration` exerce les routes HTTP, contrôleurs, middlewares et services avec la base configurée; il utilise `SPADS_SUPERADMIN_EMAIL` et `SPADS_SUPERADMIN_PASSWORD` si un Superadministrateur existe déjà, crée des données de test temporaires puis les supprime. À exécuter uniquement sur une base locale ou de test, jamais sur une base contenant des données de production.
