import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const noComments = {
    meta: {
        type: 'problem',
        messages: { banned: 'Comments are not allowed. Say it with names and code.' },
        schema: [],
    },
    create(context) {
        return {
            Program() {
                for (const comment of context.sourceCode.getAllComments()) {
                    context.report({ loc: comment.loc, messageId: 'banned' });
                }
            },
        };
    },
};

const local = { rules: { 'no-comments': noComments } };

const PRIMITIVES = ['src/components/ui/**'];

export default tseslint.config(
    { ignores: ['dist', '.output', '.tanstack', 'reference', 'src/routeTree.gen.ts'] },
    js.configs.recommended,
    ...tseslint.configs.strict,
    {
        files: ['**/*.{js,mjs,ts,tsx}'],
        languageOptions: { globals: { ...globals.browser, ...globals.node } },
        linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
        plugins: { local, react, 'react-hooks': reactHooks },
        settings: { react: { version: 'detect' } },
        rules: {
            'local/no-comments': 'error',
            ...reactHooks.configs.recommended.rules,
            'no-restricted-imports': [
                'error',
                {
                    paths: [
                        { name: 'lucide-react', message: 'Icons come from Hugeicons.' },
                        { name: 'cn', message: 'Use cn from @/lib/utils.' },
                    ],
                    patterns: [
                        {
                            group: ['**/devtools/**', '**/devtools/src/**'],
                            message: 'Nothing comes from the old app. Build it here.',
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ['src/**/*.tsx'],
        ignores: PRIMITIVES,
        rules: {
            'no-restricted-syntax': [
                'error',
                {
                    selector: 'JSXOpeningElement[name.type="JSXIdentifier"][name.name=/^[a-z]/]',
                    message:
                        'Raw HTML tags live only in src/components/ui. Use a component, or add one there.',
                },
            ],
            'react/forbid-component-props': [
                'error',
                {
                    forbid: [
                        {
                            propName: 'className',
                            message: 'Add a variant to the component instead.',
                        },
                        { propName: 'style', message: 'Add a variant to the component instead.' },
                    ],
                },
            ],
            'react/no-multi-comp': 'error',
        },
    },
    {
        files: ['src/**/*.{ts,tsx}'],
        ignores: ['src/components/**', 'src/routes/**', 'src/router.tsx'],
        rules: {
            'no-restricted-syntax': [
                'error',
                {
                    selector: 'JSXElement',
                    message: 'Components live only in src/components.',
                },
            ],
        },
    },
    prettier,
);
