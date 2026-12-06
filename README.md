# O'Stages

Application de gestion de stages et planifications de soutenances réalisée dans le cadre de la SAE de troisième de BUT Informatique à [l'IUT d'Orléans](https://www.univ-orleans.fr/fr/iut-orleans) au profit des départements Informatique et de Chimie.

## Fonctionnalités principales

_Au stade actuel du développement, l'application permet :_

- Commun
  - Connexion à l'application
  - Changement de mot de passe une fois connecté
  - Changement de département/année universitaire
- Recherche de stages/alternances
  - Liste des recherches créées (étudiants et enseignants)
  - Création d'une recherche
    - Sélection et création d'une entreprise
    - Saisie des informations de la recherche (intitulé, description)
  - Modification d'une recherche
    - Gestion des événements (entretiens, envoi de CV, refus, etc.)
    - Ajout de documents (CV, lettre de motivation, etc.)
  - Suppression d'une recherche
- Administration 
  - Gestion des départements
    - Création, suppression et modification
    - Gestion du secretariat
  - Gestion des administrateurs

_Il est prévu dans la seconde partie de la SAE de se concentrer sur la planification des soutenances._

## Technologies utilisées

![Liste des technologies utilisées](.github/readme/technologies.png)

## Installation

> [!NOTE]
> Assurez-vous d'avoir installé [git](https://git-scm.com/install/), [Docker](https://www.docker.com) et [pnpm](https://pnpm.io/installation) (avec Node.js >= 26) avant de continuer.

1. Clonez le dépôt GitHub :

```bash
git clone https://github.com/QuentinChaufour/SAE_BUT3.git
```

2. Téléchargez les dépendances du projet :

```bash
cd SAE_BUT3/
pnpm install
```

3. Copier le fichier `.env.example` en `.env` et modifiez les variables d'environnement si nécessaire :

```bash
cp .env.example .env
```

<details>
<summary>Explications des variables d'environnement</summary>

- `POSTGRES_PASSWORD` : Mot de passe de la base de données PostgreSQL.
- `POSTGRES_USER` : Nom d'utilisateur de la base de données PostgreSQL.
- `POSTGRES_DB` : Nom de la base de données PostgreSQL.
- `NUXT_SESSION_SECRET` : Clé secrète pour la gestion des sessions dans l'application Nuxt. Doit faire au moins 32 caractères.
</details>

4. Compilez l'application :

```bash
pnpm run dev:build
```

5. Lancez l'application avec Docker Compose :

```bash
pnpm run dev
```

6. Lancez les migrations de la base de données :

```bash
pnpm run dev:migrate
```

7. Accédez à l'application via votre navigateur à l'adresse [http://localhost:3000](http://localhost:3000).

8. Pour arrêter l'application, utilisez `CTRL+C` ou la commande suivante :

```bash
pnpm run dev:down
```

## Données de test

Il est possible de remplir la base de données avec des données de test en exécutant la commande suivante :

```bash
pnpm run dev:populate
```

Un certain nombre d'utilisateurs seront créés, avec les identifiants suivants : 

| Rôle | Identifiant | Mot de passe |
|-------|--------------|--------------|
| Étudiant | `o12345678` | `password` |
| Enseignant | `p1001` | `password` |
| Secrétaire | `p9002` | `password` |
| Administrateur | `p9001` | `password` |

