# Wrapped pour n'importe quel pseudo — design

## Intention
Un visiteur tape son pseudo GitHub et obtient **son** Wrapped 2026, avec les mêmes cartes que celui de Hugo, à partir de ses vrais chiffres publics, et peut télécharger ses cartes en PNG.
Ça transforme la page de Hugo en vitrine : on regarde son année, puis on joue avec la sienne.

## Objectifs
- Même rendu que `/wrapped` (les 11 cartes de `src/Wrapped/cards/`), sur `/wrapped/:pseudo`.
- **Uniquement des vrais chiffres.** Une carte dont la donnée manque disparaît, comme aujourd'hui.
- Un champ « Et toi ? » à la fin de la story de Hugo et dans sa grille récap, qui envoie vers `/wrapped/<pseudo>`. *(décidé par Hugo)*
- Export PNG de chaque carte, fait dans le navigateur.

## Hors périmètre / à éviter
- Pas de connexion OAuth. *(décidé)*
- Pas de repos privés : seulement les repos publics, plus le **nombre** de contributions privées que GitHub publie. *(décidé)*
- `/wrapped` reste le Wrapped de Hugo, lu depuis `src/data/wrapped-2026.json`, inchangé.
- Le nom est « Wrapped » : jamais « GitHub Wrapped », pas de logo GitHub. *(décidé)*
- Rien n'est déployé ni poussé sans l'accord de Hugo.
- Anti-objectif : un token de Hugo qui laisserait fuiter ses repos privés (voir Sécurité).

## Approches envisagées
1. **Cloudflare Worker + page React** — **choisie**. Le Worker détient un token GitHub, reconstruit le JSON au schéma de la Task 2 et le met en cache. Le DNS de Hugo est déjà chez Cloudflare, et KV comme la limite de requêtes y sont intégrés.
2. Appels GitHub depuis le navigateur : impossible sans exposer un token, car l'API GraphQL en exige un. L'alternative serait OAuth, qui est exclu.
3. JSON pré-générés : ne marche pas pour un pseudo inconnu.

## Comment

### Données : ce qui change par rapport à `collect.mjs`
Le schéma JSON reste celui de la Task 2. Seules deux clés sont ajoutées, et elles sont optionnelles : `commitDates` et `scope`.

| Clé | Source pour un visiteur |
|---|---|
| `user`, `totals`, `calendar`, `repos`, `history` | La même requête GraphQL que `github.mjs`, avec le login en variable. Les repos `isPrivate` sont exclus. |
| `streak`, `bestDay` | `stats.mjs` à partir du calendrier |
| `openSource` | La même recherche de PR que `github.mjs` |
| `projectOfYear` | Le repo public qui a le plus de commits |
| `lines` | Somme des `additions`/`deletions` de l'historique GraphQL de la branche par défaut (commits dont la date d'auteur est en 2026), sur les **5 repos publics** qui ont le plus de commits de l'utilisateur en 2026. Seuls ses commits comptent (`author: {id}`), sans les merges (`parents.totalCount > 1`). `lines.repos` liste ces 5 repos. *(décidé)* |
| `languages` | Pour chacun des 5 repos, ses langages (taille en octets, via `languages`) pondérés par les lignes que l'utilisateur y a touchées. On garde ensuite la même forme `{name, lines, share}`. *(décidé : « au volume par repo »)* |
| `commitWords`, `firstCommit`, `lastCommit` | `topWords` de `stats.mjs` sur les messages des commits de ces 5 repos |
| `funniestCommit` | `null`, car il n'y a aucun choix manuel |
| `commitDates` | Les dates d'auteur (`authoredDate`) en **UTC**, triées, pour les commits de ces 5 repos |
| `hours`, `weekdays`, `persona` | **Absents** de la réponse du Worker. Le navigateur les calcule à partir de `commitDates`. |
| `history` (début) | L'année de création du compte (`user.since`), en une seule requête à alias, au lieu de `FIRST_YEAR = 2022` qui ne vaut que pour Hugo. *(mon choix)* |
| `scope` | `"public"`. Sert à adapter les textes. |

### Heures de code et fuseau *(décidé)*
- Le navigateur convertit chaque date UTC de `commitDates` vers un fuseau avec `Intl.DateTimeFormat(…, {timeZone, hour, weekday})`, ce qui gère l'heure d'été.
- Avec l'heure et le jour obtenus, il calcule `hourHistogram`, `weekdayHistogram` et `persona` de `stats.mjs`, réutilisés tels quels.
- Le fuseau par défaut est `Intl.DateTimeFormat().resolvedOptions().timeZone`.
- La carte « heures » affiche le fuseau utilisé (« Heures en Europe/Paris ») et propose un sélecteur (`Intl.supportedValuesOf('timeZone')`) pour en changer. Le sélecteur n'apparaît que sur `/wrapped/:pseudo` : il n'est ni dans l'export PNG ni sur la page de Hugo.

