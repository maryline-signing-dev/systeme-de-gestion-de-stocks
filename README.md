# SPADS — Backend de gestion de stock

SPADS est une API d’aide à la décision pour gérer les produits et les mouvements de stock, calculer les disponibilités et analyser les risques de rupture.

## Fonctionnalités

- Authentification par sessions opaques persistées en base, avec expiration et révocation.
- Gestion des utilisateurs, rôles et permissions avec contrôles RBAC et ABAC.
- Consultation transversale des utilisateurs, rôles, permissions, produits et flux : recherche, filtres autorisés, tri, pagination et regroupement.
- Gestion des produits et de leurs autorisations de réception et de livraison.
- Enregistrement et suivi des flux planifiés, en cours, réalisés ou annulés.
- Calcul à la demande de la disponibilité passée, courante ou projetée.
- Analyse des ruptures certaines et estimées, et de la rotation automatique ou sur une période personnalisée.

Les calculs de disponibilité, de rupture et de rotation ne sont pas enregistrés en base. Le système ne déclenche ni commande ni mouvement physique.

## Technologies et prérequis

- Node.js `20.19+`, `22.12+` ou `24+`.
- npm, fourni avec Node.js.
- MariaDB ou MySQL en fonctionnement.
- Git, pour cloner le dépôt.

Le projet utilise TypeScript strict, Express 5, Prisma 7, Zod et bcrypt. **Aucun environnement Python (`venv`) n’est requis** : ce dépôt est un projet Node.js. `npm install` installe ses dépendances dans `node_modules`.

## 1. Récupérer le projet

Ouvrir un terminal et exécuter les commandes correspondant au système utilisé.

### Windows — PowerShell

```powershell
git clone https://github.com/maryline-signing-dev/systeme-de-gestion-de-stocks.git Projet_Gestion_Stock
Set-Location Projet_Gestion_Stock
```

Si le dépôt est déjà présent sur l’ordinateur, ne pas le cloner une seconde fois : ouvrir le terminal dans le dossier du projet et continuer à l’étape 2.

Dans PowerShell, utiliser `npm.cmd` et `npx.cmd` si l’exécution de `npm.ps1` ou `npx.ps1` est bloquée par la stratégie d’exécution.

### Windows — Invite de commandes (cmd.exe)

```bat
git clone https://github.com/maryline-signing-dev/systeme-de-gestion-de-stocks.git Projet_Gestion_Stock
cd /d Projet_Gestion_Stock
```

### Linux ou macOS — Terminal

```bash
git clone https://github.com/maryline-signing-dev/systeme-de-gestion-de-stocks.git Projet_Gestion_Stock
cd Projet_Gestion_Stock
```

## 2. Vérifier Node.js et installer les dépendances

Le projet requiert une version de Node.js prise en charge par Prisma 7. Vérifier les versions installées :

| Système | Commandes |
| --- | --- |
| PowerShell | `node --version` puis `npm.cmd --version` |
| cmd.exe | `node --version` puis `npm --version` |
| Linux / macOS | `node --version` puis `npm --version` |

Si `node --version` affiche une version inférieure à `20.19`, installer Node.js `20.19+`, `22.12+` ou `24+`, puis rouvrir le terminal.

Installer les dépendances depuis la racine du dépôt :

| Système | Commande |
| --- | --- |
| PowerShell | `npm.cmd ci` |
| cmd.exe | `npm ci` |
| Linux / macOS | `npm ci` |

## 3. Démarrer et préparer MariaDB/MySQL

Avant de continuer, vérifier que le serveur MariaDB/MySQL est installé et démarré.

- **Windows :** ouvrir `services.msc`, puis démarrer le service MariaDB ou MySQL installé.
- **macOS avec Homebrew :** `brew services start mariadb` (si MariaDB a été installé avec Homebrew).
- **Linux avec systemd :** `sudo systemctl start mariadb` ou `sudo systemctl start mysql`, selon le service installé.

Créer une base et un utilisateur dédiés au projet. La commande `mysql` doit être disponible dans le terminal; sous Windows, elle peut s’appeler `mysql.exe`.

