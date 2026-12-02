/** The starting schema in Schema → Check (a schema that fits the order data people paste). */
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
