import { z } from 'zod';

import { CSV_DELIMITERS, type CsvDelimiter, type CsvDelimiterOption } from '@/features/json/engine';
import { parseCsv } from '@/features/json/engine/csv';
import type { TaskOptions } from '@/features/json/tasks/options';

import {
    csvToXlsx,
    readWorkbook,
    sheetCsv,
    sheetRecords,
    XLSX_MIME,
} from '@/features/utilities/excel';

import { compareParts, type Endpoint, indent } from './endpoint';
import { asData, carrying, dataOf } from './generators-endpoints';

/** The CSV tool's REST API (/api/v1/tools/csv/<slug>): one endpoint per task on the CSV page. */

const about = 'CSV text, the first row naming the columns';
const delimiter = z
    .enum(['auto', ...CSV_DELIMITERS])
    .default('auto')
    .describe('The delimiter to read with: "auto" finds it, or ",", ";", "\\t" or "|"');
const outputDelimiter = z
    .enum(CSV_DELIMITERS)
    .default(',')
    .describe('The delimiter to write with: ",", ";", "\\t" or "|"');
const read = (o: Record<string, unknown>, into: TaskOptions) => {
    into.csvDelimiter = o.delimiter as CsvDelimiterOption;
};
const compare = compareParts('csv', true);
const doc = 'name,age,city\nAda,36,London\nAlan,41,Wilmslow';

