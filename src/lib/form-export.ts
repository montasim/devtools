import {
    answerNames,
    hasAnswer,
    hasLength,
    hasOptions,
    hasPlaceholder,
    optionsIn,
    type FieldType,
    type FormDesign,
    type FormFieldDef,
} from '@/lib/form-fields';

export const FORM_FORMATS = ['HTML', 'React + Zod', 'JSON Schema'] as const;

export type FormFormat = (typeof FORM_FORMATS)[number];

const PHONE = '[+\\d\\s.\\(\\)\\-]{6,20}';

const INPUT_TYPES: Partial<Record<FieldType, string>> = {
    text: 'text',
    email: 'email',
    phone: 'tel',
    website: 'url',
    number: 'number',
    date: 'date',
    time: 'time',
};

type Named = FormFieldDef & { name: string };

const named = ({ fields }: FormDesign): Named[] => {
    const names = answerNames(fields);
    return fields.map((field) => ({
        ...field,
        label: field.label.trim(),
        hint: field.hint.trim(),
        name: names[field.id] ?? field.id,
    }));
};

const escaped = (text: string) =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const quoted = (text: string) =>
    `'${JSON.stringify(text).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`;

type Markup = {
    text: (value: string) => string;
    attribute: (name: string, value: string | number) => string;
    flag: (name: string) => string;
    names: Record<'class' | 'for' | 'minlength' | 'maxlength', string>;
    close: string;
};

const HTML_MARKUP: Markup = {
    text: escaped,
    attribute: (name, value) => ` ${name}="${escaped(String(value))}"`,
    flag: (name) => ` ${name}`,
    names: { class: 'class', for: 'for', minlength: 'minlength', maxlength: 'maxlength' },
    close: '>',
};

