import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

// TypeScript is held at 6.0.x: typescript-eslint 8.73 supports `typescript <6.1`.
export default tseslint.config(
  {
    ignores: ["**/dist/**", "node_modules/**", "coverage/**"],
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
    ignores: ["packages/shared-contracts/src/json.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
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
