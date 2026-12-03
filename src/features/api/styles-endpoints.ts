import { z } from 'zod';

import {
    ART_GROUPS,
    type Card,
    decodeArt,
    decodeFancy,
    decodeLeet,
    FANCY_GROUPS,
    LEET_GROUPS,
} from '@/features/json/engine/encode';
import type { TaskId } from '@/features/json/tasks/registry';

import { type Endpoint, noOptions, type Ran } from './endpoint';

/**
 * The REST API of the text-style tools (/api/v1/tools/<tool>/<slug>): Fancy text, Leet text and
 * Text art. Each turns text into every style, reads a styled text back, and lists its styles.
 */

/** A card as JSON: only the fields it has. */
const plain = ({ id, name, group, description, text, chart }: Card) => ({
    id,
    name,
    group,
    ...(description ? { description } : {}),
    text,
    ...(chart ? { chart: Object.fromEntries(chart) } : {}),
});
const cardsOf = ({ result }: Ran) => (result.view.kind === 'cards' ? result.view.cards : []);
const styles = (r: Ran) => {
    const list = cardsOf(r).map(plain);
    return { count: list.length, styles: list };
};

interface Spec {
    /** The style groups, for options.group. */
    groups: readonly string[];
    tasks: { make: TaskId; decode: TaskId; list: TaskId };
    slugs: { make: string; list: string };
    names: { make: string; list: string; one: string };
    decode: (text: string) => { text: string; found: string | null; confidence: number };
    about: { make: string; decode: string; list: string };
    examples: Record<'make' | 'decode' | 'list', Endpoint['example']>;
}

function styleEndpoints(s: Spec): Endpoint[] {
    const group = z
        .enum(['all', ...s.groups] as [string, ...string[]])
        .default('all')
        .describe(`Only this group: all, ${s.groups.join(', ')}`);
    const apply = (o: Record<string, unknown>, into: { group: string }) => {
        into.group = o.group as string;
    };
    return [
        {
            slug: s.slugs.make,
            task: s.tasks.make,
            summary: s.names.make,
            description: s.about.make,
            input: 'text',
            options: z.object({ group }),
            apply,
            shape: styles,
            example: s.examples.make,
        },
        {
            slug: 'decode',
            task: s.tasks.decode,
            summary: 'Decode',
            description: s.about.decode,
            input: 'text',
            inputAbout: `${s.names.one} to read back`,
            output: 'text',
            options: noOptions,
            shape: ({ text }) => {
                const r = s.decode(text);
                return { output: r.text, style: r.found, confidence: Math.min(1, r.confidence) };
            },
            example: s.examples.decode,
        },
        {
            slug: s.slugs.list,
            task: s.tasks.list,
            summary: s.names.list,
            description: s.about.list,
            input: 'text',
            inputAbout: 'Words to find in the style names and descriptions',
            optionalInput: true,
            options: z.object({ group }),
            apply,
            shape: styles,
            example: s.examples.list,
        },
    ];
}

