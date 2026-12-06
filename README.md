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

### Routes disponibles 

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

## Produits et flux

Après le déploiement des migrations, initialisez les permissions métier avec `npm run seed:auth`. Le script reconnaît le Superadministrateur local via `SPADS_SUPERADMIN_EMAIL`; les permissions Produits, Flux et analyses de stock sont accordées aux rôles Superadministrateur et Administrateur. L'attribution du rôle Administrateur à un compte reste une opération explicite du Superadministrateur.

`npm run seed:products` ajoute, sans supprimer ni modifier les données existantes, les dix produits de démonstration prévus pour un contexte camerounais. Les désignations similaires restent permises; le catalogue ne force pas une unicité que le besoin métier ne demande pas.

| Méthode | Route | Accès |
| --- | --- | --- |
| `GET` | `/products` (page, limit, search, status, sortBy, sortOrder) | `consulter les produits` |
| `GET` | `/products/:idProduct` | `consulter les produits` |
| `POST`, `PUT` | `/products`, `/products/:idProduct` | `gérer les produits` |
| `PATCH` | `/products/:idProduct/status` avec `ACTIVE` ou `INACTIVE` | `gérer les produits` |
| `PATCH` | `/products/:idProduct/archive` | `gérer les produits` |
| `PATCH` | `/products/:idProduct/restore` | `gérer les produits` |
| `GET` | `/flows` (page, limit, productId, type, status, from, to, sortOrder) | `consulter les flux` |
| `GET` | `/flows/:idFlow` | `consulter les flux` |
| `POST`, `PUT` | `/flows`, `/flows/:idFlow` | `gérer les flux` |
| `PATCH` | `/flows/:idFlow/status` avec `IN_PROGRESS`, `COMPLETED` ou `CANCELLED` | `gérer les flux` |
| `PATCH` | `/flows/:idFlow/cancel` | `gérer les flux` |

Un produit actif doit également autoriser le sens demandé pour recevoir un flux, et un flux planifié ne peut passer en cours si le produit a depuis été désactivé ou si le sens a été interdit. Un produit avec des flux planifiés ou en cours ne peut être ni désactivé ni archivé. Une désignation proche renvoie `409` avec le produit correspondant; le client peut renvoyer la création avec `confirmSimilarDesignation: true` après confirmation de l'utilisateur. Un flux est conservé même lorsqu'il est annulé. Les flux planifiés sont modifiables; les flux en cours peuvent seulement être terminés ou annulés; les états terminés et annulés sont définitifs. Un produit archivé peut être restauré en état actif. Les quantités de flux sont enregistrées sans calculer ni figer un stock résultant.

## Disponibilité, rupture et rotation — Phase 3

Ces calculs sont réalisés à la demande et ne sont pas enregistrés en base.

| Méthode | Route | Accès | Paramètres |
| --- | --- | --- | --- |
| `GET` | `/availability/:idProduct` | `consulter la disponibilité` | `at` facultatif (date ISO) ; absent = maintenant |
| `GET` | `/ruptures/:idProduct` | `consulter les ruptures` | automatique par défaut, ou `mode=custom&from=AAAA-MM-JJ&to=AAAA-MM-JJ` |
| `GET` | `/rotation/:idProduct` | `analyser la rotation` | automatique par défaut, ou `mode=custom&from=AAAA-MM-JJ&to=AAAA-MM-JJ` |

La disponibilité passée utilise les mouvements réalisés; la disponibilité courante part du stock de référence et applique les flux réalisés. Une date future applique chronologiquement les flux réalisés, planifiés et en cours jusqu'à cette date. Les sorties qui font passer le stock sous zéro sont signalées comme ruptures, même si une entrée ultérieure le rétablit. L'analyse de rupture sépare les ruptures réalisées, les ruptures futures certaines liées aux flux connus et une estimation par consommation nette moyenne. La rotation présente entrées, sorties, consommation nette moyenne, dispersion quotidienne et période observée. L'historique est déclaré insuffisant pour estimer une échéance lorsqu'il couvre moins de 14 jours, comporte moins de 3 sorties réalisées ou moins de 2 jours de sortie distincts. Ce seuil explicite sert à éviter une estimation à partir d'un historique trop faible.

## Développement et vérifications

```bash
npm run dev
npm run build
npm test
npm run test:integration
```

`npm test` compile le projet puis exécute les tests unitaires d'authentification et d'autorisation. `npm run test:integration` exerce les routes HTTP, contrôleurs, middlewares et services Produits, Flux, Disponibilité, Rupture et Rotation contre la base configurée; il utilise `SPADS_SUPERADMIN_EMAIL` et `SPADS_SUPERADMIN_PASSWORD`, crée des données de test temporaires puis les supprime. À exécuter uniquement sur une base locale ou de test, jamais sur une base contenant des données de production.
