import { APACHE_2, GPL_3, MPL_2 } from './license-texts';

export const LICENSE_IDS = [
    'MIT',
    'Apache-2.0',
    'GPL-3.0',
    'MPL-2.0',
    'BSD-2-Clause',
    'BSD-3-Clause',
    'ISC',
    'Unlicense',
] as const;
export type LicenseId = (typeof LICENSE_IDS)[number];

export type LicenseInfo = {
    id: LicenseId;
    name: string;
    /** Permissive: changes may stay closed. Copyleft: changes are shared under the same license. */
    kind: 'Permissive' | 'Copyleft' | 'Public domain';
    patents: boolean;
    /** When to pick it, in one line. */
    pick: string;
    /** Whether the text carries a year and a name. */
    named: boolean;
};

export const LICENSES: Record<LicenseId, LicenseInfo> = {
    MIT: {
        id: 'MIT',
        name: 'MIT',
        kind: 'Permissive',
        patents: false,
        pick: 'Short and simple: anyone may use it for anything, keeping your notice.',
        named: true,
    },
    'Apache-2.0': {
        id: 'Apache-2.0',
        name: 'Apache 2.0',
        kind: 'Permissive',
        patents: true,
        pick: 'Permissive, with an explicit patent grant and a notice of changes.',
        named: true,
    },
    'GPL-3.0': {
        id: 'GPL-3.0',
        name: 'GNU GPL v3',
        kind: 'Copyleft',
        patents: true,
        pick: 'Anyone who ships a changed version must share its whole source under the GPL.',
        named: true,
    },
    'MPL-2.0': {
        id: 'MPL-2.0',
        name: 'Mozilla Public License 2.0',
        kind: 'Copyleft',
        patents: true,
        pick: 'Copyleft per file: changed files stay open, the rest of a product can be closed.',
        named: false,
    },
    'BSD-2-Clause': {
        id: 'BSD-2-Clause',
        name: 'BSD 2-Clause',
        kind: 'Permissive',
        patents: false,
        pick: 'Like MIT, worded as two conditions.',
        named: true,
    },
    'BSD-3-Clause': {
        id: 'BSD-3-Clause',
        name: 'BSD 3-Clause',
        kind: 'Permissive',
        patents: false,
        pick: 'BSD 2-Clause, plus: your name can’t be used to endorse what others make.',
        named: true,
    },
    ISC: {
        id: 'ISC',
        name: 'ISC',
        kind: 'Permissive',
        patents: false,
        pick: 'The shortest permissive license; npm’s default.',
        named: true,
    },
    Unlicense: {
        id: 'Unlicense',
        name: 'The Unlicense',
        kind: 'Public domain',
        patents: false,
        pick: 'Give it away: public domain, no conditions at all.',
        named: false,
    },
};

const WARRANTY_BSD = `THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`;

const BSD_1_2 = `Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.`;

/** The license's text with {year} and {name} still to fill. */
function template(id: LicenseId): string {
    switch (id) {
        case 'MIT':
            return `MIT License

Copyright (c) {year} {name}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
        case 'BSD-2-Clause':
            return `BSD 2-Clause License

Copyright (c) {year}, {name}

${BSD_1_2}

${WARRANTY_BSD}
`;
        case 'BSD-3-Clause':
            return `BSD 3-Clause License

Copyright (c) {year}, {name}

${BSD_1_2}

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

${WARRANTY_BSD}
`;
        case 'ISC':
            return `ISC License

Copyright (c) {year}, {name}

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
`;
        case 'Unlicense':
            return `This is free and unencumbered software released into the public domain.

Anyone is free to copy, modify, publish, use, compile, sell, or
distribute this software, either in source code form or as a compiled
binary, for any purpose, commercial or non-commercial, and by any
means.

In jurisdictions that recognize copyright laws, the author or authors
of this software dedicate any and all copyright interest in the
software to the public domain. We make this dedication for the benefit
of the public at large and to the detriment of our heirs and
successors. We intend this dedication to be an overt act of
relinquishment in perpetuity of all present and future rights to this
software under copyright law.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR
OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.

For more information, please refer to <https://unlicense.org>
`;
        // The long texts name the holder only in their how-to-apply notice, the same place GitHub fills
        case 'Apache-2.0':
            return APACHE_2.replace('[yyyy] [name of copyright owner]', '{year} {name}');
        case 'GPL-3.0':
            return GPL_3.replace(
                'Copyright (C) <year>  <name of author>',
                'Copyright (C) {year}  {name}',
            );
        case 'MPL-2.0':
            return MPL_2;
    }
}

/** The full license text with the year and the holder's name filled in. */
export function licenseText(id: LicenseId, year: string, name: string): string {
    return template(id)
        .replace('{year}', year.trim() || String(new Date().getFullYear()))
        .replace('{name}', name.trim() || '[name]');
}
