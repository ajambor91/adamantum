import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { builtinModules } from 'node:module';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { console: 'readonly', process: 'readonly', Buffer: 'readonly', structuredClone: 'readonly', setTimeout: 'readonly' },
    },
  },
  {
    files: ['core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: builtinModules.map(name => ({ name, message: 'Core must not import a Node builtin.' })),
        patterns: [
          { group: ['node:*', '@cloudflare/*', 'cloudflare:*', '@adamantum/in-memory', '@adamantum/cloudflare', '@adamantum/browser', '../adapters/**', '../../adapters/**', '../sdk/**', '../../sdk/**'], message: 'Core must remain independent of runtime adapters and platform APIs.' },
        ],
      }],
    },
  },
);
