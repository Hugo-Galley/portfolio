// Charge Umami uniquement sur galleyhugo.com et si ce navigateur n'est pas exclu.
// Les pseudos du Wrapped ne sont jamais envoyés : voir umamiBeforeSend plus bas.
// Exclure son navigateur : https://galleyhugo.com/?umami=off (une fois par navigateur/appareil).
// Réactiver : https://galleyhugo.com/?umami=on
// (recorder.js ne respecte ni data-domains ni umami.disabled, d'où ce chargement conditionnel.)
// Fichier externe et non script en ligne : la CSP n'autorise pas 'unsafe-inline'.
(function () {
  var KEY = 'umami.disabled';
  var store = null;
  try { store = window.localStorage; } catch (e) {}
  var flag = new URLSearchParams(location.search).get('umami');
  if (store && flag === 'off') { try { store.setItem(KEY, '1'); } catch (e) {} }
  if (store && flag === 'on') { try { store.removeItem(KEY); } catch (e) {} }
  if (flag === 'off' || flag === 'on') {
    console.info('[umami] tracking ' + (flag === 'off' ? 'désactivé' : 'réactivé') + ' pour ce navigateur');
  }
  var disabled = false;
  try { disabled = !!(store && store.getItem(KEY)); } catch (e) {}
  if (disabled || location.hostname !== 'galleyhugo.com') return;
  if (isBot()) return;

  // Robots repérés dans les stats : navigateurs pilotés (webdriver), Chrome headless,
  // crawlers qui s'annoncent, et deux configs fixes vues en boucle sans aucune interaction
  // (Linux/Chrome 800x600 aux États-Unis, Windows/Chrome 1280x1200 à Singapour).
  function isBot() {
    // « Cubot » est une marque de téléphones : son nom ne doit pas passer pour « bot ».
    var ua = (navigator.userAgent || '').replace(/cubot/gi, '');
    if (navigator.webdriver) return true;
    if (/headless|bot|crawl|spider|slurp|lighthouse|pagespeed|preview|phantomjs|puppeteer|playwright/i.test(ua)) return true;
    // Une WebView d'appli (LinkedIn, Instagram…) peut laisser languages vide mais garde language.
    if ((!navigator.languages || navigator.languages.length === 0) && !navigator.language) return true;
    var w = screen.width, h = screen.height;
    if ((w === 800 && h === 600) || (w === 1280 && h === 1200)) return true;
    return false;
  }
  var ID = 'ecbac90b-157b-4347-9b88-d70269d34402';
  function load(src, extra) {
    var s = document.createElement('script');
    s.defer = true;
    s.src = 'https://analytics.galleyhugo.com/' + src;
    s.setAttribute('data-website-id', ID);
    s.setAttribute('data-domains', 'galleyhugo.com');
    for (var k in extra) s.setAttribute(k, extra[k]);
    document.head.appendChild(s);
  }
  // Wrapped: the GitHub logins people look up are not kept. Whatever Umami sends about a page
  // /wrapped/<login> (address, referrer, title) says /wrapped/:pseudo instead; Hugo's own
  // /wrapped/Hugo-Galley is left as it is.
  var LOGIN_PATH = /(\/wrapped\/)(?!hugo-galley(?:[\/?#]|$))[^\/?#]+/i;
  window.umamiBeforeSend = function (type, payload) {
    if (!payload) return payload;
    var masked = false;
    ['url', 'referrer'].forEach(function (k) {
      if (typeof payload[k] === 'string' && LOGIN_PATH.test(payload[k])) {
        payload[k] = payload[k].replace(LOGIN_PATH, '$1:pseudo');
        masked = true;
      }
    });
    if ((masked || LOGIN_PATH.test(location.pathname)) && typeof payload.title === 'string') {
      payload.title = payload.title.replace(/@[A-Za-z0-9-]+/g, '@pseudo');
    }
    return payload;
  };
  load('script.js', { 'data-performance': 'true', 'data-before-send': 'umamiBeforeSend' });
  // The session recorder films the page with its full address: never on /wrapped/<login>.
  // (YourTurn reloads the page when it runs, so it stops before a login is shown.)
  if (!LOGIN_PATH.test(location.pathname)) {
    window.__umamiRecorder = true;
    load('recorder.js', {});
  }
})();