### Le Worker (`workers/wrapped/`)
- `GET /v1/wrapped/:login` renvoie le JSON, avec CORS ouvert seulement à `https://galleyhugo.com` et `http://localhost:3000`.
- Le login est validé avant tout appel à GitHub (format GitHub : 1 à 39 caractères, alphanumériques et tirets).
- **Cache** : KV, clé `2026:<login en minuscules>`, durée de 24 h. Une réponse en cache ne compte pas dans la limite.
- **Limite de requêtes** : binding Rate Limiting de Cloudflare, par IP, sur les requêtes qui ne sont pas en cache. Au-delà, le Worker renvoie un `429` avec un message lisible.
- **Erreurs** : pseudo inconnu → `404`. Aucune contribution publique en 2026 → `200`, avec un JSON où seules l'intro et l'historique peuvent s'afficher. Si la page n'a aucune carte à montrer, elle affiche un message. Panne ou quota GitHub → `502`/`503`.
- **Budget d'appels** : une requête du Worker fait au plus 29 appels GitHub, ce qui tient dans la limite de 50 sous-requêtes du plan gratuit de Workers. Le détail :
  - 1 requête pour l'année ;
  - 1 requête à alias pour tout l'historique (une année par alias) ;
  - au plus 3 pages pour la recherche de PR (300 PR) ;
  - les commits des 5 repos : l'année est découpée en 12 mois lus en parallèle ; chaque mois lit les 5 repos ensemble, dans une requête à alias par page de 100, avec au plus **2 pages, soit 200 commits par mois et par repo** (les langages sont dans la première page de janvier). perber est servi en ~5 s au lieu de ~37 s en lisant tout à la suite. *(mon choix, après mesure)*
- **Plafond atteint** : si un repo dépasse ce plafond, la réponse le signale avec `lines.capped: true`, et les cartes lignes, langages et mots de commit restent affichées avec la mention « sur 200 commits max par mois et par repo ». *(décidé par Hugo)*
- **Code partagé** : `stats.mjs` et les requêtes GraphQL viennent de `scripts/wrapped/`. `github.mjs` est découpé : les requêtes et la transformation, pures, d'un côté, et le transport `gh` CLI ou `fetch` de l'autre. `collect.mjs` continue de produire exactement le même JSON pour Hugo.
- **Tests** : Vitest, avec un faux `fetch` GitHub (réponses enregistrées) et un faux KV. Ils couvrent la validation du login, le cache, le 404, le filtre des repos privés, le calcul des lignes et des langages, et le 429.
- **En local** : `wrangler dev`, avec le token dans `.dev.vars` (ignoré par git).

### Sécurité
- Le Worker utilise un **token fine-grained sans accès aux repos privés** : « Public repositories (read-only) ». Il ne voit donc pas les repos privés de Hugo, même si quelqu'un tape `Hugo-Galley`. Le filtre `isPrivate` reste en place en défense supplémentaire.
- Le token est un secret Wrangler (`wrangler secret put GITHUB_TOKEN`). Il n'apparaît jamais dans le repo ni dans les réponses.

### La page
- **Routes** : `/wrapped/:login` dans `App.jsx`. Elle fonctionne sur GitHub Pages grâce au `404.html`/`spa-404.js` existant. `GlobeHost` masque aussi le globe sur `/wrapped/*`.
- **Chargement** : un écran de chargement, puis la `Story` existante avec `data`. URL de l'API : `import.meta.env.VITE_WRAPPED_API`.
- **Pas de pré-rendu** pour `/wrapped/:login`. La page a un titre SEO générique (« Wrapped 2026 de @login ») et reste en `noindex`.
- **Textes** : les cartes reçoivent une « voix ». Sur la page de Hugo, rien ne change (« Mon 2026 », « Mes commits… »). Sur celle d'un visiteur, le texte passe au « tu » (« Ton 2026 », « Tes commits… »). La note de la carte des lignes devient « dans tes 5 plus gros repos publics ». Les autres notes de périmètre sont adaptées de la même façon.
- **`/wrapped/hugo-galley`**, quelle que soit la casse, redirige vers `/wrapped`, pour ne pas montrer à côté de sa vitrine une version de Hugo réduite aux données publiques. *(mon choix)*
- **Le pied de carte** affiche `galleyhugo.com/wrapped/<login>`.
- **Le nom « GitHub Wrapped » est retiré partout** : kicker de l'intro, `<h1>` de la story, `SeoManager`, page « chiffres manquants ». *(décidé)*
- **« Et toi ? »** : un petit formulaire (pseudo + bouton) sur la carte de fin et dans la grille récap de `/wrapped`, qui navigue vers `/wrapped/<pseudo>`. Il est aussi présent sur `/wrapped/:login`, pour essayer un autre pseudo.
- **Export PNG** : `html-to-image` (nouvelle dépendance) photographie la carte à 1080×1350 depuis un rendu hors écran à l'échelle 1, après `document.fonts.ready`. Les boutons de la grille récap téléchargent `NN-<id>.png`. L'avatar GitHub est chargé avec `crossOrigin`. Le PDF carrousel reste réservé à la page de Hugo. Sa page garde aussi ses PNG pré-générés par `export-cards.mjs` : rien ne change pour lui. *(mon choix)*

