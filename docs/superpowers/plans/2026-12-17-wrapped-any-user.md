# Wrapped pour n'importe quel pseudo — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** `/wrapped/:login` affiche le Wrapped 2026 de n'importe quel pseudo GitHub public, avec les mêmes cartes et animations que `/wrapped`.

**Architecture :** un Cloudflare Worker (`workers/wrapped/`) reconstruit le JSON de la Task 2 depuis l'API GraphQL, en réutilisant `scripts/wrapped/stats.mjs`. Il le met en cache 24 h dans KV et limite les requêtes par IP. La page React lit ce JSON et calcule les heures dans le fuseau du visiteur, puis réutilise `Story` et `CARDS` tels quels. Les animations sont donc identiques.

**Tech Stack :** React 18 + Vite, Vitest, Cloudflare Workers (wrangler, KV, Rate Limiting), `html-to-image`.

**Spec :** `docs/superpowers/specs/2026-12-09-wrapped-any-user-design.md`

## Global Constraints
- Le nom est « Wrapped », jamais « GitHub Wrapped ».
- Que de vrais chiffres. Une carte sans donnée disparaît (`isAvailable`).
- Seulement les repos publics : filtre `isPrivate` dans le Worker et token fine-grained public.
- Lignes et langages : les 5 repos publics avec le plus de commits en 2026, au plus 200 commits par mois et par repo (12 mois lus en parallèle). Au-delà, `lines.capped: true` et la mention « sur 200 commits max par mois et par repo ».
- Le Worker renvoie les dates en UTC (`commitDates`). Le navigateur calcule `hours`, `weekdays` et `persona` dans le fuseau choisi.
- `/wrapped` (données de Hugo, PNG/PDF pré-générés) ne change pas de comportement.
- La carte « commits » a été retirée par Hugo le 2026-12-09 : pas de `commitWords` côté Worker.
- Rien n'est déployé ni poussé.

## Review Focus
1. Un pseudo inexistant affiche un message clair, et non une page blanche → test Task 3 (404) et Task 5 (page).
2. Un compte sans contribution publique en 2026 affiche un message, sans planter → test Task 5.
3. Une heure qui franchit minuit lors du passage à l'heure d'été change aussi le jour de la semaine → test Task 4.
4. `/wrapped/HUGO-galley` redirige vers `/wrapped` → test Task 5.
5. Un pseudo invalide (`../x`, 40 caractères) ne provoque aucun appel GitHub → test Task 3.

---

### Task 1 : cœur GitHub partagé
**Files :** Create `scripts/wrapped/github-core.mjs`, `scripts/wrapped/login.mjs`, `scripts/wrapped/github-core.test.mjs`. Modify `scripts/wrapped/github.mjs`, qui garde son export `fetchGithub(year)` au résultat identique.
**Produces :**
- `isValidLogin(login: string) -> boolean`, avec `/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i`.
- `fetchYear(graphql, login, year, {fromYear, publicOnly}) -> {user, userId, totals, calendar, repos, openSource, history}`, avec `graphql(query, variables) -> Promise<data>`. L'historique est récupéré en une seule requête à alias (`y2022: contributionsCollection(...)`).
- `fetchCommits(graphql, {userId, repos: {owner,name}[], year, maxPages = 20}) -> {commits: {oid, repo, date, additions, deletions, message}[], languages: Map<repo,{name,size}[]>, capped: boolean}`. Une requête à alias par page, merges exclus.
- `weightedLanguages(perRepo: {languages, lines}[]) -> {name, lines, share}[]`.
- [ ] Tests : `isValidLogin`, l'historique à alias, le filtre `isPrivate`, `fetchCommits` sur 2 pages avec plafond, `weightedLanguages` (dont la somme des parts vaut environ 100).
- [ ] `github.mjs` passe par `fetchYear` avec un transport `gh` synchrone enveloppé. `npm run wrapped:collect` donne le même JSON (diff vide hors `generatedAt`).

### Task 2 : `buildWrapped`
**Files :** `scripts/wrapped/build-public.mjs` et son test.
**Produces :** `buildWrapped(graphql, login, year = 2026) -> JSON | null`, qui renvoie `null` si l'utilisateur n'existe pas. Le JSON est celui de la spec : `scope: 'public'`, `commitDates` en UTC triées, `lines: {added, deleted, repos, capped}`, `languages`, `projectOfYear`, `funniestCommit: null`, `firstCommit`/`lastCommit`, sans `hours`/`weekdays`/`persona`.

