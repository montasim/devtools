import { readFile, writeFile } from 'node:fs/promises';

const [, , path, release] = process.argv;
if (!path || !release) {
    console.error(
        'Usage: node scripts/make-kubernetes-fields.mjs <swagger.json from github.com/kubernetes/kubernetes, api/openapi-spec, of a release tag> <release, such as 1.38>',
    );
    process.exit(1);
}
const { definitions, paths } = JSON.parse(await readFile(path, 'utf8'));

const SKIPPED =
    /(?:^Status|List|Options|Review|Binding|Eviction|EvictionRequest|TokenRequest|Scale)$/;
const kinds = {};
const used = new Set();
const shortOf = new Map();
const names = new Map();

const nameOf = (full) => {
    const known = shortOf.get(full);
    if (known) return known;
    const parts = full.split('.');
    const [version, kind] = parts.slice(-2);
    let name = kind;
    if (names.has(name)) name = `${kind}_${version}`;
    if (names.has(name)) name = `${kind}_${parts.at(-3)}_${version}`;
    names.set(name, full);
    shortOf.set(full, name);
    return name;
};

const isAny = (full) =>
    !definitions[full].properties || /JSONSchemaProps(?:Or|$)|\.JSON$|RawExtension$/.test(full);
const SCALARS = { string: 's', integer: 'i', boolean: 'b', number: 'n' };

function typeOf(schema) {
    if (schema.$ref) {
        const full = schema.$ref.replace('#/definitions/', '');
        const target = definitions[full];
        if (/Quantity$|IntOrString$/.test(full)) return 'q';
        if (target.type === 'string') return 's';
        if (isAny(full)) return 'a';
        used.add(full);
        return `@${nameOf(full)}`;
    }
    if (schema.type === 'array') return `[]${typeOf(schema.items)}`;
    if (schema.type === 'object')
        return schema.additionalProperties ? `{}${typeOf(schema.additionalProperties)}` : 'a';
    return SCALARS[schema.type] ?? 'a';
}

for (const [full, definition] of Object.entries(definitions))
    for (const { group, version, kind } of definition['x-kubernetes-group-version-kind'] ?? []) {
        if (
            !definition.properties?.metadata ||
            (SKIPPED.test(kind) && !/(?:Role|Policy)Binding$/.test(kind))
        )
            continue;
        used.add(full);
        kinds[`${group ? `${group}/` : ''}${version} ${kind}`] = nameOf(full);
    }

const types = {};
for (const full of used) {
    const { properties = {}, required = [] } = definitions[full];
    types[nameOf(full)] = Object.entries(properties)
        .map(([key, schema]) => `${key}${required.includes(key) ? '!' : ''}:${typeOf(schema)}`)
        .join(' ');
}

const namespaced = new Set();
for (const [address, methods] of Object.entries(paths)) {
    if (!address.includes('/namespaces/{namespace}/')) continue;
    for (const method of Object.values(methods)) {
        const made = method['x-kubernetes-group-version-kind'];
        if (made && method['x-kubernetes-action'] === 'post') namespaced.add(made.kind);
    }
}
const everywhere = [...new Set(Object.keys(kinds).map((key) => key.split(' ')[1]))]
    .filter((kind) => !namespaced.has(kind))
    .sort();

await writeFile(
    new URL('../src/data/kubernetes-fields.json', import.meta.url),
    `${JSON.stringify({ version: release, kinds, everywhere, types })}\n`,
);
console.log(release, Object.keys(kinds).length, 'kinds', Object.keys(types).length, 'types');
