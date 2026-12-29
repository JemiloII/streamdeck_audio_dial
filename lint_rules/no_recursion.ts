import type { Rule } from 'eslint';
import type { ArrowFunctionExpression, CallExpression, FunctionDeclaration, FunctionExpression, Node } from 'estree';

type FunctionNode = (FunctionDeclaration | FunctionExpression | ArrowFunctionExpression) & { parent?: Node | null };

function functionName(node: FunctionNode): string | null {
  if (node.type !== 'ArrowFunctionExpression' && node.id) {
    return node.id.name;
  }

  const { parent } = node;

  if (parent?.type === 'VariableDeclarator' && parent.id.type === 'Identifier') {
    return parent.id.name;
  }

  if (parent?.type === 'MethodDefinition' || parent?.type === 'Property') {
    return keyName(parent.key);
  }

  return null;
}

function keyName(key: Node): string | null {
  if (key.type === 'Identifier') {
    return key.name;
  }

  return key.type === 'PrivateIdentifier' ? `#${key.name}` : null;
}

function calleeName(call: CallExpression): string | null {
  const { callee } = call;

  if (callee.type === 'Identifier') {
    return callee.name;
  }

  if (callee.type === 'MemberExpression' && callee.object.type === 'ThisExpression') {
    return keyName(callee.property);
  }

  return null;
}

export const noRecursion: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    docs: { description: 'Disallow functions that call themselves' },
  },
  create(context) {
    const names: (string | null)[] = [];

    function enter(node: FunctionNode): void {
      names.push(functionName(node));
    }

    function leave(): void {
      names.pop();
    }

    return {
      'FunctionDeclaration': enter,
      'FunctionExpression': enter,
      'ArrowFunctionExpression': enter,
      'FunctionDeclaration:exit': leave,
      'FunctionExpression:exit': leave,
      'ArrowFunctionExpression:exit': leave,
      CallExpression(node) {
        const name = calleeName(node);

        if (name && names.includes(name)) {
          context.report({ node, message: `"${name}" calls itself; recursion is not allowed` });
        }
      },
    };
  },
};
