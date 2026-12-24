import type { JsonValue } from '@/lib/json-tree';

type Schema = { [key: string]: JsonValue };

const isObject = (value: unknown): value is Schema =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const kindOf = (value: JsonValue) =>
    value === null
        ? 'null'
        : Array.isArray(value)
          ? 'array'
          : typeof value === 'number'
            ? Number.isInteger(value)
                ? 'integer'
                : 'number'
            : typeof value;

function shapeFor(values: JsonValue[]): Schema {
    let kinds = [...new Set(values.map(kindOf))];
    if (kinds.includes('number')) kinds = kinds.filter((kind) => kind !== 'integer');
    const schema: Schema = kinds.length
        ? { type: kinds.length === 1 ? (kinds[0] ?? '') : kinds }
        : {};
    const objects = values.filter(isObject);
    if (objects.length) {
        const keys = [...new Set(objects.flatMap((item) => Object.keys(item)))];
        schema.properties = Object.fromEntries(
            keys.map((key) => [
                key,
                shapeFor(
                    objects
                        .filter((item) => Object.hasOwn(item, key))
                        .map((item) => item[key] ?? null),
                ),
            ]),
        );
        const required = keys.filter((key) => objects.every((item) => Object.hasOwn(item, key)));
        if (required.length) schema.required = required;
    }
    const lists = values.filter((value): value is JsonValue[] => Array.isArray(value));
    if (lists.length) schema.items = shapeFor(lists.flat(1));
    return schema;
}

export const schemaOf = (value: JsonValue): Schema => ({
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    ...shapeFor([value]),
});

export type SchemaProblem = { path: string; message: string };

const KNOWN = new Set(
    '$schema $id $ref $defs $comment $anchor definitions title description default examples deprecated readOnly writeOnly type enum const properties required additionalProperties patternProperties propertyNames minProperties maxProperties items prefixItems contains minItems maxItems uniqueItems minLength maxLength pattern minimum maximum exclusiveMinimum exclusiveMaximum multipleOf allOf anyOf oneOf not if then else'.split(
        ' ',
    ),
);
const MOST = 200;

const sorted = (value: JsonValue): JsonValue =>
    Array.isArray(value)
        ? value.map(sorted)
        : isObject(value)
          ? Object.fromEntries(
                Object.keys(value)
                    .sort()
                    .map((key) => [key, sorted(value[key] ?? null)]),
            )
          : value;
