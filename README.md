# Premier Tour (atp-bet-spqr)

Appli web personnelle : sélection de matchs du 1er tour des Grands Chelems (tableau masculin), tickets combinés, historique et bilan.

- **Appli** : `index.html`, `app.js`, installable sur l'écran d'accueil (GitHub Pages). Les tickets restent sur l'appareil.
- **Robot** : `scripts/update.py`, lancé par GitHub Actions, écrit `data/app.json`.
- **Résultats** : TennisMyLife (usage personnel, non commercial). Seuls des bilans calculés sont enregistrés ici.
- **Cotes** : The Odds API, offre gratuite. La clé est dans le secret `ODDS_API_KEY`, jamais dans le code.

## Calcul

La note combine le classement ATP, la forme sur 3 mois et le bilan sur la surface en 2 ans. Les poids viennent de 2 240 matchs de 1er tour (2017-2025). Quand des cotes existent, les chances affichées sont la moyenne entre cette note et les cotes, marge du bookmaker retirée.

Ces chances sont des estimations : elles ne garantissent aucun gain.