```text
mysql -u root -p
```

Après avoir saisi le mot de passe administrateur de la base, exécuter ces instructions SQL dans le client MySQL. Remplacer `CHANGE_ME` par un mot de passe de base solide, puis quitter le client avec `exit`.

```sql
CREATE DATABASE gestock_base CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'spads_user'@'localhost' IDENTIFIED BY 'CHANGE_ME';
GRANT ALL PRIVILEGES ON gestock_base.* TO 'spads_user'@'localhost';
```

Si la base ou l’utilisateur existent déjà, ne pas recréer ni écraser les données : réutiliser leurs paramètres de connexion.

## 4. Configurer `.env`

Créer le fichier local `.env` à partir du modèle, puis l’ouvrir pour modifier ses valeurs.

| Système | Commandes |
| --- | --- |
| PowerShell | `Copy-Item .env.example .env` puis `notepad.exe .env` |
| cmd.exe | `copy .env.example .env` puis `notepad .env` |
| Linux / macOS | `cp .env.example .env` puis `nano .env` |

Renseigner les variables de base de données avec les identifiants créés à l’étape précédente. `DATABASE_URL` et les cinq variables `DATABASE_*` doivent toutes pointer vers la même base. Si le mot de passe contient des caractères réservés à une URL, encoder ces caractères dans `DATABASE_URL`.

Remplacer toutes les valeurs `CHANGE_ME`. Choisir un mot de passe unique pour le Superadministrateur et inscrire la même adresse et le même mot de passe dans les variables `BOOTSTRAP_SUPERADMIN_*` et `SPADS_SUPERADMIN_*` lors du premier démarrage.

Le fichier `.env` est ignoré par Git. Ne jamais remplacer `.env.example` par de vrais secrets ni publier le contenu de `.env`.

### Variables disponibles

| Variable | Rôle |
| --- | --- |
| `NODE_ENV` | Environnement d’exécution, par exemple `development` |
| `PORT` | Port HTTP; valeur par défaut `3000` |
| `DATABASE_HOST` | Hôte du serveur MariaDB/MySQL |
| `DATABASE_PORT` | Port de la base; généralement `3306` |
| `DATABASE_USER` | Utilisateur de la base utilisé par l’application |
| `DATABASE_PASSWORD` | Mot de passe de cet utilisateur |
| `DATABASE_NAME` | Nom de la base utilisée par l’application |
| `DATABASE_URL` | URL de connexion utilisée par Prisma CLI |
| `SESSION_INACTIVITY_MS` | Durée d’inactivité maximale en millisecondes; défaut `1800000` (30 minutes) |
| `SESSION_MAX_AGE_MS` | Durée absolue maximale d’une session en millisecondes; défaut `28800000` (8 heures) |
| `BOOTSTRAP_SUPERADMIN_NAME` | Nom du premier Superadministrateur, bootstrap initial seulement |
| `BOOTSTRAP_SUPERADMIN_EMAIL` | Adresse du premier Superadministrateur, bootstrap initial seulement |
| `BOOTSTRAP_SUPERADMIN_PASSWORD` | Mot de passe du premier Superadministrateur, bootstrap initial seulement |
| `SPADS_SUPERADMIN_EMAIL` | Adresse du Superadministrateur utilisée pour les tests et l’initialisation ultérieure des permissions |
| `SPADS_SUPERADMIN_PASSWORD` | Mot de passe utilisé par les tests d’intégration et les essais locaux |

Le mot de passe du Superadministrateur doit contenir au moins 8 caractères, une majuscule, un chiffre et un caractère spécial.

## 5. Appliquer les migrations et initialiser les données

Exécuter les commandes suivantes depuis la racine du projet. Sous PowerShell, utiliser les commandes `.cmd` indiquées.

| Action | PowerShell | cmd.exe, Linux et macOS |
| --- | --- | --- |
| Appliquer les migrations existantes | `npx.cmd prisma migrate deploy` | `npx prisma migrate deploy` |
| Générer le client Prisma | `npx.cmd prisma generate` | `npx prisma generate` |
| Initialiser les rôles et permissions | `npm.cmd run seed:auth` | `npm run seed:auth` |
| Charger les 10 produits de démonstration | `npm.cmd run seed:products` | `npm run seed:products` |