const same = (a: JsonValue, b: JsonValue) =>
    JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const step = (key: string) =>
    /^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function schemaCheck(data: JsonValue, root: JsonValue) {
    const unchecked = new Set<string>();
    const target = (ref: string): JsonValue | undefined => {
        if (ref === '#') return root;
        if (!ref.startsWith('#/')) return undefined;
        return ref
            .slice(2)
            .split('/')
            .map((part) => decodeURIComponent(part).replace(/~1/g, '/').replace(/~0/g, '~'))
            .reduce<JsonValue | undefined>(
                (held, part) =>
                    Array.isArray(held)
                        ? held[Number(part)]
                        : isObject(held) && Object.hasOwn(held, part)
                          ? held[part]
                          : undefined,
                root,
            );
    };
    const check = (
        value: JsonValue,
        schema: JsonValue | undefined,
        path: string,
        depth: number,
    ): SchemaProblem[] => {
        const found: SchemaProblem[] = [];
        const bad = (message: string, at = path) => void found.push({ path: at, message });
        if (schema === false) return [{ path, message: 'isn’t allowed by the schema' }];
        if (!isObject(schema)) return found;
        if (depth > 200) return [{ path, message: 'the schema refers to itself without end' }];
        const inner = (next: JsonValue, rule: JsonValue | undefined, at = path) =>
            check(next, rule, at, depth + 1);
        for (const key of Object.keys(schema)) if (!KNOWN.has(key)) unchecked.add(key);
        if (typeof schema.$ref === 'string') {
            const linked = target(schema.$ref);
            if (linked === undefined) unchecked.add(`$ref ${schema.$ref}`);
            else found.push(...inner(value, linked));
        }
        const kind = kindOf(value);
        if (schema.type !== undefined) {
            const types = [schema.type].flat().map(String);
            if (!types.some((type) => type === kind || (type === 'number' && kind === 'integer')))
                return [
                    ...found,
                    { path, message: `should be ${types.join(' or ')}, but is ${kind}` },
                ];
        }
        if (Array.isArray(schema.enum) && !schema.enum.some((item) => same(item, value)))
            bad(`should be one of ${schema.enum.map((item) => JSON.stringify(item)).join(', ')}`);
        if (schema.const !== undefined && !same(schema.const, value))
            bad(`should be ${JSON.stringify(schema.const)}`);
        const limit = (name: string) =>
            typeof schema[name] === 'number' ? schema[name] : undefined;
        if (typeof value === 'string') {
            const length = [...value].length;
            const least = limit('minLength');
            const most = limit('maxLength');
            if (least !== undefined && length < least)
                bad(`should have at least ${plural(least, 'character')}`);
            if (most !== undefined && length > most)
                bad(`should have at most ${plural(most, 'character')}`);
            if (typeof schema.pattern === 'string' && !matches(schema.pattern, value))
                bad(`should match ${schema.pattern}`);
        }
        if (typeof value === 'number') {
            const least = limit('minimum');
            const most = limit('maximum');
            const above = limit('exclusiveMinimum');
            const below = limit('exclusiveMaximum');
            const multiple = limit('multipleOf');
            if (least !== undefined && value < least) bad(`should be ${least} or more`);
            if (most !== undefined && value > most) bad(`should be ${most} or less`);
            if (above !== undefined && value <= above) bad(`should be more than ${above}`);
            if (below !== undefined && value >= below) bad(`should be less than ${below}`);
            if (multiple) {
                const times = value / multiple;
                if (Math.abs(times - Math.round(times)) > 1e-9 * Math.max(1, Math.abs(times)))
                    bad(`should be a multiple of ${multiple}`);
            }
        }
        if (Array.isArray(value)) {
            const least = limit('minItems');
            const most = limit('maxItems');
            if (least !== undefined && value.length < least)
                bad(`should have at least ${plural(least, 'item')}`);
            if (most !== undefined && value.length > most)
                bad(`should have at most ${plural(most, 'item')}`);
            if (
                schema.uniqueItems === true &&
                new Set(value.map((item) => JSON.stringify(sorted(item)))).size < value.length
            )
                bad('should not repeat an item');
            const first = Array.isArray(schema.prefixItems)
                ? schema.prefixItems
                : Array.isArray(schema.items)
                  ? schema.items
                  : [];
            value.forEach((item, index) => {
                const rule =
                    index < first.length
                        ? first[index]
                        : Array.isArray(schema.items)
                          ? undefined
                          : schema.items;
                if (rule !== undefined && found.length < MOST)
                    found.push(...inner(item, rule, `${path}[${index}]`));
            });
            if (
                schema.contains !== undefined &&
                !value.some((item) => !inner(item, schema.contains).length)
            )
                bad('has no item that matches “contains”');
        }
        if (isObject(value)) {
            const keys = Object.keys(value);
            const least = limit('minProperties');
            const most = limit('maxProperties');
            if (least !== undefined && keys.length < least)
                bad(`should have at least ${plural(least, 'key')}`);
            if (most !== undefined && keys.length > most)
                bad(`should have at most ${plural(most, 'key')}`);
            const named = isObject(schema.properties) ? schema.properties : {};
            const patterns = isObject(schema.patternProperties)
                ? Object.entries(schema.patternProperties)
                : [];
            for (const key of Array.isArray(schema.required) ? schema.required : [])
                if (typeof key === 'string' && !Object.hasOwn(value, key))
                    bad(`is missing the required key “${key}”`);
            for (const key of keys) {
                if (found.length >= MOST) break;
                const at = path + step(key);
                const item = value[key] ?? null;
                const rules = patterns
                    .filter(([pattern]) => matches(pattern, key))
                    .map(([, rule]) => rule);
                if (Object.hasOwn(named, key)) rules.push(named[key] ?? {});
                if (!rules.length && schema.additionalProperties === false)
                    bad('isn’t in the schema', at);
                else if (!rules.length && isObject(schema.additionalProperties))
                    rules.push(schema.additionalProperties);
                for (const rule of rules) found.push(...inner(item, rule, at));
                if (schema.propertyNames !== undefined && inner(key, schema.propertyNames).length)
                    bad('has a name the schema doesn’t allow', at);
            }
        }
        if (Array.isArray(schema.allOf))
            for (const rule of schema.allOf) found.push(...inner(value, rule));
        if (Array.isArray(schema.anyOf) && !schema.anyOf.some((rule) => !inner(value, rule).length))
            bad('matches none of the choices in “anyOf”');
        if (Array.isArray(schema.oneOf)) {
            const hits = schema.oneOf.filter((rule) => !inner(value, rule).length).length;
            if (hits !== 1) bad(`should match exactly one choice in “oneOf”, but matches ${hits}`);
        }
        if (schema.not !== undefined && !inner(value, schema.not).length)
            bad('matches what “not” rules out');
        if (schema.if !== undefined) {
            const rule = inner(value, schema.if).length ? schema.else : schema.then;
            if (rule !== undefined) found.push(...inner(value, rule));
        }
        return found;
    };
    const matches = (pattern: string, text: string) => {
        try {
            return new RegExp(pattern, 'u').test(text);
        } catch {
            unchecked.add(`pattern ${pattern}`);
            return true;
        }
    };
    return { problems: check(data, root, '$', 0).slice(0, MOST), unchecked: [...unchecked] };
}