export const FANCY_ENDPOINTS = styleEndpoints({
    groups: FANCY_GROUPS,
    tasks: { make: 'fancy-generate', decode: 'fancy-decode', list: 'fancy-chars' },
    slugs: { make: 'generate', list: 'characters' },
    names: { make: 'Generate', list: 'Characters', one: 'Fancy text' },
    decode: decodeFancy,
    about: {
        make: 'The text in every fancy Unicode style (bold, script, circled, small caps…), or one group of them.',
        decode: 'Fancy Unicode text back into plain letters, with the style it found and how sure it is.',
        list: 'Every style with its whole alphabet and its character map (a → 𝐚). Leave input out for all of them.',
    },
    examples: {
        make: {
            body: { input: 'Hi', options: { group: 'Enclosed' } },
            result: {
                count: 9,
                styles: [
                    { id: 'circled', name: 'Circled', group: 'Enclosed', text: 'Ⓗⓘ' },
                    { id: 'circled-caps', name: 'Circled Caps', group: 'Enclosed', text: 'ⒽⒾ' },
                    {
                        id: 'negative-circled',
                        name: 'Negative Circled',
                        group: 'Enclosed',
                        text: '🅗i',
                    },
                    {
                        id: 'negative-circled-caps',
                        name: 'Negative Circled Caps',
                        group: 'Enclosed',
                        text: '🅗🅘',
                    },
                    { id: 'squared', name: 'Squared', group: 'Enclosed', text: '🄷i' },
                    { id: 'squared-caps', name: 'Squared Caps', group: 'Enclosed', text: '🄷🄸' },
                    {
                        id: 'squared-negative',
                        name: 'Squared Negative',
                        group: 'Enclosed',
                        text: '🅷i',
                    },
                    {
                        id: 'squared-negative-caps',
                        name: 'Squared Negative Caps',
                        group: 'Enclosed',
                        text: '🅷🅸',
                    },
                    { id: 'parenthesized', name: 'Parenthesized', group: 'Enclosed', text: 'H⒤' },
                ],
            },
        },
        decode: {
            body: { input: '𝐇𝐞𝐥𝐥𝐨' },
            result: { output: 'Hello', style: 'Bold', confidence: 1 },
        },
        list: {
            body: { input: 'squared negative' },
            result: {
                count: 2,
                styles: [
                    {
                        id: 'squared-negative',
                        name: 'Squared Negative',
                        group: 'Enclosed',
                        description: 'White letters on filled squares',
                        text: '🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉 abcdefghijklmnopqrstuvwxyz 0123456789',
                        chart: {
                            A: '🅰',
                            B: '🅱',
                            C: '🅲',
                            D: '🅳',
                            E: '🅴',
                            F: '🅵',
                            G: '🅶',
                            H: '🅷',
                            I: '🅸',
                            J: '🅹',
                            K: '🅺',
                            L: '🅻',
                            M: '🅼',
                            N: '🅽',
                            O: '🅾',
                            P: '🅿',
                            Q: '🆀',
                            R: '🆁',
                            S: '🆂',
                            T: '🆃',
                            U: '🆄',
                            V: '🆅',
                            W: '🆆',
                            X: '🆇',
                            Y: '🆈',
                            Z: '🆉',
                        },
                    },
                    {
                        id: 'squared-negative-caps',
                        name: 'Squared Negative Caps',
                        group: 'Enclosed',
                        description: 'Squared negative uppercase only',
                        text: '🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉 🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉 0123456789',
                        chart: {
                            a: '🅰',
                            b: '🅱',
                            c: '🅲',
                            d: '🅳',
                            e: '🅴',
                            f: '🅵',
                            g: '🅶',
                            h: '🅷',
                            i: '🅸',
                            j: '🅹',
                            k: '🅺',
                            l: '🅻',
                            m: '🅼',
                            n: '🅽',
                            o: '🅾',
                            p: '🅿',
                            q: '🆀',
                            r: '🆁',
                            s: '🆂',
                            t: '🆃',
                            u: '🆄',
                            v: '🆅',
                            w: '🆆',
                            x: '🆇',
                            y: '🆈',
                            z: '🆉',
                            A: '🅰',
                            B: '🅱',
                            C: '🅲',
                            D: '🅳',
                            E: '🅴',
                            F: '🅵',
                            G: '🅶',
                            H: '🅷',
                            I: '🅸',
                            J: '🅹',
                            K: '🅺',
                            L: '🅻',
                            M: '🅼',
                            N: '🅽',
                            O: '🅾',
                            P: '🅿',
                            Q: '🆀',
                            R: '🆁',
                            S: '🆂',
                            T: '🆃',
                            U: '🆄',
                            V: '🆅',
                            W: '🆆',
                            X: '🆇',
                            Y: '🆈',
                            Z: '🆉',
                        },
                    },
                ],
            },
        },
    },
});

