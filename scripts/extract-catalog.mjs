import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync(new URL('../reference/design-spec.html', import.meta.url), 'utf8');

function objectLiteral(marker) {
    const start = html.indexOf(marker) + marker.length;
    let depth = 0;
    for (let index = start; index < html.length; index += 1) {
        const char = html[index];
        if (char === '{') depth += 1;
        if (char === '}') {
            depth -= 1;
            if (depth === 0) return html.slice(start, index + 1);
        }
    }
    throw new Error(`No object after ${marker}`);
}

const coverage = JSON.parse(objectLiteral('COVERAGE='));
const labels = Function(`return ${objectLiteral('GLABEL=')}`)();
const icons = Function(`return ${objectLiteral('GICON=')}`)();
const homes = Function(`return ${objectLiteral('HOME=')}`)();

const KEEP_CASE = new Set(['Base64', 'Markdown', 'Protobuf', 'Unicode', 'Pro']);
const sentenceCase = (name) =>
    name
        .split(' ')
        .map((word, index) => {
            if (index === 0 || KEEP_CASE.has(word)) return word;
            if (word === 'Word' && name.includes('Markdown')) return word;
            return /^[A-Z][a-z0-9'’.-]*$/.test(word) ? word.toLowerCase() : word;
        })
        .join(' ');

const SPEC_NAMES = {
    'pdf-redact|Redact PDF (secure)': 'Redact PDF',
    'text-diff|Diff checker': 'Text diff',
};

const pageTypes = {};
for (const match of html.matchAll(/M\['([a-z-]+)'\]=\{g:'([a-z]+)',name:'([^']+)'/g)) {
    pageTypes[match[1]] = { group: match[2], name: match[3] };
}

const groups = Object.keys(labels).map((id) => {
    const sections = new Map();
    for (const [toolId, name, pageType] of coverage[id] ?? []) {
        if (!sections.has(pageType)) sections.set(pageType, []);
        sections.get(pageType).push({
            id: toolId,
            name: SPEC_NAMES[`${toolId}|${sentenceCase(name)}`] ?? sentenceCase(name),
        });
    }
    const ordered = [...sections.entries()].sort(
        ([a, aTools], [b, bTools]) =>
            Number(b === homes[id]) - Number(a === homes[id]) || bTools.length - aTools.length,
    );
    return {
        id,
        label: labels[id],
        icon: icons[id],
        sections: ordered.map(([pageType, tools]) => ({
            pageType,
            name: pageTypes[pageType]?.name ?? pageType,
            tools,
        })),
    };
});

const total = groups.reduce(
    (sum, group) =>
        sum + group.sections.reduce((count, section) => count + section.tools.length, 0),
    0,
);
const missing = Object.values(coverage)
    .flat()
    .filter(([, , pageType]) => !pageTypes[pageType]);
if (missing.length > 0) throw new Error(`Page types without a name: ${missing.length}`);

writeFileSync(
    new URL('../src/data/catalog.json', import.meta.url),
    `${JSON.stringify({ groups, pageTypes }, null, 4)}\n`,
);
console.log(
    `${groups.length} groups, ${Object.keys(pageTypes).length} page types, ${total} tool entries`,
);
