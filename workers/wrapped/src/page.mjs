// galleyhugo.com/wrapped/<login>: GitHub Pages has no such page (404, then a redirect), so a link
// shared on LinkedIn or WhatsApp would show a broken preview. The Worker answers instead: the
// pre-rendered /wrapped/ page (the app then draws the visitor's Wrapped), with a 200 and a head
// that names the account and, once its Wrapped is cached, its real numbers.

const SITE = 'https://galleyhugo.com';
const nf = new Intl.NumberFormat('fr-FR');

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function previewOf(login, data) {
  const year = data?.year ?? 2026;
  const title = `Le Wrapped ${year} de @${login}`;
  if (!data) return { title, description: `L'année ${year} de @${login} sur GitHub, en cartes. Et la tienne ?` };
  const facts = [
    data.totals?.contributions > 0 && `${nf.format(data.totals.contributions)} contributions`,
    data.streak?.length > 1 && `${nf.format(data.streak.length)} jours d'affilée`,
    data.languages?.[0]?.name && `${data.languages[0].name} en langage n°1`,
  ].filter(Boolean);
  const lead = facts.length ? `${facts.join(', ')}. ` : '';
  return { title, description: `${lead}Son année sur GitHub en cartes, et la tienne ?` };
}

const setContent = (html, attr, name, value) =>
  html.replace(new RegExp(`(<meta ${attr}="${name}" content=")[^"]*(")`), `$1${escape(value)}$2`);

export function personalizePage(html, login, data) {
  const { title, description } = previewOf(login, data);
  const url = `${SITE}/wrapped/${login}`;
  let out = html.replace(/<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`);
  out = setContent(out, 'name', 'description', description);
  out = setContent(out, 'property', 'og:title', title);
  out = setContent(out, 'property', 'og:description', description);
  out = setContent(out, 'property', 'og:url', url);
  out = setContent(out, 'name', 'twitter:title', title);
  out = setContent(out, 'name', 'twitter:description', description);
  out = setContent(out, 'name', 'robots', 'noindex, follow');
  out = out.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${escape(url)}$2`);
  return out;
}
