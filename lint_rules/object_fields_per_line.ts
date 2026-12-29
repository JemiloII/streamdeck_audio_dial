import type { Rule } from 'eslint';

const MIN_FIELDS = 3;

export const objectFieldsPerLine: Rule.RuleModule = {
  meta: {
    type: 'layout',
    schema: [],
    docs: { description: 'Object literals with 3+ fields put each field on its own line' },
  },
  create(context) {
    return {
      ObjectExpression(node) {
        if (node.properties.length < MIN_FIELDS || !node.loc) {
          return;
        }

        const lines = node.properties.map((property) => property.loc?.start.line ?? 0);
        const distinct = new Set([node.loc.start.line, ...lines]);

        if (distinct.size !== lines.length + 1) {
          context.report({ node, message: 'Put each field of a 3+ field object on its own line.' });
        }
      },
    };
  },
};
