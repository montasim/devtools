import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const read = (path) => readFileSync(join(root, path), 'utf8');
const problems = [];
const slots = (text) => [...new Set(text.match(/\{\{\w+\}\}/g) ?? [])].sort().join(' ');

const json = (name) => JSON.parse(read(`src/i18n/${name}.json`));
const languages = readdirSync(join(root, 'src/i18n'))
    .map((file) => /^([a-z]{2,3})\.json$/.exec(file)?.[1])
    .filter(Boolean);

const bangla = json('bn');
for (const language of languages) {
    for (const name of [language, `${language}-guides`]) {
        const words = json(name);
        const model = json(name.replace(language, 'bn'));
        for (const english of Object.keys(model)) {
            if (!(english in words)) problems.push(`no ${language}: ${english}`);
        }
        for (const [english, said] of Object.entries(words)) {
            if (!said.trim()) problems.push(`empty ${language}: ${english}`);
            if (slots(english) !== slots(said))
                problems.push(`${language} values differ: ${english} -> ${said}`);
            if (!(english in model)) problems.push(`no bn: ${english}`);
        }
    }
}

const counts = Object.fromEntries(
    Object.entries(bangla)
        .map(([english, words]) => [
            english,
            [...words.matchAll(/\{\{(\w)\}\}(?:টি| জন)/g)]
                .map((match) => match[1])
                .sort()
                .join(''),
        ])
        .filter(([, names]) => names),
);
if (process.argv.includes('--write'))
    writeFileSync(join(root, 'src/i18n/counts.json'), `${JSON.stringify(counts, null, 4)}\n`);
else if (JSON.stringify(counts) !== JSON.stringify(json('counts')))
    problems.push('counts.json is old: run node scripts/check-language.mjs --write');

const numbersApart = (text) => {
    let at = 0;
    return text.replace(/\d(?:[\d,.]*\d)?/g, () => `{{${String.fromCharCode(97 + at++)}}}`);
};
const known = (text) => text in bangla || numbersApart(text) in bangla;

function walk(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        return entry.isDirectory() ? walk(path) : /\.tsx?$/.test(entry.name) ? [path] : [];
    });
}

let asked = 0;
for (const file of walk(join(root, 'src'))) {
    const source = readFileSync(file, 'utf8');
    if (!source.includes("from '@/lib/language'")) continue;
    const kind = file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const visit = (node) => {
        if (ts.isCallExpression(node) && node.expression.getText() === 't') {
            const [first] = node.arguments;
            if (first && ts.isStringLiteralLike(first) && /[A-Za-z]{2}/.test(first.text)) {
                asked += 1;
                if (!known(first.text)) problems.push(`no Bangla: ${first.text}`);
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind));
}

const catalog = JSON.parse(read('src/data/catalog.json'));
for (const group of catalog.groups) {
    for (const name of [
        group.label,
        ...group.sections.flatMap((section) => section.tools.map((tool) => tool.name)),
    ]) {
        if (!known(name)) problems.push(`no Bangla: ${name}`);
    }
}

for (const topic of JSON.parse(read('src/data/reference.json')).topics) {
    const cells = topic.entries.flatMap((entry) =>
        entry.cells.filter((_, index) => !(topic.commands && index === 1)),
    );
    for (const text of [topic.label, topic.detail, ...topic.columns, ...cells]) {
        if (text.includes(' ') && !known(text)) problems.push(`no Bangla: ${text}`);
    }
}

if (problems.length > 0) {
    console.error([...new Set(problems)].join('\n'));
    process.exit(1);
}
console.log(
    `${languages.length} languages hold: ${asked} places, ${Object.keys(bangla).length} sentences.`,
);
