import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

export function barrelErrors(source, filename = 'index.ts') {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
  return file.statements.filter((node) => !ts.isExportDeclaration(node)
    || !node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier))
    .map((node) => `${filename}:${file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1}: index.ts may only re-export modules`);
}

export function checkBarrels(root = process.cwd()) {
  const errors = [];
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (['dist', 'node_modules', '.git'].includes(entry.name)) continue;
      const file = resolve(directory, entry.name);
      if (entry.isDirectory()) visit(file);
      else if (entry.name === 'index.ts') errors.push(...barrelErrors(readFileSync(file, 'utf8'), file));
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
