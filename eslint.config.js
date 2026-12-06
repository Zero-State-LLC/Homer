import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

// TypeScript is held at 6.0.x: typescript-eslint 8.73 supports `typescript <6.1`.
export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "node_modules/**",
      "coverage/**",
      // Written by `wrangler types`, header included.
      "packages/catalog-worker/src/bindings.d.ts",
    ],
  },
  {
    files: ["**/*.ts"],
    extends: [eslint.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["**/*.ts"],
    ignores: ["packages/shared-contracts/src/is-record.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            ":matches(FunctionDeclaration[body.body.length=1], ArrowFunctionExpression[body.type!='BlockStatement']):has(BinaryExpression[operator=/^[!=]==$/][right.value='object'] > UnaryExpression[operator='typeof']):has(UnaryExpression[operator='!'] > CallExpression[callee.object.name='Array'][callee.property.name='isArray'])",
          message:
            'This function is isRecord under another name (typeof x === "object", not null, not an array). Import it: `import { isRecord } from "@zs-home/shared-contracts"` (from "@zs-home/shared-contracts/workers" in a Worker package). If you need `Record | undefined`, write `isRecord(value) ? value : undefined`.',
        },
        {
          selector:
            "FunctionDeclaration[id.name='isRecord'], VariableDeclarator[id.name='isRecord']",
          message:
            'Do not define isRecord again. Use `import { isRecord } from "@zs-home/shared-contracts"` (inside shared-contracts: `from "./json.js"`).',
        },
        {
          selector: "ExpressionStatement > UnaryExpression[operator='void'] > Identifier",
          message:
            "`void name;` only silences no-unused-vars. Delete the unused binding instead, or prefix an unused parameter with an underscore.",
        },
      ],
    },
  },
);
