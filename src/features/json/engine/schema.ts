import { type Json, type JsonObject, isObject, typeOf } from './types';

/** JSON Schema draft-07: generate one from data, and a small validator for the common keywords. */
type Schema = JsonObject;

function schemaFor(v: Json): Schema {
    if (isObject(v))
        return {
            type: 'object',
            properties: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, schemaFor(x)])),
            required: Object.keys(v),
        };
    if (Array.isArray(v)) return { type: 'array', items: v.length ? schemaFor(v[0]) : {} };
    if (typeof v === 'number') return { type: Number.isInteger(v) ? 'integer' : 'number' };
    return { type: typeOf(v) };
}

export const generateSchema = (v: Json): Schema => ({
    $schema: 'http://json-schema.org/draft-07/schema#',
    ...schemaFor(v),
});

export interface SchemaProblem {
    path: string;
    message: string;
}

export function validateAgainstSchema(
    data: Json,
    schema: Json,
    path = '$',
    errors: SchemaProblem[] = [],
): SchemaProblem[] {
    if (!isObject(schema)) return errors;
    const t = typeOf(data);
    if (schema.type) {
        const types = ([] as Json[]).concat(schema.type).map(String);
        const ok = types.some(
            (s) =>
                s === t ||
                (s === 'integer' && typeof data === 'number' && Number.isInteger(data)) ||
                (s === 'number' && t === 'number'),
        );
        if (!ok) {
            // Push, don't copy: nested calls share this list and ignore what they return
            errors.push({ path, message: `should be ${types.join(' or ')}, but is ${t}` });
            return errors;
        }
    }
    if (
        Array.isArray(schema.enum) &&
        !schema.enum.some((e) => JSON.stringify(e) === JSON.stringify(data))
    )
        errors.push({
            path,
            message: `should be one of ${schema.enum.map((e) => JSON.stringify(e)).join(', ')}`,
        });
    if (typeof data === 'string') {
        if (typeof schema.minLength === 'number' && data.length < schema.minLength)
            errors.push({ path, message: `should have at least ${schema.minLength} characters` });
        if (typeof schema.pattern === 'string' && !new RegExp(schema.pattern).test(data))
            errors.push({ path, message: `should match pattern ${schema.pattern}` });
    }
    if (typeof data === 'number') {
        if (typeof schema.minimum === 'number' && data < schema.minimum)
            errors.push({ path, message: `should be ≥ ${schema.minimum}` });
        if (typeof schema.maximum === 'number' && data > schema.maximum)
            errors.push({ path, message: `should be ≤ ${schema.maximum}` });
    }
    if (isObject(data)) {
        const props = isObject(schema.properties) ? schema.properties : {};
        (Array.isArray(schema.required) ? schema.required : []).forEach((k) => {
            if (typeof k === 'string' && !(k in data))
                errors.push({ path, message: `is missing required field "${k}"` });
        });
        Object.entries(props).forEach(
            ([k, s]) => k in data && validateAgainstSchema(data[k], s, `${path}.${k}`, errors),
        );
        if (schema.additionalProperties === false)
            Object.keys(data)
                .filter((k) => !props[k])
                .forEach((k) => errors.push({ path, message: `has unexpected field "${k}"` }));
    }
    if (Array.isArray(data) && schema.items)
        data.forEach((x, i) =>
            validateAgainstSchema(x, schema.items as Json, `${path}[${i}]`, errors),
        );
    return errors;
}
