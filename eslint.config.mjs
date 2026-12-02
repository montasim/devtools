import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
    globalIgnores([
        'node_modules/**',
        '.output/**',
        '.nitro/**',
        '.tanstack/**',
        'dist/**',
        'coverage/**',
        'drizzle/**',
        'prototype/**',
        'src/routeTree.gen.ts',
    ]),

    // Matches the checks the project had before (TypeScript and React Hooks rules)
    ...tseslint.configs.recommended,

    // Hooks rules, and the React Compiler checks that flag impure calls during render
    reactHooks.configs.flat.recommended,

    {
        name: 'project/rules',
        files: ['**/*.{ts,tsx}'],
        rules: {
            '@typescript-eslint/no-unused-vars': [
                'warn',
                {
                    argsIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    caughtErrorsIgnorePattern: '^_',
                },
            ],
            '@typescript-eslint/no-empty-object-type': 'off',
            // Real but existing findings (4 places): shown as warnings until fixed, so they
            // don't block commits
            'react-hooks/set-state-in-effect': 'warn',
            'react-hooks/refs': 'warn',
        },
    },

    // Node scripts and config files
    {
        name: 'project/node',
        files: ['scripts/**/*.mjs', '*.config.{js,mjs,ts}', 'commitlint.config.ts'],
        languageOptions: {
            globals: { process: 'readonly', console: 'readonly', Buffer: 'readonly' },
        },
    },

    // Prettier owns formatting: last, so it turns off any style rules above
    prettier,
]);
