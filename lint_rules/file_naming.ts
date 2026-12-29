import path from 'node:path';
import type { Rule } from 'eslint';

const SNAKE_CASE = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
const PASCAL_CASE = /^[A-Z][A-Za-z0-9]*$/;
const HOOK_NAME = /^use[A-Z][A-Za-z0-9]*$/;
const COMPONENT_PARENTS = new Set(['components', 'pages']);
const ROOT_CONFIG_FILES = new Set(['eslint.config.ts', 'vite.config.ts']);
const SOURCE_EXTENSION = /(?:\.test)?\.tsx?$/;

function folderProblem(folder: string, parent: string | undefined): string | null {
  if (COMPONENT_PARENTS.has(parent ?? '')) {
    return PASCAL_CASE.test(folder) ? null : `component folder "${folder}" must be PascalCase`;
  }

  return SNAKE_CASE.test(folder) ? null : `folder "${folder}" must be snake_case`;
}

function componentProblem(stem: string, folder: string | undefined, parent: string | undefined): string | null {
  if (!PASCAL_CASE.test(stem)) {
    return `component file "${stem}.tsx" must be PascalCase (or main.tsx)`;
  }

  if (COMPONENT_PARENTS.has(parent ?? '') && stem !== folder) {
    return `component file "${stem}.tsx" must match its folder "${folder ?? ''}"`;
  }

  return null;
}

function fileProblem(segments: string[]): string | null {
  const fileName = segments.at(-1) ?? '';
  const stem = fileName.replace(SOURCE_EXTENSION, '');
  const folder = segments.at(-2);
  const parent = segments.at(-3);

  if (fileName.endsWith('.tsx')) {
    return stem === 'main' ? null : componentProblem(stem, folder, parent);
  }

  if (folder === 'hooks') {
    return HOOK_NAME.test(stem) ? null : `hook file "${fileName}" must be named useX.ts`;
  }

  return SNAKE_CASE.test(stem) ? null : `file "${fileName}" must be snake_case`;
}

function pathProblem(segments: string[]): string | null {
  const folders = segments.slice(0, -1);

  for (const [index, folder] of folders.entries()) {
    const problem = folderProblem(folder, folders[index - 1]);

    if (problem) {
      return problem;
    }
  }

  return fileProblem(segments);
}

export const fileNaming: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    schema: [],
    docs: { description: 'Enforce snake_case files and folders, PascalCase components and useX hooks' },
  },
  create(context) {
    const relative = path.relative(context.cwd, context.filename);
    const segments = relative.split(path.sep);

    if (segments.length === 1 && ROOT_CONFIG_FILES.has(relative)) {
      return {};
    }

    return {
      Program(node) {
        const problem = pathProblem(segments);

        if (problem) {
          context.report({ node, message: problem });
        }
      },
    };
  },
};