Pour la **première installation**, renseigner `BOOTSTRAP_SUPERADMIN_NAME`, `BOOTSTRAP_SUPERADMIN_EMAIL` et `BOOTSTRAP_SUPERADMIN_PASSWORD` dans `.env`. Utiliser la même adresse et le même mot de passe dans `SPADS_SUPERADMIN_EMAIL` et `SPADS_SUPERADMIN_PASSWORD`, puis lancer `seed:auth`. Une fois le compte créé, retirer les trois variables `BOOTSTRAP_SUPERADMIN_*` de `.env`; conserver les variables `SPADS_SUPERADMIN_*` uniquement pour les tests et le développement local.

Le script `seed:auth` crée les rôles `Superadministrateur`, `Administrateur` et `visiteur`, initialise les permissions et crée le premier compte Superadministrateur. Il peut être relancé sans recréer de compte si `SPADS_SUPERADMIN_EMAIL` correspond au Superadministrateur existant. Le rôle Administrateur est préparé, mais aucun compte ne le reçoit automatiquement.

`seed:products` ajoute des produits d’exemple en contexte camerounais, avec des prix en FCFA. Il n’efface pas et ne met pas à jour les produits existants.

### Créer une migration en développement

Après une modification de `prisma/schema.prisma`, créer et appliquer la migration avec `migrate dev`, puis générer le client. Sous PowerShell :

```powershell
npx.cmd prisma migrate dev --name nom_de_migration
npx.cmd prisma generate
```

Sous cmd.exe, Linux ou macOS, remplacer `npx.cmd` par `npx`.

## 6. Démarrer l’API

| Système | Développement | Compilation | Démarrer la version compilée |
| --- | --- | --- | --- |
| PowerShell | `npm.cmd run dev` | `npm.cmd run build` | `npm.cmd start` |
| cmd.exe | `npm run dev` | `npm run build` | `npm start` |
| Linux / macOS | `npm run dev` | `npm run build` | `npm start` |

L’API écoute sur `http://localhost:3000` par défaut. Modifier `PORT` dans `.env` pour utiliser un autre port.

## Fonctionnalités implémentées

L’API fournit l’authentification et la gestion des accès; les modules Produits et Flux; les calculs de disponibilité passée, actuelle et future; l’analyse des ruptures certaines ou estimées; et l’analyse de rotation automatique ou sur une période choisie. Les routes métier sont protégées par des permissions. Les sessions utilisent des jetons opaques stockés en base, et les mots de passe sont hachés. Les rôles `Superadministrateur` et `Administrateur` sont uniques; le Superadministrateur ne peut pas être désactivé ni renommé.

Les produits peuvent être désactivés, archivés et restaurés sans effacer leur historique. Les flux annulés sont conservés. Les flux planifiés sont modifiables; les flux en cours ne peuvent être que terminés ou annulés; les flux terminés ou annulés sont définitifs. Un produit ayant des flux planifiés ou en cours ne peut pas être désactivé ni archivé.

## Tests et vérifications

| Vérification | PowerShell | cmd.exe, Linux et macOS |
| --- | --- | --- |
| Compiler TypeScript | `npm.cmd run build` | `npm run build` |
| Tests unitaires | `npm.cmd test` | `npm test` |
| Tests d’intégration HTTP et base | `npm.cmd run test:integration` | `npm run test:integration` |
| Valider le schéma Prisma | `npx.cmd prisma validate` | `npx prisma validate` |
| Vérifier l’état des migrations | `npx.cmd prisma migrate status` | `npx prisma migrate status` |

Les tests d’intégration utilisent `SPADS_SUPERADMIN_EMAIL` et `SPADS_SUPERADMIN_PASSWORD`. Ils appellent les routes HTTP, créent des données temporaires et les nettoient. Les lancer uniquement sur une base de développement ou de test, jamais sur une base de production.
