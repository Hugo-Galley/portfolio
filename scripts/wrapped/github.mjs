// GitHub figures for Hugo through the authenticated `gh` CLI (GraphQL).
// The queries and their shaping live in github-core.mjs, shared with the Worker.
import { execFileSync } from 'node:child_process';
import { fetchYear } from './github-core.mjs';

export const LOGIN = 'Hugo-Galley';
const FIRST_YEAR = 2022;

async function graphql(query, variables = {}) {
  const args = ['api', 'graphql', '-f', `query=${query}`];
  for (const [k, v] of Object.entries(variables)) args.push(typeof v === 'number' ? '-F' : '-f', `${k}=${v}`);
  const out = JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
  if (out.errors) throw new Error(JSON.stringify(out.errors));
  return out.data;
}

export async function fetchGithub(year) {
  const result = await fetchYear(graphql, LOGIN, year, { fromYear: FIRST_YEAR });
  if (!result) throw new Error(`utilisateur ${LOGIN} introuvable`);
  const { userId, ...rest } = result;
  return rest;
}