export const LEET_ENDPOINTS = styleEndpoints({
    groups: LEET_GROUPS,
    tasks: { make: 'leet-encode', decode: 'leet-decode', list: 'leet-chars' },
    slugs: { make: 'encode', list: 'characters' },
    names: { make: 'Encode', list: 'Characters', one: 'Leet text' },
    decode: decodeLeet,
    about: {
        make: 'The text at every leet level, from light (h3ll0) to heavy, and upside down, or one group of them.',
        decode: 'Leet back into plain letters, with the level it found and how sure it is.',
        list: 'Every level with a preview and its character map (a → 4). Leave input out for all of them.',
    },
    examples: {
        make: {
            body: { input: 'Hello', options: { group: 'Standard' } },
            result: {
                count: 5,
                styles: [
                    {
                        id: 'basic',
                        name: 'Basic',
                        group: 'Standard',
                        description: 'Simple number substitutions',
                        text: 'H3ll0',
                    },
                    {
                        id: 'light-1337',
                        name: 'Light 1337',
                        group: 'Standard',
                        description: 'Classic light leet speak',
                        text: 'H3110',
                    },
                    {
                        id: 'classic-1337',
                        name: 'Classic 1337',
                        group: 'Standard',
                        description: 'The original gamer/hacker leet',
                        text: 'H3||0',
                    },
                    {
                        id: 'standard',
                        name: 'Standard',
                        group: 'Standard',
                        description: '@, $, ! style substitutions',
                        text: 'H3110',
                    },
                    {
                        id: 'binary-leetspeak',
                        name: 'Binary Leet',
                        group: 'Standard',
                        description: 'Number-heavy style with mixed symbols',
                        text: '#3|_|_0',
                    },
                ],
            },
        },
        decode: {
            body: { input: 'h3ll0 w0rld' },
            result: { output: 'hello world', style: 'Basic', confidence: 1 },
        },
        list: {
            body: { input: 'basic' },
            result: {
                count: 1,
                styles: [
                    {
                        id: 'basic',
                        name: 'Basic',
                        group: 'Standard',
                        description: 'Simple number substitutions',
                        text: 'H3ll0 w0rld',
                        chart: { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7' },
                    },
                ],
            },
        },
    },
});

export const ART_ENDPOINTS = styleEndpoints({
    groups: ART_GROUPS,
    tasks: { make: 'art-generate', decode: 'art-decode', list: 'art-styles' },
    slugs: { make: 'generate', list: 'styles' },
    names: { make: 'Generate', list: 'Styles', one: 'Text art' },
    decode: decodeArt,
    about: {
        make: 'The text as big letters in every text-art style (banners, blocks, outlines…), or one group of them.',
        decode: 'Text art back into plain letters, with the style it found and how sure it is.',
        list: 'Every style previewed on "Hello". Leave input out for all of them.',
    },
    examples: {
        make: {
            body: { input: 'Hi', options: { group: 'Text Box' } },
            result: {
                count: 19,
                styles: [
                    {
                        id: 'box-single',
                        name: 'Single Border',
                        group: 'Text Box',
                        description: 'Single-line box drawing characters',
                        text: '┌────┐\n│ Hi │\n└────┘',
                    },
                    {
                        id: 'box-double',
                        name: 'Double Border',
                        group: 'Text Box',
                        description: 'Double-line box drawing characters',
                        text: '╔════╗\n║ Hi ║\n╚════╝',
                    },
                    {
                        id: 'box-rounded',
                        name: 'Rounded Border',
                        group: 'Text Box',
                        description: 'Rounded corner box drawing',
                        text: '╭────╮\n│ Hi │\n╰────╯',
                    },
                    {
                        id: 'box-bold',
                        name: 'Bold Border',
                        group: 'Text Box',
                        description: 'Bold/thick box drawing characters',
                        text: '┏━━━━┓\n┃ Hi ┃\n┗━━━━┛',
                    },
                    {
                        id: 'box-star',
                        name: 'Star Border',
                        group: 'Text Box',
                        description: 'Asterisk border around text',
                        text: '******\n* Hi *\n******',
                    },
                    {
                        id: 'box-hash',
                        name: 'Hash Border',
                        group: 'Text Box',
                        description: 'Hash/pound border around text',
                        text: '######\n# Hi #\n######',
                    },
                    {
                        id: 'box-dots',
                        name: 'Dotted Border',
                        group: 'Text Box',
                        description: 'Dotted border with corners',
                        text: '·────·\n│ Hi │\n·────·',
                    },
                    {
                        id: 'box-arrow',
                        name: 'Arrow Border',
                        group: 'Text Box',
                        description: 'Arrow-headed border',
                        text: '▶════◀\n│ Hi │\n▶════◀',
                    },
                    {
                        id: 'box-classic',
                        name: 'Classic ASCII',
                        group: 'Text Box',
                        description: 'Classic ASCII box with + - |',
                        text: '+----+\n| Hi |\n+----+',
                    },
                    {
                        id: 'box-dashed',
                        name: 'Dashed Border',
                        group: 'Text Box',
                        description: 'Dashed lines with ┌ ╌ ┐ corners',
                        text: '┌╌╌╌╌┐\n╎ Hi ╎\n└╌╌╌╌┘',
                    },
                    {
                        id: 'box-mixed',
                        name: 'Mixed Corners',
                        group: 'Text Box',
                        description: 'Double vertical with single horizontal',
                        text: '╓────╖\n║ Hi ║\n╙────╜',
                    },
                    {
                        id: 'box-speech',
                        name: 'Speech Bubble',
                        group: 'Text Box',
                        description: 'Rounded box with speech tail',
                        text: '╭────╮\n│ Hi │\n╰────╯\n  ╰─◂',
                    },
                    {
                        id: 'box-code',
                        name: 'Code Block',
                        group: 'Text Box',
                        description: 'Clean code block border',
                        text: '┌────┐\n│ Hi │\n└────┘',
                    },
                    {
                        id: 'box-double-h',
                        name: 'Double Horizontal',
                        group: 'Text Box',
                        description: 'Double top/bottom ═ with single sides │',
                        text: '╒════╕\n│ Hi │\n╘════╛',
                    },
                    {
                        id: 'box-double-v',
                        name: 'Double Vertical',
                        group: 'Text Box',
                        description: 'Single top/bottom ─ with double sides ║',
                        text: '┌────┐\n║ Hi ║\n└────┘',
                    },
                    {
                        id: 'box-thick-dashed',
                        name: 'Thick Dashed',
                        group: 'Text Box',
                        description: 'Bold corners ┏┓ with dashed lines ╌',
                        text: '┏╌╌╌╌┓\n╎ Hi ╎\n┗╌╌╌╌┛',
                    },
                    {
                        id: 'box-wave',
                        name: 'Wave Border',
                        group: 'Text Box',
                        description: 'Wavy ~ top and bottom border',
                        text: '~~~~~~\n| Hi |\n~~~~~~',
                    },
                    {
                        id: 'box-ornate',
                        name: 'Ornate Border',
                        group: 'Text Box',
                        description: 'Decorative border with ❰❱ corners',
                        text: '❰════❱\n┃ Hi ┃\n❰════❱',
                    },
                    {
                        id: 'box-brace',
                        name: 'Brace Border',
                        group: 'Text Box',
                        description: 'Curly brace { } cornered border',
                        text: '{----}\n| Hi |\n{----}',
                    },
                ],
            },
        },
        decode: {
            body: { input: '┌────┐\n│ Hi │\n└────┘' },
            result: { output: 'Hi', style: 'Single Border Box', confidence: 1 },
        },
        list: {
            body: { input: 'double' },
            result: {
                count: 5,
                styles: [
                    {
                        id: 'banner-double-line',
                        name: 'Double Line',
                        group: 'ASCII Banner',
                        description: 'Double-outline letters using ═║',
                        text: '═   ═ ═════ ═     ═      ═══\n═   ═ ═     ═     ═     ═   ═\n═════ ═══   ═     ═     ═   ═\n═   ═ ═     ═     ═     ═   ═\n═   ═ ═════ ═════ ═════  ═══',
                    },
                    {
                        id: 'box-double',
                        name: 'Double Border',
                        group: 'Text Box',
                        description: 'Double-line box drawing characters',
                        text: '╔═══════╗\n║ Hello ║\n╚═══════╝',
                    },
                    {
                        id: 'box-mixed',
                        name: 'Mixed Corners',
                        group: 'Text Box',
                        description: 'Double vertical with single horizontal',
                        text: '╓───────╖\n║ Hello ║\n╙───────╜',
                    },
                    {
                        id: 'box-double-h',
                        name: 'Double Horizontal',
                        group: 'Text Box',
                        description: 'Double top/bottom ═ with single sides │',
                        text: '╒═══════╕\n│ Hello │\n╘═══════╛',
                    },
                    {
                        id: 'box-double-v',
                        name: 'Double Vertical',
                        group: 'Text Box',
                        description: 'Single top/bottom ─ with double sides ║',
                        text: '┌───────┐\n║ Hello ║\n└───────┘',
                    },
                ],
            },
        },
    },
});
