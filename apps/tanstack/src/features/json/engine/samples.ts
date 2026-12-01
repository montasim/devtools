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

// ---------- XML ----------
/** The same order as the JSON sample, as XML (declaration, attributes, repeated elements, a comment). */
export const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Sample order -->
<order id="ORD-10482" placedAt="2026-11-28T14:32:00Z">
  <status>shipped</status>
  <total currency="USD">129.50</total>
  <paid>true</paid>
  <customer>
    <name>Ada Lovelace</name>
    <email>ada@example.com</email>
    <newsletter>false</newsletter>
  </customer>
  <items>
    <item sku="KB-01" qty="1">
      <name>Mechanical keyboard</name>
      <price>89.00</price>
    </item>
    <item sku="MS-07" qty="1">
      <name>Wireless mouse</name>
      <price>29.50</price>
    </item>
  </items>
  <note><![CDATA[Leave at the door & ring twice]]></note>
</order>`;

/** Compare: an older (A) and newer (B) version of the same XML config. */
export const COMPARE_A_XML = `<config app="shop" version="3">
  <features>
    <darkMode>true</darkMode>
    <beta>false</beta>
  </features>
  <limits users="50" storageGb="10" />
  <regions>
    <region>eu</region>
    <region>us</region>
  </regions>
  <owner>Ada</owner>
</config>`;
export const COMPARE_B_XML = `<config app="shop" version="4">
  <features>
    <darkMode>true</darkMode>
    <beta>true</beta>
    <ai>preview</ai>
  </features>
  <limits users="100" storageGb="10" />
  <regions>
    <region>eu</region>
    <region>us</region>
    <region>apac</region>
  </regions>
</config>`;

// ---------- YAML ----------
/** The same order as the JSON sample, as YAML (comments, nested maps, a list of items). */
export const SAMPLE_YAML = `# Sample order
order:
  id: ORD-10482
  placedAt: 2026-11-28T14:32:00Z
  status: shipped
  total: 129.5
  paid: true
  coupon: null
customer:
  name: Ada Lovelace
  email: ada@example.com
  newsletter: false
items:
  - sku: KB-01
    name: Mechanical keyboard
    qty: 1
    price: 89
  - sku: MS-07
    name: Wireless mouse
    qty: 1
    price: 29.5
tags: [priority, gift]`;

/** Compare: an older (A) and newer (B) version of the same YAML config. */
export const COMPARE_A_YAML = `app: shop
version: 3
features:
  darkMode: true
  beta: false
limits:
  users: 50
  storageGb: 10
regions:
  - eu
  - us
owner: Ada`;
export const COMPARE_B_YAML = `app: shop
version: 4
features:
  darkMode: true
  beta: true
  ai: preview
limits:
  users: 100
  storageGb: 10
regions:
  - eu
  - us
  - apac`;

/** A small CSV order list: quoted values with commas, an empty cell. */
export const SAMPLE_CSV = `sku,name,qty,price,customer,note
WD-01,Mechanical keyboard,1,89,Ada Lovelace,
WD-07,Wireless mouse,2,29.5,Ada Lovelace,"Gift wrap, please"
WD-12,USB-C hub,1,45,Grace Hopper,
WD-20,"Monitor 27""",1,249,Alan Turing,Leave at the door`;

/** Compare: last week's (A) and this week's (B) stock list. */
export const COMPARE_A_CSV = `sku,name,stock,price
WD-01,Mechanical keyboard,12,89
WD-07,Wireless mouse,40,29.5
WD-12,USB-C hub,8,45`;
export const COMPARE_B_CSV = `sku,name,stock,price
WD-01,Mechanical keyboard,9,89
WD-07,Wireless mouse,40,27
WD-12,USB-C hub,8,45
WD-20,Monitor 27in,5,249`;

/** A messy one-line query to format. */
export const SAMPLE_SQL = `select o.id, c.name as customer, sum(i.qty * i.price) as total from orders o join customers c on c.id = o.customer_id left join order_items i on i.order_id = o.id where o.status = 'shipped' and o.placed_at >= '2026-01-01' -- this year only
group by o.id, c.name having sum(i.qty * i.price) > 100 order by total desc limit 20;`;

/** Text with quotes and a backslash, for Escape / Unescape. */
export const SAMPLE_SQL_TEXT = String.raw`O'Brien's "Pub" \ Grill`;
export const SAMPLE_SQL_ESCAPED = String.raw`O''Brien''s "Pub" \\ Grill`;

/** Compare: two versions of the same query. */
export const COMPARE_A_SQL = `SELECT
  id,
  name,
  email
