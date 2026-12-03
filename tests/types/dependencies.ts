import { DependencyToken, databaseToken } from '../../core/index.js';
import type { ResolvedDependencies } from '../../core/dependencies/DependencySpec.js';
const token = new DependencyToken('text.v1', (value): value is string => typeof value === 'string', value => value);
const spec = { db: databaseToken, text: token };
declare const deps: ResolvedDependencies<typeof spec>;
const text: string = deps.text;
void text;
// @ts-expect-error unknown alias must never compile
void deps.unknown;
// @ts-expect-error dependency type must remain correlated with its token
const wrong: number = deps.text;
void wrong;

void spec;
