export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };
export type JsonType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';
export type Indent = 2 | 4 | 'tab';

export const typeOf = (v: unknown): JsonType =>
    v === null ? 'null' : Array.isArray(v) ? 'array' : (typeof v as JsonType);
export const isObject = (v: unknown): v is JsonObject => typeOf(v) === 'object';

export const escapeHtml = (s: string) =>
    s.replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
    );
