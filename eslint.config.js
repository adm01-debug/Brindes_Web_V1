import js from "@eslint/js";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist",
      ".output",
      ".vinxi",
      "supabase/.temp",
      "supabase/.branches",
      "src/components/ui/**",
      "src/integrations/supabase/types.ts",
      "vitest.config.ts",
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommendedTypeChecked],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        allowDefaultProject: ["eslint.config.js"],
      },
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "server-only",
              message:
                "TanStack Start does not use the Next.js `server-only` package. Rename the module to `*.server.ts` or mark it with `@tanstack/react-start/server-only`.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          // Sete regras porque cada `await` termina a cadeia do PostgREST (`.eq`, `.select`...).
          selector:
            ":matches(ExpressionStatement > AwaitExpression > CallExpression, ExpressionStatement > AwaitExpression > MemberExpression.object > CallExpression, ExpressionStatement > AwaitExpression > MemberExpression.object > MemberExpression.object > CallExpression, ExpressionStatement > AwaitExpression > MemberExpression.object > MemberExpression.object > MemberExpression.object > CallExpression, ExpressionStatement > AwaitExpression > MemberExpression.object > MemberExpression.object > MemberExpression.object > MemberExpression.object > CallExpression, ExpressionStatement > AwaitExpression > MemberExpression.object > MemberExpression.object > MemberExpression.object > MemberExpression.object > MemberExpression.object > CallExpression, ExpressionStatement > AwaitExpression > MemberExpression.object > MemberExpression.object > MemberExpression.object > MemberExpression.object > MemberExpression.object > MemberExpression.object > CallExpression)[callee.type='MemberExpression'][callee.property.name=/^(delete|update|insert|upsert|rpc)$/]",
          message:
            "Gravação no Supabase usada como instrução solta: leia o `error` (throw/if) antes de seguir. Erro descartado não passa (QUAL-05).",
        },
      ],
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-floating-promises": ["error", { ignoreVoid: true }],
      "@typescript-eslint/no-misused-promises": "warn",
      "@typescript-eslint/no-unnecessary-type-assertion": "warn",
      "@typescript-eslint/no-base-to-string": "warn",
      "@typescript-eslint/no-unsafe-assignment": "warn",
      "@typescript-eslint/no-unsafe-member-access": "warn",
      "@typescript-eslint/no-unsafe-return": "warn",
      "@typescript-eslint/no-unsafe-argument": "warn",
      "@typescript-eslint/no-unsafe-call": "warn",
      "@typescript-eslint/only-throw-error": "warn",
      "@typescript-eslint/require-await": "warn",
      "@typescript-eslint/no-redundant-type-constituents": "warn",
      "@typescript-eslint/restrict-template-expressions": "warn",
    },
  },
  eslintPluginPrettier,
);
