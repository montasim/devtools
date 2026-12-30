import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const lists = (folder) =>
    readdirSync(new URL(folder, root))
        .filter((file) => file.endsWith('.json'))
        .map((file) => read(`${folder}/${file}`));

const tools = [
    ...new Set(
        read('src/data/catalog.json').groups.flatMap((group) =>
            group.sections.flatMap((section) => section.tools.map((tool) => tool.id)),
        ),
    ),
];
const descriptions = read('src/data/tool-descriptions.json');
const words = Object.assign({}, read('src/data/tool-aliases.json'), ...lists('src/data/aliases'));
const asked = new Set(
    lists('tests/requests')
        .flat()
        .map(([id]) => id),
);
const unseen = lists('tests/requests/unseen').flat();

const known = new Set(tools);
const about = new Map();
for (const id of tools) {
    const text = descriptions[id]?.trim().toLowerCase();
    if (text) about.set(text, [...(about.get(text) ?? []), id]);
}

const problems = [
    ...tools
        .filter((id) => !descriptions[id]?.trim())
        .map((id) => `${id}: describe it in src/data/tool-descriptions.json`),
    ...tools
        .filter((id) => !words[id]?.length)
        .map((id) => `${id}: add the words people use for it in src/data/aliases`),
    ...tools
        .filter((id) => !asked.has(id))
        .map((id) => `${id}: add a plain request for it in tests/requests`),
    ...[...about.values()]
        .filter((ids) => ids.length > 1)
        .map((ids) => `${ids.join(', ')}: the same description, so nothing can tell them apart`),
    ...[...asked, ...unseen.flatMap(([ids]) => ids)]
        .filter((id) => !known.has(id))
        .map((id) => `${id}: a request names a tool that doesn’t exist`),
];

if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
}
console.log(`Search holds: all ${tools.length} tools have a description, words and a request.`);
