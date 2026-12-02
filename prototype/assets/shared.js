// Shared link page (/<shortcode>): a read-only copy of someone's input and result.
// States: view · password · expired · not found · other tool (not in this prototype).
(function () {
    'use strict';
    const J = JsonLib,
        P = Proto,
        L = LibraryData,
        $ = (id) => document.getElementById(id);
    const main = $('shared');
    const now = Date.now();
    const code = location.pathname.split('/').filter(Boolean).pop() || '';

    // ---------- Find the link ----------
    const rec = L.load(P.store, now).data.shared.find((x) => x.code === code);
    const taskOf = (t) => L.TASK[t] || ['JSON', 'hgi-source-code'];

    // ---------- Small helpers ----------
    const ago = (t) => {
        const s = (now - t) / 1000;
        if (s < 60) return 'just now';
        if (s < 3600) return `${Math.round(s / 60)} min ago`;
        if (s < 86400) return `${Math.round(s / 3600)} h ago`;
        const d = Math.round(s / 86400);
        return `${d} day${d === 1 ? '' : 's'} ago`;
    };
    const until = (t) => {
        if (t === Infinity) return 'Never expires';
        const s = (t - now) / 1000;
        if (s < 3600) return `Expires in ${Math.max(1, Math.round(s / 60))} min`;
        if (s < 86400) return `Expires in ${Math.round(s / 3600)} h`;
        const d = Math.round(s / 86400);
        return `Expires in ${d} day${d === 1 ? '' : 's'}`;
    };
    const bytes = (n) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);
    const sha256 = async (s) =>
        [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
    const btnOutline =
        'inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-white/15 dark:bg-transparent dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-white';
    const btnPrimary =
        'inline-flex h-8 items-center gap-1.5 rounded-lg btn-primary bg-brand-50 px-3 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30 dark:hover:bg-brand-500/20';

    // Centered message card for every non-view state
    function stateCard(icon, tone, title, body, extra = '') {
        main.innerHTML = `<div class="grid min-h-full place-items-center p-6">
            <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-soft dark:border-white/10 dark:bg-zinc-900">
                <span class="mx-auto grid size-14 place-items-center rounded-2xl ${tone}"><i class="hgi-stroke ${icon} text-2xl"></i></span>
                <h1 class="mt-4 text-lg font-semibold text-slate-900 dark:text-white">${title}</h1>
                <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-300">${body}</p>
                ${extra}
            </div></div>`;
    }
    const toolsLink = `<a href="home.html" class="mt-6 inline-flex h-9 items-center gap-2 rounded-lg btn-primary bg-brand-50 px-4 text-sm font-semibold text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30 dark:hover:bg-brand-500/20"><i class="hgi-stroke hgi-home-01"></i>Go to DevTools</a>`;

    // ---------- Code view with line numbers (same look as the workspace) ----------
    const GUTTER =
        'w-11 shrink-0 select-none border-r border-slate-100 bg-slate-50 dark:border-white/5 dark:bg-[#1d1d20]';
    // numbers=false when "Wrap lines" is on (same rule as the workspace: wrapping hides the line numbers)
    function codeBlock(html, wrap = false, numbers = true) {
        const rows = html
            .split('\n')
            .map(
                (line, i) =>
                    `<div class="flex">${numbers ? `<span class="sticky left-0 ${GUTTER} pr-2 text-right text-xs leading-6 text-slate-400 dark:text-slate-500" aria-hidden="true">${i + 1}</span>` : ''}<span class="min-w-0 flex-1 px-3 ${wrap ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : 'whitespace-pre'}">${line || ' '}</span></div>`,
            )
            .join('');
        return `<div class="relative min-h-full ${wrap ? '' : 'min-w-max'} font-mono text-[13px] leading-6">${numbers ? `<div class="pointer-events-none absolute inset-y-0 left-0 ${GUTTER}" aria-hidden="true"></div>` : ''}<div class="relative py-3">${rows}</div></div>`;
    }
    const plain = (s) => J.escHtml(s);

    // ---------- Result for each task (read-only versions of the workspace output) ----------
    function result(task, text, opts = {}) {
        if (task === 'escape') {
            const s = JSON.stringify(text);
            return {
                code: `<span class="tok-str">${plain(s)}</span>`,
                forceWrap: true,
                copy: s,
                file: 'escaped.txt',
            };
        }
        if (task === 'unescape') {
            const t = text.trim();
            const s = JSON.parse(t.startsWith('"') ? t : `"${t}"`);
            return { code: plain(s), forceWrap: true, copy: s, file: 'text.txt' };
        }
        const v = task === 'from-toon' ? J.fromTOON(text) : JSON.parse(text);
        const fmt = (x) => J.format(x, opts.indent ?? 2, !!opts.sort);
        switch (task) {
            case 'minify': {
                const s = J.minify(v);
                return { code: J.highlight(s), forceWrap: true, copy: s, file: 'minified.json' };
            }
            case 'schema': {
                const s = JSON.stringify(J.generateSchema(v), null, 2);
                return { code: J.highlight(s), copy: s, file: 'schema.json' };
            }
            case 'tree':
                return {
                    html: `<div class="tree p-4 font-mono text-[13px] leading-6">${J.tree(v)}</div>`,
                    copy: fmt(v),
                    file: 'data.json',
                };
            case 'typescript': {
                const s = J.toTypeScript(v, opts.root || 'Root');
                return {
                    code: plain(s).replace(
                        /\b(export|interface|type)\b/g,
                        '<span class="tok-bool">$1</span>',
                    ),
                    copy: s,
                    file: `${opts.root || 'Root'}.ts`,
                };
            }
            case 'yaml': {
                const s = J.toYAML(v);
                return {
                    code: plain(s).replace(
                        /^(\s*-?\s*)([\w."-]+):/gm,
                        '$1<span class="tok-key">$2</span>:',
                    ),
                    copy: s,
                    file: 'data.yaml',
                };
            }
            case 'xml': {
                const s = J.toXML(v);
                return {
                    code: plain(s).replace(
                        /(&lt;\/?)([\w.-]+)/g,
                        '$1<span class="tok-key">$2</span>',
                    ),
                    copy: s,
                    file: 'data.xml',
                };
            }
            case 'toon': {
                const s = J.toTOON(v);
                return { code: plain(s), copy: s, file: 'data.toon' };
            }
            case 'csv': {
                const s = J.toCSV(v);
                return { code: plain(s), copy: s, file: 'data.csv' };
            }
            default: {
                const s = fmt(v);
                return { code: J.highlight(s), copy: s, file: 'formatted.json' };
            } // format, validate, inspect, from-toon
        }
    }

    // ---------- Differences for a shared Compare ----------
    const KIND = {
        added: ['Added', 'hgi-plus-sign', 'border-l-brand-500'],
        removed: ['Removed', 'hgi-delete-02', 'border-l-rose-500'],
        changed: ['Changed', 'hgi-edit-02', 'border-l-amber-500'],
        moved: ['Reordered', 'hgi-sorting-01', 'border-l-sky-500'],
    };
    function differences(a, b, opts = {}) {
        const changes = J.diff(JSON.parse(a), JSON.parse(b), {
            ignoreOrder: opts.ignoreOrder ?? true,
            ignoreCase: !!opts.ignoreCase,
        });
        const val = (v) =>
            `<code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-white/10">${J.escHtml(JSON.stringify(v))}</code>`;
        const report = changes
            .map(
                (c) =>
                    `${KIND[c.kind][0].padEnd(9)} ${c.path}${c.kind === 'changed' ? `: ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}` : c.kind === 'added' ? `: ${JSON.stringify(c.to)}` : c.kind === 'removed' ? `: ${JSON.stringify(c.from)}` : ''}`,
            )
            .join('\n');
        const html = changes.length
            ? `<ul>${changes
                  .map((c) => {
                      const [label, icon, bar] = KIND[c.kind];
                      const detail =
                          c.kind === 'added'
                              ? `New value ${val(c.to)}`
                              : c.kind === 'removed'
                                ? `Was ${val(c.from)}`
                                : c.kind === 'moved'
                                  ? 'Key order changed'
                                  : `${val(c.from)} <i class="hgi-stroke hgi-arrow-right-02 mx-1 text-slate-400"></i> ${val(c.to)}`;
                      return `<li class="flex flex-col gap-1 border-l-4 border-t border-t-slate-100 px-4 py-3 first:border-t-0 dark:border-t-white/5 ${bar}"><span class="flex items-center gap-3"><span class="inline-flex w-24 shrink-0 items-center gap-1.5 text-xs font-semibold"><i class="hgi-stroke ${icon}"></i>${label}</span><code class="truncate font-mono text-xs">${J.escHtml(c.path)}</code></span><span class="break-all pl-[6.75rem] text-sm text-slate-600 dark:text-slate-300">${detail}</span></li>`;
                  })
                  .join('')}</ul>`
            : `<p class="p-6 text-center text-sm text-slate-500">No differences — both versions are the same.</p>`;
        return {
            html,
            copy: report || 'No differences',
            file: 'differences.txt',
            count: changes.length,
        };
    }

    // ---------- The read-only view ----------
    // A pane like the workspace ones: header · body · footer (status, lines · size, Wrap lines)
    const bodies = {}; // id → { code, forceWrap, wrapOn } for code panes, so Wrap lines can redraw them
    const paintBody = (id) => {
        const b = bodies[id];
        $(`${id}-body`).innerHTML = codeBlock(b.code, b.forceWrap || b.wrapOn, !b.wrapOn);
    };
    const STATUS = {
        ok: (t) =>
            `<span class="inline-flex items-center gap-1.5 font-medium text-brand-700 dark:text-brand-400"><i class="hgi-stroke hgi-checkmark-circle-02 text-sm"></i>${t}</span>`,
        err: (t) =>
            `<span class="inline-flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400"><i class="hgi-stroke hgi-alert-circle text-sm"></i>${t}</span>`,
        info: (t, icon = 'hgi-view') =>
            `<span class="inline-flex items-center gap-1.5"><i class="hgi-stroke ${icon} text-sm"></i>${t}</span>`,
    };
    const linesLabel = (t) => {
        const n = t.split('\n').length;
        return `${n} line${n === 1 ? '' : 's'}`;
    };
    const sizeMeta = (text) =>
        text ? `${linesLabel(text)} · ${bytes(new Blob([text]).size)}` : '';
    function pane(id, title, badge, body, actions, heightClass, footer) {
        if (body.code != null)
            bodies[id] = { code: body.code, forceWrap: !!body.forceWrap, wrapOn: !!body.wrapOn };
        const wrapToggle =
            body.code != null
                ? `<label class="flex cursor-pointer items-center gap-1.5"><input type="checkbox" data-wrap="${id}" ${body.wrapOn ? 'checked' : ''} class="size-3.5 rounded border-slate-300 accent-brand-600" /> Wrap lines</label>`
                : '';
        return `<section class="flex ${heightClass} min-h-[320px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft dark:border-white/10 dark:bg-zinc-900" aria-labelledby="${id}-h">
            <div class="flex h-11 shrink-0 items-center gap-2 border-b border-slate-200 pl-4 pr-2 dark:border-white/10">
                <h2 id="${id}-h" class="mr-auto flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">${badge}${title}</h2>${actions}
            </div>
            <div id="${id}-body" class="scroll-thin min-h-0 flex-1 overflow-auto" tabindex="0" aria-label="${title}">${body.code != null ? codeBlock(body.code, body.forceWrap || body.wrapOn, !body.wrapOn) : body.html}</div>
            <div class="flex shrink-0 items-center gap-3 border-t border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                ${footer.status}<span class="ml-auto">${footer.meta || ''}</span>${wrapToggle}
            </div></section>`;
    }
    function render(r, legacy) {
        const [label, icon] = taskOf(r.task);
        const isCompare = r.task === 'compare';
        const kind =
            r.task === 'escape' || r.task === 'unescape'
                ? 'text'
                : r.task === 'from-toon'
                  ? 'toon'
                  : 'json';
        const inputCode = kind === 'json' ? J.highlight(r.content) : plain(r.content);
        let res;
        try {
            res = isCompare
                ? differences(r.content, r.contentB, r.opts?.cmp)
                : result(r.task, r.content, r.opts);
        } catch (e) {
            res = {
                html: `<p class="p-6 text-sm text-rose-600 dark:text-rose-400">This shared input couldn’t be processed: ${J.escHtml(e.message)}</p>`,
                copy: '',
                file: 'result.txt',
                failed: true,
            };
        }
        // Footer status for an input, like the workspace's "Valid JSON"
        const inputStatus = (text, k = kind) => {
            if (k === 'text') return STATUS.info('Text', 'hgi-text');
            if (k === 'toon') return STATUS.ok('Valid TOON');
            const p = J.parse(text);
            return p.ok ? STATUS.ok('Valid JSON') : STATUS.err(`Problem on line ${p.error.line}`);
        };
        const resultFooter = {
            status: res.failed ? STATUS.err('Couldn’t process') : STATUS.info('Read-only copy'),
            meta:
                res.count != null
                    ? `${res.count} difference${res.count === 1 ? '' : 's'}`
                    : sizeMeta(res.copy),
        };
        const title = r.title || 'Shared JSON';
        const views = r.views + 1;
        const soon = r.expires !== Infinity && r.expires - now < 3600e3; // under an hour left: highlight it
        // Small labeled tags instead of one dense line
        // wide=true: only on wider screens, so the title keeps its room on phones
        const tag = (
            iconName,
            text,
            tone = 'border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300',
            tip = '',
            wide = false,
        ) =>
            `<span class="${wide ? 'hidden sm:inline-flex' : 'inline-flex'} shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${tone}"${tip ? ` title="${tip}"` : ''}><i class="hgi-stroke ${iconName}"></i>${text}</span>`;
        const copyBtn = (what) =>
            `<button type="button" data-copy="${what}" class="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5" title="Copy"><i class="hgi-stroke hgi-copy-01 text-sm"></i><span class="hidden sm:inline">Copy</span></button>`;
        const dlBtn = `<button type="button" data-download class="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5" title="Download"><i class="hgi-stroke hgi-download-01 text-sm"></i><span class="hidden sm:inline">Download</span></button>`;
        const badge = (l, cls) =>
            `<span class="grid size-5 place-items-center rounded-md text-[11px] font-bold ${cls}" aria-hidden="true">${l}</span>`;

        // ---- Slim toolbar: what this is (title + tags), when, and the two actions ----
        const bar = $('shared-bar');
        bar.hidden = false;
        bar.innerHTML = `<div class="flex h-12 items-center gap-3 px-3 sm:px-4">
            <div class="flex min-w-0 flex-1 items-center gap-2">
                <h1 class="min-w-0 truncate text-sm font-semibold text-slate-900 dark:text-white" title="${J.escHtml(title)}">${J.escHtml(title)}</h1>
                <span class="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto">
                    ${tag(icon, label, 'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300', 'The tool and task used for the result')}
                    ${tag('hgi-view', 'Read-only', undefined, 'You can view and copy, but not change the original', true)}
                    ${tag('hgi-clock-01', until(r.expires), soon ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300' : undefined, '', true)}
                    ${r.protected ? tag('hgi-square-lock-02', 'Password', undefined, '', true) : ''}
                </span>
                <span class="hidden shrink-0 text-xs text-slate-500 lg:inline dark:text-slate-400">Shared ${ago(r.created)} · ${views} view${views === 1 ? '' : 's'}</span>
            </div>
            <div class="flex shrink-0 items-center gap-2">
                <button type="button" data-copy-link class="${btnOutline}" title="Copy this page’s link"><i class="hgi-stroke hgi-link-01 text-sm"></i><span class="hidden sm:inline">Copy link</span></button>
                <button type="button" data-open-ws class="${btnPrimary}" title="Opens your own editable copy in the JSON workspace — the original stays unchanged"><i class="hgi-stroke hgi-pencil-edit-02 text-sm"></i>Edit a copy</button>
            </div>
        </div>`;
        bar.onclick = (e) => main.onclick(e); // same actions as the buttons in the panes

        main.innerHTML = `<div class="space-y-3">
            ${legacy ? `<p class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"><i class="hgi-stroke hgi-information-circle mt-px text-sm"></i>This link was created before the prototype stored shared content, so it shows your current workspace input instead. Links you create from now on show exactly what was shared.</p>` : ''}
            ${
                isCompare
                    ? `<div class="grid gap-3 md:grid-cols-2">
                        ${pane('a', 'Original version', badge('A', 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-200'), { code: J.highlight(r.content) }, copyBtn('a'), 'h-[55dvh]', { status: inputStatus(r.content), meta: sizeMeta(r.content) })}
                        ${pane('b', 'Changed version', badge('B', 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'), { code: J.highlight(r.contentB || '') }, copyBtn('b'), 'h-[55dvh]', { status: inputStatus(r.contentB || ''), meta: sizeMeta(r.contentB || '') })}
                   </div>
                   ${pane('r', 'Compare', `<i class="hgi-stroke hgi-git-compare text-base text-brand-600 dark:text-brand-400"></i>`, { html: res.html }, copyBtn('result') + dlBtn, 'h-[55dvh]', resultFooter)}`
                    : `<div class="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                        ${pane('a', kind === 'json' ? 'Shared JSON' : kind === 'toon' ? 'Shared TOON' : 'Shared text', `<i class="hgi-stroke ${kind === 'text' ? 'hgi-text' : kind === 'toon' ? 'hgi-layers-01' : 'hgi-source-code'} text-base text-brand-600 dark:text-brand-400"></i>`, { code: inputCode, wrapOn: true }, copyBtn('a'), 'h-[calc(100dvh-8rem-2px)]', { status: inputStatus(r.content), meta: sizeMeta(r.content) })}
                        ${pane('r', label, `<i class="hgi-stroke ${icon} text-base text-brand-600 dark:text-brand-400"></i>`, res.code != null ? { code: res.code, forceWrap: res.forceWrap } : { html: res.html }, copyBtn('result') + dlBtn, 'h-[calc(100dvh-8rem-2px)]', resultFooter)}
                   </div>`
            }
        </div>`;

        // Wrap lines per pane (on = wrap long lines and hide the line numbers, as in the workspace)
        main.onchange = (e) => {
            const id = e.target.dataset.wrap;
            if (!id) return;
            bodies[id].wrapOn = e.target.checked;
            paintBody(id);
        };
        main.onclick = (e) => {
            const t = e.target.closest('button');
            if (!t) return;
            if (t.dataset.copyLink != null) P.copy(location.href, 'Link copied');
            if (t.dataset.copy)
                P.copy(
                    t.dataset.copy === 'a'
                        ? r.content
                        : t.dataset.copy === 'b'
                          ? r.contentB
                          : res.copy,
                    t.dataset.copy === 'result' ? 'Result copied' : 'Input copied',
                );
            if (t.dataset.download != null) P.download(res.copy, res.file, 'text/plain');
            if (t.dataset.openWs != null) {
                // Your own editable copy: load it into the workspace with the same task
                P.store.set(isCompare ? 'proto-cmp-left' : 'proto-json-input', r.content);
                if (isCompare) P.store.set('proto-cmp-right', r.contentB || '');
                P.store.set('proto-json-task', r.task);
                location.href = `index.html#${r.task}`;
            }
        };
        document.addEventListener('keydown', (e) => {
            if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
                e.preventDefault();
                P.copy(res.copy, 'Result copied');
            }
        });
        document.title = `${title} · Shared · DevTools`;
        countView();
    }

    // Count one view per browser session, for links stored in this browser
    function countView() {
        const key = `proto-viewed-${code}`;
        try {
            if (sessionStorage.getItem(key)) return;
            sessionStorage.setItem(key, '1');
        } catch {
            return;
        }
        const all = P.store.get('proto-shared', []);
        const mine = all.find((s) => s.code === code);
        if (mine) {
            mine.views = (mine.views || 0) + 1;
            P.store.set('proto-shared', all);
        }
    }

    // ---------- Password ----------
    function askPassword(r) {
        const title = 'This link is <span class="whitespace-nowrap">password-protected</span>';
        stateCard(
            'hgi-square-lock-02',
            'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
            title,
            'Enter the password the person who shared it gave you.',
            `<form id="pw-form" class="mt-6 text-left" novalidate>
                <label for="pw" class="text-sm font-medium">Password</label>
                <span class="relative mt-1.5 block">
                    <input id="pw" type="password" autocomplete="current-password" required class="h-10 w-full rounded-lg border border-slate-200 bg-white pl-3 pr-10 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-zinc-800" aria-describedby="pw-error" />
                    <button type="button" id="pw-toggle" class="absolute right-1 top-1 grid size-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/5" aria-label="Show password"><i class="hgi-stroke hgi-view text-base"></i></button>
                </span>
                <p id="pw-error" class="mt-1.5 hidden text-xs text-rose-600 dark:text-rose-400" role="alert"></p>
                <button type="submit" class="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg btn-primary bg-brand-50 text-sm font-semibold text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30 dark:hover:bg-brand-500/20"><i class="hgi-stroke hgi-square-unlock-02"></i>Unlock</button>
            </form>`,
        );
        const pw = $('pw'),
            err = $('pw-error');
        pw.focus();
        $('pw-toggle').onclick = () => {
            const show = pw.type === 'password';
            pw.type = show ? 'text' : 'password';
            $('pw-toggle').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
            $('pw-toggle').querySelector('i').className =
                `hgi-stroke ${show ? 'hgi-view-off' : 'hgi-view'} text-base`;
        };
        $('pw-form').onsubmit = async (e) => {
            e.preventDefault();
            if (!pw.value) {
                err.textContent = 'Enter the password to continue.';
                err.classList.remove('hidden');
                return;
            }
            if ((await sha256(pw.value)) === r.pwHash) {
                try {
                    sessionStorage.setItem(`proto-unlocked-${code}`, '1');
                } catch {
                    /* ignore */
                }
                show(r);
            } else {
                err.textContent =
                    'That password isn’t right. Check with the person who shared the link.';
                err.classList.remove('hidden');
                pw.select();
                pw.classList.remove('shake');
                void pw.offsetWidth;
                pw.classList.add('shake');
            }
        };
    }

    // ---------- Decide what to show ----------
    function show(r, legacy = false) {
        render(r, legacy);
    }
    function start() {
        if (!rec)
            return stateCard(
                'hgi-unlink-02',
                'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
                'This link doesn’t exist',
                `Check that <code class="font-mono">${J.escHtml(location.host + (window.SHARE_BASE || '/') + code)}</code> was copied correctly. It may also have been removed by the person who shared it.`,
                toolsLink,
            );
        if (rec.expires <= now)
            return stateCard(
                'hgi-clock-01',
                'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
                'This link has expired',
                `${rec.title ? `“${J.escHtml(rec.title)}” is` : 'It’s'} no longer available — shared links stop working after their expiry date, or when the owner revokes them. Ask them for a new link.`,
                toolsLink,
            );
        if (rec.tool && rec.tool !== 'JSON')
            return stateCard(
                'hgi-information-circle',
                'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400',
                `A shared ${J.escHtml(rec.tool)} link`,
                'Only the JSON pages are part of this prototype, so this shared item can’t be shown yet.',
                toolsLink,
            );
        let r = rec,
            legacy = false;
        if (!r.content) {
            // made before Share stored content
            legacy = true;
            r = {
                ...r,
                content:
                    P.store.get('proto-json-input', '') ||
                    JSON.stringify({ order: { id: 'ORD-10482', total: 129.5 } }, null, 2),
                contentB: P.store.get('proto-cmp-right', ''),
            };
        }
        let unlocked = false;
        try {
            unlocked = !!sessionStorage.getItem(`proto-unlocked-${code}`);
        } catch {
            /* ignore */
        }
        if (r.protected && r.pwHash && !unlocked) return askPassword(r);
        show(r, legacy);
    }
    start();
})();
