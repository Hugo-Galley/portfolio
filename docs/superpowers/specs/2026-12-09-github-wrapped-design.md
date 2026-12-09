# GitHub Wrapped 2026 — design

## Intention
Rejouer l'année 2026 de Hugo sur GitHub, comme un Spotify Wrapped.
Deux usages :
- **Une page pour Hugo**, avec toutes ses stats en détail.
- **Des cartes à partager** (LinkedIn, amis), qui montrent qu'il code vraiment et qui donnent envie.

## Objectifs
- Uniquement des **vrais chiffres**. Chaque nombre vient de l'API GitHub ou de l'historique git local, et le script peut le recalculer.
- Les projets privés peuvent être cités par leur nom (accord de Hugo).
- Les cartes sont prêtes à poster sur LinkedIn : des PNG en 1080×1350, plus un PDF « carrousel », le format que LinkedIn affiche en slides.

## Hors périmètre / à éviter
- Pas d'app multi-utilisateur (option 2 écartée).
- Ne jamais inventer, arrondir à la hausse ou extrapoler un chiffre. S'il manque une donnée, on retire la carte.
- Pas de look « template générique » : ça doit ressembler à un vrai Wrapped.

## Approches envisagées
1. **Script + page statique dans le portfolio** — **choisie**. Les chiffres sont figés, vérifiables, et servis sur l'URL de Hugo.
2. App réutilisable (n'importe quel pseudo) — 3 à 4× plus de travail, et sans dossiers locaux on perd les heures et les lignes de code.
3. Page publiée sur claude.ai — rapide, mais pas d'URL à soi, donc moins pro.

## Comment
**Données** — `scripts/wrapped/collect.mjs` (Node, testé avec Vitest comme le reste du portfolio) écrit `src/data/wrapped-2026.json`, versionné.
- GitHub GraphQL (`gh`) : calendrier des contributions, commits et PR par repo, PR mergées, repos créés en 2026, stars, et contributions par an de 2022 à 2026 pour montrer la progression.
- `git log` des repos de `~/DEV`, filtré sur les emails ou noms de Hugo (y compris « Freaks ») : lignes ajoutées et supprimées, heures et jours de commit, langages par extension de fichier, mots les plus fréquents dans les messages, premier et dernier commit de l'année.
- Les commits sont dédupliqués par SHA, à cause des clones en double comme leafwiki et leafwik_original.

**Page** — route `/wrapped-2026` du portfolio (React + Vite). C'est une story plein écran, qu'on fait défiler au clavier, au swipe ou au clic, suivie d'une grille récap. Tout le texte est en français.

**Cartes prévues** (une carte saute si sa donnée n'existe pas) :
1. Intro « 2026, en code »
2. Les gros chiffres : contributions, commits, PR, jours actifs
3. Heatmap de l'année, série record, jour le plus intense
4. Lignes écrites et supprimées
5. Quand tu codes : profil horaire et persona (oiseau de nuit…)
6. Projet de l'année : Numera
7. Langages
8. Open source : leafwiki, awesome-selfhosted…
9. Les messages de commit : mots les plus fréquents, et le plus drôle
10. Progression 2022 → 2026
11. Récap, la carte LinkedIn principale

**Export** — `scripts/wrapped/export-cards.mjs` (Puppeteer, déjà dans le projet) photographie chaque carte en 1080×1350. Il produit des PNG dans `public/wrapped-2026/cards/` et un PDF carrousel. La page propose de télécharger les cartes.

## Laissé au builder
- La direction visuelle exacte (couleurs, typo, animations), dans l'esprit Wrapped.
- Le seuil horaire des personas et le choix du message de commit « le plus drôle », qui sera validé par Hugo.

## Mes choix (à vérifier)
- C'est intégré au portfolio, et non un repo séparé.
- Le texte est en français.
- Le PDF carrousel est ajouté pour LinkedIn.
- Le JSON est versionné, donc la page publique ne fait aucun appel API.
