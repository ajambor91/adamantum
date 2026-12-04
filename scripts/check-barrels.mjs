import { readdirSync, readFileSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

export function barrelErrors(source, filename = 'index.ts') {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
  return file.statements.filter((node) => !ts.isExportDeclaration(node)
    || !node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier))
    .map((node) => `${filename}:${file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1}: index.ts may only re-export modules`);
}

export function sourceErrors(source, filename) {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
  const errors = [];
  const classes = file.statements.filter(ts.isClassDeclaration);
  if (classes.length > 1) errors.push(`${filename}: one significant class per file`);
  for (const node of classes) if (node.name?.text !== basename(filename, '.ts')) errors.push(`${filename}: class filename must match its name`);
  const visit = node => {
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'FrameworkError' && node.arguments?.[0] && ts.isStringLiteral(node.arguments[0])) errors.push(`${filename}: use domain ErrorCode constants`);
    ts.forEachChild(node, visit);
  };
  visit(file);return errors;
}

export function checkBarrels(root = process.cwd()) {
  const errors = [];
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (['dist', 'node_modules', '.git'].includes(entry.name)) continue;
      const file = resolve(directory, entry.name);
      if (entry.isDirectory()) visit(file);
      else if (entry.name === 'index.ts') errors.push(...barrelErrors(readFileSync(file, 'utf8'), file));
      else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) errors.push(...sourceErrors(readFileSync(file, 'utf8'), file));
    }
  };
  for (const directory of ['core', 'adapters', 'examples', 'sdk']) visit(resolve(root, directory));
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const errors = checkBarrels();
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  else console.log('All source index.ts files contain module re-exports only.');
}
