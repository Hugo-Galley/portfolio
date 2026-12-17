// What a Wrapped is shared with: its own page, a sentence with a real number, the networks.
import { OWNER_LOGIN } from './cardIds';
import { formatNumber, isNumber, isVisitor } from './format';

const SITE = 'https://galleyhugo.com';

export const shareLogin = (data) => (isVisitor(data) ? data.user.login : OWNER_LOGIN);
export const shareUrl = (data) => `${SITE}/wrapped/${shareLogin(data)}`;
export const shareTitle = (data) => `Wrapped ${data.year} de @${shareLogin(data)}`;

export function shareText(data) {
  const n = data.totals?.contributions;
  const figure = isNumber(n) && n > 0 ? ` : ${formatNumber(n)} contributions sur GitHub` : '';
  return `Le Wrapped ${data.year} de @${shareLogin(data)}${figure}. Et toi ?`;
}

const enc = encodeURIComponent;
export function networkLinks(url, text) {
  return [
    // share-offsite only attaches a preview of the link and drops any text: this opens the post
    // editor with the sentence and the link written in it
    { id: 'linkedin', label: 'LinkedIn', href: `https://www.linkedin.com/feed/?shareActive=true&text=${enc(`${text} ${url}`)}` },
    // X is known by its logo alone
    { id: 'x', label: 'X', logoOnly: true, href: `https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}` },
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${enc(`${text} ${url}`)}` },
  ];
}
