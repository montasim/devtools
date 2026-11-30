import { FileScriptIcon, TextIndentIcon, Typescript01Icon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import {
    escapeHtml,
    formatJson,
    highlightJson,
    type Json,
    toTypeScript,
    toYAML,
} from '@/features/json/engine';

/** What the hero "pastes": one messy line of JSON. */
export const HERO_INPUT = '{"order":{"id":"ORD-10482","total":129.5,"paid":true,"coupon":null}}';

export interface HeroDemo {
    label: string;
    icon: IconSvgElement;
    /** The result, one entry per line. */
    lines: string[];
    /** Colours one line (safe HTML with tok-* spans). */
    line: (l: string) => string;
}

const tsLine = (l: string) =>
    escapeHtml(l)
        .replace(/\b(export|interface)\b/g, '<span class="tok-bool">$1</span>')
        .replace(
            /^(\s+)(\w+)(\??:)/,
            '$1<span class="tok-key">$2</span><span class="tok-punc">$3</span>',
        )
        .replace(/\b(string|number|boolean|unknown)\b/g, '<span class="tok-str">$1</span>');

function yamlLine(l: string) {
    const m = l.match(/^(\s*)([\w-]+):(?: (.*))?$/);
    if (!m) return escapeHtml(l);
    const [, ind, key, val] = m;
    const v =
        val === undefined
            ? ''
            : /^-?\d+(\.\d+)?$/.test(val)
              ? `<span class="tok-num">${val}</span>`
              : /^(true|false)$/.test(val)
                ? `<span class="tok-bool">${val}</span>`
                : val === 'null'
                  ? '<span class="tok-null">null</span>'
                  : `<span class="tok-str">${escapeHtml(val)}</span>`;
    return `${ind}<span class="tok-key">${escapeHtml(key)}</span><span class="tok-punc">:</span>${val === undefined ? '' : ` ${v}`}`;
}

const value = JSON.parse(HERO_INPUT) as Json;

/** The three results the hero cycles through. */
export const HERO_DEMOS: HeroDemo[] = [
    {
        label: 'Format',
        icon: TextIndentIcon,
        lines: formatJson(value, 2).split('\n'),
        line: highlightJson,
    },
    {
        label: 'TypeScript',
        icon: Typescript01Icon,
        lines: toTypeScript(value, 'Root').split('\n'),
        line: tsLine,
    },
    {
        label: 'YAML',
        icon: FileScriptIcon,
        lines: toYAML(value).trimEnd().split('\n'),
        line: yamlLine,
    },
];
