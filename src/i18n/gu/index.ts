// The built-in Gujarati, one file per app area (null = text people never see).
import app from './ui-app.json';
import catering1 from './ui-catering-1.json';
import catering2 from './ui-catering-2.json';
import docs from './ui-docs.json';
import lib1 from './ui-lib-1.json';
import lib2 from './ui-lib-2.json';
import settings1 from './ui-settings-1.json';
import settings2 from './ui-settings-2.json';
import sweets1 from './ui-sweets-1.json';
import sweets2 from './ui-sweets-2.json';
import extra from './extra.json';
import tokenWords from './tokens.json';

type Part = Record<string, string | null>;
const parts: Part[] = [app, catering1, catering2, docs, lib1, lib2, settings1, settings2, sweets1, sweets2, extra];

export const dictionary: Record<string, string> = Object.fromEntries(
  parts.flatMap(p => Object.entries(p)).filter((e): e is [string, string] => !!e[1]),
);
export const tokens: Record<string, string> = tokenWords;
