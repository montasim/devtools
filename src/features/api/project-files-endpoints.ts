import { z } from 'zod';

import {
    GITIGNORE_TEMPLATES,
    mergeGitignore,
    unknownTemplates,
} from '@/features/utilities/gitignore';
import { LICENSE_IDS, LICENSES, licenseText } from '@/features/utilities/licenses';

import type { Endpoint } from './endpoint';
import { asData, carrying } from './generators-endpoints';

const TEMPLATE_IDS = GITIGNORE_TEMPLATES.map((g) => g.id);

/** The REST API of .gitignore & license: the page's own templates and texts. */
export const PROJECT_FILES_ENDPOINTS: Endpoint[] = [
    {
        slug: 'gitignore',
        task: 'gitignore-generate',
        summary: 'Make a .gitignore',
        description:
            'The templates merged into one .gitignore, each under a heading, with rules another template already added left out.',
        input: 'none',
        output: 'text',
        options: z.object({
            templates: z
                .array(z.string().max(40))
                .min(1)
                .max(60)
                .describe(`Template ids, from: ${TEMPLATE_IDS.join(', ')}`),
        }),
        run: (o) => {
            const ids = o.templates as string[];
            const unknown = unknownTemplates(ids);
            if (unknown.length)
                throw new Error(
                    `Unknown template${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}. Use: ${TEMPLATE_IDS.join(', ')}`,
                );
            const m = mergeGitignore(ids);
            return carrying(m.text, '.gitignore', {
                output: m.text,
                templates: [...new Set(ids)],
                dropped: m.dropped,
            });
        },
        shape: asData,
        example: {
            body: { options: { templates: ['linux', 'vim'] } },
            result: {
                output: '### Linux ###\n*~\n.fuse_hidden*\n.directory\n.Trash-*\n.nfs*\n\n### Vim ###\n[._]*.s[a-v][a-z]\n!*.svg\n[._]*.sw[a-p]\n[._]s[a-rt-v][a-z]\n[._]ss[a-gi-z]\n[._]sw[a-p]\nSession.vim\nSessionx.vim\n.netrwhist\ntags\n[._]*.un~\n',
                templates: ['linux', 'vim'],
                dropped: 1,
            },
        },
    },
    {
        slug: 'templates',
        task: 'gitignore-generate',
        summary: 'List the .gitignore templates',
        description: 'Every template the gitignore call takes: its id, name and group.',
        input: 'none',
        options: z.object({}),
        run: () => {
            const list = GITIGNORE_TEMPLATES.map(({ id, name, group }) => ({ id, name, group }));
            return carrying(TEMPLATE_IDS.join('\n'), 'templates.txt', { templates: list });
        },
        shape: asData,
        example: {
            body: {},
            result: {
                templates: [
                    { id: 'node', name: 'Node', group: 'Languages' },
                    { id: 'python', name: 'Python', group: 'Languages' },
                    { id: 'go', name: 'Go', group: 'Languages' },
                    { id: 'rust', name: 'Rust', group: 'Languages' },
                    { id: 'java', name: 'Java', group: 'Languages' },
                    { id: 'kotlin', name: 'Kotlin', group: 'Languages' },
                    { id: 'csharp', name: 'C# / .NET', group: 'Languages' },
                    { id: 'cpp', name: 'C / C++', group: 'Languages' },
                    { id: 'php', name: 'PHP', group: 'Languages' },
                    { id: 'ruby', name: 'Ruby', group: 'Languages' },
                    { id: 'swift', name: 'Swift', group: 'Languages' },
                    { id: 'dart', name: 'Dart', group: 'Languages' },
                    { id: 'elixir', name: 'Elixir', group: 'Languages' },
                    { id: 'haskell', name: 'Haskell', group: 'Languages' },
                    { id: 'r', name: 'R', group: 'Languages' },
                    { id: 'terraform', name: 'Terraform', group: 'Languages' },
                    { id: 'nextjs', name: 'Next.js', group: 'Frameworks' },
                    { id: 'nuxt', name: 'Nuxt', group: 'Frameworks' },
                    { id: 'sveltekit', name: 'SvelteKit', group: 'Frameworks' },
                    { id: 'astro', name: 'Astro', group: 'Frameworks' },
                    { id: 'angular', name: 'Angular', group: 'Frameworks' },
                    { id: 'django', name: 'Django', group: 'Frameworks' },
                    { id: 'rails', name: 'Rails', group: 'Frameworks' },
                    { id: 'laravel', name: 'Laravel', group: 'Frameworks' },
                    { id: 'flutter', name: 'Flutter', group: 'Frameworks' },
                    { id: 'unity', name: 'Unity', group: 'Frameworks' },
                    { id: 'gradle', name: 'Gradle', group: 'Tools' },
                    { id: 'maven', name: 'Maven', group: 'Tools' },
                    { id: 'docker', name: 'Docker', group: 'Tools' },
                    { id: 'android', name: 'Android', group: 'Tools' },
                    { id: 'xcode', name: 'Xcode', group: 'Tools' },
                    { id: 'jupyter', name: 'Jupyter', group: 'Tools' },
                    { id: 'archives', name: 'Archives', group: 'Tools' },
                    { id: 'macos', name: 'macOS', group: 'Operating systems' },
                    { id: 'windows', name: 'Windows', group: 'Operating systems' },
                    { id: 'linux', name: 'Linux', group: 'Operating systems' },
                    { id: 'vscode', name: 'VS Code', group: 'Editors' },
                    { id: 'jetbrains', name: 'JetBrains IDEs', group: 'Editors' },
                    { id: 'vim', name: 'Vim', group: 'Editors' },
                    { id: 'emacs', name: 'Emacs', group: 'Editors' },
                    { id: 'sublime', name: 'Sublime Text', group: 'Editors' },
                    { id: 'visualstudio', name: 'Visual Studio', group: 'Editors' },
                ],
            },
        },
    },
    {
        slug: 'license',
        task: 'license-generate',
        summary: 'Make a LICENSE',
        description:
            'The full license text, with the year and the copyright holder filled in where the license names them.',
        input: 'none',
        output: 'text',
        options: z.object({
            license: z
                .enum(LICENSE_IDS)
                .default('MIT')
                .describe(`SPDX id: ${LICENSE_IDS.join(', ')}`),
            year: z
                .string()
                .max(20)
                .regex(/^(\d{4}(\s*[-–]\s*\d{4})?)?$/, 'A year, like 2026 or 2020-2026')
                .default('')
                .describe('The year, or a range like 2020-2026 (default: this year)'),
            name: z.string().max(200).default('').describe('The copyright holder'),
        }),
        run: (o) => {
            const id = o.license as (typeof LICENSE_IDS)[number];
            const text = licenseText(id, o.year as string, o.name as string);
            const info = LICENSES[id];
            return carrying(text, 'LICENSE', {
                license: id,
                name: info.name,
                kind: info.kind,
                patentGrant: info.patents,
                output: text,
            });
        },
        shape: asData,
        example: {
            body: { options: { license: 'MIT', year: '2026', name: 'Ada Lovelace' } },
            result: {
                license: 'MIT',
                name: 'MIT',
                kind: 'Permissive',
                patentGrant: false,
                output: 'MIT License\n\nCopyright (c) 2026 Ada Lovelace\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n',
            },
        },
    },
];
