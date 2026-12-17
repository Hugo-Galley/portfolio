// GitHub's own rule: 1 to 39 letters, digits or single hyphens, no hyphen at either end.
const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export const isValidLogin = (login) => typeof login === 'string' && LOGIN.test(login);
