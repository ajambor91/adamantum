import { readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dependencyFields = ['dependencies', 'optionalDependencies', 'peerDependencies', 'devDependencies'];
const inside = (directory, file) => {
  const path = relative(directory, file);
  return path !== '..' && !path.startsWith('../') && !isAbsolute(path);
};

/** Analyze both type and runtime edges. Platform libraries must live in adapters. */
export function analyzeCore(repositoryRoot = defaultRoot) {
  const coreRoot = realpathSync(resolve(repositoryRoot, 'core'));
  const errors = [];
  const graph = new Map();
  const label = (path) => relative(repositoryRoot, path).replaceAll('\\', '/');
  const manifest = JSON.parse(readFileSync(resolve(coreRoot, 'package.json'), 'utf8'));
  // Core currently has no external package dependencies. An approved neutral dependency
  // needs an explicit change to this boundary, rather than inheriting adapter packages.
  for (const field of dependencyFields) {
    for (const name of Object.keys(manifest[field] ?? {})) {
      errors.push(`core/package.json: ${field} must not introduce external dependency ${name}`);
    }
  }
  const configPath = resolve(coreRoot, 'tsconfig.json');
  const rawConfig = ts.readConfigFile(configPath, ts.sys.readFile);
  if (rawConfig.error) {
    errors.push(ts.flattenDiagnosticMessageText(rawConfig.error.messageText, '\n'));
    return { errors, files: 0, edges: 0 };
  }
  const parsed = ts.parseJsonConfigFileContent(rawConfig.config, ts.sys, coreRoot);
  if (parsed.options.types === undefined || parsed.options.types.length !== 0) {
    errors.push('core/tsconfig.json: explicitly set types: [] to prevent ambient platform types');
  }
  if (parsed.options.lib === undefined || parsed.options.lib.some((lib) => !/^lib\.es[\w.]*\.d\.ts$/.test(lib))) {
    errors.push('core/tsconfig.json: only ECMAScript standard libraries are allowed');
  }
  const compilerOptions = { ...parsed.options, noEmit: true, composite: false, incremental: false, skipLibCheck: false };
  const program = ts.createProgram(parsed.fileNames, compilerOptions);
  const diagnostics = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)];
  for (const diagnostic of diagnostics) {
    const position = diagnostic.file && diagnostic.start !== undefined
      ? `${label(diagnostic.file.fileName)}:${diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1}: `
      : '';
    errors.push(`${position}${ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')}`);
  }

  for (const source of program.getSourceFiles()) {
    const sourcePath = realpathSync(source.fileName);
    if (!inside(coreRoot, sourcePath)) continue;
    graph.set(sourcePath, new Set());
  }
  const addReference = (source, specifier) => {
    const sourcePath = realpathSync(source.fileName);
    if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
      errors.push(`${label(sourcePath)}: external module ${specifier} is forbidden in Core`);
      return;
    }
    const resolution = ts.resolveModuleName(specifier, sourcePath, parsed.options, ts.sys).resolvedModule;
    if (!resolution) {
      errors.push(`${label(sourcePath)}: cannot resolve dependency ${specifier}`);
      return;
    }
    const targetPath = realpathSync(resolution.resolvedFileName);
    if (!inside(coreRoot, targetPath)) {
      errors.push(`${label(sourcePath)}: dependency ${specifier} leaves the Core package`);
      return;
    }
    graph.get(sourcePath).add(targetPath);
  };
  for (const source of program.getSourceFiles()) {
    const sourcePath = realpathSync(source.fileName);
    if (!graph.has(sourcePath)) continue;
    for (const reference of source.typeReferenceDirectives) {
      errors.push(`${label(sourcePath)}: ambient package reference ${reference.fileName} is forbidden`);
    }
    for (const reference of source.libReferenceDirectives) {
      if (!/^es[\w.]*$/i.test(reference.fileName)) {
        errors.push(`${label(sourcePath)}: platform library reference ${reference.fileName} is forbidden`);
      }
    }
    for (const reference of source.referencedFiles) {
      let target;
      try {
        target = realpathSync(resolve(dirname(sourcePath), reference.fileName));
      } catch {
        errors.push(`${label(sourcePath)}: cannot resolve reference ${reference.fileName}`);
        continue;
      }
      if (!inside(coreRoot, target)) errors.push(`${label(sourcePath)}: reference leaves the Core package`);
      else graph.get(sourcePath).add(target);
    }
    const visit = (node) => {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
        if (ts.isStringLiteral(node.moduleSpecifier)) addReference(source, node.moduleSpecifier.text);
        else errors.push(`${label(sourcePath)}: module specifiers must be static strings`);
      }
      if (ts.isImportTypeNode(node)) {
        if (ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
          addReference(source, node.argument.literal.text);
        } else errors.push(`${label(sourcePath)}: imported types must use static module specifiers`);
      }
      if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
        errors.push(`${label(sourcePath)}: CommonJS module loading is forbidden in Core`);
      }
      if (ts.isCallExpression(node)) {
        if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
          const argument = node.arguments[0];
          if (argument && ts.isStringLiteral(argument)) addReference(source, argument.text);
          else errors.push(`${label(sourcePath)}: dynamic imports must use a static module specifier`);
        }
        if ((ts.isIdentifier(node.expression) && ['require', 'eval', 'Function'].includes(node.expression.text))
          || (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'require')) {
          errors.push(`${label(sourcePath)}: dynamic code and CommonJS loaders are forbidden in Core`);
        }
      }
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'Function') {
        errors.push(`${label(sourcePath)}: dynamic code generation is forbidden in Core`);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  const active = new Set();
  const complete = new Set();
  const stack = [];
  const checkCycle = (file) => {
    if (active.has(file)) {
      errors.push(`Core dependency cycle: ${[...stack.slice(stack.indexOf(file)), file].map(label).join(' → ')}`);
      return;
    }
    if (complete.has(file)) return;
    active.add(file);
    stack.push(file);
    for (const dependency of graph.get(file) ?? []) checkCycle(dependency);
    stack.pop();
    active.delete(file);
    complete.add(file);
  };
  for (const file of graph.keys()) checkCycle(file);
  return { errors: [...new Set(errors)], files: graph.size, edges: [...graph.values()].reduce((sum, edges) => sum + edges.size, 0) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = analyzeCore();
  if (result.errors.length) {
    console.error(result.errors.join('\n'));
    process.exitCode = 1;
  } else console.log(`Core independence verified: ${result.files} modules, ${result.edges} dependency edges; no platform types or packages.`);
}