## Laissé au builder
- Le style exact du formulaire « Et toi ? », de l'écran de chargement et du sélecteur de fuseau, dans le style des cartes.
- Le texte exact des messages d'erreur.

## Mes choix (à vérifier)
- Le Worker vit dans le repo (`workers/wrapped/`), avec son `wrangler.toml` et son `package.json`.
- Le binding Rate Limiting est réglé à **10 requêtes non cachées par minute et par IP**.
- `html-to-image` pour l'export.
- L'année est fixée à 2026.
- Les textes des visiteurs sont au « tu ».
- `/wrapped/:login` n'est pas indexé.
- Pour plus tard, au déploiement : il faudra ajouter le domaine du Worker au `connect-src` de la CSP, qui vit dans la règle Cloudflare de Hugo, et créer le KV, le secret et la route. Rien de tout ça n'est fait sans son accord.

## Changements décidés par Hugo pendant l'implémentation (2026-12-17)
Ils remplacent ce qui est écrit plus haut quand les deux se contredisent.
- **`/wrapped` est l'accueil pour tout le monde** : un champ pour le pseudo GitHub, le **logo GitHub**, les couleurs des cartes, et quelques cartes de Hugo en éventail comme exemple, sans lien vers sa page. Le Wrapped de Hugo est servi sur **`/wrapped/Hugo-Galley`**, avec ses chiffres complets, ses PNG et son PDF. Il n'y a plus de redirection vers `/wrapped`.
- **Le pied de toutes les cartes** est `galleyhugo.com/wrapped`.
- **L'historique** couvre les 5 dernières années (2022 à 2026), et non plus depuis la création du compte. Avec 14 barres, la carte débordait.
- **Mobile d'abord** : dans la story, le contenu 4:5 de la carte est centré dans l'écran, sur la hauteur laissée libre sous la barre du haut. Sur téléphone, les marges latérales sont plus fines. Aucune carte ne déborde, du téléphone (375×812) au bureau.
- **Le sélecteur de fuseau** est dans la barre du haut, jamais par-dessus la carte. Le fuseau est écrit dans l'en-tête de la carte des heures (« heures en Europe/Paris · 2026 »).
- **Aucun pseudo n'est gardé** (décidé par Hugo, il remplace le suivi d'abord prévu) :
  - pas d'événement Umami ni de mention sur l'accueil ;
  - Umami reçoit `/wrapped/:pseudo` à la place de l'adresse, du référent et du titre (`umamiBeforeSend` dans `public/umami-loader.js`) ;
  - l'enregistreur de sessions n'est jamais lancé sur `/wrapped/<pseudo>` (le formulaire recharge la page s'il tournait déjà) ;
  - le Worker ne journalise pas les requêtes (`observability` désactivé) et retire le pseudo de ses messages d'erreur. Seul le cache KV le contient, pendant 24 h, pour servir la page.
- **Pas de bouton « Et toi ? »** en surimpression sur le récap. Le formulaire reste en tête de la grille finale.
- **Partage (2026-12-17, demandé par Hugo)** : un bouton « Partager » remplace « Pause » et « Toutes les cartes » dans la barre du haut, sur chaque carte et sur la grille (avec « Partager mon Wrapped » en tête de grille). Il ouvre une feuille : menu de partage du téléphone (`navigator.share`), copie du lien, LinkedIn / X / WhatsApp, et l'image de la carte affichée (envoyée ou téléchargée). Le lien partagé est `galleyhugo.com/wrapped/<pseudo>` (`/wrapped/Hugo-Galley` pour Hugo).
- **Aperçus de liens** : le Worker répond aussi sur la route `galleyhugo.com/wrapped/*`. Pour `/wrapped/<pseudo>`, il sert la page pré-rendue `/wrapped/` en 200, avec un titre « Le Wrapped 2026 de @pseudo », une description tirée de ses vrais chiffres quand son Wrapped est en cache, et `noindex`. Le reste (`/wrapped/`, `/wrapped/Hugo-Galley/`) passe à GitHub Pages tel quel. Toutes les pages Wrapped ont l'image d'aperçu `public/og/wrapped-2026.png` (script `scripts/wrapped/og-image.mjs`).
- **Hydratation** : le HTML pré-rendu porte l'adresse pour laquelle il a été fait (`data-prerendered`) ; il n'est hydraté que sur cette adresse (`src/hydration.js`), ce qui supprime les erreurs React #418/#423 des pages non pré-rendues.