FROM
  users
WHERE
  active = 1
ORDER BY
  name;`;
export const COMPARE_B_SQL = `SELECT
  id,
  name,
  email,
  created_at
FROM
  users
WHERE
  active = 1
  AND verified = 1
ORDER BY
  created_at DESC;`;

/** A short document that shows off what Markdown can do. */
export const SAMPLE_MARKDOWN = `# Release notes

Write **Markdown** on the left and see it rendered on the right.

## What's new

- **Faster** formatting for large files
- *Compare* now marks the changed lines
- ~~Old export menu~~ replaced by Download
- [Read the docs](https://example.com/docs)

## Example

\`\`\`sql
SELECT name FROM users WHERE active = 1;
\`\`\`

| Feature  | Status |
|----------|--------|
| Tables   | Done   |
| Tasks    | Done   |

- [x] Ship it
- [ ] Tell everyone

> Tip: inline \`code\` works too.
`;

/** Compare: two drafts of the same note. */
export const COMPARE_A_MARKDOWN = `# Team update

We shipped the new search.

## Next
- Fix the export bug
- Write the docs

Thanks, Ada`;
export const COMPARE_B_MARKDOWN = `# Team update

We shipped the new search and the library.

## Next
- Fix the export bug
- Write the docs
- Plan the beta

Thanks, Ada and Grace`;

export const SAMPLE_CSS = `/* Card */
.card{display:flex;gap:12px;padding:16px 20px;border:1px solid #e2e8f0;border-radius:12px;background:#fff url("bg.svg") no-repeat right top}
.card:hover,.card:focus-within{border-color:#80d2a6;box-shadow:0 4px 12px rgb(15 23 42 / .08)}
.card .title{font:600 1rem/1.4 system-ui,sans-serif;color:#0f172a}
@media (max-width:640px){.card{flex-direction:column;padding:12px}}`;

export const COMPARE_A_CSS = `.button {
  padding: 8px 16px;
  border-radius: 8px;
  background: #2f9e66;
  color: #fff;
}

.button:hover {
  background: #21804f;
}`;
export const COMPARE_B_CSS = `.button {
  padding: 8px 20px;
  border-radius: 999px;
  background: #2f9e66;
  color: #fff;
  font-weight: 600;
}

.button:hover {
  background: #1c6642;
}`;

export const SAMPLE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Order #10482</title>
<style>body{font-family:system-ui}</style></head>
<body><header><h1>Thanks, Ada!</h1><nav><a href="/orders">Orders</a> <a href="/help">Help</a></nav></header>
<main><p>Your order <strong>ORD-10482</strong> has shipped.</p>
<ul><li>Mechanical keyboard × 1</li><li>Wireless mouse × 1</li></ul>
<img src="parcel.png"><form><input type="email" placeholder="Email me updates"><button>Subscribe</button></form></main>
<script>document.querySelector('h1').title='Shipped'</script></body></html>`;

export const COMPARE_A_HTML = `<ul class="menu">
  <li><a href="/">Home</a></li>
  <li><a href="/docs">Docs</a></li>
  <li><a href="/blog">Blog</a></li>
</ul>`;
export const COMPARE_B_HTML = `<ul class="menu" role="list">
  <li><a href="/">Home</a></li>
  <li><a href="/docs/start">Docs</a></li>
  <li><a href="/changelog">Changelog</a></li>
</ul>`;

export const SAMPLE_CASE_TEXT = `user id
firstName
order_total_amount
The quick brown fox jumps over the lazy dog
HTTPRequestHandler`;

export const SAMPLE_MESSY_TEXT = `  3. banana
1.   apple

2. cherry   pie
  3. banana
“Fresh” fruit…
<b>kiwi</b>`;

export const COMPARE_A_TEXT = `Dear team,

The release is planned for Monday.
Please review the notes by Friday.
Thanks!`;
export const COMPARE_B_TEXT = `Dear team,

The release is planned for Tuesday.
Please review the notes by Thursday.
Questions? Ask in #release.
Thanks!`;