### Task 3 : Worker HTTP
**Files :** `workers/wrapped/{wrangler.toml, package.json, src/index.mjs, src/index.test.mjs, .dev.vars.example}`, avec `.dev.vars` ajouté à `.gitignore`.
- `GET /v1/wrapped/:login` : réponse `200` avec le JSON, ou `400` si le login est invalide, `404` s'il est inconnu (mis en cache 1 h), `429` si la limite est atteinte, `502` en cas d'erreur GitHub.
- CORS pour `https://galleyhugo.com` et `http://localhost:3000`.
- KV `CACHE`, clé `2026:<login minuscule>`, TTL 86 400 s. Le cache est lu avant la limite.
- Rate limit `LIMITER` : 10 requêtes par 60 s, par `CF-Connecting-IP`.
- [ ] Tests (faux KV, faux limiter, faux `fetch`) : un hit de cache n'appelle pas GitHub, une requête refusée par la limite renvoie 429, un login invalide n'appelle pas GitHub, la 404 est mise en cache.

### Task 4 : heures dans le fuseau
**Files :** `src/Wrapped/timezone.js` et son test.
**Produces :** `localParts(iso, timeZone) -> {hour, weekday}` et `withHours(data, timeZone) -> data`. Ce dernier ajoute `hours`, `weekdays`, `persona` (via `stats.mjs`) et `timeZone`.
- [ ] Tests : `2026-07-01T21:30:00Z` à Paris donne 23 h, mercredi ; `2026-01-15T21:30:00Z` à Paris donne 22 h ; `2026-03-29T23:30:00Z` à Paris donne 1 h, lundi (0) ; New York pour comparer.

### Task 5 : page `/wrapped/:login`
**Files :** `src/Wrapped/VisitorPage.jsx` et son test ; `App.jsx`, `GlobeHost.jsx`, `SeoManager.jsx` (titre `Wrapped 2026 de @login`, noindex) ; `.env.development` (`VITE_WRAPPED_API=http://localhost:8787`).
- La page gère le chargement, puis l'erreur (404 / 429 / réseau / aucune carte), puis affiche la `Story` avec `withHours(data, tz)`.
- Le sélecteur de fuseau est dans la barre du haut.
- `hugo-galley` → `<Navigate to="/wrapped" replace />`.

### Task 6 : voix et mentions
**Files :** `format.js` (`isVisitor(data)`), `LinesCard`, `LanguagesCard`, `ProjectCard`, `RecapCard`, `HoursCard`, `CardShell`, `WrappedPage`.
- Pour un visiteur : « Ton 2026 », « de tes commits », « Ton 2026 en N cartes ».
- Note des lignes et des langages : « dans tes N plus gros repos publics » (« dans ton repo public principal » si N = 1), plus « , sur tes 2 000 derniers commits par repo » si `capped`.
- HoursCard : « Heures en {timeZone} ».
- Pied de carte : `galleyhugo.com/wrapped/<login>`.
- Pour Hugo, les textes ne changent pas (les tests existants passent).

### Task 7 : « Et toi ? » et export PNG navigateur
**Files :** `src/Wrapped/YourTurn.jsx`, `src/Wrapped/exportPng.js`, `Story.jsx` (prop `footer` affichée sur la carte `recap`), `WrappedPage.jsx` (grille : prop `download`).
- `YourTurn` : un champ et un bouton. Il valide avec `isValidLogin`, puis appelle `navigate('/wrapped/<login>')`.
- `exportCard(node, id)` : `toPng(node, {width:1080, height:1350, pixelRatio:1, style:{transform:'none'}})`, puis téléchargement de `NN-id.png`. Pas de PDF pour les visiteurs.

### Task 8 : vérification de bout en bout
- [ ] `wrangler dev` avec un token dans `.dev.vars`, plus `npm start`. `/wrapped/perber` affiche toutes les cartes disponibles, sans erreur dans la console.
- [ ] Un PNG exporté fait 1080×1350.
- [ ] `npx vitest run` passe en entier, et `npm run build` passe.