const REACT_MARKUP: Markup = {
    text: (value) => (/[{}<>&"'\\]/.test(value) ? `{${quoted(value)}}` : value),
    attribute: (name, value) =>
        typeof value === 'number'
            ? ` ${name}={${value}}`
            : /["&\\\n]/.test(value)
              ? ` ${name}={${quoted(value)}}`
              : ` ${name}="${value}"`,
    flag: (name) => ` ${name}`,
    names: { class: 'className', for: 'htmlFor', minlength: 'minLength', maxlength: 'maxLength' },
    close: ' />',
};

function limits(field: Named, { attribute, names }: Markup) {
    const [least, most] = hasLength(field.type)
        ? [names.minlength, names.maxlength]
        : field.type === 'number'
          ? ['min', 'max']
          : [];
    return [
        least && field.min !== undefined ? attribute(least, field.min) : '',
        most && field.max !== undefined ? attribute(most, field.max) : '',
    ].join('');
}

function fieldMarkup(field: Named, markup: Markup, after: string[] = []): string[] {
    const { text, attribute, flag, names, close } = markup;
    const { name, type } = field;
    const css = (value: string) => attribute(names.class, value);
    const label = `${text(field.label)}${field.required ? ` <span aria-hidden="true">*</span>` : ''}`;
    const required = field.required ? flag('required') : '';
    const hint = field.hint ? [`  <p id="${name}-hint"${css('hint')}>${text(field.hint)}</p>`] : [];
    const described = field.hint ? attribute('aria-describedby', `${name}-hint`) : '';
    if (type === 'section')
        return [
            `<h2>${text(field.label)}</h2>`,
            ...(field.hint ? [`<p${css('hint')}>${text(field.hint)}</p>`] : []),
        ];
    if (type === 'checkbox')
        return [
            `<div${css('field')}>`,
            `  <label${css('choice')}>`,
            `    <input type="checkbox" name="${name}" value="yes"${required}${described}${close}`,
            `    <span>${label}</span>`,
            '  </label>',
            ...hint,
            ...after,
            '</div>',
        ];
    if (type === 'single-choice' || type === 'multiple-choice') {
        const many = type === 'multiple-choice';
        const each = many ? (field.required ? attribute('data-group', name) : '') : required;
        return [
            `<fieldset${css('field')}${described}>`,
            `  <legend>${label}</legend>`,
            ...hint,
            ...optionsIn(field).flatMap((option) => [
                `  <label${css('choice')}>`,
                `    <input type="${many ? 'checkbox' : 'radio'}" name="${name}"${attribute('value', option)}${markup === HTML_MARKUP || !many ? each : ''}${close}`,
                `    <span>${text(option)}</span>`,
                '  </label>',
            ]),
            ...after,
            '</fieldset>',
        ];
    }
    const shared = `id="${name}" name="${name}"${required}${limits(field, markup)}${
        hasPlaceholder(type) && field.placeholder.trim()
            ? attribute('placeholder', field.placeholder.trim())
            : ''
    }${described}`;
    const control =
        type === 'long-text'
            ? [
                  `  <textarea ${shared}${attribute('rows', 4)}${close === '>' ? '></textarea>' : close}`,
              ]
            : type === 'dropdown'
              ? [
                    `  <select ${shared}>`,
                    '    <option value="">Choose…</option>',
                    ...optionsIn(field).map(
                        (option) =>
                            `    <option${attribute('value', option)}>${text(option)}</option>`,
                    ),
                    '  </select>',
                ]
              : [
                    `  <input type="${INPUT_TYPES[type] ?? 'text'}" ${shared}${
                        type === 'phone' ? attribute('pattern', PHONE) : ''
                    }${type === 'number' ? attribute('step', 'any') : ''}${close}`,
                ];
    return [
        `<div${css('field')}>`,
        `  <label ${names.for}="${name}">${label}</label>`,
        ...control,
        ...hint,
        ...after,
        '</div>',
    ];
}

const indented = (lines: string[], by: number) => lines.map((line) => ' '.repeat(by) + line);

const STYLES = `    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; background: #fff; color: #0f172a; font: 16px/1.5 system-ui, sans-serif; }
    form { display: grid; gap: 20px; max-width: 560px; margin: 0 auto; }
    h1, h2, p { margin: 0; }
    h1 { font-size: 24px; line-height: 1.25; }
    h2 { font-size: 18px; padding-top: 8px; }
    .field { display: grid; gap: 6px; min-width: 0; margin: 0; padding: 0; border: 0; }
    .field > label, legend { padding: 0; font-weight: 600; overflow-wrap: anywhere; }
    legend { margin-bottom: 6px; }
    .field > .choice, .choice { display: flex; gap: 8px; align-items: baseline; font-weight: 400; }
    .hint { color: #475569; font-size: 14px; }
    input:not([type="checkbox"], [type="radio"]), select, textarea {
      width: 100%; min-height: 44px; padding: 10px 12px; border: 1px solid #94a3b8; border-radius: 8px;
      background: #fff; color: inherit; font: inherit;
    }
    :focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }
    button { justify-self: start; min-height: 44px; padding: 10px 20px; border: 0; border-radius: 8px; background: #1d4ed8; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }`;

const GROUP_SCRIPT = `  <script>
    const boxes = [...document.querySelectorAll('[data-group]')];
    const check = () => {
      for (const box of boxes) {
        const group = boxes.filter((other) => other.name === box.name);
        const missing = box === group[0] && !group.some((other) => other.checked);
        box.setCustomValidity(missing ? 'Choose at least one.' : '');
      }
    };
    document.addEventListener('change', check);
    document.addEventListener('reset', () => setTimeout(check));
    check();
  </script>`;

const ANSWERS_SCRIPT = `  <script>
    document.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      const answers = {};
      for (const name of new Set(data.keys())) {
        const many = event.target.querySelector('fieldset [type="checkbox"][name="' + name + '"]');
        answers[name] = many ? data.getAll(name) : data.get(name);
      }
      document.querySelector('#answers')?.remove();
      const box = document.createElement('section');
      box.id = 'answers';
      box.setAttribute('role', 'status');
      box.style.cssText = 'max-width:560px;margin:24px auto 0;padding:16px;border-radius:8px;background:#f1f5f9';
      const title = document.createElement('strong');
      title.textContent = 'The form would send this';
      const text = document.createElement('pre');
      text.style.cssText = 'margin:8px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.6 ui-monospace,monospace';
      text.textContent = JSON.stringify(answers, null, 2);
      box.append(title, text);
      document.body.append(box);
      box.scrollIntoView({ block: 'nearest' });
    });
  </script>`;

const titleOf = (form: FormDesign) => form.title.trim() || 'Form';
const submitOf = (form: FormDesign) => form.submit.trim() || 'Submit';

export function formHtml(form: FormDesign, preview = false) {
    const fields = named(form);
    const grouped = fields.some((field) => field.type === 'multiple-choice' && field.required);
    const action = form.action.trim() ? ` action="${escaped(form.action.trim())}"` : '';
    return [
        '<!doctype html>',
        '<html lang="en">',
        '<head>',
        '  <meta charset="utf-8">',
        '  <meta name="viewport" content="width=device-width, initial-scale=1">',
        `  <title>${escaped(titleOf(form))}</title>`,
        '  <style>',
        STYLES,
        '  </style>',
        '</head>',
        '<body>',
        `  <form method="post"${action}>`,
        ...(form.title.trim() ? [`    <h1>${escaped(form.title.trim())}</h1>`] : []),
        ...fields.flatMap((field) => indented(fieldMarkup(field, HTML_MARKUP), 4)),
        `    <button type="submit">${escaped(submitOf(form))}</button>`,
        '  </form>',
        ...(grouped ? [GROUP_SCRIPT] : []),
        ...(preview ? [ANSWERS_SCRIPT] : []),
        '</body>',
        '</html>',
    ].join('\n');
}

function componentName(title: string) {
    const words = title
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .split(/[^A-Za-z0-9]+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join('')
        .replace(/^\d+/, '');
    const start = words.charAt(0).toUpperCase() + words.slice(1);
    return /Form$/.test(start) ? (start === 'Form' ? 'MyForm' : start) : `${start || 'My'}Form`;
}

function zodField(field: Named) {
    const needs = quoted(`${field.label} is required`);
    const optional = field.required ? '' : '.optional()';
    const list = `[${optionsIn(field).map(quoted).join(', ')}]`;
    const least = (text: string) =>
        field.min === undefined ? '' : `.min(${field.min}, ${quoted(text)})`;
    const most = (text: string) =>
        field.max === undefined ? '' : `.max(${field.max}, ${quoted(text)})`;
    switch (field.type) {
        case 'email':
            return `z.email('Enter an email address')${optional}`;
        case 'website':
            return `z.url({ protocol: /^https?$/, error: 'Enter a web address such as https://example.com' })${optional}`;
        case 'phone':
            return `z.string({ error: ${needs} }).regex(/^${PHONE}$/, 'Enter a phone number')${optional}`;
        case 'number':
            return `z.coerce.number({ error: 'Enter a number' })${least(`Use ${field.min} or more`)}${most(`Use ${field.max} or less`)}${optional}`;
        case 'date':
            return `z.iso.date('Enter a date')${optional}`;
        case 'time':
            return `z.iso.time('Enter a time')${optional}`;
        case 'dropdown':
        case 'single-choice':
            return `z.enum(${list}, { error: 'Choose one' })${optional}`;
        case 'multiple-choice':
            return `z.array(z.enum(${list}))${field.required ? `.min(1, 'Choose at least one')` : ''}`;
        case 'checkbox':
            return field.required ? `z.literal(true, { error: ${needs} })` : 'z.boolean()';
        default:
            return `z.string({ error: ${needs} }).trim()${field.required && !field.min ? `.min(1, ${needs})` : ''}${field.min ? least(`Use at least ${field.min} characters`) : ''}${most(`Use at most ${field.max} characters`)}${optional}`;
    }
}

const readAnswer = ({ name, type }: Named) =>
    type === 'multiple-choice'
        ? `data.getAll('${name}')`
        : type === 'checkbox'
          ? `data.has('${name}')`
          : `data.get('${name}') || undefined`;

export function formReact(form: FormDesign) {
    const component = componentName(form.title);
    const schema = `${component.charAt(0).toLowerCase()}${component.slice(1)}Schema`;
    const fields = named(form);
    const answers = fields.filter(hasAnswer);
    const { text } = REACT_MARKUP;
    return [
        `import { useState, type FormEvent } from 'react';`,
        `import { z } from 'zod';`,
        '',
        `export const ${schema} = z.object({`,
        ...answers.map((field) => `  ${field.name}: ${zodField(field)},`),
        '});',
        '',
        `export type ${component}Values = z.infer<typeof ${schema}>;`,
        '',
        `export function ${component}({ onSubmit }: { onSubmit: (values: ${component}Values) => void }) {`,
        '  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});',
        '',
        '  function submit(event: FormEvent<HTMLFormElement>) {',
        '    event.preventDefault();',
        '    const data = new FormData(event.currentTarget);',
        `    const result = ${schema}.safeParse({`,
        ...answers.map((field) => `      ${field.name}: ${readAnswer(field)},`),
        '    });',
        '    if (!result.success) {',
        '      setErrors(z.flattenError(result.error).fieldErrors);',
        '      return;',
        '    }',
        '    setErrors({});',
        '    onSubmit(result.data);',
        '  }',
        '',
        '  return (',
        '    <form onSubmit={submit} noValidate>',
        ...(form.title.trim() ? [`      <h1>${text(form.title.trim())}</h1>`] : []),
        ...fields.flatMap((field) =>
            indented(
                fieldMarkup(field, REACT_MARKUP, [
                    `  {errors.${field.name} ? <p role="alert">{errors.${field.name}[0]}</p> : null}`,
                ]),
                6,
            ),
        ),
        `      <button type="submit">${text(submitOf(form))}</button>`,
        '    </form>',
        '  );',
        '}',
        '',
    ].join('\n');
}

function schemaField(field: Named) {
    const about = {
        title: field.label,
        ...(field.hint ? { description: field.hint } : {}),
    };
    const filled = field.required ? { minLength: Math.max(1, field.min ?? 0) } : {};
    const optional = field.min !== undefined && !field.required ? { minLength: field.min } : {};
    switch (field.type) {
        case 'email':
            return { ...about, type: 'string', format: 'email' };
        case 'website':
            return {
                ...about,
                type: 'string',
                format: 'uri',
                pattern: '^[Hh][Tt][Tt][Pp][Ss]?://',
            };
        case 'phone':
            return { ...about, type: 'string', pattern: `^${PHONE}$` };
        case 'date':
            return { ...about, type: 'string', format: 'date' };
        case 'time':
            return {
                ...about,
                type: 'string',
                pattern: '^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d(\\.\\d+)?)?$',
            };
        case 'number':
            return {
                ...about,
                type: 'number',
                ...(field.min === undefined ? {} : { minimum: field.min }),
                ...(field.max === undefined ? {} : { maximum: field.max }),
            };
        case 'checkbox':
            return { ...about, type: 'boolean', ...(field.required ? { const: true } : {}) };
        case 'multiple-choice':
            return {
                ...about,
                type: 'array',
                items: { type: 'string', enum: optionsIn(field) },
                uniqueItems: true,
                ...(field.required ? { minItems: 1 } : {}),
            };
        default:
            return hasOptions(field.type)
                ? { ...about, type: 'string', enum: optionsIn(field) }
                : {
                      ...about,
                      type: 'string',
                      ...filled,
                      ...optional,
                      ...(field.max === undefined ? {} : { maxLength: field.max }),
                  };
    }
}

export function formJsonSchema(form: FormDesign) {
    const answers = named(form).filter(hasAnswer);
    const required = answers.filter((field) => field.required).map((field) => field.name);
    return JSON.stringify(
        {
            $schema: 'https://json-schema.org/draft/2020-12/schema',
            title: titleOf(form),
            type: 'object',
            properties: Object.fromEntries(
                answers.map((field) => [field.name, schemaField(field)]),
            ),
            ...(required.length ? { required } : {}),
            additionalProperties: false,
        },
        null,
        2,
    );
}

export const formCode = (form: FormDesign, format: FormFormat) =>
    format === 'HTML'
        ? formHtml(form)
        : format === 'React + Zod'
          ? formReact(form)
          : formJsonSchema(form);

export const formFile = (form: FormDesign, format: FormFormat) => {
    const name = componentName(form.title);
    const plain = name.replace(/(?<=[a-z0-9])(?=[A-Z])/g, '-').toLowerCase();
    return format === 'HTML'
        ? { name: `${plain}.html`, type: 'text/html' }
        : format === 'React + Zod'
          ? { name: `${plain}.tsx`, type: 'text/plain' }
          : { name: `${plain}.schema.json`, type: 'application/json' };
};

console.assert(
    componentName('Contact us') === 'ContactUsForm' &&
        componentName('Order form') === 'OrderForm' &&
        componentName('2026 survey') === 'SurveyForm' &&
        componentName('যোগাযোগ') === 'MyForm' &&
        componentName('form') === 'MyForm',
    'component names are valid and end in Form',
);
console.assert(quoted(`it's "a" \\ b`) === `'it\\'s "a" \\\\ b'`, 'text is quoted for code');
