export const LOOP_SECONDS = 5;

export const PRELUDE = String.raw`(() => {
const setup = __SETUP__;
const post = parent.postMessage.bind(parent);
const later = window.setTimeout.bind(window);
const now = performance.now.bind(performance);
const begun = now();
const send = (message) => post({ run: setup.run, ...message }, '*');
const MOST = 2000;
let queue = [];
let sent = 0;
let waiting = false;
let indent = 0;
const flush = () => {
  waiting = false;
  if (queue.length) send({ kind: 'lines', lines: queue });
  queue = [];
};
const push = (line) => {
  sent += 1;
  if (sent > MOST) return;
  queue.push(sent === MOST ? { level: 'warn', text: 'Only the first ' + MOST + ' lines are shown.' } : line);
  if (sent <= 50 || queue.length >= 100) flush();
  else if (!waiting) { waiting = true; later(flush, 0); }
};
const nameOf = (value) => { try { return value.constructor && value.constructor.name; } catch { return ''; } };
const show = (value, depth, seen) => {
  if (typeof value === 'string') return depth ? JSON.stringify(value) : value;
  if (typeof value === 'bigint') return value + 'n';
  if (typeof value === 'function') return '\u0192 ' + (value.name || 'anonymous') + '()';
  if (Object.is(value, -0)) return '-0';
  if (typeof value !== 'object' || value === null) return String(value);
  if (seen.includes(value)) return '[Circular]';
  if (value instanceof Error) return value.stack && value.stack.includes(value.message) ? value.stack.split('\n').filter((line) => !line.includes('about:srcdoc')).join('\n') : String(value);
  if (value instanceof Element) return value.cloneNode(false).outerHTML;
  if (value instanceof Node) return value.nodeName;
  if (value instanceof Date) return isNaN(value) ? 'Invalid Date' : value.toISOString();
  if (value instanceof RegExp) return String(value);
  if (value instanceof Promise) return 'Promise {}';
  const inside = [...seen, value];
  const list = Array.isArray(value) || ArrayBuffer.isView(value) && 'length' in value;
  const name = nameOf(value);
  if (inside.length > 5) return list ? '[\u2026]' : '{\u2026}';
  const cut = (items, total) => items.join(', ') + (total > items.length ? ', \u2026' + (total - items.length) + ' more' : '');
  const item = (one) => show(one, depth + 1, inside);
  if (list) return (Array.isArray(value) ? '' : name + '(' + value.length + ') ') + '[' + cut(Array.from(value).slice(0, 100).map(item), value.length) + ']';
  if (value instanceof Map) return 'Map(' + value.size + ') {' + cut([...value].slice(0, 100).map(([key, one]) => item(key) + ' => ' + item(one)), value.size) + '}';
  if (value instanceof Set) return 'Set(' + value.size + ') {' + cut([...value].slice(0, 100).map(item), value.size) + '}';
  const keys = Object.keys(value);
  const parts = keys.slice(0, 50).map((key) => {
    let one;
    try { one = item(value[key]); } catch { one = '\u2026'; }
    return (/^[\w$]+$/.test(key) ? key : JSON.stringify(key)) + ': ' + one;
  });
  return (name && name !== 'Object' ? name + ' ' : '') + (parts.length ? '{ ' + cut(parts, keys.length) + ' }' : '{}');
};
const text = (values) => {
  const parts = [...values];
  if (typeof parts[0] === 'string' && /%[sdifoOc]/.test(parts[0]) && parts.length > 1) {
    const first = parts.shift().replace(/%([sdifoOc%])/g, (mark, kind) => {
      if (kind === '%') return '%';
      if (!parts.length) return mark;
      const value = parts.shift();
      return kind === 'c' ? '' : kind === 'd' || kind === 'i' ? String(Math.trunc(Number(value))) : kind === 'f' ? String(Number(value)) : show(value, kind === 's' ? 0 : 1, []);
    });
    parts.unshift(first);
  }
  const all = parts.map((value) => show(value, 0, [])).join(' ');
  return '  '.repeat(indent) + (all.length > 10000 ? all.slice(0, 10000) + '\u2026' : all);
};
const place = (stack) => {
  const found = [...String(stack || '').matchAll(/(script\.js|about:srcdoc):(\d+)/g)].find((one) => one[1] === 'script.js' || one[2] !== '1');
  return found ? { file: found[1] === 'script.js' ? 'script.js' : 'index.html', line: Number(found[2]) } : {};
};
const say = (level) => (...values) => push({ level, text: text(values), ...place(new Error().stack) });
const table = (data, only) => {
  if (typeof data !== 'object' || data === null) return say('log')(data);
  const rows = (data instanceof Map ? [...data] : Array.isArray(data) || data instanceof Set ? [...data].map((row, at) => [at, row]) : Object.entries(data)).slice(0, 200);
  const flat = rows.some(([, row]) => typeof row !== 'object' || row === null);
  const names = only || [...new Set(rows.flatMap(([, row]) => typeof row === 'object' && row !== null ? Object.keys(row) : []))].slice(0, 20);
  const heads = ['(index)', ...names, ...(flat ? ['Value'] : [])];
  const cells = rows.map(([key, row]) => {
    const plain = typeof row !== 'object' || row === null;
    return [String(key), ...names.map((name) => plain || !(name in row) ? '' : show(row[name], 1, [])), ...(flat ? [plain ? show(row, 1, []) : ''] : [])];
  });
  const widths = heads.map((head, at) => Math.max(...[head, ...cells.map((row) => row[at])].map((cell) => [...cell].length)));
  const line = (row) => row.map((cell, at) => cell + ' '.repeat(widths[at] - [...cell].length)).join(' \u2502 ');
  push({ level: 'log', text: [line(heads), widths.map((width) => '\u2500'.repeat(width)).join('\u2500\u253c\u2500'), ...cells.map(line)].join('\n'), ...place(new Error().stack) });
};
const counts = {};
const timers = {};
Object.assign(console, {
  log: say('log'), info: say('info'), debug: say('log'), dir: say('log'), trace: say('log'),
  warn: say('warn'), error: say('error'), table,
  assert: (ok, ...values) => { if (!ok) say('error')('Assertion failed' + (values.length ? ':' : ''), ...values); },
  count: (label = 'default') => { counts[label] = (counts[label] || 0) + 1; say('log')(label + ': ' + counts[label]); },
  countReset: (label = 'default') => { counts[label] = 0; },
  time: (label = 'default') => { timers[label] = now(); },
  timeLog: (label = 'default') => say('log')(label + ': ' + (now() - (timers[label] ?? now())).toFixed(1) + ' ms'),
  timeEnd: (label = 'default') => { console.timeLog(label); delete timers[label]; },
  group: (...values) => { if (values.length) say('log')(...values); indent += 1; },
  groupEnd: () => { indent = Math.max(0, indent - 1); },
  clear: () => { flush(); send({ kind: 'clear' }); },
});
console.groupCollapsed = console.group;
window.alert = (value) => say('info')('alert: ' + value);
window.confirm = (value) => { say('info')('confirm: ' + value + ' (answered OK)'); return true; };
window.prompt = (value, fallback = null) => { say('info')('prompt: ' + value + ' (answered ' + show(fallback, 1, []) + ')'); return fallback; };
const store = () => {
  const kept = new Map();
  return Object.freeze({
    getItem: (key) => kept.has(String(key)) ? kept.get(String(key)) : null,
    setItem: (key, value) => { kept.set(String(key), String(value)); },
    removeItem: (key) => { kept.delete(String(key)); },
    clear: () => kept.clear(),
    key: (at) => [...kept.keys()][at] ?? null,
    get length() { return kept.size; },
  });
};
for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { value: store() });
let since = 0;
let turns = 0;
Object.defineProperty(window, '__devtoolsLoop', { value: (line) => {
  if (!since) { since = now(); later(() => { since = 0; }, 0); }
  turns += 1;
  if ((turns & 255) === 0 && now() - since > setup.seconds * 1000)
    throw new Error('Stopped after ' + setup.seconds + ' seconds: the loop on line ' + line + ' didn\u2019t end');
} });
addEventListener('error', (event) => {
  if (event.target instanceof Element) {
    push({ level: 'error', text: 'Couldn\u2019t load ' + (event.target.src || event.target.href || event.target.localName) });
    return;
  }
  const file = /script\.js/.test(event.filename) ? 'script.js' : 'index.html';
  push({ level: 'error', text: event.message.replace(/Failed to execute '\w+' on '\w+': /, ''), ...(event.lineno > 1 || file === 'script.js' ? { file, line: event.lineno } : place(event.error && event.error.stack)) });
}, true);
addEventListener('unhandledrejection', (event) => push({ level: 'error', text: 'Unhandled promise rejection: ' + show(event.reason, 0, []) }));
addEventListener('securitypolicyviolation', (event) => push({ level: 'error', text: 'Blocked: ' + (event.blockedURI || 'a request') + '. The preview has no network; add scripts and styles under Libraries.' }));
addEventListener('click', (event) => {
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!link || link.getAttribute('href').startsWith('#')) return;
  event.preventDefault();
  push({ level: 'info', text: 'Links don\u2019t open in the preview: ' + link.getAttribute('href') });
});
addEventListener('click', (event) => {
  const button = event.target instanceof Element ? event.target.closest('button, input') : null;
  if (event.defaultPrevented || !button || !button.form || !['submit', 'image'].includes(button.type)) return;
  event.preventDefault();
  if (!button.form.noValidate && !button.formNoValidate && !button.form.reportValidity()) return;
  const submit = new SubmitEvent('submit', { bubbles: true, cancelable: true, submitter: button });
  if (button.form.dispatchEvent(submit)) push({ level: 'info', text: 'Forms don\u2019t send in the preview' });
});
addEventListener('message', (event) => { if (event.data === setup.run + ':ping') send({ kind: 'pong' }); });
const finish = () => { flush(); send({ kind: 'done', ms: now() - begun }); };
send({ kind: 'start' });
if (setup.css) {
  const style = document.createElement('style');
  style.textContent = setup.css;
  document.head.append(style);
}
Object.defineProperty(window, '__devtoolsRun', { configurable: true, value: () => {
  delete window.__devtoolsRun;
  const code = setup.js;
  if (!code) return finish();
  const script = document.createElement('script');
  script.text = code + '\n//# sourceURL=script.js';
  if (document.currentScript) document.currentScript.replaceWith(script);
  else document.documentElement.append(script);
  finish();
} });
addEventListener('load', () => { if (window.__devtoolsRun) window.__devtoolsRun(); });
})();`;
