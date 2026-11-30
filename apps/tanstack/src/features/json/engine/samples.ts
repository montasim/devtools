import { toTOON } from './toon';
import type { Json } from './types';

/** Example data used by "Sample" buttons and empty states. */
export const SAMPLE: Json = {
    order: {
        id: 'ORD-10482',
        placedAt: '2026-11-28T14:32:00Z',
        status: 'shipped',
        total: 129.5,
        paid: true,
        coupon: null,
    },
    customer: { name: 'Ada Lovelace', email: 'ada@example.com', newsletter: false },
    items: [
        { sku: 'KB-01', name: 'Mechanical keyboard', qty: 1, price: 89.0 },
        { sku: 'MS-07', name: 'Wireless mouse', qty: 1, price: 29.5 },
        { sku: 'PD-02', name: 'Desk pad', qty: 2, price: 5.5 },
    ],
    tags: ['priority', 'gift'],
};

export const SAMPLE_TEXT = 'Line one\nShe said "hello" — then left.\tTabbed.';
export const SAMPLE_ESCAPED = JSON.stringify(SAMPLE_TEXT);
export const SAMPLE_TOON = toTOON(SAMPLE);

export const SAMPLE_SCHEMA = JSON.stringify(
    {
        type: 'object',
        required: ['order', 'customer', 'items'],
        properties: {
            order: {
                type: 'object',
                required: ['id', 'total'],
                properties: {
                    id: { type: 'string', pattern: '^ORD-\\d+$' },
                    total: { type: 'number', minimum: 0 },
                    status: { enum: ['pending', 'shipped', 'delivered'] },
                },
            },
            customer: {
                type: 'object',
                required: ['name', 'email', 'phone'],
                properties: { email: { type: 'string' } },
            },
            items: {
                type: 'array',
                items: {
                    type: 'object',
                    required: ['sku', 'qty'],
                    properties: { qty: { type: 'integer', minimum: 1 } },
                },
            },
        },
    },
    null,
    2,
);

/** Compare: an older (A) and newer (B) version of a config. */
export const COMPARE_A: Json = {
    app: 'shop',
    version: 3,
    features: { darkMode: true, beta: false },
    limits: { users: 50, storageGb: 10 },
    regions: ['eu', 'us'],
    owner: 'Ada',
};
export const COMPARE_B: Json = {
    app: 'shop',
    version: 4,
    features: { darkMode: true, beta: true, ai: 'preview' },
    limits: { users: 100, storageGb: 10 },
    regions: ['eu', 'us', 'apac'],
};
