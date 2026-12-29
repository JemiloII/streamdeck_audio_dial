import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import sonarjs from 'eslint-plugin-sonarjs';
import tseslint from 'typescript-eslint';
import { fileNaming } from './lint_rules/file_naming.ts';
import { noRecursion } from './lint_rules/no_recursion.ts';
import { objectFieldsPerLine } from './lint_rules/object_fields_per_line.ts';

const INLINE_HANDLER = 'AssignmentExpression[left.property.name=/^on/][right.type=/FunctionExpression$/]';

export default defineConfig(
  { ignores: ['node_modules', 'com.shibiko.audiodial.sdPlugin', 'helper'] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  reactHooks.configs.flat.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      '@stylistic': stylistic,
      sonarjs,
      local: {
        rules: {
          'file-naming': fileNaming,
          'no-recursion': noRecursion,
          'object-fields-per-line': objectFieldsPerLine,
        },
      },
    },
    rules: {
      'local/file-naming': 'error',
      'local/no-recursion': 'error',
      'local/object-fields-per-line': 'error',
      'max-depth': ['error', 3],
      'max-nested-callbacks': ['error', 3],
      'complexity': ['error', 15],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true }],
      'max-params': ['error', 4],
      'no-shadow': 'off',
      '@typescript-eslint/no-shadow': 'error',
      'no-use-before-define': 'off',
      '@typescript-eslint/no-use-before-define': ['error', { functions: false }],
      '@typescript-eslint/no-unused-vars': ['error', { caughtErrors: 'none' }],
      '@typescript-eslint/no-confusing-void-expression': 'off',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      'prefer-const': 'error',
      'no-void': 'error',
      'no-constant-condition': ['error', { checkLoops: 'all' }],
      'curly': ['error', 'all'],
      'no-restricted-syntax': [
        'error',
        { selector: INLINE_HANDLER, message: 'Use addEventListener with a named function.' },
        { selector: 'CatchClause[param=null]', message: 'Name the caught error: catch(error).' },
      ],
      'sonarjs/no-identical-functions': 'error',
      'react-hooks/exhaustive-deps': 'error',
      '@stylistic/brace-style': ['error', '1tbs'],
      '@stylistic/keyword-spacing': ['error', { overrides: { catch: { after: false } } }],
      '@stylistic/max-len': ['error', {
        code: 120,
        ignoreStrings: true,
        ignoreTemplateLiterals: true,
      }],
      '@stylistic/no-trailing-spaces': 'error',
      '@stylistic/semi': ['error', 'always'],
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
      '@stylistic/indent': ['error', 2],
      '@stylistic/padding-line-between-statements': ['error', {
        blankLine: 'always',
        prev: '*',
        next: 'return',
      }],
    },
  },
);
