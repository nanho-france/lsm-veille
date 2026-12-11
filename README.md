# LSM Veille – Veille concurrentielle pour La Seine Musicale

Workshop M2 Data & Customer Experience, décembre 2026.

Équipe : Christopher Maïga, Eugène Nana, Yacouba Baba, Jessica Jullien, Myriam Trojette.

## Problématique

Comment permettre à La Seine Musicale de suivre la programmation, les prix et le remplissage de ses concurrents (Philharmonie de Paris, Théâtre des Champs-Élysées, Dôme de Paris, Accor Arena), avec des données comparables d'une salle à l'autre, pour mieux décider de sa programmation et de ses prix ?

## Contenu du dépôt

| Dossier | Contenu |
|---|---|
| `donnees/` | `Fiche audit La Seine Musicale.xlsx` (audit de la salle de référence, 8 onglets) ; `Donnees LSM Veille.xlsx` (référentiel des 23 genres, configurations de salle, plan du TCE, grilles tarifaires, matrice de positionnement) |
| `maquettes/` | Quatre maquettes React + Tailwind, à ouvrir directement dans un navigateur (`index.html`) : Veille à venir, Recherche historique, Comparateur de spectacles, Import de relevés |
| `diagrammes/` | Diagrammes Mermaid : architecture fonctionnelle et parcours utilisateurs |

Prototype complet de l'équipe : https://dashboardhtml-eight.vercel.app/

## Documents en ligne (claude.ai)

| Livrable | Lien |
|---|---|
| Présentation de soutenance (10 slides) | https://claude.ai/artifact/6bRCqcFtg3NUGHkmWRneT9 |
| Fiche d'audit – La Seine Musicale | https://claude.ai/artifact/KKkUMyqZywZiqxXbXB8DBY |
| Cadrage produit (personas, matrice de décision) | https://claude.ai/artifact/6vfz292RpbAztU6CMZ791R |
| Cas d'usage métier UC-01 à UC-08 | https://claude.ai/artifact/5uaddjQd8LjZYc6Dakmviw |
| Tableau décisionnel | https://claude.ai/artifact/PzYX2ZaeMeRy6M8fS4wtpD |
| Parcours utilisateurs | https://claude.ai/artifact/Lbus2fBKve3mh4YKKaiaf4 |
| Architecture de l'interface et navigation | https://claude.ai/artifact/WdgofovtMTtfGju1ChKkSt |
| Rapports et alertes | https://claude.ai/artifact/VhzgGyfPGbQcbHwW8irjxT |
| Priorisation V1 / V2 / V3 | https://claude.ai/artifact/Xu3UsKr8EXHuCc6LBikPZj |

Ces pages sont privées tant qu'elles ne sont pas partagées depuis claude.ai.

## Méthode et limites

- Données publiques uniquement, relevées les 9 et 10 décembre 2026 : pas de connexion, pas de panier, pas de contournement de protection.
- Aucun taux de remplissage n'est calculé : aucune source publique ne donne les places vendues. L'outil affiche un signal de disponibilité (catégories épuisées / catégories).
- Chaque valeur porte sa mention : observé, déduit, estimé ou choix IA.
- Les données issues de Ticketmaster (Dôme, Accor Arena) sont réservées à un usage pédagogique et ne doivent pas être rediffusées.

## Usage de l'IA

Claude (Anthropic) a servi à l'analyse des audits, à la collecte de données publiques, à la construction des maquettes et à la rédaction. Tout genre ou chiffre produit par une IA est marqué « Genre choisi par l'IA » ou « choix IA ».

## Autres projets

`autres-projets/etoro-pea/` : « Et si eToro devenait le PEA de ses clients ? », étude stratégique (décembre 2026), présentation finale en PDF. Projet distinct de LSM Veille.