export const CSV_ENDPOINTS: Endpoint[] = [
    {
        slug: 'table',
        task: 'csv-table',
        summary: 'Table view',
        description:
            'The rows as objects keyed by column, with the column names and the delimiter found.',
        input: 'text',
        inputAbout: about,
        options: z.object({ delimiter }),
        apply: read,
        shape: ({ result }) =>
            result.view.kind === 'table'
                ? {
                      columns: result.view.cols,
                      rows: result.view.rows,
                      count: result.view.rows.length,
                  }
                : {},
        example: {
            body: { input: doc },
            result: {
                columns: ['name', 'age', 'city'],
                rows: [
                    { name: 'Ada', age: '36', city: 'London' },
                    { name: 'Alan', age: '41', city: 'Wilmslow' },
                ],
                count: 2,
            },
        },
    },
    {
        slug: 'format',
        task: 'csv-format',
        summary: 'Format',
        description:
            'Tidy CSV: quotes only where needed, the same delimiter on every row, or a different one.',
        input: 'text',
        inputAbout: about,
        output: 'csv',
        options: z.object({
            delimiter,
            outputDelimiter,
            trim: z.boolean().default(true),
            lineEndings: z.enum(['lf', 'crlf']).default('lf'),
        }),
        apply: (o, into) => {
            read(o, into);
            into.csvOutput = o.outputDelimiter as CsvDelimiter;
            into.csvTrim = o.trim === true;
            into.csvLineEndings = o.lineEndings as TaskOptions['csvLineEndings'];
        },
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: { input: 'name;age\n"Ada";36', options: { outputDelimiter: ',' } },
            result: { output: 'name,age\nAda,36' },
        },
    },
    {
        slug: 'validate',
        task: 'csv-validate',
        summary: 'Validate',
        description:
            'Check malformed quotes, duplicate headers, missing cells and uneven rows. Unreadable CSV is still a 200 with valid false and the error location.',
        input: 'text',
        inputAbout: about,
        answersInvalid: true,
        options: z.object({ delimiter }),
        apply: read,
        shape: ({ result }) =>
            result.view.kind === 'csv-validate'
                ? { valid: true, stats: result.view.stats }
                : { valid: true },
        example: {
            body: { input: doc },
            result: {
                valid: true,
                stats: {
                    rows: 2,
                    columns: 3,
                    emptyCells: 0,
                    delimiter: ',',
                    uneven: [],
                    unevenCount: 0,
                },
            },
        },
    },
    {
        slug: 'to-json',
        task: 'csv-to-json',
        summary: 'To JSON',
        description: 'The rows as a JSON list of objects keyed by column.',
        input: 'text',
        inputAbout: about,
        output: 'json',
        options: z.object({ delimiter, indent }),
        apply: (o, into) => {
            read(o, into);
            into.indent = o.indent as TaskOptions['indent'];
        },
        shape: ({ result, value }) => ({ output: result.copy ?? '', value }),
        example: {
            body: { input: 'name,age\nAda,36' },
            result: {
                output: '[\n  {\n    "name": "Ada",\n    "age": "36"\n  }\n]',
                value: [{ name: 'Ada', age: '36' }],
            },
        },
    },
    {
        slug: 'from-json',
        task: 'csv-from-json',
        summary: 'From JSON',
        description:
            'A list of objects as CSV: each item is a row, nested fields become columns like customer.name.',
        input: 'json',
        output: 'csv',
        options: z.object({ outputDelimiter }),
        apply: (o, into) => {
            into.csvOutput = o.outputDelimiter as CsvDelimiter;
        },
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: {
                input: [
                    { name: 'Ada', age: 36 },
                    { name: 'Alan', age: 41 },
                ],
            },
            result: { output: 'name,age\nAda,36\nAlan,41' },
        },
    },
    {
        slug: 'compare',
        task: 'csv-compare',
        summary: 'Compare',
        description:
            'Every difference between two CSV files (a and b), row by row and cell by cell, as a list, a JSON Patch and a unified diff.',
        input: 'text',
        inputAbout: about,
        pair: true,
        options: z.object({
            delimiter,
            ignoreOrder: z
                .boolean()
                .default(true)
                .describe('Ignore column order (rows with the same cells in another order match)'),
            ignoreCase: z.boolean().default(false).describe('Compare text without case'),
        }),
        apply: (o, into) => {
            read(o, into);
            into.compare = {
                ...into.compare,
                ignoreOrder: o.ignoreOrder as boolean,
                ignoreCase: o.ignoreCase as boolean,
            };
        },
        shape: compare.shape,
        raws: compare.raws,
        example: {
            body: { a: 'name,age\nAda,36', b: 'name,age\nAda,37\nAlan,41' },
            result: {
                identical: false,
                count: 2,
                changes: [
                    { kind: 'changed', path: '$[0].age', from: '36', to: '37' },
                    { kind: 'added', path: '$[1]', to: { name: 'Alan', age: '41' } },
                ],
                patch: [
                    { op: 'replace', path: '/0/age', value: '37' },
                    { op: 'add', path: '/1', value: { name: 'Alan', age: '41' } },
                ],
                diff: '--- a/original.csv\n+++ b/changed.csv\n@@ -1,2 +1,3 @@\n name,age\n-Ada,36\n+Ada,37\n+Alan,41\n',
            },
        },
    },
    {
        slug: 'from-excel',
        task: 'csv-from-excel',
        summary: 'Excel → CSV or JSON',
        description:
            'Every sheet of an .xlsx, .xls or .ods file (sent as base64, up to 3 MB) as CSV or JSON. The first row names the columns; dates come out as ISO 8601, formulas as their last value.',
        input: 'text',
        inputAbout: 'The spreadsheet file, base64-encoded',
        maxInput: 4_200_000,
        output: (o) => (o.format === 'json' ? 'json' : 'csv'),
        options: z.object({
            format: z.enum(['csv', 'json']).default('csv').describe('csv or json'),
            sheet: z
                .string()
                .max(100)
                .default('')
                .describe('One sheet by name (default: every sheet)'),
        }),
        run: async (o, input) => {
            let bytes: Uint8Array;
            try {
                bytes = Uint8Array.from(
                    atob(input.replace(/^data:[^,]*,/, '').replace(/\s+/g, '')),
                    (c) => c.charCodeAt(0),
                );
            } catch {
                throw new Error('input must be the file as base64');
            }
            const all = await readWorkbook(bytes);
            const sheets = o.sheet ? all.filter((s) => s.name === o.sheet) : all;
            if (!sheets.length)
                throw new Error(
                    `No sheet named ${o.sheet as string}: the sheets are ${all.map((s) => s.name).join(', ')}`,
                );
            const json = o.format === 'json';
            const out = sheets.map((s) => ({
                name: s.name,
                rows: s.rows.length,
                columns: s.headers,
                output: json ? sheetRecords(s) : sheetCsv(s),
            }));
            const first = out[0].output;
            const copy = typeof first === 'string' ? first : JSON.stringify(first, null, 2);
            return carrying(copy, `${sheets[0].name}.${json ? 'json' : 'csv'}`, { sheets: out });
        },
        shape: asData,
        example: {
            body: {
                input: 'UEsDBBQAAAAIAAAAAACkAYS4WgEAALUCAAAaAAAAeGwvX3JlbHMvd29ya2Jvb2sueG1sLnJlbHOzsa/IzVEoSy0qzszPs1Uy1DNQUkjNS85PycxLt1UKDXHTtVBSKC5JzEtJzMnPS7VVqkwtVrK34+WyCUrNSSzJzM8rzsgsKFaoyM3JK7ZVyigpKbDS1y9OzkjNTSzWyy9IzavIzUnLL8pNLCnWyy9K1y9ITM5OTE/VNzIwMNMvSkUyQ8nOJgjJTAXPFFulIs8UQyWFkMqCVFslwmbnp6VlJqe65CeX5qbmlegbYVihX55flF2ckZpaoqQQkliUnlpiq1SeDxUq1i/OSE0tMdSryM1R0rezweYYIyWFEKo5piQjNTdVSSEE6pCSDCBXvwQkaKiHxw3GSgohVHNDcUllTmqxkkII1BHFJSC+XkVujpK+nU1Qak5iSWZ+XnFGZoGCZ4qtUpFniomSQgj1rAeFuG9qSWJKYkmikkJIIiROclMhInoVuTkgd+gHpeYklmTm5xVnZBYU2wEAUEsDBBQAAAAIAAAAAAAwD4hrFQwAAN4dAAATAAAAeGwvdGhlbWUvdGhlbWUxLnhtbLOxr8jNUShLLSrOzM+zVTLUM1BSSM1Lzk/JzEu3VQoNcdO1UFIoLknMS0nMyc9LtVWqTC1Wsrfj5bJJtCrJSM1NVajIzckrtkq0VcooKSmw0tcvTs5IzU0s1ssvSM2ryM1Jyy/KTSwp1ssvStdPKUosz8xLz83RNzIwMNPPTczMU1LIS8xNtVXyT0vLTE5VCMkAGqlkZ5MIMdw1JzU3Na+k2M4m0So5pyg4GWh0qkIekg4lkNqUbEM7m0Sr4spi55wihbLEHFul8sy8lPzykNSKEiWFnMTiEuecIlslAwMDIFDSt7PRT7SCasopMbSzScSiV0kBrs/NzQ0IlPTB+qAaUrKN7GwSrYqL0pOcc4oUyhJzbJUM3UwszV2U9MHqoApySozsbBJR1bm6ujq7Girpg9VBFSQmJ6fmlRja2SSiqjVxszB0clGCmImkCMI0srNJRFXvbGBqYOKihKwerCgxOTk1r8TYDhiSKG62dHJyMrVU0ge7BUkRhGliZ5OIar6FgZmJo5GSPpJ6sKLE5OTUvBJTO5tEVPUmTo7OzmZK+kjqwYoSk5NT80rM7GwSUdW7mVuamZgpIasHK8rIyczLtrNJRFUNilE3N2jMwJWk5ed45GTmZdvZJKIqtzAwMLAwUIIkAIQq/UQreOqys0m0SsvPKwlOzkjNxZLWchOz8ovc8vNK7GwSrXISSzLzFEoqC1LTEpNTbZWcE3OTijITlfTtbBKtUhMVSuAySvogoeRihRI0IZBdCsXJRZkFJbZKXgWJeUoKJXAl7/esfb9ns8L7PRseN2153LT9cXPz46b1Svp2NolWKBo9EvPSlRQQGl8vn/hmboPCq80LXk+ZqqSPTX2xkgJC/dN13U/2TlbSx6awREkBofDZtA3Pt2x4NqPv5eopSvoYyh2LEpOUFBDKQzJzU4sV/FLLFYLycxPzlPQxdHikJhUpKZCiIyQjMVNJAUlHYkZ+bqISOMzT8vNKFIqTizILSmyVXEsyMpWQFPpVJuYkKmGqc0rNS0cOvLCizLyURCVMhe6lWUVKSG4NzigqLclU0rezSbRKy88rUShOLsosKLFV8s7ILVJCUuibn5/jlF+UmKekj6k2LyVRSaGksiA1LTE51VYppDQvPVEJm+VFpUoKCHVBiYllmUqYdjsn5qFErWtpQUZqbmYiJFGm5eeVKBQnF2UWlNgqOWekFikhOTMgJzGvJDE9NS+1RME5I7UoPzs1VUnfzibRCkVbZGZmphJSuPpmJhflF+enlShEZio4JWaWZGIJkpDMpBIlpISE0OSRmZuYk1iZqITp55CMxEQlpLDxDVNwys/JVML0tUtqWaISssrEvPTEHCV9O5tEq7T8vBKF4uSizIISW6WQ1JxSJaRgdE8sLUnMzVTCNDIkMTdHSaGksiA1LTE51VbJJ7EkI1EJ05HBlUXJSgoIda7FJUWJeempOfkKrimpxcWJSph6/IsqE5WQnOudmJOZl56IJdp9cypzlRQQpnsnFpVkZicqYZrpk5ifr6SAUOmSn+2ckZhbkKiEqTY4My9DSQGh1rM4Oz8/J1EhIL8kUQlTuW9+XjpyDgHx83MyE/MUnHBEd1hmaokSUnSHZOamFiv4pZYrBOXnJuZhyQehmekZSkhO8oWnqtDM9IzSIiVglZNolZafV6JQnFyUWVBiq+Seml+khJR+gytz0hJT85SAmQxYpKOU1LmZeflFbvl5JXY2iVaYxXZOZlJRppK+nU2i1cgttksqC1LTEpNTbZUcizITc7BkHo9U1MIal7qQjMShVkS7JJbmBaTmZSjp29kkWqXl55UoFCcXZRaU2Cp5j9wSOr84P61EYeSW0CWVBalpicmptkreicO8hMaVl6lfLiOKYv1Eq7T8vBJIWxvc8s4tCcbR8E7LzMkJLqnMSfUpLrEDFuLF+TmZKW6ZOTl2NolWxckZqbmpzjlFCmWJObZKBRnOOUVK+nY2QAuKkdWlFyWmuGXm5CgU5ZeEZ5ZkBGckFqTaKhkq2dkkWqUX+xSDjU4vVijIL7ZVMlCyAwoXYzPbDihRkplXolCWmGOrZGpgYGAA6lcmWhUnlvjmpyiUgYSNDQwMDAxA4iB3wIyxswHy0ovtbBKt0oshFhmbGhgYKBFpmbG5gYGBErAPk2hVTI5lhgYGBgYGSkTaZmhqAHSavp1NolUxsm0gFxsoAcX1E62KkzNSc1Odc4rsbIC89GI7GzAFDc2czDyFxLx0WyVDMyMDAwMDAyWF4uTEnNQUWyVDJUgfOB0aLXY2iVYwNpWjyBDia6CDE62KMxJTUhXKEnNslVCEkfxnaGxAi9BETiiEHWFMlUA2UNK3s9FPtEqHBzKQg56bcvKCSypzUn2KS+xsEq1y8hTKbZUsTY1MlRSSEwtsldJyEkuUFJJzC1JslYrz0pUUEnPS82yVkkuKlOxsEq2KkfNYcXJGam6qc06RQllijq1SQYZzTpESWBXCx5amBhCPJVoVJ5b45qcolCXm2CoZGpgaQMSBTiyGmWNnA+IhW1FQVFziklicoVAG0lWcDywJlCAjHjl5djaJVjl5IPcbmZoYGCgpJFPFA1gKE+JcYWxhaGAwYK7QT7TKyUOO2tS0tNTkkuCSypxUn+ISO5tEKyQRO+DgB4TrUwyWyy8tSS0KzkgpV0jKKS0KSkyxVTIxMDAwUFJIySwusVUyMgAntZTMIlslUxMDoIyBkkJRfkl4ZklGcEZiQaqtkoGSnU2iVXFRepJzTpFCWWKOrZIBcNTGwEAJJJ6YU5CRqFAGEjW2MDAwUNK3swG6GaocHPNwN9jZ6CdaITkPzgsuqcxJRbgdjetTXGJnk2gFNwaXV4wNDAyUFFIyqeEVUMZVGpleSbQqTk7NSzVOsbNJtEpOzE0tSlQoKCousVXKLyrJyE8vSizIyEx2K8rPK1Gys0m0KsovUchJLLFVMlBSyMnPs1UC0kWpZbZKBkr6djb6iVYQM+xsEq1yMtMzSoIy0xWKMtNtlUoyilJTA0qUFFIyi2yVSpTwGmZoZABMqQZKECNhBtnZ6CdaITm3uMA4xc4m0SoptSw1J0Sh3FbJzNgU6H2FDFslI3BpAtEPUaefaJWalpaaXBJcUpmTameDyofmrqR0t8ycnOCSypxUqEhxfk5miltmTo6dTaJVcXJGam6qc06RQllijq1SQYZzTpGSPtjfxcjqYIU3lWtFE2CqMQAFSqJVMVI5bGxqYGBgABLXT7QqTs5IzU11zimyswHy0ovtbBKt0osVCvKLbZUg+u1sEq3gqhTKEnNslQoynHOKlOyAEiWZeSUKZSAxE1MDAwOQoUDVSFWBpYEBTJQcJxgaGBgYGCjhdUMxwjojcImlb2eTaFWMZJ2RqakBHuv0E63Si32KS+xsEq0KEksyFAoSSzJslZIzi5JzUpXsbBKtQBVqSH5QanKJQo6tkim4QahQYquka2FgYGCgpFBkqwQVTLJVMrQwAAnq29kADQaZZ2cDZKTDK+hEKxibyvENGgA3UALam2hVjOR7Y1DT0QAkDnRGcXJGam6qc06RnQ2Ql15sZ5NolV6sUJBfbKtkSFpgg81VwrDOCBQHBiBxoAXFyRmpuanOOUVw6/QTrdKLfYpL7GwSrUCBQ3xgmwIZBkoKKGFtCmQYKAHdADQWZBpaUOsnWqFnUaBQGqwfYgfK1SUZqbmpyHNR+UlZqcklLqlpiaU5JcV2NolWxQUuqWl2NiBGQJG+nU2iVVJ+SmVAEZiZU1wSXFKZk6pvZ5NoVVwCZNnZJFrl5AWlpilkplTYKhkq2dkkWhXDQkKhLDHHVikxOTk1r8RQCdJEBqsGWZCWmZMTlArVaKxkR0gjVD1Ia2paWmpySVAqVLORkh0hzXAdIO1pwK5aUCpUc24mcEBNCYsBOSWGSvp2NvqJVlD1djZAdjHE1yAWLKRy8lxS0+xsEq2KC8gIMiIcn5MXlJoGsiANOcgMlOxsEq2KkzNSc1Odc4oUyhJzbJUSk5NT80oMlfTtbPQTraDqQVrhAaCQmVJhS0xEwXWAtKcRFWQlFYZK+nY2+olWUPV2NkB2cUllTqqdDZCVkwcOKSALM+GlVpQUJTrnFAUnZ6TmpvoUl+jbgQwCJ1k7AFBLAwQUAAAACAAAAAAAcqcQ10UDAACvBAAADQAAAHhsL3N0eWxlcy54bWyzsa/IzVEoSy0qzszPs1Uy1DNQUkjNS85PycxLt1UKDXHTtVBSKC5JzEtJzMnPS7VVqkwtVrK34+WyKS6pzEkNzkhNLVGoyM3JK7ZVyigpKbDS1y9OzkjNTSzWyy9IzavIzUnLL8pNLCnWyy9K1y8uKEpNTCkGacrN0TcyMDDTz03MzFNSqACZYFVWYqtE2JD8tLTM5FSX/OTS3NS8En0jkCkp+ckBRfkFxWEhlQWpxUp2NnmluW65JcUKyfmleSW2SoZKdlAhhbzSXLfcEs8UWyVTMyWFtPyi3MQS5/yUVFsltcLS/BLrJzu6nvZ26D/Z0f20t0NBrRAklpGhVgiin81sUgMrys1VKwQJPO1oUysEMYqL1QpB9PPlkxTUwHqU9O1s9PNKQZYV29mk5eeVFCO7BiRgZ1NcpVCWmGOrZGikpG9nk5yfk1+kUJKRmptqq2SopG9nk5eYm6pQBlLhnJiTmVSUqaRvZ5OWmJuZU6lQBhI2UgLqK07OSM1NhajLzczLL1ICCuqn5eeV2NmAqWKgAzJzcooVoMFhpGRnkwYUsLMpSCwpSS3Kc8vMyVEoSASzQyoLUm2V8vLzUpX07Wz004BSdjYEVKcXJVYaGpkq6cM16Kdl5uQU29kk5RelpBYVK0BtNlSys4EI2dnkpKaV6NvZFGWmZ5To29mU5Bfo29kk5ZeU5Ofq29mkZCam5+cl5ujb2egn5RelpBbZ2UAZxXY2yak5OcElwBQYkVasgGR2RZpCHjyCDZQU0vLzSjxTbJVAzMycHM8UMDMpvygltcgzBcTRBzo5ORVhmh3Y7Ig0uLGgwCLdWIWKNM8UWyUDJYXEgoKcSr/S3KTUIrd8UGqzVTJUAsYtipmGJkoKafl5JZ4ptiA9aZk5OZ4pYGZSflFKapFnCphD0FB9kFeAjof4IrikMie1WCE5vzSvxFbJUMnOJjk1B+JThbzE3FRbJb/8otzEHCUFuMFJpZk5JZl5nim2SgZKKGFTbGeTUpEGDxawbEliUk5qcEllDsIWAyWFlNS0xNKckpBEmKStUkgijO2bmpJZmmuppABVFZBZll8SXFKZk2qrFJAJY0NUmSjp29noF5dU5qQGgwoNOwBQSwMEFAAAAAgAAAAAAOYhY1kLAgAA3wIAABgAAAB4bC93b3Jrc2hlZXRzL3NoZWV0MS54bWyzsa/IzVEoSy0qzszPs1Uy1DNQUkjNS85PycxLt1UKDXHTtVBSKC5JzEtJzMnPS7VVqkwtVrK34+WyKc8vyi7OSE0tUajIzckrtlXKKCkpsNLXL07OSM1NLNbLL0jNq8jNScsvyk0sKdbLL0rXLy4oSk1MKc4AasrN0TcyMDDTz03MzFNSqACZYFVkq0TYjPy0tMzkVJf85NLc1LwSfSOQIUWpOYklmfl5xRmZBcVKdjYpmbmpecWZ+XkKRalptkqOhlbOxkr6djbFGUCbwzJTy4vtbOBshfL8ouyk/PzssMzUcs8UWyUDJX07G/3ijNTUkrDM1HKYWpfEkkQ7m6L8coUiWyVDJTubZIUiWyVHQyWFElul4pIiJTubMrvMktRcG/0yOxv9ZDsbsAInQyVkBYUllTb6yPLOhkrI8vlFKalFqSk2+lA1+kX55XY2UFuNlOxskhWKbJUcjZQUkGwNSM2z0YdqAMs7GQFVltkZ2+gjizobKSkU2yqB3F5mZ2JmYGxuow+V10e2xljJziZZochWydFYSQHJGs+8bBt9qAawvJMxUGWZnaGRjT6ysLOxkgKyPaamNvpQeX2wPfrgwIUEaGZ6Xn5RaoprUVF+UbGdDTJXIa80Nym1KLgkvyg1xbE4JLWixFbJUEmhuLAoFTla9TPT8/KLUlNci4ryQWbol+cXZYOTph0AUEsDBBQAAAAIAAAAAABggACBgAIAAIgDAAAPAAAAeGwvbWV0YWRhdGEueG1ss7GvyM1RKEstKs7Mz7NVMtQzUFJIzUvOT8nMS7dVCg1x07VQUiguScxLSczJz0u1VapMLVayt+PlsslNLUlMSSxJVKjIzckrtlXKKCkpsNLXL07OSM1NLNbLL0jNq8jNScsvyk0sKdbLL0rXLy4oSk1MKc5ITS3JzdE3MjAw089NzMxTUqgAmWBVkVOUYquEZkxuZnJRfnF+Wolecn6ufn5aWmZyqn4xmkGG5vpFmckZKYkliUoKUMNSEm2VyDQrpTIvMTczObGoKLFSyY5LQcEmF+rXkMqC1GKF5PzSvBJbJUMlO6CcggKKrEJeYm6qrVKEj4tjQJCSQm5mXnBpQUF+UUlqSlgqLJCNDAwMDJQUkvMLKm2VDJUUChKLS1Idc3JslWCcsMSc0tRiWyUgPze1KD3VVgnIKi7IySxxyywqLrEFWq5QlF/unJ8TnJGZVmIL4ifnpCYWueWDw9sWpBMs4Jyfm5uaV1IMFkksLs5Mz7NVMlRSSM5PLUpOtQWZm5yak+ObWpJoq2SopG/HBfSvfm5qSWJKYkliSGVBarEdF1AorbSktCjVNxUirpCH4s3kfNQQScq24wLSQGCTWlHiU1xixwXhKiiABBRKizJtlaqTUpKSLJJTknXTEg1TdU0szVJ1Ey1MzXWNk43TjA2SDYwsk41rley4YFoVFGwqUhKtUirB0eNYVJRYGVCUX5BaVJKZWqyQ5lIJFrdVMlRSSHPOz8lJLChOTbFVMlDSB3lKAQxs9FMrSuygrgFz4K6z0U/KBjnbRj+tFNmvdlwKCjbJqZAwSkksSVRIxu3domSFElslQyWFMlsluMU2+jCTk1MRxthx2ejDwtkOAFBLAwQUAAAACAAAAAAAU+KamQwBAABCAQAADwAAAHhsL3dvcmtib29rLnhtbLOxr8jNUShLLSrOzM+zVTLUM1BSSM1Lzk/JzEu3VQoNcdO1UFIoLknMS0nMyc9LtVWqTC1Wsrfj5bIpzy/KTsrPz1aoyM3JK7ZVyigpKbDS1y9OzkjNTSzWyy9IzavIzUnLL8pNLCnWyy9K1y8uKEpNTCnOSE0tyc3RNzIwMNPPTczMU1KoAJlgVWSrRNiM/LS0zORUl/zk0tzUvBJ9I5AhRak5iSWZ+XnFGZkFxUp2NuVQlwUUKSTnp6T6Jeam2iqFZGQWh+dDnKykb2dTnAF0RrGdDZhWyEsEqfEvSkktKlZSKM5ITS3xTLFVMlRSKLLKTLFVKvJMMVTSt7PRL84ASgG16ZfnQ8yyAwBQSwMEFAAAAAgAAAAAAEpqEflVAQAATAIAAAsAAABfcmVscy8ucmVsc7Oxr8jNUShLLSrOzM+zVTLUM1BSSM1Lzk/JzEu3VQoNcdO1UFIoLknMS0nMyc9LtVWqTC1Wsrfj5bIJSs1JLMnMzyvOyCwoVqjIzckrtlXKKCkpsNLXL07OSM1NLNbLL0jNq8jNScsvyk0sKdbLL0rXL0hMzk5MT9U3MjAw0y9KRTJDyc4mCMlMBc8UW6UizxQjJYWQyoJUWyVKzNbPTS1JTEksSdRPzi9K1S0oyi9ILSrJTC1WUghJLEpPLbFVSslPDijKLyjWTwaq0KvIzVHSt7PB5iBjJYUQIh2Un5aWmZzqkp9cmpuaV6JvZGBgpl+UmpNYkpmfV5yRWVCsn1pRkpqXkpqiW4DPSYkFBXoVuTm4XGSopBBCNRflp6VlJqe65CeX5qbmlSgphCQWpaeW2CpV5OiX5xdlJ+XnZ+tV5OaA3KIflJqTWJKZn1eckVlQbAcAUEsDBBQAAAAIAAAAAADwXlGIfwEAADICAAAQAAAAZG9jUHJvcHMvYXBwLnhtbLOxr8jNUShLLSrOzM+zVTLUM1BSSM1Lzk/JzEu3VQoNcdO1UFIoLknMS0nMyc9LtVWqTC1Wsrfj5bIJKMovSC0qyUwtVqjIzckrtlXKKCkpsNLXL07OSM1NLNbLL0jNq8jNScsvyk0sKdbLL0rXz09Ly0xOdclPLs1NzSvRNzIwMNNPrShJzUtJTdEtKIIZqKRQATLRqqzEVok8Q1PykwOK8guKw0IqC1KLlexsHAsKcjKTE0sy8/PsgjNSU0u8gm30HQsQgjYeqYkpmXnpAYmZRcV2NmUlVmWpySX5RQrFmVWptkpGSgpJicWpIZUFqbZKZYlFmYl5JUp2NiBliWCOnQ2QnVNQXFJkF55flF2cAbSj2Ea/rMQKImijD2SWIalFZmea2Bna6AMVABk2KArBHLBD7Gz0PVKRnRiSWZKTWuyfFpBYVFJsh+FiQyUFhItzCopLipTsQO6FOMe/KCW1qNgG3X2pySX5RUCbQjJRzNYPKMovSC0qyUwttgMAUEsDBBQAAAAIAAAAAADWknwRDAEAAFoBAAARAAAAZG9jUHJvcHMvY29yZS54bWyzsa/IzVEoSy0qzszPs1Uy1DNQUkjNS85PycxLt1UKDXHTtVBSKC5JzEtJzMnPS7VVqkwtVrK34+WySS6wSs4vSg0oyi9ILSrJTC1WqMjNySu2Si6wVcooKSmw0tcvTs5IzU0s1ssvSM2ryM1Jyy/KTSwp1ssvStcvSEzOTkxP1TcyMDDTz00tSUxJLEnUT84vStUtKIKZqKRQATYyJdlWCWpkQWlRjl4+0ICUZP3UnNTc1LySYn1DPUN9JQWY2pLUotxiWyUsGkpSgTL6SnCVuZkllQWptkpYlKYkQyT1laCqK4ozbZWgCsvLy/XKjfVA/jAyMDDUj/D1CU4GeVU3M6+4JDEvOVVJ3w4AUEsDBBQAAAAIAAAAAACo12qAcwMAABUIAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbLOxr8jNUShLLSrOzM+zVTLUM1BSSM1Lzk/JzEu3VQoNcdO1UFIoLknMS0nMyc9LtVWqTC1Wsrfj5bIJqSxILVaoyM3JK7ZVyigpKbDS1y9OzkjNTSzWyy9IzavIzUnLL8pNLCnWyy9K1y9ITM5OTE/VNzIwMNNPzs8rSc0r0S2pBJqhpFABMsSqojjFVglqUHl5uV65sR5Io5GBgaF+hK9PcDLIbCUFmOJMWyVCinUz84pLEvOSU5XsbFxS0xJLc0oUXCtKUvOKM0GercjNUVJwzgc7JaSyINVWKbGgICczObEkMz9PvyI3R0nfzgaLvqTMPCUFnPrK8lL0cot1UyuSU3P0ijNSU0v0kjLzEosq9XITk4vyXfMSk3JSU/RyEzPzlPSxml+Wm6OE210g8/NRwlc3Py0tMzk1JT+5NDc1r0SvLDfHpSixPDMvXUkfqwUpiSWJSgp4fYDfhtz8lNQc7ZREoDH6WG1Iyi1QUkCxIDM3MT1VPym3QEkfq46CvHQlBSw6CvLSlbD7Ij0zTUkBi470zDQlfax2pOamKWHTUaGbmpumhF1PeW6aEnY95blpStj1ZBWkK2HzS1ZBaroSds9kFQClSNRTkpmmhM1pJZlpaUrYXQbUkqZEop6ClDQlVC2JBQU5mcmJJZn5efoFKWlK+nY2LqlpiaU5JQquFSWpecWZ+Xm2SkWpOcVKCigRhKyxLC9FDy2VFSSCywi9otScxJLM/LzijMyCYu2K3BwlYEb0L0stKspMSVUISCwq8UvMTbVV0q/I0S/PL8pOys/P1qvIzVGiJNcUFxSlJqYUZwAzbG6OHiTj5gIzqXYFQfuLM1JTS4r1izOAlKFeRW6OEvUcUp5flA02X7sCrztKMlJzU/VLQKShHqVOKMkAGqZdgdfC4pLKnNRivYrcHCUF5/y8ktS8kpDKglRbpcSCgpzM5MSSzPw8/bK8FL38gtS8ityctPyi3MSSYt38tLTM5NSU/OTS3NS8Er3igqLUxJTijNTUktwcveISkKHaeKI8JT85oCi/oFg/Ob8oVa8iN0eJJNthSSw5vyhVt6AovyC1qCQztZgoGxMLCvQqcnOUSLIQzbupFcD8kZKaoltAlN0VOfq5qSWJKYkliXoVuTlKlFiNFtIZqaklvqkQs7UrcnOU9O1s9EMqC1KL7QBQSwECAAAUAAAACAAAAAAApAGEuFoBAAC1AgAAGgAAAAAAAAAAAAAAAAAAAAAAeGwvX3JlbHMvd29ya2Jvb2sueG1sLnJlbHNQSwECAAAUAAAACAAAAAAAMA+IaxUMAADeHQAAEwAAAAAAAAAAAAAAAACSAQAAeGwvdGhlbWUvdGhlbWUxLnhtbFBLAQIAABQAAAAIAAAAAABypxDXRQMAAK8EAAANAAAAAAAAAAAAAAAAANgNAAB4bC9zdHlsZXMueG1sUEsBAgAAFAAAAAgAAAAAAOYhY1kLAgAA3wIAABgAAAAAAAAAAAAAAAAASBEAAHhsL3dvcmtzaGVldHMvc2hlZXQxLnhtbFBLAQIAABQAAAAIAAAAAABggACBgAIAAIgDAAAPAAAAAAAAAAAAAAAAAIkTAAB4bC9tZXRhZGF0YS54bWxQSwECAAAUAAAACAAAAAAAU+KamQwBAABCAQAADwAAAAAAAAAAAAAAAAA2FgAAeGwvd29ya2Jvb2sueG1sUEsBAgAAFAAAAAgAAAAAAEpqEflVAQAATAIAAAsAAAAAAAAAAAAAAAAAbxcAAF9yZWxzLy5yZWxzUEsBAgAAFAAAAAgAAAAAAPBeUYh/AQAAMgIAABAAAAAAAAAAAAAAAAAA7RgAAGRvY1Byb3BzL2FwcC54bWxQSwECAAAUAAAACAAAAAAA1pJ8EQwBAABaAQAAEQAAAAAAAAAAAAAAAACaGgAAZG9jUHJvcHMvY29yZS54bWxQSwECAAAUAAAACAAAAAAAqNdqgHMDAAAVCAAAEwAAAAAAAAAAAAAAAADVGwAAW0NvbnRlbnRfVHlwZXNdLnhtbFBLBQYAAAAACgAKAHsCAAB5HwAAAAA=',
                options: { format: 'json' },
            },
            result: {
                sheets: [
                    {
                        name: 'Orders',
                        rows: 2,
                        columns: ['item', 'qty', 'ordered'],
                        output: [
                            { item: 'Pen', qty: 3, ordered: '2026-01-15' },
                            { item: 'Ink', qty: 12, ordered: '2026-02-02' },
                        ],
                    },
                ],
            },
        },
    },
    {
        slug: 'to-excel',
        task: 'csv-to-excel',
        summary: 'CSV → Excel',
        description:
            'CSV as an .xlsx workbook with one sheet, returned as base64 (or the file itself with ?raw=1). Plain numbers become numbers.',
        input: 'text',
        inputAbout: about,
        options: z.object({
            sheet: z.string().max(31).default('Sheet1').describe('The sheet’s name'),
        }),
        run: async (o, input) => {
            const bytes = await csvToXlsx(input, o.sheet as string);
            let bin = '';
            for (const b of bytes) bin += String.fromCharCode(b);
            const base64 = btoa(bin);
            const parsed = parseCsv(input);
            return {
                // The chat gets the file and the page's table preview, not base64 text
                ...carrying('', 'sheet.xlsx', {
                    bytes: bytes.length,
                    base64,
                    ...(parsed.ok && {
                        preview: {
                            cols: parsed.table.headers,
                            rows: (parsed.value as Record<string, string>[]).slice(0, 100),
                        },
                    }),
                }),
                file: { dataUrl: `data:${XLSX_MIME};base64,${base64}`, mime: XLSX_MIME },
            };
        },
        shape: (r) => {
            const { bytes, base64 } = dataOf<{ bytes: number; base64: string }>(r);
            return { bytes, base64 };
        },
        raw: (r) => ({
            body: Uint8Array.from(atob(dataOf<{ base64: string }>(r).base64), (c) =>
                c.charCodeAt(0),
            ),
            mime: XLSX_MIME,
        }),
        example: {
            body: { input: 'name,qty\nPen,3\nInk,12' },
            result: {
                bytes: 16011,
                base64: 'UEsDBBQAAAAAAAAAAACkAYS4tQIAALUCAAAaAAAAeGwvX3JlbHMvd29ya2Jvb2sueG1sLnJlbHM8P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJVVEYtOCIgc3RhbmRhbG9uZT0ieWVzIj8+DQo8UmVsYXRpb25zaGlwcyB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3BhY2thZ2UvMjAwNi9yZWxhdGlvbnNoaXBzIj48UmVsYXRpb25zaGlwIElkPSJySWQxIiBUeXBlPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzL3dvcmtzaGVldCIgVGFyZ2V0PSJ3b3Jrc2hlZXRzL3NoZWV0MS54bWwiLz48UmVsYXRpb25zaGlwIElkPSJySWQyIiBUeXBlPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzL3RoZW1lIiBUYXJnZXQ9InRoZW1lL3RoZW1lMS54bWwiLz48UmVsYXRpb25zaGlwIElkPSJySWQzIiBUeXBlPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzL3N0eWxlcyIgVGFyZ2V0PSJzdHlsZXMueG1sIi8+PFJlbGF0aW9uc2hpcCBJZD0icklkNCIgVHlwZT0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL29mZmljZURvY3VtZW50LzIwMDYvcmVsYXRpb25zaGlwcy9zaGVldE1ldGFkYXRhIiBUYXJnZXQ9Im1ldGFkYXRhLnhtbCIvPjwvUmVsYXRpb25zaGlwcz5QSwMEFAAAAAAAAAAAADAPiGveHQAA3h0AABMAAAB4bC90aGVtZS90aGVtZTEueG1sPD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9InllcyI/Pg0KPGE6dGhlbWUgeG1sbnM6YT0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL2RyYXdpbmdtbC8yMDA2L21haW4iIG5hbWU9Ik9mZmljZSBUaGVtZSI+PGE6dGhlbWVFbGVtZW50cz48YTpjbHJTY2hlbWUgbmFtZT0iT2ZmaWNlIj48YTpkazE+PGE6c3lzQ2xyIHZhbD0id2luZG93VGV4dCIgbGFzdENscj0iMDAwMDAwIi8+PC9hOmRrMT48YTpsdDE+PGE6c3lzQ2xyIHZhbD0id2luZG93IiBsYXN0Q2xyPSJGRkZGRkYiLz48L2E6bHQxPjxhOmRrMj48YTpzcmdiQ2xyIHZhbD0iMUY0OTdEIi8+PC9hOmRrMj48YTpsdDI+PGE6c3JnYkNsciB2YWw9IkVFRUNFMSIvPjwvYTpsdDI+PGE6YWNjZW50MT48YTpzcmdiQ2xyIHZhbD0iNEY4MUJEIi8+PC9hOmFjY2VudDE+PGE6YWNjZW50Mj48YTpzcmdiQ2xyIHZhbD0iQzA1MDREIi8+PC9hOmFjY2VudDI+PGE6YWNjZW50Mz48YTpzcmdiQ2xyIHZhbD0iOUJCQjU5Ii8+PC9hOmFjY2VudDM+PGE6YWNjZW50ND48YTpzcmdiQ2xyIHZhbD0iODA2NEEyIi8+PC9hOmFjY2VudDQ+PGE6YWNjZW50NT48YTpzcmdiQ2xyIHZhbD0iNEJBQ0M2Ii8+PC9hOmFjY2VudDU+PGE6YWNjZW50Nj48YTpzcmdiQ2xyIHZhbD0iRjc5NjQ2Ii8+PC9hOmFjY2VudDY+PGE6aGxpbms+PGE6c3JnYkNsciB2YWw9IjAwMDBGRiIvPjwvYTpobGluaz48YTpmb2xIbGluaz48YTpzcmdiQ2xyIHZhbD0iODAwMDgwIi8+PC9hOmZvbEhsaW5rPjwvYTpjbHJTY2hlbWU+PGE6Zm9udFNjaGVtZSBuYW1lPSJPZmZpY2UiPjxhOm1ham9yRm9udD48YTpsYXRpbiB0eXBlZmFjZT0iQ2FtYnJpYSIvPjxhOmVhIHR5cGVmYWNlPSIiLz48YTpjcyB0eXBlZmFjZT0iIi8+PGE6Zm9udCBzY3JpcHQ9IkpwYW4iIHR5cGVmYWNlPSLvvK3vvLMg77yw44K044K344OD44KvIi8+PGE6Zm9udCBzY3JpcHQ9IkhhbmciIHR5cGVmYWNlPSLrp5HsnYAg6rOg65SVIi8+PGE6Zm9udCBzY3JpcHQ9IkhhbnMiIHR5cGVmYWNlPSLlrovkvZMiLz48YTpmb250IHNjcmlwdD0iSGFudCIgdHlwZWZhY2U9IuaWsOe0sOaYjumrlCIvPjxhOmZvbnQgc2NyaXB0PSJBcmFiIiB0eXBlZmFjZT0iVGltZXMgTmV3IFJvbWFuIi8+PGE6Zm9udCBzY3JpcHQ9IkhlYnIiIHR5cGVmYWNlPSJUaW1lcyBOZXcgUm9tYW4iLz48YTpmb250IHNjcmlwdD0iVGhhaSIgdHlwZWZhY2U9IlRhaG9tYSIvPjxhOmZvbnQgc2NyaXB0PSJFdGhpIiB0eXBlZmFjZT0iTnlhbGEiLz48YTpmb250IHNjcmlwdD0iQmVuZyIgdHlwZWZhY2U9IlZyaW5kYSIvPjxhOmZvbnQgc2NyaXB0PSJHdWpyIiB0eXBlZmFjZT0iU2hydXRpIi8+PGE6Zm9udCBzY3JpcHQ9IktobXIiIHR5cGVmYWNlPSJNb29sQm9yYW4iLz48YTpmb250IHNjcmlwdD0iS25kYSIgdHlwZWZhY2U9IlR1bmdhIi8+PGE6Zm9udCBzY3JpcHQ9Ikd1cnUiIHR5cGVmYWNlPSJSYWF2aSIvPjxhOmZvbnQgc2NyaXB0PSJDYW5zIiB0eXBlZmFjZT0iRXVwaGVtaWEiLz48YTpmb250IHNjcmlwdD0iQ2hlciIgdHlwZWZhY2U9IlBsYW50YWdlbmV0IENoZXJva2VlIi8+PGE6Zm9udCBzY3JpcHQ9IllpaWkiIHR5cGVmYWNlPSJNaWNyb3NvZnQgWWkgQmFpdGkiLz48YTpmb250IHNjcmlwdD0iVGlidCIgdHlwZWZhY2U9Ik1pY3Jvc29mdCBIaW1hbGF5YSIvPjxhOmZvbnQgc2NyaXB0PSJUaGFhIiB0eXBlZmFjZT0iTVYgQm9saSIvPjxhOmZvbnQgc2NyaXB0PSJEZXZhIiB0eXBlZmFjZT0iTWFuZ2FsIi8+PGE6Zm9udCBzY3JpcHQ9IlRlbHUiIHR5cGVmYWNlPSJHYXV0YW1pIi8+PGE6Zm9udCBzY3JpcHQ9IlRhbWwiIHR5cGVmYWNlPSJMYXRoYSIvPjxhOmZvbnQgc2NyaXB0PSJTeXJjIiB0eXBlZmFjZT0iRXN0cmFuZ2VsbyBFZGVzc2EiLz48YTpmb250IHNjcmlwdD0iT3J5YSIgdHlwZWZhY2U9IkthbGluZ2EiLz48YTpmb250IHNjcmlwdD0iTWx5bSIgdHlwZWZhY2U9IkthcnRpa2EiLz48YTpmb250IHNjcmlwdD0iTGFvbyIgdHlwZWZhY2U9IkRva0NoYW1wYSIvPjxhOmZvbnQgc2NyaXB0PSJTaW5oIiB0eXBlZmFjZT0iSXNrb29sYSBQb3RhIi8+PGE6Zm9udCBzY3JpcHQ9Ik1vbmciIHR5cGVmYWNlPSJNb25nb2xpYW4gQmFpdGkiLz48YTpmb250IHNjcmlwdD0iVmlldCIgdHlwZWZhY2U9IlRpbWVzIE5ldyBSb21hbiIvPjxhOmZvbnQgc2NyaXB0PSJVaWdoIiB0eXBlZmFjZT0iTWljcm9zb2Z0IFVpZ2h1ciIvPjxhOmZvbnQgc2NyaXB0PSJHZW9yIiB0eXBlZmFjZT0iU3lsZmFlbiIvPjwvYTptYWpvckZvbnQ+PGE6bWlub3JGb250PjxhOmxhdGluIHR5cGVmYWNlPSJDYWxpYnJpIi8+PGE6ZWEgdHlwZWZhY2U9IiIvPjxhOmNzIHR5cGVmYWNlPSIiLz48YTpmb250IHNjcmlwdD0iSnBhbiIgdHlwZWZhY2U9Iu+8re+8syDvvLDjgrTjgrfjg4Pjgq8iLz48YTpmb250IHNjcmlwdD0iSGFuZyIgdHlwZWZhY2U9IuunkeydgCDqs6DrlJUiLz48YTpmb250IHNjcmlwdD0iSGFucyIgdHlwZWZhY2U9IuWui+S9kyIvPjxhOmZvbnQgc2NyaXB0PSJIYW50IiB0eXBlZmFjZT0i5paw57Sw5piO6auUIi8+PGE6Zm9udCBzY3JpcHQ9IkFyYWIiIHR5cGVmYWNlPSJBcmlhbCIvPjxhOmZvbnQgc2NyaXB0PSJIZWJyIiB0eXBlZmFjZT0iQXJpYWwiLz48YTpmb250IHNjcmlwdD0iVGhhaSIgdHlwZWZhY2U9IlRhaG9tYSIvPjxhOmZvbnQgc2NyaXB0PSJFdGhpIiB0eXBlZmFjZT0iTnlhbGEiLz48YTpmb250IHNjcmlwdD0iQmVuZyIgdHlwZWZhY2U9IlZyaW5kYSIvPjxhOmZvbnQgc2NyaXB0PSJHdWpyIiB0eXBlZmFjZT0iU2hydXRpIi8+PGE6Zm9udCBzY3JpcHQ9IktobXIiIHR5cGVmYWNlPSJEYXVuUGVuaCIvPjxhOmZvbnQgc2NyaXB0PSJLbmRhIiB0eXBlZmFjZT0iVHVuZ2EiLz48YTpmb250IHNjcmlwdD0iR3VydSIgdHlwZWZhY2U9IlJhYXZpIi8+PGE6Zm9udCBzY3JpcHQ9IkNhbnMiIHR5cGVmYWNlPSJFdXBoZW1pYSIvPjxhOmZvbnQgc2NyaXB0PSJDaGVyIiB0eXBlZmFjZT0iUGxhbnRhZ2VuZXQgQ2hlcm9rZWUiLz48YTpmb250IHNjcmlwdD0iWWlpaSIgdHlwZWZhY2U9Ik1pY3Jvc29mdCBZaSBCYWl0aSIvPjxhOmZvbnQgc2NyaXB0PSJUaWJ0IiB0eXBlZmFjZT0iTWljcm9zb2Z0IEhpbWFsYXlhIi8+PGE6Zm9udCBzY3JpcHQ9IlRoYWEiIHR5cGVmYWNlPSJNViBCb2xpIi8+PGE6Zm9udCBzY3JpcHQ9IkRldmEiIHR5cGVmYWNlPSJNYW5nYWwiLz48YTpmb250IHNjcmlwdD0iVGVsdSIgdHlwZWZhY2U9IkdhdXRhbWkiLz48YTpmb250IHNjcmlwdD0iVGFtbCIgdHlwZWZhY2U9IkxhdGhhIi8+PGE6Zm9udCBzY3JpcHQ9IlN5cmMiIHR5cGVmYWNlPSJFc3RyYW5nZWxvIEVkZXNzYSIvPjxhOmZvbnQgc2NyaXB0PSJPcnlhIiB0eXBlZmFjZT0iS2FsaW5nYSIvPjxhOmZvbnQgc2NyaXB0PSJNbHltIiB0eXBlZmFjZT0iS2FydGlrYSIvPjxhOmZvbnQgc2NyaXB0PSJMYW9vIiB0eXBlZmFjZT0iRG9rQ2hhbXBhIi8+PGE6Zm9udCBzY3JpcHQ9IlNpbmgiIHR5cGVmYWNlPSJJc2tvb2xhIFBvdGEiLz48YTpmb250IHNjcmlwdD0iTW9uZyIgdHlwZWZhY2U9Ik1vbmdvbGlhbiBCYWl0aSIvPjxhOmZvbnQgc2NyaXB0PSJWaWV0IiB0eXBlZmFjZT0iQXJpYWwiLz48YTpmb250IHNjcmlwdD0iVWlnaCIgdHlwZWZhY2U9Ik1pY3Jvc29mdCBVaWdodXIiLz48YTpmb250IHNjcmlwdD0iR2VvciIgdHlwZWZhY2U9IlN5bGZhZW4iLz48L2E6bWlub3JGb250PjwvYTpmb250U2NoZW1lPjxhOmZtdFNjaGVtZSBuYW1lPSJPZmZpY2UiPjxhOmZpbGxTdHlsZUxzdD48YTpzb2xpZEZpbGw+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiLz48L2E6c29saWRGaWxsPjxhOmdyYWRGaWxsIHJvdFdpdGhTaGFwZT0iMSI+PGE6Z3NMc3Q+PGE6Z3MgcG9zPSIwIj48YTpzY2hlbWVDbHIgdmFsPSJwaENsciI+PGE6dGludCB2YWw9IjUwMDAwIi8+PGE6c2F0TW9kIHZhbD0iMzAwMDAwIi8+PC9hOnNjaGVtZUNscj48L2E6Z3M+PGE6Z3MgcG9zPSIzNTAwMCI+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiPjxhOnRpbnQgdmFsPSIzNzAwMCIvPjxhOnNhdE1vZCB2YWw9IjMwMDAwMCIvPjwvYTpzY2hlbWVDbHI+PC9hOmdzPjxhOmdzIHBvcz0iMTAwMDAwIj48YTpzY2hlbWVDbHIgdmFsPSJwaENsciI+PGE6dGludCB2YWw9IjE1MDAwIi8+PGE6c2F0TW9kIHZhbD0iMzUwMDAwIi8+PC9hOnNjaGVtZUNscj48L2E6Z3M+PC9hOmdzTHN0PjxhOmxpbiBhbmc9IjE2MjAwMDAwIiBzY2FsZWQ9IjEiLz48L2E6Z3JhZEZpbGw+PGE6Z3JhZEZpbGwgcm90V2l0aFNoYXBlPSIxIj48YTpnc0xzdD48YTpncyBwb3M9IjAiPjxhOnNjaGVtZUNsciB2YWw9InBoQ2xyIj48YTp0aW50IHZhbD0iMTAwMDAwIi8+PGE6c2hhZGUgdmFsPSIxMDAwMDAiLz48YTpzYXRNb2QgdmFsPSIxMzAwMDAiLz48L2E6c2NoZW1lQ2xyPjwvYTpncz48YTpncyBwb3M9IjEwMDAwMCI+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiPjxhOnRpbnQgdmFsPSI1MDAwMCIvPjxhOnNoYWRlIHZhbD0iMTAwMDAwIi8+PGE6c2F0TW9kIHZhbD0iMzUwMDAwIi8+PC9hOnNjaGVtZUNscj48L2E6Z3M+PC9hOmdzTHN0PjxhOmxpbiBhbmc9IjE2MjAwMDAwIiBzY2FsZWQ9IjAiLz48L2E6Z3JhZEZpbGw+PC9hOmZpbGxTdHlsZUxzdD48YTpsblN0eWxlTHN0PjxhOmxuIHc9Ijk1MjUiIGNhcD0iZmxhdCIgY21wZD0ic25nIiBhbGduPSJjdHIiPjxhOnNvbGlkRmlsbD48YTpzY2hlbWVDbHIgdmFsPSJwaENsciI+PGE6c2hhZGUgdmFsPSI5NTAwMCIvPjxhOnNhdE1vZCB2YWw9IjEwNTAwMCIvPjwvYTpzY2hlbWVDbHI+PC9hOnNvbGlkRmlsbD48YTpwcnN0RGFzaCB2YWw9InNvbGlkIi8+PC9hOmxuPjxhOmxuIHc9IjI1NDAwIiBjYXA9ImZsYXQiIGNtcGQ9InNuZyIgYWxnbj0iY3RyIj48YTpzb2xpZEZpbGw+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiLz48L2E6c29saWRGaWxsPjxhOnByc3REYXNoIHZhbD0ic29saWQiLz48L2E6bG4+PGE6bG4gdz0iMzgxMDAiIGNhcD0iZmxhdCIgY21wZD0ic25nIiBhbGduPSJjdHIiPjxhOnNvbGlkRmlsbD48YTpzY2hlbWVDbHIgdmFsPSJwaENsciIvPjwvYTpzb2xpZEZpbGw+PGE6cHJzdERhc2ggdmFsPSJzb2xpZCIvPjwvYTpsbj48L2E6bG5TdHlsZUxzdD48YTplZmZlY3RTdHlsZUxzdD48YTplZmZlY3RTdHlsZT48YTplZmZlY3RMc3Q+PGE6b3V0ZXJTaGR3IGJsdXJSYWQ9IjQwMDAwIiBkaXN0PSIyMDAwMCIgZGlyPSI1NDAwMDAwIiByb3RXaXRoU2hhcGU9IjAiPjxhOnNyZ2JDbHIgdmFsPSIwMDAwMDAiPjxhOmFscGhhIHZhbD0iMzgwMDAiLz48L2E6c3JnYkNscj48L2E6b3V0ZXJTaGR3PjwvYTplZmZlY3RMc3Q+PC9hOmVmZmVjdFN0eWxlPjxhOmVmZmVjdFN0eWxlPjxhOmVmZmVjdExzdD48YTpvdXRlclNoZHcgYmx1clJhZD0iNDAwMDAiIGRpc3Q9IjIzMDAwIiBkaXI9IjU0MDAwMDAiIHJvdFdpdGhTaGFwZT0iMCI+PGE6c3JnYkNsciB2YWw9IjAwMDAwMCI+PGE6YWxwaGEgdmFsPSIzNTAwMCIvPjwvYTpzcmdiQ2xyPjwvYTpvdXRlclNoZHc+PC9hOmVmZmVjdExzdD48L2E6ZWZmZWN0U3R5bGU+PGE6ZWZmZWN0U3R5bGU+PGE6ZWZmZWN0THN0PjxhOm91dGVyU2hkdyBibHVyUmFkPSI0MDAwMCIgZGlzdD0iMjMwMDAiIGRpcj0iNTQwMDAwMCIgcm90V2l0aFNoYXBlPSIwIj48YTpzcmdiQ2xyIHZhbD0iMDAwMDAwIj48YTphbHBoYSB2YWw9IjM1MDAwIi8+PC9hOnNyZ2JDbHI+PC9hOm91dGVyU2hkdz48L2E6ZWZmZWN0THN0PjxhOnNjZW5lM2Q+PGE6Y2FtZXJhIHByc3Q9Im9ydGhvZ3JhcGhpY0Zyb250Ij48YTpyb3QgbGF0PSIwIiBsb249IjAiIHJldj0iMCIvPjwvYTpjYW1lcmE+PGE6bGlnaHRSaWcgcmlnPSJ0aHJlZVB0IiBkaXI9InQiPjxhOnJvdCBsYXQ9IjAiIGxvbj0iMCIgcmV2PSIxMjAwMDAwIi8+PC9hOmxpZ2h0UmlnPjwvYTpzY2VuZTNkPjxhOnNwM2Q+PGE6YmV2ZWxUIHc9IjYzNTAwIiBoPSIyNTQwMCIvPjwvYTpzcDNkPjwvYTplZmZlY3RTdHlsZT48L2E6ZWZmZWN0U3R5bGVMc3Q+PGE6YmdGaWxsU3R5bGVMc3Q+PGE6c29saWRGaWxsPjxhOnNjaGVtZUNsciB2YWw9InBoQ2xyIi8+PC9hOnNvbGlkRmlsbD48YTpncmFkRmlsbCByb3RXaXRoU2hhcGU9IjEiPjxhOmdzTHN0PjxhOmdzIHBvcz0iMCI+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiPjxhOnRpbnQgdmFsPSI0MDAwMCIvPjxhOnNhdE1vZCB2YWw9IjM1MDAwMCIvPjwvYTpzY2hlbWVDbHI+PC9hOmdzPjxhOmdzIHBvcz0iNDAwMDAiPjxhOnNjaGVtZUNsciB2YWw9InBoQ2xyIj48YTp0aW50IHZhbD0iNDUwMDAiLz48YTpzaGFkZSB2YWw9Ijk5MDAwIi8+PGE6c2F0TW9kIHZhbD0iMzUwMDAwIi8+PC9hOnNjaGVtZUNscj48L2E6Z3M+PGE6Z3MgcG9zPSIxMDAwMDAiPjxhOnNjaGVtZUNsciB2YWw9InBoQ2xyIj48YTpzaGFkZSB2YWw9IjIwMDAwIi8+PGE6c2F0TW9kIHZhbD0iMjU1MDAwIi8+PC9hOnNjaGVtZUNscj48L2E6Z3M+PC9hOmdzTHN0PjxhOnBhdGggcGF0aD0iY2lyY2xlIj48YTpmaWxsVG9SZWN0IGw9IjUwMDAwIiB0PSItODAwMDAiIHI9IjUwMDAwIiBiPSIxODAwMDAiLz48L2E6cGF0aD48L2E6Z3JhZEZpbGw+PGE6Z3JhZEZpbGwgcm90V2l0aFNoYXBlPSIxIj48YTpnc0xzdD48YTpncyBwb3M9IjAiPjxhOnNjaGVtZUNsciB2YWw9InBoQ2xyIj48YTp0aW50IHZhbD0iODAwMDAiLz48YTpzYXRNb2QgdmFsPSIzMDAwMDAiLz48L2E6c2NoZW1lQ2xyPjwvYTpncz48YTpncyBwb3M9IjEwMDAwMCI+PGE6c2NoZW1lQ2xyIHZhbD0icGhDbHIiPjxhOnNoYWRlIHZhbD0iMzAwMDAiLz48YTpzYXRNb2QgdmFsPSIyMDAwMDAiLz48L2E6c2NoZW1lQ2xyPjwvYTpncz48L2E6Z3NMc3Q+PGE6cGF0aCBwYXRoPSJjaXJjbGUiPjxhOmZpbGxUb1JlY3QgbD0iNTAwMDAiIHQ9IjUwMDAwIiByPSI1MDAwMCIgYj0iNTAwMDAiLz48L2E6cGF0aD48L2E6Z3JhZEZpbGw+PC9hOmJnRmlsbFN0eWxlTHN0PjwvYTpmbXRTY2hlbWU+PC9hOnRoZW1lRWxlbWVudHM+PGE6b2JqZWN0RGVmYXVsdHM+PGE6c3BEZWY+PGE6c3BQci8+PGE6Ym9keVByLz48YTpsc3RTdHlsZS8+PGE6c3R5bGU+PGE6bG5SZWYgaWR4PSIxIj48YTpzY2hlbWVDbHIgdmFsPSJhY2NlbnQxIi8+PC9hOmxuUmVmPjxhOmZpbGxSZWYgaWR4PSIzIj48YTpzY2hlbWVDbHIgdmFsPSJhY2NlbnQxIi8+PC9hOmZpbGxSZWY+PGE6ZWZmZWN0UmVmIGlkeD0iMiI+PGE6c2NoZW1lQ2xyIHZhbD0iYWNjZW50MSIvPjwvYTplZmZlY3RSZWY+PGE6Zm9udFJlZiBpZHg9Im1pbm9yIj48YTpzY2hlbWVDbHIgdmFsPSJsdDEiLz48L2E6Zm9udFJlZj48L2E6c3R5bGU+PC9hOnNwRGVmPjxhOmxuRGVmPjxhOnNwUHIvPjxhOmJvZHlQci8+PGE6bHN0U3R5bGUvPjxhOnN0eWxlPjxhOmxuUmVmIGlkeD0iMiI+PGE6c2NoZW1lQ2xyIHZhbD0iYWNjZW50MSIvPjwvYTpsblJlZj48YTpmaWxsUmVmIGlkeD0iMCI+PGE6c2NoZW1lQ2xyIHZhbD0iYWNjZW50MSIvPjwvYTpmaWxsUmVmPjxhOmVmZmVjdFJlZiBpZHg9IjEiPjxhOnNjaGVtZUNsciB2YWw9ImFjY2VudDEiLz48L2E6ZWZmZWN0UmVmPjxhOmZvbnRSZWYgaWR4PSJtaW5vciI+PGE6c2NoZW1lQ2xyIHZhbD0idHgxIi8+PC9hOmZvbnRSZWY+PC9hOnN0eWxlPjwvYTpsbkRlZj48L2E6b2JqZWN0RGVmYXVsdHM+PGE6ZXh0cmFDbHJTY2hlbWVMc3QvPjwvYTp0aGVtZT5QSwMEFAAAAAAAAAAAAFX0BJRaBAAAWgQAAA0AAAB4bC9zdHlsZXMueG1sPD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9InllcyI/Pg0KPHN0eWxlU2hlZXQgeG1sbnM9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9zcHJlYWRzaGVldG1sLzIwMDYvbWFpbiIgeG1sbnM6dnQ9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L2RvY1Byb3BzVlR5cGVzIj48bnVtRm10cyBjb3VudD0iMSI+PG51bUZtdCBudW1GbXRJZD0iNTYiIGZvcm1hdENvZGU9IiZxdW90O+S4iuWNiC/kuIvljYggJnF1b3Q7aGgmcXVvdDvmmYImcXVvdDttbSZxdW90O+WIhiZxdW90O3NzJnF1b3Q756eSICZxdW90OyIvPjwvbnVtRm10cz48Zm9udHMgY291bnQ9IjEiPjxmb250PjxzeiB2YWw9IjEyIi8+PGNvbG9yIHRoZW1lPSIxIi8+PG5hbWUgdmFsPSJDYWxpYnJpIi8+PGZhbWlseSB2YWw9IjIiLz48c2NoZW1lIHZhbD0ibWlub3IiLz48L2ZvbnQ+PC9mb250cz48ZmlsbHMgY291bnQ9IjIiPjxmaWxsPjxwYXR0ZXJuRmlsbCBwYXR0ZXJuVHlwZT0ibm9uZSIvPjwvZmlsbD48ZmlsbD48cGF0dGVybkZpbGwgcGF0dGVyblR5cGU9ImdyYXkxMjUiLz48L2ZpbGw+PC9maWxscz48Ym9yZGVycyBjb3VudD0iMSI+PGJvcmRlcj48bGVmdC8+PHJpZ2h0Lz48dG9wLz48Ym90dG9tLz48ZGlhZ29uYWwvPjwvYm9yZGVyPjwvYm9yZGVycz48Y2VsbFN0eWxlWGZzIGNvdW50PSIxIj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iMCIvPjwvY2VsbFN0eWxlWGZzPjxjZWxsWGZzIGNvdW50PSIxIj48eGYgbnVtRm10SWQ9IjAiIGZvbnRJZD0iMCIgZmlsbElkPSIwIiBib3JkZXJJZD0iMCIgeGZJZD0iMCIgYXBwbHlOdW1iZXJGb3JtYXQ9IjEiLz48L2NlbGxYZnM+PGNlbGxTdHlsZXMgY291bnQ9IjEiPjxjZWxsU3R5bGUgbmFtZT0iTm9ybWFsIiB4ZklkPSIwIiBidWlsdGluSWQ9IjAiLz48L2NlbGxTdHlsZXM+PGR4ZnMgY291bnQ9IjAiLz48dGFibGVTdHlsZXMgY291bnQ9IjAiIGRlZmF1bHRUYWJsZVN0eWxlPSJUYWJsZVN0eWxlTWVkaXVtOSIgZGVmYXVsdFBpdm90U3R5bGU9IlBpdm90U3R5bGVNZWRpdW00Ii8+PC9zdHlsZVNoZWV0PlBLAwQUAAAAAAAAAAAAiGAfhnsCAAB7AgAAGAAAAHhsL3dvcmtzaGVldHMvc2hlZXQxLnhtbDw/eG1sIHZlcnNpb249IjEuMCIgZW5jb2Rpbmc9IlVURi04IiBzdGFuZGFsb25lPSJ5ZXMiPz4NCjx3b3Jrc2hlZXQgeG1sbnM9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9zcHJlYWRzaGVldG1sLzIwMDYvbWFpbiIgeG1sbnM6cj0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL29mZmljZURvY3VtZW50LzIwMDYvcmVsYXRpb25zaGlwcyI+PGRpbWVuc2lvbiByZWY9IkExOkIzIi8+PHNoZWV0Vmlld3M+PHNoZWV0VmlldyB3b3JrYm9va1ZpZXdJZD0iMCIvPjwvc2hlZXRWaWV3cz48c2hlZXREYXRhPjxyb3cgcj0iMSI+PGMgcj0iQTEiIHQ9InN0ciI+PHY+bmFtZTwvdj48L2M+PGMgcj0iQjEiIHQ9InN0ciI+PHY+cXR5PC92PjwvYz48L3Jvdz48cm93IHI9IjIiPjxjIHI9IkEyIiB0PSJzdHIiPjx2PlBlbjwvdj48L2M+PGMgcj0iQjIiPjx2PjM8L3Y+PC9jPjwvcm93Pjxyb3cgcj0iMyI+PGMgcj0iQTMiIHQ9InN0ciI+PHY+SW5rPC92PjwvYz48YyByPSJCMyI+PHY+MTI8L3Y+PC9jPjwvcm93Pjwvc2hlZXREYXRhPjxpZ25vcmVkRXJyb3JzPjxpZ25vcmVkRXJyb3IgbnVtYmVyU3RvcmVkQXNUZXh0PSIxIiBzcXJlZj0iQTE6QjMiLz48L2lnbm9yZWRFcnJvcnM+PC93b3Jrc2hlZXQ+UEsDBBQAAAAAAAAAAABggACBiAMAAIgDAAAPAAAAeGwvbWV0YWRhdGEueG1sPD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiIHN0YW5kYWxvbmU9InllcyI/Pg0KPG1ldGFkYXRhIHhtbG5zPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvc3ByZWFkc2hlZXRtbC8yMDA2L21haW4iIHhtbG5zOnhscmQ9Imh0dHA6Ly9zY2hlbWFzLm1pY3Jvc29mdC5jb20vb2ZmaWNlL3NwcmVhZHNoZWV0bWwvMjAxNy9yaWNoZGF0YSIgeG1sbnM6eGRhPSJodHRwOi8vc2NoZW1hcy5taWNyb3NvZnQuY29tL29mZmljZS9zcHJlYWRzaGVldG1sLzIwMTcvZHluYW1pY2FycmF5Ij4KICA8bWV0YWRhdGFUeXBlcyBjb3VudD0iMSI+CiAgICA8bWV0YWRhdGFUeXBlIG5hbWU9IlhMREFQUiIgbWluU3VwcG9ydGVkVmVyc2lvbj0iMTIwMDAwIiBjb3B5PSIxIiBwYXN0ZUFsbD0iMSIgcGFzdGVWYWx1ZXM9IjEiIG1lcmdlPSIxIiBzcGxpdEZpcnN0PSIxIiByb3dDb2xTaGlmdD0iMSIgY2xlYXJGb3JtYXRzPSIxIiBjbGVhckNvbW1lbnRzPSIxIiBhc3NpZ249IjEiIGNvZXJjZT0iMSIgY2VsbE1ldGE9IjEiLz4KICA8L21ldGFkYXRhVHlwZXM+CiAgPGZ1dHVyZU1ldGFkYXRhIG5hbWU9IlhMREFQUiIgY291bnQ9IjEiPgogICAgPGJrPgogICAgICA8ZXh0THN0PgogICAgICAgIDxleHQgdXJpPSJ7YmRiYjhjZGMtZmExZS00OTZlLWE4NTctM2MzZjMwYzAyOWMzfSI+CiAgICAgICAgICA8eGRhOmR5bmFtaWNBcnJheVByb3BlcnRpZXMgZkR5bmFtaWM9IjEiIGZDb2xsYXBzZWQ9IjAiLz4KICAgICAgICA8L2V4dD4KICAgICAgPC9leHRMc3Q+CiAgICA8L2JrPgogIDwvZnV0dXJlTWV0YWRhdGE+CiAgPGNlbGxNZXRhZGF0YSBjb3VudD0iMSI+CiAgICA8Yms+CiAgICAgIDxyYyB0PSIxIiB2PSIwIi8+CiAgICA8L2JrPgogIDwvY2VsbE1ldGFkYXRhPgo8L21ldGFkYXRhPlBLAwQUAAAAAAAAAAAAZ7pqMEIBAABCAQAADwAAAHhsL3dvcmtib29rLnhtbDw/eG1sIHZlcnNpb249IjEuMCIgZW5jb2Rpbmc9IlVURi04IiBzdGFuZGFsb25lPSJ5ZXMiPz4NCjx3b3JrYm9vayB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3NwcmVhZHNoZWV0bWwvMjAwNi9tYWluIiB4bWxuczpyPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzIj48d29ya2Jvb2tQciBjb2RlTmFtZT0iVGhpc1dvcmtib29rIi8+PHNoZWV0cz48c2hlZXQgbmFtZT0iU2hlZXQxIiBzaGVldElkPSIxIiByOmlkPSJySWQxIi8+PC9zaGVldHM+PC93b3JrYm9vaz5QSwMEFAAAAAAAAAAAAEpqEflMAgAATAIAAAsAAABfcmVscy8ucmVsczw/eG1sIHZlcnNpb249IjEuMCIgZW5jb2Rpbmc9IlVURi04IiBzdGFuZGFsb25lPSJ5ZXMiPz4NCjxSZWxhdGlvbnNoaXBzIHhtbG5zPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvcGFja2FnZS8yMDA2L3JlbGF0aW9uc2hpcHMiPjxSZWxhdGlvbnNoaXAgSWQ9InJJZDIiIFR5cGU9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wYWNrYWdlLzIwMDYvcmVsYXRpb25zaGlwcy9tZXRhZGF0YS9jb3JlLXByb3BlcnRpZXMiIFRhcmdldD0iZG9jUHJvcHMvY29yZS54bWwiLz48UmVsYXRpb25zaGlwIElkPSJySWQzIiBUeXBlPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzL2V4dGVuZGVkLXByb3BlcnRpZXMiIFRhcmdldD0iZG9jUHJvcHMvYXBwLnhtbCIvPjxSZWxhdGlvbnNoaXAgSWQ9InJJZDEiIFR5cGU9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMvb2ZmaWNlRG9jdW1lbnQiIFRhcmdldD0ieGwvd29ya2Jvb2sueG1sIi8+PC9SZWxhdGlvbnNoaXBzPlBLAwQUAAAAAAAAAAAAixNIGDICAAAyAgAAEAAAAGRvY1Byb3BzL2FwcC54bWw8P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJVVEYtOCIgc3RhbmRhbG9uZT0ieWVzIj8+DQo8UHJvcGVydGllcyB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL29mZmljZURvY3VtZW50LzIwMDYvZXh0ZW5kZWQtcHJvcGVydGllcyIgeG1sbnM6dnQ9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L2RvY1Byb3BzVlR5cGVzIj48QXBwbGljYXRpb24+U2hlZXRKUzwvQXBwbGljYXRpb24+PEhlYWRpbmdQYWlycz48dnQ6dmVjdG9yIHNpemU9IjIiIGJhc2VUeXBlPSJ2YXJpYW50Ij48dnQ6dmFyaWFudD48dnQ6bHBzdHI+V29ya3NoZWV0czwvdnQ6bHBzdHI+PC92dDp2YXJpYW50Pjx2dDp2YXJpYW50Pjx2dDppND4xPC92dDppND48L3Z0OnZhcmlhbnQ+PC92dDp2ZWN0b3I+PC9IZWFkaW5nUGFpcnM+PFRpdGxlc09mUGFydHM+PHZ0OnZlY3RvciBzaXplPSIxIiBiYXNlVHlwZT0ibHBzdHIiPjx2dDpscHN0cj5TaGVldDE8L3Z0Omxwc3RyPjwvdnQ6dmVjdG9yPjwvVGl0bGVzT2ZQYXJ0cz48L1Byb3BlcnRpZXM+UEsDBBQAAAAAAAAAAADWknwRWgEAAFoBAAARAAAAZG9jUHJvcHMvY29yZS54bWw8P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJVVEYtOCIgc3RhbmRhbG9uZT0ieWVzIj8+DQo8Y3A6Y29yZVByb3BlcnRpZXMgeG1sbnM6Y3A9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wYWNrYWdlLzIwMDYvbWV0YWRhdGEvY29yZS1wcm9wZXJ0aWVzIiB4bWxuczpkYz0iaHR0cDovL3B1cmwub3JnL2RjL2VsZW1lbnRzLzEuMS8iIHhtbG5zOmRjdGVybXM9Imh0dHA6Ly9wdXJsLm9yZy9kYy90ZXJtcy8iIHhtbG5zOmRjbWl0eXBlPSJodHRwOi8vcHVybC5vcmcvZGMvZGNtaXR5cGUvIiB4bWxuczp4c2k9Imh0dHA6Ly93d3cudzMub3JnLzIwMDEvWE1MU2NoZW1hLWluc3RhbmNlIi8+UEsDBBQAAAAAAAAAAACo12qAFQgAABUIAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbDw/eG1sIHZlcnNpb249IjEuMCIgZW5jb2Rpbmc9IlVURi04IiBzdGFuZGFsb25lPSJ5ZXMiPz4NCjxUeXBlcyB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3BhY2thZ2UvMjAwNi9jb250ZW50LXR5cGVzIiB4bWxuczp4c2Q9Imh0dHA6Ly93d3cudzMub3JnLzIwMDEvWE1MU2NoZW1hIiB4bWxuczp4c2k9Imh0dHA6Ly93d3cudzMub3JnLzIwMDEvWE1MU2NoZW1hLWluc3RhbmNlIj48RGVmYXVsdCBFeHRlbnNpb249InhtbCIgQ29udGVudFR5cGU9ImFwcGxpY2F0aW9uL3htbCIvPjxEZWZhdWx0IEV4dGVuc2lvbj0iYmluIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24vdm5kLm1zLWV4Y2VsLnNoZWV0LmJpbmFyeS5tYWNyb0VuYWJsZWQubWFpbiIvPjxEZWZhdWx0IEV4dGVuc2lvbj0idm1sIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24vdm5kLm9wZW54bWxmb3JtYXRzLW9mZmljZWRvY3VtZW50LnZtbERyYXdpbmciLz48RGVmYXVsdCBFeHRlbnNpb249ImRhdGEiIENvbnRlbnRUeXBlPSJhcHBsaWNhdGlvbi92bmQub3BlbnhtbGZvcm1hdHMtb2ZmaWNlZG9jdW1lbnQubW9kZWwrZGF0YSIvPjxEZWZhdWx0IEV4dGVuc2lvbj0iYm1wIiBDb250ZW50VHlwZT0iaW1hZ2UvYm1wIi8+PERlZmF1bHQgRXh0ZW5zaW9uPSJwbmciIENvbnRlbnRUeXBlPSJpbWFnZS9wbmciLz48RGVmYXVsdCBFeHRlbnNpb249ImdpZiIgQ29udGVudFR5cGU9ImltYWdlL2dpZiIvPjxEZWZhdWx0IEV4dGVuc2lvbj0iZW1mIiBDb250ZW50VHlwZT0iaW1hZ2UveC1lbWYiLz48RGVmYXVsdCBFeHRlbnNpb249IndtZiIgQ29udGVudFR5cGU9ImltYWdlL3gtd21mIi8+PERlZmF1bHQgRXh0ZW5zaW9uPSJqcGciIENvbnRlbnRUeXBlPSJpbWFnZS9qcGVnIi8+PERlZmF1bHQgRXh0ZW5zaW9uPSJqcGVnIiBDb250ZW50VHlwZT0iaW1hZ2UvanBlZyIvPjxEZWZhdWx0IEV4dGVuc2lvbj0idGlmIiBDb250ZW50VHlwZT0iaW1hZ2UvdGlmZiIvPjxEZWZhdWx0IEV4dGVuc2lvbj0idGlmZiIgQ29udGVudFR5cGU9ImltYWdlL3RpZmYiLz48RGVmYXVsdCBFeHRlbnNpb249InBkZiIgQ29udGVudFR5cGU9ImFwcGxpY2F0aW9uL3BkZiIvPjxEZWZhdWx0IEV4dGVuc2lvbj0icmVscyIgQ29udGVudFR5cGU9ImFwcGxpY2F0aW9uL3ZuZC5vcGVueG1sZm9ybWF0cy1wYWNrYWdlLnJlbGF0aW9uc2hpcHMreG1sIi8+PE92ZXJyaWRlIFBhcnROYW1lPSIveGwvd29ya2Jvb2sueG1sIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24vdm5kLm9wZW54bWxmb3JtYXRzLW9mZmljZWRvY3VtZW50LnNwcmVhZHNoZWV0bWwuc2hlZXQubWFpbit4bWwiLz48T3ZlcnJpZGUgUGFydE5hbWU9Ii94bC93b3Jrc2hlZXRzL3NoZWV0MS54bWwiIENvbnRlbnRUeXBlPSJhcHBsaWNhdGlvbi92bmQub3BlbnhtbGZvcm1hdHMtb2ZmaWNlZG9jdW1lbnQuc3ByZWFkc2hlZXRtbC53b3Jrc2hlZXQreG1sIi8+PE92ZXJyaWRlIFBhcnROYW1lPSIveGwvdGhlbWUvdGhlbWUxLnhtbCIgQ29udGVudFR5cGU9ImFwcGxpY2F0aW9uL3ZuZC5vcGVueG1sZm9ybWF0cy1vZmZpY2Vkb2N1bWVudC50aGVtZSt4bWwiLz48T3ZlcnJpZGUgUGFydE5hbWU9Ii94bC9zdHlsZXMueG1sIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24vdm5kLm9wZW54bWxmb3JtYXRzLW9mZmljZWRvY3VtZW50LnNwcmVhZHNoZWV0bWwuc3R5bGVzK3htbCIvPjxPdmVycmlkZSBQYXJ0TmFtZT0iL2RvY1Byb3BzL2NvcmUueG1sIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24vdm5kLm9wZW54bWxmb3JtYXRzLXBhY2thZ2UuY29yZS1wcm9wZXJ0aWVzK3htbCIvPjxPdmVycmlkZSBQYXJ0TmFtZT0iL2RvY1Byb3BzL2FwcC54bWwiIENvbnRlbnRUeXBlPSJhcHBsaWNhdGlvbi92bmQub3BlbnhtbGZvcm1hdHMtb2ZmaWNlZG9jdW1lbnQuZXh0ZW5kZWQtcHJvcGVydGllcyt4bWwiLz48T3ZlcnJpZGUgUGFydE5hbWU9Ii94bC9tZXRhZGF0YS54bWwiIENvbnRlbnRUeXBlPSJhcHBsaWNhdGlvbi92bmQub3BlbnhtbGZvcm1hdHMtb2ZmaWNlZG9jdW1lbnQuc3ByZWFkc2hlZXRtbC5zaGVldE1ldGFkYXRhK3htbCIvPjwvVHlwZXM+UEsBAgAAFAAAAAAAAAAAAKQBhLi1AgAAtQIAABoAAAAAAAAAAAAAAAAAAAAAAHhsL19yZWxzL3dvcmtib29rLnhtbC5yZWxzUEsBAgAAFAAAAAAAAAAAADAPiGveHQAA3h0AABMAAAAAAAAAAAAAAAAA7QIAAHhsL3RoZW1lL3RoZW1lMS54bWxQSwECAAAUAAAAAAAAAAAAVfQElFoEAABaBAAADQAAAAAAAAAAAAAAAAD8IAAAeGwvc3R5bGVzLnhtbFBLAQIAABQAAAAAAAAAAACIYB+GewIAAHsCAAAYAAAAAAAAAAAAAAAAAIElAAB4bC93b3Jrc2hlZXRzL3NoZWV0MS54bWxQSwECAAAUAAAAAAAAAAAAYIAAgYgDAACIAwAADwAAAAAAAAAAAAAAAAAyKAAAeGwvbWV0YWRhdGEueG1sUEsBAgAAFAAAAAAAAAAAAGe6ajBCAQAAQgEAAA8AAAAAAAAAAAAAAAAA5ysAAHhsL3dvcmtib29rLnhtbFBLAQIAABQAAAAAAAAAAABKahH5TAIAAEwCAAALAAAAAAAAAAAAAAAAAFYtAABfcmVscy8ucmVsc1BLAQIAABQAAAAAAAAAAACLE0gYMgIAADICAAAQAAAAAAAAAAAAAAAAAMsvAABkb2NQcm9wcy9hcHAueG1sUEsBAgAAFAAAAAAAAAAAANaSfBFaAQAAWgEAABEAAAAAAAAAAAAAAAAAKzIAAGRvY1Byb3BzL2NvcmUueG1sUEsBAgAAFAAAAAAAAAAAAKjXaoAVCAAAFQgAABMAAAAAAAAAAAAAAAAAtDMAAFtDb250ZW50X1R5cGVzXS54bWxQSwUGAAAAAAoACgB7AgAA+jsAAAAA',
            },
            varies: true,
        },
    },
];
