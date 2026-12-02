// JSON workspace page: one input, many tasks, live result.
(function () {
    'use strict';
    const J = window.JsonLib,
        P = window.Proto;
    const $ = (id) => document.getElementById(id);

    const SAMPLE = {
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
    const SAMPLE_TOON = J.toTOON(SAMPLE);
    const SAMPLE_TEXT = 'Line one\nShe said "hello" — then left.\tTabbed.';
    const SAMPLE_ESCAPED = JSON.stringify(SAMPLE_TEXT);
    const SAMPLE_SCHEMA = JSON.stringify(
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
    // Compare samples: an older (A) and newer (B) version of a config
    const CMP_A = {
        app: 'shop',
        version: 3,
        features: { darkMode: true, beta: false },
        limits: { users: 50, storageGb: 10 },
        regions: ['eu', 'us'],
        owner: 'Ada',
    };
    const CMP_B = {
        app: 'shop',
        version: 4,
        features: { darkMode: true, beta: true, ai: 'preview' },
        limits: { users: 100, storageGb: 10 },
        regions: ['eu', 'us', 'apac'],
    };

    // ---------- Task catalogue (grouped by intent, described in plain language) ----------
    const GROUPS = [
        { name: 'Clean up', tasks: ['format', 'minify'] },
        { name: 'Check', tasks: ['validate', 'schema'] }, // Compare is reached from the Workspace · Compare switch
        { name: 'Explore', tasks: ['tree', 'inspect'] },
        { name: 'Convert JSON to…', tasks: ['typescript', 'yaml', 'csv', 'xml', 'toon', 'escape'] },
        { name: 'Convert to JSON', tasks: ['from-toon', 'unescape'] },
    ];
    const TASKS = {
        format: {
            label: 'Format',
            desc: 'Make it readable with indentation',
            icon: 'hgi-text-indent',
            input: 'json',
        },
        minify: {
            label: 'Minify',
            desc: 'Remove spaces to make it smaller',
            icon: 'hgi-minimize-01',
            input: 'json',
        },
        validate: {
            label: 'Validate',
            desc: 'Find and explain syntax errors',
            icon: 'hgi-checkmark-circle-02',
            input: 'json',
        },
        compare: {
            label: 'Compare',
            desc: 'See what changed between two versions',
            icon: 'hgi-git-compare',
            input: 'json',
            two: true,
        },
        schema: {
            label: 'Schema',
            desc: 'Create a schema or check against one',
            icon: 'hgi-shield-01',
            input: 'json',
        },
        tree: {
            label: 'Tree view',
            desc: 'Browse nested data step by step',
            icon: 'hgi-hierarchy-square-01',
            input: 'json',
        },
        inspect: {
            label: 'Inspect',
            desc: 'See types, paths, size and depth',
            icon: 'hgi-search-list-01',
            input: 'json',
        },
        typescript: {
            label: 'TypeScript',
            desc: 'Generate interfaces from the data',
            icon: 'hgi-typescript-01',
            input: 'json',
        },
        yaml: { label: 'YAML', desc: 'For config files', icon: 'hgi-file-script', input: 'json' },
        csv: {
            label: 'CSV',
            desc: 'For spreadsheets (needs a list)',
            icon: 'hgi-table-02',
            input: 'json',
        },
        xml: {
            label: 'XML',
            desc: 'For older systems and feeds',
            icon: 'hgi-code-square',
            input: 'json',
        },
        toon: {
            label: 'TOON',
            desc: 'Compact format for AI prompts',
            icon: 'hgi-layers-01',
            input: 'json',
        },
        escape: {
            label: 'Escaped string',
            desc: 'Put text safely inside a JSON string',
            icon: 'hgi-quotes',
            input: 'text',
        },
        'from-toon': {
            label: 'From TOON',
            desc: 'Turn TOON back into JSON',
            icon: 'hgi-exchange-01',
            input: 'toon',
        },
        unescape: {
            label: 'Unescape string',
            desc: 'Turn \\n and \\" back into plain text',
            icon: 'hgi-left-to-right-block-quote',
            input: 'text',
        },
    };
    const ORDER = GROUPS.flatMap((g) => g.tasks);
    const INPUT_COPY = {
        json: {
            title: 'Your JSON',
            icon: 'hgi-source-code',
            sub: 'Type, paste or drop a .json file',
            placeholder: '{ "paste": "your JSON here" }',
        },
        toon: {
            title: 'Your TOON',
            icon: 'hgi-layers-01',
            sub: 'Paste TOON text to convert it to JSON',
            placeholder: 'name: Ada\ntags[2]: math,code',
        },
        text: {
            title: 'Your text',
            icon: 'hgi-text',
            sub: 'Any text — quotes, new lines and tabs are fine',
            placeholder: 'Paste any text here',
        },
    };

    // ---------- State ----------
    const state = {
        task: TASKS[location.hash.slice(1)]
            ? location.hash.slice(1)
            : P.store.get('proto-json-task', 'format'),
        lastTask: P.store.get('proto-json-last-task', 'format'), // where "Workspace" takes you back to from Compare
        indent: P.store.get('proto-json-indent', 2),
        sort: false,
        outWrap: P.store.get('proto-json-outwrap', false),
        root: 'Root',
        schemaMode: 'generate',
        schemaText: SAMPLE_SCHEMA,
        result: null, // { copy, filename, mime }
        lastError: null,
        cmp: { view: 'list', ignoreOrder: true, ignoreCase: false, filter: null },
    };
    const input = $('input');
    const inputB = $('input-b'); // Compare's "changed" version
    inputB.value = P.store.get('proto-cmp-right', '');
    let hlSync = () => {};
    const docKey = (task) => (TASKS[task]?.two ? 'proto-cmp-left' : 'proto-json-input');
    let docLoaded = false; // the editor is filled on the first setTask

    // ---------- Task picker ----------
    const QUICK = ['format', 'minify', 'validate', 'tree', 'typescript', 'yaml'];
    function buildPicker() {
        // Full menu: every task, grouped by intent, each with a one-line description
        // Three balanced columns: [Clean up, Check] [Convert JSON to…] [Explore, Convert to JSON]
        const cols = [[0, 1], [3], [2, 4]];
        $('task-menu').innerHTML = `
            <div class="border-b border-slate-100 p-2 dark:border-white/5">
                <label class="relative block"><span class="sr-only">Filter tasks</span>
                    <i class="hgi-stroke hgi-search-01 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"></i>
                    <input type="search" id="task-filter" placeholder="Filter ${ORDER.length} tasks… e.g. “csv” or “types”" autocomplete="off" class="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-white/5" />
                </label>
            </div>
            <div class="p-2">
            <div class="grid gap-x-2 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">${cols
                .map(
                    (c) =>
                        `<div data-task-col class="space-y-3">${c
                            .map((gi) => GROUPS[gi])
                            .map(
                                (g) => `
            <div role="group" aria-label="${g.name}" data-task-group>
                <p class="mb-1 px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">${g.name}</p>
                ${g.tasks
                    .map((id) => {
                        const t = TASKS[id];
                        return `
                <a href="#${id}" role="menuitemradio" data-task="${id}" title="${t.desc}" data-q="${`${t.label} ${t.desc} ${g.name}`.toLowerCase()}" class="group flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm outline-none hover:bg-slate-100 focus-visible:bg-slate-100 aria-checked:bg-brand-50 dark:hover:bg-white/5 dark:focus-visible:bg-white/5 dark:aria-checked:bg-brand-500/10">
                    <i class="hgi-stroke ${t.icon} mt-0.5 text-base text-slate-500 group-aria-checked:text-brand-600 dark:text-slate-400 dark:group-aria-checked:text-brand-400"></i>
                    <span class="min-w-0"><span class="block text-slate-800 group-aria-checked:text-brand-700 dark:text-slate-200 dark:group-aria-checked:text-brand-300">${t.label}</span>
                    <span class="block text-xs text-slate-500 dark:text-slate-400">${t.desc}</span></span></a>`;
                    })
                    .join('')}
            </div>`,
                            )
                            .join('')}</div>`,
                )
                .join('')}</div>
            <p id="task-empty" hidden class="px-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">No task matches that. Try “convert”, “check” or a format name like “yaml”.</p>
            </div>
            <div class="border-t border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-white/5 dark:text-slate-400">
                Your input stays when you switch tasks.
            </div>`;
    }

    // Chip row: the common tasks, plus the active task when it was picked from "More".
    // The active task is always shown exactly once, as the highlighted chip.
    function renderChips(active) {
        // In Compare mode no chip is active (Compare lives in the mode switch); picking a chip returns to Workspace
        const ids = QUICK.includes(active) || active === 'compare' ? QUICK : [...QUICK, active];
        $('task-chips').innerHTML = ids
            .map(
                (id) =>
                    `<a href="#${id}" data-task="${id}" title="${TASKS[id].desc}" aria-current="${id === active}" class="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 aria-[current=true]:bg-brand-50 aria-[current=true]:font-semibold aria-[current=true]:text-brand-700 aria-[current=true]:ring-1 aria-[current=true]:ring-inset aria-[current=true]:ring-brand-200 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white dark:aria-[current=true]:bg-brand-500/10 dark:aria-[current=true]:text-brand-300 dark:aria-[current=true]:ring-brand-500/30"><i class="hgi-stroke ${TASKS[id].icon} text-sm"></i>${TASKS[id].label}</a>`,
            )
            .join('');
        $('task-chips')
            .querySelector('[aria-current="true"]')
            ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    // ---------- Task menu open/close (click, Esc, outside click, arrow keys) ----------
    const menu = $('task-menu'),
        menuBtn = $('task-btn');
    const visibleTasks = () => [...menu.querySelectorAll('[data-task]')].filter((a) => !a.hidden);
    function filterTasks() {
        const q = $('task-filter').value.trim().toLowerCase();
        menu.querySelectorAll('[data-task]').forEach(
            (a) => (a.hidden = !!q && !a.dataset.q.includes(q)),
        );
        menu.querySelectorAll('[data-task-group]').forEach(
            (g) => (g.hidden = !g.querySelector('[data-task]:not([hidden])')),
        );
        menu.querySelectorAll('[data-task-col]').forEach(
            (c) => (c.hidden = !c.querySelector('[data-task-group]:not([hidden])')),
        );
        $('task-empty').hidden = visibleTasks().length > 0;
    }
    function openMenu(open) {
        menu.hidden = !open;
        menuBtn.setAttribute('aria-expanded', String(open));
        if (open) {
            $('task-filter').value = '';
            filterTasks();
            $('task-filter').focus();
        }
    }
    menuBtn.addEventListener('click', () => openMenu(menu.hidden));
    document.addEventListener('click', (e) => {
        if (!menu.hidden && !e.target.closest?.('#task-menu, #task-btn')) openMenu(false);
    });
    menu.addEventListener('input', (e) => {
        if (e.target.id === 'task-filter') filterTasks();
    });
    menu.addEventListener('keydown', (e) => {
        const items = visibleTasks();
        const filter = $('task-filter');
        const i = items.indexOf(document.activeElement);
        if (e.key === 'Escape') {
            openMenu(false);
            menuBtn.focus();
        }
        if (e.key === 'Enter' && document.activeElement === filter && items[0]) {
            e.preventDefault();
            items[0].click();
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const next = e.key === 'ArrowDown' ? (i < 0 ? 0 : i + 1) : i - 1;
            if (next < 0) filter.focus();
            else items[Math.min(next, items.length - 1)]?.focus();
        }
    });

    // ---------- Result transitions ----------
    // A frozen copy of the old result eases out (and slightly away) while the new one eases in from the
    // other side, so switching task or view is one continuous motion instead of a cut.
    // dir: 1 = moved forward (content comes from the right), -1 = moved back, 0 = in place (fade up).
    let ghost = null;
    function transitionOutput(dir, update) {
        const out = $('output');
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || !out.offsetParent)
            return update();
        ghost?.remove();
        ghost = out.cloneNode(true);
        ghost.removeAttribute('id');
        ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
        ghost.setAttribute('aria-hidden', 'true');
        Object.assign(ghost.style, {
            position: 'absolute',
            left: `${out.offsetLeft}px`,
            top: `${out.offsetTop}px`,
            width: `${out.clientWidth}px`,
            height: `${out.clientHeight}px`,
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: '2',
        });
        out.parentElement.appendChild(ghost);
        ghost.scrollTop = out.scrollTop;
        ghost.scrollLeft = out.scrollLeft;
        update();
        const dx = dir * 20,
            g = ghost;
        g.animate(
            [
                { opacity: 1, transform: 'none', filter: 'blur(0)' },
                {
                    opacity: 0,
                    transform: `translate(${-dx}px, ${dir ? 0 : -6}px)`,
                    filter: 'blur(4px)',
                },
            ],
            { duration: 240, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' },
        ).onfinish = () => {
            g.remove();
            if (ghost === g) ghost = null;
        };
        out.animate(
            [
                {
                    opacity: 0,
                    transform: `translate(${dx}px, ${dir ? 0 : 8}px)`,
                    filter: 'blur(4px)',
                },
                { opacity: 1, transform: 'none', filter: 'blur(0)' },
            ],
            { duration: 460, delay: 70, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' },
        );
    }

    function setTask(id, { push = true } = {}) {
        if (!TASKS[id]) return;
        const prevTask = state.task;
        // Entering or leaving Compare: keep each mode's own text
        if (!docLoaded || docKey(prevTask) !== docKey(id)) {
            if (docLoaded) P.store.set(docKey(prevTask), input.value);
            input.value = P.store.get(docKey(id), '');
            docLoaded = true;
        }
        state.task = id;
        P.store.set('proto-json-task', id);
        if (id !== 'compare') {
            state.lastTask = id;
            P.store.set('proto-json-last-task', id);
        }
        if (push && location.hash.slice(1) !== id) history.replaceState(null, '', `#${id}`);
        menu.querySelectorAll('[data-task]').forEach((a) =>
            a.setAttribute('aria-checked', String(a.dataset.task === id)),
        );
        renderChips(id);
        // Mode switch: Compare when comparing, Workspace for every other task
        document.querySelectorAll('#mode-switch [data-mode]').forEach((a) => {
            const on = (a.dataset.mode === 'compare') === (id === 'compare');
            on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
        });
        $('mode-switch').querySelector('[data-mode="workspace"]').href = `#${state.lastTask}`;
        const t = TASKS[id],
            copy = INPUT_COPY[t.input];
        // Compare: the input side splits into Original (A) on top and Changed (B) below
        const two = !!t.two;
        $('panes').toggleAttribute('data-compare', two);
        // Moving between modes: "Open in Workspace" on A/B while comparing; "Compare ▾" on JSON tasks
        $('btn-a-to-ws').classList.toggle('hidden', !two);
        $('to-compare-wrap').classList.toggle('hidden', two || t.input !== 'json');
        $('cmp-middle').classList.toggle('hidden', !two);
        $('cmp-middle').classList.toggle('flex', two);
        $('btn-sample').classList.toggle('hidden', two); // Sample lives in the middle strip while comparing
        $('btn-sample').classList.toggle('inline-flex', !two);
        $('b-block').classList.toggle('hidden', !two);
        $('b-block').classList.toggle('flex', two);
        $('a-badge').classList.toggle('hidden', !two);
        $('a-badge').classList.toggle('grid', two);
        $('input-heading').textContent = two ? 'Original version' : copy.title;
        $('input-icon').className =
            `hgi-stroke ${copy.icon} text-base text-brand-600 dark:text-brand-400`;
        $('input-icon').classList.toggle('hidden', two); // in Compare the A badge labels this side instead
        input.placeholder = two ? '{ "paste": "the older version here" }' : copy.placeholder;
        $('output-title').textContent = t.label;
        $('output-icon').className =
            `hgi-stroke ${t.icon} text-base text-brand-600 dark:text-brand-400`;
        $('output-sub').textContent = t.desc;
        // The result moves in from the side of the task you picked (later task → from the right)
        const order = Object.keys(TASKS);
        const first = !prevTask || prevTask === id;
        const dir = first ? 0 : order.indexOf(id) > order.indexOf(prevTask) ? 1 : -1;
        if (first) {
            renderOptions();
            render();
        } else
            transitionOutput(dir, () => {
                renderOptions();
                render();
            });
    }

    // ---------- Options per task ----------
    const seg = (name, value, items) =>
        `<div data-pill="rounded bg-white shadow-sm dark:bg-zinc-700" class="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-white/10 dark:bg-white/5" role="radiogroup" aria-label="${name}">${items.map(([v, l]) => `<button type="button" role="radio" aria-checked="${String(v) === String(value)}" data-opt="${name}" data-val="${v}" class="rounded px-2 py-1 font-medium text-slate-600 aria-checked:bg-white aria-checked:text-slate-900 aria-checked:shadow-sm dark:text-slate-400 dark:aria-checked:bg-zinc-700 dark:aria-checked:text-white">${l}</button>`).join('')}</div>`;
    function renderOptions() {
        const box = $('options');
        let html = '';
        switch (state.task) {
            case 'format':
                html = `<span class="flex items-center gap-2"><span class="text-slate-500 dark:text-slate-400">Indent</span>${seg(
                    'indent',
                    state.indent,
                    [
                        [2, '2'],
                        [4, '4'],
                        ['tab', 'Tab'],
                    ],
                )}</span>
                        <label class="flex cursor-pointer items-center gap-1.5" title="Sort object keys alphabetically"><input type="checkbox" data-opt="sort" ${state.sort ? 'checked' : ''} class="size-3.5 accent-brand-600" /><span>Sort keys</span></label>`;
                break;
            case 'typescript':
                html = `<label class="flex items-center gap-2"><span class="text-slate-500 dark:text-slate-400">Type name</span><input data-opt="root" value="${J.escHtml(state.root)}" class="h-7 w-28 rounded-md border border-slate-200 bg-white px-2 font-mono focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-zinc-800" /></label>`;
                break;
            case 'schema':
                html = `${seg('schemaMode', state.schemaMode, [
                    ['generate', 'Create from data'],
                    ['check', 'Check against schema'],
                ])}`;
                break;
            case 'tree':
                html = `<button type="button" data-opt="expand" class="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"><i class="hgi-stroke hgi-arrow-down-01"></i>Expand</button>
                        <button type="button" data-opt="collapse" class="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"><i class="hgi-stroke hgi-arrow-up-01"></i>Collapse</button>`;
                break;
            case 'csv':
                html = `<span class="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400" title="Each item in the list becomes a row. Nested fields become columns like customer.name."><i class="hgi-stroke hgi-information-circle"></i>1 item = 1 row</span>`;
                break;
            case 'compare':
                html = `
                        <label class="flex cursor-pointer items-center gap-1.5" title="Treat {a,b} and {b,a} as the same"><input type="checkbox" data-opt="cmpOrder" ${state.cmp.ignoreOrder ? 'checked' : ''} class="size-3.5 accent-brand-600" /><span>Ignore key order</span></label>
                        <label class="flex cursor-pointer items-center gap-1.5" title="Treat “Ada” and “ada” as the same"><input type="checkbox" data-opt="cmpCase" ${state.cmp.ignoreCase ? 'checked' : ''} class="size-3.5 accent-brand-600" /><span>Ignore case</span></label>`;
                break;
        }
        box.innerHTML = html;
        box.classList.toggle('hidden', !html);
        box.classList.toggle('flex', !!html);
        // Compare's view switch (List / Side by side) sits after Copy and Download, behind a divider
        const view =
            state.task === 'compare'
                ? seg('cmpView', state.cmp.view, [
                      ['list', 'List'],
                      ['side', 'Side by side'],
                  ])
                : '';
        $('result-view').innerHTML = view;
        $('result-view').classList.toggle('hidden', !view);
        $('result-view').classList.toggle('flex', !!view);
        $('result-view-sep').classList.toggle('hidden', !view);
        P.pills?.();
    }
    const onOption = (e) => {
        const b = e.target.closest('[data-opt]');
        if (!b) return;
        const o = b.dataset.opt;
        if (o === 'indent') {
            state.indent = b.dataset.val === 'tab' ? 'tab' : +b.dataset.val;
            P.store.set('proto-json-indent', state.indent);
        }
        if (o === 'schemaMode') state.schemaMode = b.dataset.val;
        if (o === 'expand' || o === 'collapse') {
            $('output')
                .querySelectorAll('details')
                .forEach((d) => (d.open = o === 'expand'));
            return;
        }
        if (o === 'sort') state.sort = b.checked;
        if (o === 'cmpView') state.cmp.view = b.dataset.val;
        if (o === 'cmpOrder') state.cmp.ignoreOrder = b.checked;
        if (o === 'cmpCase') state.cmp.ignoreCase = b.checked;
        if (o === 'indent' || o === 'cmpView') {
            const prev = b.parentElement.querySelector('[aria-checked="true"]');
            const order = [...b.parentElement.querySelectorAll('[data-opt]')];
            b.parentElement
                .querySelectorAll('[data-opt]')
                .forEach((x) => x.setAttribute('aria-checked', String(x === b)));
            // The new content moves in from the side of the option you picked
            const dir = Math.sign(order.indexOf(b) - order.indexOf(prev));
            if (dir) transitionOutput(dir, render);
            else render();
            return;
        }
        if (['schemaMode', 'sort', 'cmpOrder', 'cmpCase'].includes(o)) {
            transitionOutput(0, () => {
                renderOptions();
                render();
            });
        }
    };
    $('options').addEventListener('click', onOption);
    $('result-view').addEventListener('click', onOption);
    $('options').addEventListener('input', (e) => {
        if (e.target.dataset.opt === 'root') {
            state.root = e.target.value.trim() || 'Root';
            render();
        }
    });

    // ---------- Input helpers ----------
    // Line numbers; marks = Map(line → 'changed' | 'added' | 'removed' | 'err') colours those numbers
    function fillGutter(ta, gutter, marks) {
        const n = Math.max(1, ta.value.split('\n').length);
        if (!marks || !marks.size) {
            let s = '';
            for (let i = 1; i <= n; i++) s += i + '\n';
            gutter.textContent = s;
        } else {
            let h = '';
            for (let i = 1; i <= n; i++) {
                const k = marks.get(i);
                // Same kind on the line above/below: join into one block (rounded only at its ends)
                const join =
                    (k && marks.get(i - 1) === k ? ' gm-join-up' : '') +
                    (k && marks.get(i + 1) === k ? ' gm-join-down' : '');
                h += k ? `<span class="gm gm-${k}${join}">${i}</span>\n` : i + '\n';
            }
            gutter.innerHTML = h;
        }
        gutter.scrollTop = ta.scrollTop;
    }
    const marks = { a: null, b: null };
    const updateGutter = () => {
        fillGutter(input, $('gutter'), marks.a);
        fillGutter(inputB, $('gutter-b'), marks.b);
    };

    // Where each JSON path starts in the text (1-based line), so Compare can point at it.
    // Paths match JsonLib.diff: $.key.child[2]
    function pathLines(text) {
        const map = new Map(),
            stack = [];
        let line = 1,
            i = 0;
        const path = () => '$' + stack.map((f) => (f.t === 'a' ? `[${f.i}]` : `.${f.k}`)).join('');
        const valueStart = () => {
            const top = stack[stack.length - 1];
            if (!top || top.t === 'a' || top.k != null) {
                const pp = path();
                if (!map.has(pp)) map.set(pp, line);
            }
        };
        while (i < text.length) {
            const c = text[i];
            if (c === '\n') {
                line++;
                i++;
                continue;
            }
            if (c === '"') {
                let j = i + 1,
                    str = '';
                while (j < text.length && text[j] !== '"') {
                    if (text[j] === '\\') {
                        str += text[j + 1];
                        j += 2;
                    } else {
                        if (text[j] === '\n') line++;
                        str += text[j++];
                    }
                }
                const top = stack[stack.length - 1];
                let k = j + 1;
                while (/\s/.test(text[k] || '')) k++;
                if (top && top.t === 'o' && top.k == null && text[k] === ':') {
                    top.k = str;
                    top.kLine = line;
                } else valueStart();
                i = j + 1;
                continue;
            }
            if (c === '{' || c === '[') {
                valueStart();
                stack.push(c === '{' ? { t: 'o', k: null } : { t: 'a', i: 0 });
                i++;
                continue;
            }
            if (c === '}' || c === ']') {
                stack.pop();
                i++;
                continue;
            }
            if (c === ',') {
                const top = stack[stack.length - 1];
                if (top) {
                    if (top.t === 'a') top.i++;
                    else top.k = null;
                }
                i++;
                continue;
            }
            if (/[-0-9tfn]/.test(c)) {
                valueStart();
                while (i < text.length && /[^,\]\}\s]/.test(text[i])) i++;
                continue;
            }
            i++;
        }
        return map;
    }
    // Scroll an editor to a line and select it briefly so the eye lands on it
    function revealLine(ta, line) {
        const lines = ta.value.split('\n');
        const start = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
        ta.focus({ preventScroll: true });
        ta.setSelectionRange(start, start + (lines[line - 1] || '').length);
        ta.scrollTop = Math.max(0, (line - 4) * 24);
    }
    input.addEventListener('scroll', () => ($('gutter').scrollTop = input.scrollTop));
    inputB.addEventListener('scroll', () => ($('gutter-b').scrollTop = inputB.scrollTop));
    // "Wrap lines" per editor: on = wrap long lines and hide that editor's line numbers
    const wrapToggle = (toggle, ta, gutter) =>
        $(toggle).addEventListener('change', (e) => {
            ta.classList.toggle('wrap', e.target.checked);
            hlSync();
            $(gutter).classList.toggle('hidden', e.target.checked);
        });
    wrapToggle('wrap-toggle', input, 'gutter'); // input / A · Original
    wrapToggle('wrap-toggle-b', inputB, 'gutter-b'); // B · Changed
    // Result wrapping: line numbers stay aligned because each line is its own row
    $('out-wrap-toggle').checked = state.outWrap;
    $('out-wrap-toggle').addEventListener('change', (e) => {
        state.outWrap = e.target.checked;
        P.store.set('proto-json-outwrap', state.outWrap);
        render();
    });

    const linesLabel = (t) => {
        const n = t.split('\n').length;
        return `${n} line${n === 1 ? '' : 's'}`;
    };
    const bytes = (n) =>
        n < 1024
            ? `${n} B`
            : n < 1048576
              ? `${(n / 1024).toFixed(1)} KB`
              : `${(n / 1048576).toFixed(2)} MB`;
    function setBadge(kind, text) {
        const map = {
            idle: 'text-slate-500 dark:text-slate-400|hgi-information-circle',
            ok: 'text-brand-700 dark:text-brand-400|hgi-checkmark-circle-02',
            err: 'text-rose-600 dark:text-rose-400|hgi-alert-circle',
        }[kind].split('|');
        const el = $('status-badge'),
            changed = el.dataset.kind !== kind;
        el.dataset.kind = kind;
        el.className = `inline-flex items-center gap-1.5 font-medium ${map[0]}${changed ? ' status-pop' : ''}`;
        el.innerHTML = `<i class="hgi-stroke ${map[1]} text-sm"></i>${text}`;
    }

    function gotoLine(line, col = 1) {
        const lines = input.value.split('\n');
        const start = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
        const end = start + (lines[line - 1] || '').length;
        input.focus();
        input.setSelectionRange(start + Math.max(0, col - 1), end);
        input.scrollTop = Math.max(0, (line - 4) * 24);
        setPane('input');
    }
    $('btn-goto').addEventListener(
        'click',
        () => state.lastError && gotoLine(state.lastError.line, state.lastError.col),
    );

    // ---------- Parse input according to the task's input type ----------
    function readInput() {
        const text = input.value;
        const kind = TASKS[state.task].input;
        if (!text.trim()) return { empty: true, kind };
        if (kind === 'text') return { ok: true, kind, text };
        if (kind === 'toon') {
            try {
                return { ok: true, kind, value: J.fromTOON(text) };
            } catch (e) {
                const line = +(String(e.message).match(/Line (\d+)/) || [])[1] || 1;
                return {
                    ok: false,
                    kind,
                    error: {
                        line,
                        col: 1,
                        message: e.message.replace(/^Line \d+: /, ''),
                        hint: 'Each line should look like key: value. Lists look like tags[2]: a,b.',
                    },
                };
            }
        }
        const r = J.parse(text);
        return { ...r, kind };
    }

    // ---------- Result rendering ----------
    // Code output with a line-number gutter that matches the input pane (same width, colours, spacing).
    // One row per line keeps numbers aligned even when long lines wrap; the gutter stays put when scrolling sideways.
    const GUTTER =
        'w-11 shrink-0 select-none border-r border-slate-100 bg-slate-50 dark:border-white/5 dark:bg-[#1d1d20]';
    // "Wrap lines" in the result footer behaves exactly like the input's: on = wrap and hide the numbers.
    let lastCodeHtml = null; // highlighted HTML of the current code result (used by Download as HTML / PDF / image / Word)
    function codeBlock(html, forceWrap = false) {
        lastCodeHtml = html;
        const wrap = forceWrap || state.outWrap;
        const numbers = !state.outWrap;
        const text = wrap ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : 'whitespace-pre';
        const rows = html
            .split('\n')
            .map(
                (line, i) =>
                    `<div class="flex">${numbers ? `<span class="sticky left-0 ${GUTTER} pr-2 text-right text-xs leading-6 text-slate-400 dark:text-slate-500" aria-hidden="true">${i + 1}</span>` : ''}<span class="min-w-0 flex-1 px-3 ${text}">${line || ' '}</span></div>`,
            )
            .join('');
        return `<div class="relative min-h-full ${wrap ? '' : 'min-w-max'} font-mono text-[13px] leading-6">
            ${numbers ? `<div class="pointer-events-none absolute inset-y-0 left-0 ${GUTTER}" aria-hidden="true"></div>` : ''}
            <div class="relative py-3">${rows}</div></div>`;
    }
    const plain = (s) => J.escHtml(s);

    function emptyState() {
        const t = TASKS[state.task];
        const step = (n, text) =>
            `<li class="flex gap-3"><span class="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold dark:bg-white/10">${n}</span><span class="min-w-0 pt-0.5">${text}</span></li>`;
        const steps = t.two
            ? step(
                  1,
                  'Paste the <strong>older</strong> version into <strong>A · Original</strong>',
              ) +
              step(
                  2,
                  'Paste the <strong>newer</strong> version into <strong>B · Changed</strong>, next to it',
              ) +
              step(3, 'Every difference shows up below — filter it, or copy the report')
            : step(
                  1,
                  `Paste, type or drop your ${t.input === 'json' ? 'JSON' : t.input === 'toon' ? 'TOON' : 'text'} on the left`,
              ) +
              step(2, 'Pick a task in the bar at the top (more under “More”) — switch any time') +
              step(3, 'Copy, download, save or share the result');
        return `<div class="grid h-full place-items-center p-8">
            <div class="max-w-sm text-center">
                <span class="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"><i class="hgi-stroke ${t.icon} text-2xl"></i></span>
                <h3 class="mt-4 text-base font-semibold text-slate-900 dark:text-white">${t.two ? 'Differences will appear here' : 'Your result will appear here'}</h3>
                <ol class="mt-4 space-y-2 text-left text-sm text-slate-600 dark:text-slate-300">${steps}</ol>
                <button type="button" data-empty-sample class="mt-6 inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-medium hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"><i class="hgi-stroke hgi-sparkles"></i>Try it with sample data</button>
            </div></div>`;
    }
    function errorState(err) {
        return `<div class="grid h-full place-items-center p-8"><div class="max-w-sm text-center">
            <span class="mx-auto grid size-14 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400"><i class="hgi-stroke hgi-alert-circle text-2xl"></i></span>
            <h3 class="mt-4 text-base font-semibold text-slate-900 dark:text-white">Fix the input to see the result</h3>
            <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">There’s a problem on <strong>line ${err.line}</strong>. ${J.escHtml(err.hint)}</p>
            <button type="button" data-goto class="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-rose-50 px-4 text-sm font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30 dark:hover:bg-rose-500/20"><i class="hgi-stroke hgi-cursor-edit-02"></i>Show me line ${err.line}</button>
        </div></div>`;
    }
    const statCard = (label, value, icon) =>
        `<div class="rounded-xl border border-slate-200 p-3 dark:border-white/10"><p class="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"><i class="hgi-stroke ${icon}"></i>${label}</p><p class="mt-1 text-lg font-semibold text-slate-900 dark:text-white">${value}</p></div>`;

    function run(r) {
        const v = r.value;
        switch (state.task) {
            case 'format': {
                const s = J.format(v, state.indent, state.sort);
                return {
                    html: codeBlock(J.highlight(s)),
                    copy: s,
                    filename: 'formatted.json',
                    meta: `${linesLabel(s)} · ${bytes(new Blob([s]).size)}`,
                };
            }
            case 'minify': {
                const s = J.minify(v);
                const before = new Blob([input.value]).size,
                    after = new Blob([s]).size;
                const pct = before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;
                return {
                    html: codeBlock(J.highlight(s), true),
                    copy: s,
                    filename: 'minified.json',
                    meta: `${bytes(before)} → ${bytes(after)} · <strong class="text-brand-600 dark:text-brand-400">${pct}% smaller</strong>`,
                };
            }
            case 'validate': {
                const s = J.inspect(v, input.value);
                return {
                    html: `<div class="p-5">
                    <div class="flex items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
                        <i class="hgi-stroke hgi-checkmark-circle-02 text-2xl text-brand-600 dark:text-brand-400"></i>
                        <div><p class="font-semibold text-brand-800 dark:text-brand-200">This is valid JSON</p><p class="text-sm text-brand-700/90 dark:text-brand-300/90">No syntax errors found. Ready to use.</p></div></div>
                    <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">${statCard('Top level', s.rootType, 'hgi-layers-01')}${statCard('Fields', s.keys, 'hgi-key-01')}${statCard('Nesting depth', s.depth, 'hgi-hierarchy-square-01')}${statCard('Size', bytes(s.bytes), 'hgi-file-02')}</div>
                    <p class="mt-5 text-sm text-slate-500 dark:text-slate-400">Need stricter rules (required fields, allowed values)? <button type="button" data-switch="schema" class="font-medium text-brand-600 hover:underline dark:text-brand-400">Check it against a schema</button>.</p></div>`,
                    copy: null,
                    meta: 'Checked just now',
                };
            }
            case 'schema':
                if (state.schemaMode === 'generate') {
                    const s = JSON.stringify(J.generateSchema(v), null, 2);
                    return {
                        html: codeBlock(J.highlight(s)),
                        copy: s,
                        filename: 'schema.json',
                        meta: 'JSON Schema draft-07',
                    };
                }
                return { schemaCheck: true, copy: null };
            case 'tree':
                return {
                    html: `<div class="tree p-4 font-mono text-[13px] leading-6">${J.tree(v)}</div>`,
                    copy: J.format(v, 2),
                    filename: 'data.json',
                    meta: 'Click a row to open or close it',
                };
            case 'inspect': {
                const s = J.inspect(v, input.value);
                const rows = s.paths
                    .map(
                        (p) =>
                            `<tr class="border-t border-slate-100 dark:border-white/5" data-path="${J.escHtml(p.path.toLowerCase())}"><td class="py-1.5 pr-4 font-mono text-xs text-slate-800 dark:text-slate-200">${J.escHtml(p.path)}</td><td class="py-1.5 pr-4"><span class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium dark:bg-white/10">${p.type}</span></td><td class="max-w-[16rem] truncate py-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">${J.escHtml(p.preview)}</td></tr>`,
                    )
                    .join('');
                return {
                    html: `<div class="p-5">
                    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">${statCard('Top level', `${s.rootType} · ${s.topLevel}`, 'hgi-layers-01')}${statCard('Total fields', s.keys, 'hgi-key-01')}${statCard('Nesting depth', s.depth, 'hgi-hierarchy-square-01')}${statCard('Size (minified)', `${bytes(s.bytes)} (${bytes(s.minBytes)})`, 'hgi-file-02')}</div>
                    <p class="mt-4 text-xs text-slate-500 dark:text-slate-400">Values by type: ${Object.entries(
                        s.counts,
                    )
                        .filter(([, n]) => n)
                        .map(
                            ([k, n]) =>
                                `<span class="mr-2 whitespace-nowrap"><strong class="text-slate-700 dark:text-slate-200">${n}</strong> ${k}</span>`,
                        )
                        .join('')}</p>
                    <div class="mt-4 flex items-center gap-2"><label class="relative flex-1"><span class="sr-only">Filter paths</span><i class="hgi-stroke hgi-search-01 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"></i><input data-path-filter placeholder="Filter paths, e.g. items or email" class="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-zinc-800" /></label></div>
                    <table class="mt-3 w-full text-left text-sm"><thead><tr class="text-xs text-slate-500 dark:text-slate-400"><th class="pb-2 font-medium">Path</th><th class="pb-2 font-medium">Type</th><th class="pb-2 font-medium">Value</th></tr></thead><tbody>${rows}</tbody></table></div>`,
                    copy: s.paths.map((p) => p.path).join('\n'),
                    filename: 'paths.txt',
                    meta: `${s.paths.length} paths`,
                };
            }
            case 'typescript': {
                const s = J.toTypeScript(v, state.root);
                return {
                    html: codeBlock(
                        plain(s)
                            .replace(
                                /\b(export|interface|type)\b/g,
                                '<span class="tok-bool">$1</span>',
                            )
                            .replace(
                                /: (string|number|boolean|unknown|null)/g,
                                ': <span class="tok-num">$1</span>',
                            ),
                    ),
                    copy: s,
                    filename: `${state.root}.ts`,
                    mime: 'text/plain',
                    meta: `${(s.match(/interface /g) || []).length} interface(s)`,
                };
            }
            case 'yaml': {
                const s = J.toYAML(v);
                return {
                    html: codeBlock(
                        plain(s).replace(
                            /^(\s*-?\s*)([\w."-]+):/gm,
                            '$1<span class="tok-key">$2</span>:',
                        ),
                    ),
                    copy: s,
                    filename: 'data.yaml',
                    mime: 'text/yaml',
                    meta: `${linesLabel(s)}`,
                };
            }
            case 'csv': {
                const s = J.toCSV(v);
                const [head, ...body] = s.split('\n');
                const cells = (l) =>
                    l
                        .match(/("([^"]|"")*"|[^,]*)(,|$)/g)
                        .slice(0, -1)
                        .map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
                return {
                    html: `<div class="p-4"><div class="overflow-auto rounded-lg border border-slate-200 dark:border-white/10"><table class="w-full text-left text-xs"><thead class="bg-slate-50 dark:bg-white/5"><tr>${cells(
                        head,
                    )
                        .map(
                            (c) =>
                                `<th class="whitespace-nowrap px-3 py-2 font-semibold">${J.escHtml(c)}</th>`,
                        )
                        .join('')}</tr></thead><tbody>${body
                        .map(
                            (l) =>
                                `<tr class="border-t border-slate-100 dark:border-white/5">${cells(
                                    l,
                                )
                                    .map(
                                        (c) =>
                                            `<td class="whitespace-nowrap px-3 py-2 font-mono">${J.escHtml(c)}</td>`,
                                    )
                                    .join('')}</tr>`,
                        )
                        .join('')}</tbody></table></div>
                    <p class="mt-3 text-xs text-slate-500 dark:text-slate-400">Preview of the CSV file. Copy or download to get the raw text.</p></div>`,
                    copy: s,
                    filename: 'data.csv',
                    mime: 'text/csv',
                    meta: `${body.length} rows · ${cells(head).length} columns`,
                };
            }
            case 'xml': {
                const s = J.toXML(v);
                return {
                    html: codeBlock(
                        plain(s).replace(
                            /(&lt;\/?)([\w.-]+)/g,
                            '$1<span class="tok-key">$2</span>',
                        ),
                    ),
                    copy: s,
                    filename: 'data.xml',
                    mime: 'application/xml',
                    meta: `${linesLabel(s)}`,
                };
            }
            case 'toon': {
                const s = J.toTOON(v);
                const saved = Math.round((1 - s.length / J.minify(v).length) * 100);
                return {
                    html: codeBlock(
                        plain(s).replace(
                            /^(\s*)([^:\n\[]+)(\[\d+\])?(\{[^}]*\})?:/gm,
                            '$1<span class="tok-key">$2</span><span class="tok-num">$3</span><span class="tok-bool">$4</span>:',
                        ),
                    ),
                    copy: s,
                    filename: 'data.toon',
                    mime: 'text/plain',
                    meta: `${saved > 0 ? `<strong class="text-brand-600 dark:text-brand-400">${saved}% fewer characters</strong> than minified JSON` : 'Same size as JSON'}`,
                };
            }
            case 'escape': {
                const s = JSON.stringify(r.text);
                return {
                    html: codeBlock(`<span class="tok-str">${plain(s)}</span>`, true),
                    copy: s,
                    filename: 'escaped.txt',
                    mime: 'text/plain',
                    meta: 'Ready to paste inside JSON',
                };
            }
            case 'unescape': {
                let t = r.text.trim();
                let out;
                try {
                    out = JSON.parse(t.startsWith('"') ? t : `"${t}"`);
                } catch {
                    throw new Error(
                        'This doesn’t look like an escaped string. Check for an unescaped " or a lone backslash.',
                    );
                }
                return {
                    html: codeBlock(plain(out), true),
                    copy: out,
                    filename: 'text.txt',
                    mime: 'text/plain',
                    meta: `${out.length} characters`,
                };
            }
            case 'from-toon': {
                const s = J.format(v, 2);
                return {
                    html: codeBlock(J.highlight(s)),
                    copy: s,
                    filename: 'data.json',
                    meta: `${linesLabel(s)}`,
                };
            }
        }
    }

    function renderSchemaCheck(value) {
        const out = $('output');
        if (!out.querySelector('#schema-input')) {
            out.innerHTML = `<div class="flex h-full flex-col">
                <div class="border-b border-slate-200 p-4 dark:border-white/10">
                    <label for="schema-input" class="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300"><span>Your schema (JSON Schema)</span><button type="button" id="schema-sample" class="font-medium text-brand-600 hover:underline dark:text-brand-400">Use example schema</button></label>
                    <textarea id="schema-input" spellcheck="false" class="scroll-thin mt-2 h-40 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-5 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-white/5"></textarea>
                </div>
                <div id="schema-results" class="flex-1 p-4" aria-live="polite"></div></div>`;
            const ta = out.querySelector('#schema-input');
            ta.value = state.schemaText;
            ta.addEventListener('input', () => {
                state.schemaText = ta.value;
                renderSchemaCheck(readInput().value);
            });
            out.querySelector('#schema-sample').addEventListener('click', () => {
                ta.value = state.schemaText = SAMPLE_SCHEMA;
                renderSchemaCheck(readInput().value);
            });
        }
        const res = out.querySelector('#schema-results');
        const sp = J.parse(state.schemaText);
        if (sp.empty) {
            res.innerHTML = `<p class="text-sm text-slate-500">Paste a schema above to check your data against it.</p>`;
            return;
        }
        if (!sp.ok) {
            res.innerHTML = `<p class="flex items-center gap-2 text-sm text-rose-600 dark:text-rose-400"><i class="hgi-stroke hgi-alert-circle"></i>The schema itself has an error on line ${sp.error.line}: ${J.escHtml(sp.error.message)}</p>`;
            return;
        }
        const errs = J.validate(value, sp.value);
        $('output-meta').textContent = errs.length
            ? `${errs.length} problem${errs.length > 1 ? 's' : ''} found`
            : 'All rules pass';
        res.innerHTML = errs.length
            ? `<p class="mb-3 flex items-center gap-2 text-sm font-semibold text-rose-700 dark:text-rose-300"><i class="hgi-stroke hgi-alert-circle text-lg"></i>${errs.length} problem${errs.length > 1 ? 's' : ''} found</p>
               <ul class="space-y-2">${errs.map((e) => `<li class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm dark:border-rose-500/30 dark:bg-rose-500/10"><code class="font-mono text-xs font-semibold text-rose-800 dark:text-rose-200">${J.escHtml(e.path)}</code> <span class="text-rose-700 dark:text-rose-300">${J.escHtml(e.message)}</span></li>`).join('')}</ul>`
            : `<div class="flex items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-500/30 dark:bg-brand-500/10"><i class="hgi-stroke hgi-checkmark-circle-02 text-2xl text-brand-600 dark:text-brand-400"></i><div><p class="font-semibold text-brand-800 dark:text-brand-200">Your data matches the schema</p><p class="text-sm text-brand-700/90 dark:text-brand-300/90">Every rule passes.</p></div></div>`;
    }

    // Copy / Download act on the result; Save / Share (toolbar) act on the whole session
    function setResultEnabled(on) {
        ['btn-copy', 'btn-download', 'btn-dl-more'].forEach(
            (id) => $(id) && ($(id).disabled = !on),
        );
        $('result-dot').classList.toggle('hidden', !on);
    }
    function setSessionEnabled(r) {
        $('btn-save').disabled = !!r.empty; // any input can be saved, even with an error to fix later
        $('btn-share').disabled = !r.ok; // sharing needs input that works
        $('btn-save').title = r.empty
            ? 'Add some input to save it'
            : 'Save your input, task and settings to My library (Ctrl+S)';
        $('btn-share').title = r.empty
            ? 'Add some input to share it'
            : !r.ok
              ? 'Fix the error in your input to share it'
              : 'Share a read-only link to your input and result';
    }

    // ---------- Compare (A = main input, B = second editor) ----------
    const KIND = {
        added: {
            label: 'Added',
            icon: 'hgi-plus-sign',
            chip: 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30',
            bar: 'border-l-brand-500',
        },
        removed: {
            label: 'Removed',
            icon: 'hgi-delete-02',
            chip: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
            bar: 'border-l-rose-500',
        },
        changed: {
            label: 'Changed',
            icon: 'hgi-edit-02',
            chip: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
            bar: 'border-l-amber-500',
        },
        moved: {
            label: 'Reordered',
            icon: 'hgi-sorting-01',
            chip: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
            bar: 'border-l-sky-500',
        },
    };
    function setBadgeB(b) {
        const [cls, icon, text] = b.empty
            ? [
                  'text-slate-500 dark:text-slate-400',
                  'hgi-information-circle',
                  'Waiting for the changed version',
              ]
            : b.ok
              ? ['text-brand-700 dark:text-brand-400', 'hgi-checkmark-circle-02', 'Valid JSON']
              : [
                    'text-rose-600 dark:text-rose-400',
                    'hgi-alert-circle',
                    `Line ${b.error.line}: ${J.escHtml(b.error.hint)}`,
                ];
        $('b-badge').className =
            `inline-flex min-w-0 items-center gap-1.5 truncate font-medium ${cls}`;
        $('b-badge').innerHTML =
            `<i class="hgi-stroke ${icon} text-sm"></i><span class="truncate">${text}</span>`;
        $('b-meta').textContent = inputB.value
            ? `${linesLabel(inputB.value)} · ${bytes(new Blob([inputB.value]).size)}`
            : '';
        $('btn-clear-b').disabled = !inputB.value;
    }
    const centered = (
        icon,
        tone,
        title,
        body,
        extra = '',
    ) => `<div class="grid h-full place-items-center p-8"><div class="max-w-sm text-center">
        <span class="mx-auto grid size-14 place-items-center rounded-2xl ${tone}"><i class="hgi-stroke ${icon} text-2xl"></i></span>
        <h3 class="mt-4 text-base font-semibold text-slate-900 dark:text-white">${title}</h3><p class="mt-1 text-sm text-slate-600 dark:text-slate-300">${body}</p>${extra}</div></div>`;
    function runCompare(a) {
        const b = J.parse(inputB.value);
        if (b.empty)
            return {
                html: centered(
                    'hgi-git-compare',
                    'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400',
                    'Now add the changed version',
                    'Paste the newer JSON into <strong>B · Changed version</strong> (next to the original) to see every difference.',
                    '<button type="button" data-empty-sample class="mt-5 inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-medium hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"><i class="hgi-stroke hgi-sparkles"></i>Try with sample data</button>',
                ),
                copy: null,
            };
        if (!b.ok)
            return {
                html: centered(
                    'hgi-alert-circle',
                    'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
                    'Fix the changed version (B)',
                    `There’s a problem on <strong>line ${b.error.line}</strong> of B. ${J.escHtml(b.error.hint)}`,
                ),
                copy: null,
            };
        const changes = J.diff(a.value, b.value, {
            ignoreOrder: state.cmp.ignoreOrder,
            ignoreCase: state.cmp.ignoreCase,
        });
        // Mark changed lines in the A and B editors (amber changed, red removed from A, green added in B)
        const la = pathLines(input.value),
            lb = pathLines(inputB.value);
        marks.a = new Map();
        marks.b = new Map();
        changes.forEach((c) => {
            if (c.kind === 'moved') return;
            if (c.kind !== 'added' && la.has(c.path)) marks.a.set(la.get(c.path), c.kind);
            if (c.kind !== 'removed' && lb.has(c.path)) marks.b.set(lb.get(c.path), c.kind);
            c.lineA = la.get(c.path);
            c.lineB = lb.get(c.path);
        });
        if (!changes.length)
            return {
                html: centered(
                    'hgi-checkmark-circle-02',
                    'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400',
                    'No differences',
                    'Both versions contain exactly the same data.',
                ),
                copy: null,
                meta: '0 differences',
            };

        const report = changes
            .map(
                (c) =>
                    `${KIND[c.kind].label.padEnd(9)} ${c.path}${c.kind === 'changed' ? `: ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}` : c.kind === 'added' ? `: ${JSON.stringify(c.to)}` : c.kind === 'removed' ? `: ${JSON.stringify(c.from)}` : ''}`,
            )
            .join('\n');
        const counts = changes.reduce((m, c) => ((m[c.kind] = (m[c.kind] || 0) + 1), m), {});
        const summary = `<div class="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3 text-xs dark:border-white/10"><span class="mr-1 font-medium text-slate-700 dark:text-slate-200">${changes.length} difference${changes.length > 1 ? 's' : ''}:</span>${Object.entries(
            KIND,
        )
            .filter(([k]) => counts[k])
            .map(
                ([k, m]) =>
                    `<button type="button" data-filter="${k}" aria-pressed="false" title="Show only ${m.label.toLowerCase()}" class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ring-1 ring-inset ${m.chip} aria-pressed:ring-2"><i class="hgi-stroke ${m.icon}"></i>${counts[k]} ${m.label.toLowerCase()}</button>`,
            )
            .join('')}</div>`;
        const val = (v) =>
            `<code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-white/10">${J.escHtml(JSON.stringify(v))}</code>`;

        let body;
        if (state.cmp.view === 'list') {
            body = `<ul>${changes
                .map((c) => {
                    const m = KIND[c.kind];
                    const detail =
                        c.kind === 'added'
                            ? `New value ${val(c.to)}`
                            : c.kind === 'removed'
                              ? `Was ${val(c.from)}`
                              : c.kind === 'moved'
                                ? 'Key order changed'
                                : `${val(c.from)} <i class="hgi-stroke hgi-arrow-right-02 mx-1 text-slate-400"></i> ${val(c.to)}`;
                    const where = [c.lineA && `A line ${c.lineA}`, c.lineB && `B line ${c.lineB}`]
                        .filter(Boolean)
                        .join(' · ');
                    return `<li data-kind="${c.kind}" ${where ? `data-line-a="${c.lineA || ''}" data-line-b="${c.lineB || ''}" tabindex="0" role="button" title="Show in the editors (${where})"` : ''} class="diff-row flex cursor-pointer flex-col gap-1 border-l-4 border-t border-t-slate-100 px-4 py-3 first:border-t-0 hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none dark:border-t-white/5 dark:hover:bg-white/5 dark:focus-visible:bg-white/5 ${m.bar}">
                    <span class="flex items-center gap-3"><span class="inline-flex w-24 shrink-0 items-center gap-1.5 text-xs font-semibold"><i class="hgi-stroke ${m.icon}"></i>${m.label}</span><code class="min-w-0 truncate font-mono text-xs text-slate-900 dark:text-slate-100" title="${J.escHtml(c.path)}">${J.escHtml(c.path)}</code>${where ? `<span class="diff-where ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-400"><i class="hgi-stroke hgi-cursor-pointer-02"></i>${where}</span>` : ''}</span>
                    <span class="min-w-0 break-all pl-[6.75rem] text-sm text-slate-600 dark:text-slate-300">${detail}</span></li>`;
                })
                .join('')}</ul>`;
        } else {
            const fa = J.format(a.value, 2).split('\n'),
                fb = J.format(b.value, 2).split('\n');
            const inA = new Set(fa),
                inB = new Set(fb);
            const col = (lines, other, cls) =>
                lines
                    .map(
                        (l, i) =>
                            `<div class="flex ${!other.has(l) ? cls : ''}"><span class="w-9 shrink-0 select-none pr-2 text-right text-slate-400">${i + 1}</span><span class="whitespace-pre pl-2">${J.highlight(l)}</span></div>`,
                    )
                    .join('');
            body = `<div class="grid font-mono text-[12px] leading-6 md:grid-cols-2 md:divide-x md:divide-slate-200 dark:md:divide-white/10">
                <div class="overflow-auto py-2"><p class="px-3 pb-1 font-sans text-xs font-semibold text-slate-700 dark:text-slate-200">A · Original</p>${col(fa, inB, 'bg-rose-50 dark:bg-rose-500/10')}</div>
                <div class="overflow-auto py-2"><p class="px-3 pb-1 font-sans text-xs font-semibold text-brand-700 dark:text-brand-300">B · Changed</p>${col(fb, inA, 'bg-brand-50 dark:bg-brand-500/10')}</div></div>`;
        }
        return {
            html: summary + body,
            copy: report,
            filename: 'differences.txt',
            mime: 'text/plain',
            cmp: { a: a.value, b: b.value, changes },
            meta: `${changes.length} difference${changes.length > 1 ? 's' : ''}`,
        };
    }

    function render() {
        hlSync();
        marks.a = null;
        marks.b = null;
        updateGutter();
        P.store.set(docKey(state.task), input.value);
        P.store.set('proto-cmp-right', inputB.value);
        if (state.task === 'compare') setBadgeB(J.parse(inputB.value));
        $('btn-clear').disabled = !input.value;
        const r = readInput();
        state.value = r.ok && 'value' in r ? r.value : null;
        lastCodeHtml = null;
        setSessionEnabled(r);
        const out = $('output');
        $('output-meta').innerHTML = '';
        state.lastError = null;
        $('error-box').classList.add('hidden');

        const len = input.value.length;
        $('input-meta').textContent = len
            ? `${linesLabel(input.value)} · ${bytes(new Blob([input.value]).size)}`
            : '';

        if (r.empty) {
            setBadge('idle', 'Waiting for input');
            out.innerHTML = emptyState();
            state.result = null;
            setResultEnabled(false);
            return;
        }
        if (!r.ok) {
            state.lastError = r.error;
            setBadge('err', `Problem on line ${r.error.line}`);
            $('error-where').textContent = `Line ${r.error.line}, column ${r.error.col}:`;
            $('error-msg').textContent = r.error.message;
            $('error-hint').textContent = r.error.hint;
            $('error-box').classList.remove('hidden');
            marks.a = new Map([[r.error.line, 'err']]);
            updateGutter();
            out.innerHTML =
                state.task === 'validate'
                    ? `<div class="p-5"><div class="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/30 dark:bg-rose-500/10"><i class="hgi-stroke hgi-alert-circle text-2xl text-rose-600 dark:text-rose-400"></i><div><p class="font-semibold text-rose-800 dark:text-rose-200">Not valid JSON yet</p><p class="mt-0.5 text-sm text-rose-700 dark:text-rose-300">Line ${r.error.line}, column ${r.error.col}: ${J.escHtml(r.error.message)}</p><p class="mt-2 text-sm text-rose-700 dark:text-rose-300"><strong>How to fix:</strong> ${J.escHtml(r.error.hint)}</p><button type="button" data-goto class="mt-3 inline-flex h-8 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-300 hover:bg-rose-100 dark:bg-transparent dark:text-rose-200 dark:ring-rose-500/40"><i class="hgi-stroke hgi-cursor-edit-02"></i>Show me line ${r.error.line}</button></div></div>
                   <h3 class="mt-6 text-sm font-semibold text-slate-900 dark:text-white">Common JSON mistakes</h3>
                   <ul class="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300"><li>• Trailing comma: <code class="font-mono text-xs">[1, 2,]</code> → <code class="font-mono text-xs">[1, 2]</code></li><li>• Single quotes: <code class="font-mono text-xs">{'a': 1}</code> → <code class="font-mono text-xs">{"a": 1}</code></li><li>• Unquoted keys: <code class="font-mono text-xs">{a: 1}</code> → <code class="font-mono text-xs">{"a": 1}</code></li><li>• Comments are not allowed</li></ul></div>`
                    : errorState(r.error);
            state.result = null;
            setResultEnabled(false);
            return;
        }
        setBadge(
            'ok',
            r.kind === 'json' ? 'Valid JSON' : r.kind === 'toon' ? 'Valid TOON' : 'Ready',
        );
        try {
            const res = state.task === 'compare' ? runCompare(r) : run(r);
            if (res.schemaCheck) {
                renderSchemaCheck(r.value);
                state.result = null;
                setResultEnabled(false);
                return;
            }
            out.innerHTML = res.html;
            if (state.task === 'compare') updateGutter();
            $('output-meta').innerHTML = res.meta || '';
            state.result = res.copy == null ? null : res;
            setResultEnabled(res.copy != null);
        } catch (e) {
            out.innerHTML = `<div class="grid h-full place-items-center p-8"><div class="max-w-sm text-center"><span class="mx-auto grid size-14 place-items-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"><i class="hgi-stroke hgi-information-circle text-2xl"></i></span><h3 class="mt-4 text-base font-semibold text-slate-900 dark:text-white">Can’t do this with your data</h3><p class="mt-1 text-sm text-slate-600 dark:text-slate-300">${J.escHtml(e.message)}</p></div></div>`;
            state.result = null;
            setResultEnabled(false);
        }
    }

    // ---------- Output interactions (delegated) ----------
    $('output').addEventListener('click', (e) => {
        if (e.target.closest('[data-empty-sample]')) loadSample();
        // Compare summary chips: click to show only that kind, click again to show all
        const f = e.target.closest('[data-filter]');
        if (f) {
            const on = f.getAttribute('aria-pressed') !== 'true';
            $('output')
                .querySelectorAll('[data-filter]')
                .forEach((x) => x.setAttribute('aria-pressed', String(on && x === f)));
            $('output')
                .querySelectorAll('li[data-kind]')
                .forEach((li) => (li.hidden = on && li.dataset.kind !== f.dataset.filter));
        }
        if (e.target.closest('[data-goto]') && state.lastError)
            gotoLine(state.lastError.line, state.lastError.col);
        const row = !f && e.target.closest('li[data-line-a], li[data-line-b]');
        if (row) showDiffRow(row);
        const sw = e.target.closest('[data-switch]');
        if (sw) {
            state.schemaMode = 'check';
            setTask(sw.dataset.switch);
        }
    });
    function showDiffRow(row) {
        const a = +row.dataset.lineA,
            b = +row.dataset.lineB;
        if (b) revealLine(inputB, b);
        if (a) revealLine(input, a); // A last so it keeps focus
        $('output')
            .querySelectorAll('li.is-shown')
            .forEach((x) => x.classList.remove('is-shown'));
        row.classList.add('is-shown');
        document.getElementById('pane-input').scrollIntoView({
            block: 'nearest',
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
    }
    // Tree view: a branch's children ease in when it opens (one click or Expand all)
    $('output').addEventListener(
        'toggle',
        (e) => {
            const d = e.target;
            if (
                !(d instanceof HTMLDetailsElement) ||
                !d.open ||
                matchMedia('(prefers-reduced-motion: reduce)').matches
            )
                return;
            d.lastElementChild?.animate(
                [
                    { opacity: 0, transform: 'translateY(-4px)' },
                    { opacity: 1, transform: 'none' },
                ],
                { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' },
            );
        },
        true,
    );
    $('output').addEventListener('keydown', (e) => {
        const row = e.target.closest?.('li[data-line-a], li[data-line-b]');
        if (row && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            showDiffRow(row);
        }
    });
    $('output').addEventListener('input', (e) => {
        if (!e.target.matches('[data-path-filter]')) return;
        const q = e.target.value.trim().toLowerCase();
        $('output')
            .querySelectorAll('tr[data-path]')
            .forEach((tr) => (tr.hidden = q && !tr.dataset.path.includes(q)));
    });

    // ---------- Input actions ----------
    function loadSample() {
        const kind = TASKS[state.task].input;
        const prevA = input.value,
            prevB = inputB.value;
        const undo = () => {
            input.value = prevA;
            inputB.value = prevB;
            render();
        };
        if (state.task === 'compare') {
            input.value = JSON.stringify(CMP_A, null, 2);
            inputB.value = JSON.stringify(CMP_B, null, 2);
            render();
            const lost =
                (prevA.trim() && prevA !== input.value) || (prevB.trim() && prevB !== inputB.value);
            return lost
                ? toastWithUndo('Sample versions loaded into A and B', undo)
                : P.toast('Sample versions loaded into A and B', { tone: 'info' });
        }
        input.value =
            kind === 'toon'
                ? SAMPLE_TOON
                : state.task === 'unescape'
                  ? SAMPLE_ESCAPED
                  : kind === 'text'
                    ? SAMPLE_TEXT
                    : JSON.stringify(SAMPLE, null, 2);
        render();
        prevA.trim() && prevA !== input.value
            ? toastWithUndo('Sample data loaded', undo)
            : P.toast('Sample data loaded', { tone: 'info' });
    }
    $('btn-sample').addEventListener('click', loadSample);
    $('btn-clear').addEventListener('click', () => {
        const prev = input.value;
        input.value = '';
        render();
        input.focus();
        // Undo instead of a confirm dialog: fast and forgiving
        const note = P.toast('Input cleared', { tone: 'info' });
        const undo = document.createElement('button');
        undo.textContent = 'Undo';
        undo.className = 'font-medium text-brand-600 hover:underline dark:text-brand-400';
        undo.onclick = () => {
            input.value = prev;
            render();
            note.remove();
        };
        note.appendChild(undo);
    });
    // ---------- Import dialog: from your computer or from a URL (into the input / A, or into B) ----------
    const MAX_IMPORT = 5 * 1048576;
    const imp = { target: 'a', tab: 'file', file: null };
    const impErr = (msg) => {
        const e = $('imp-error');
        e.querySelector('span').textContent = msg || '';
        e.classList.toggle('hidden', !msg);
        e.classList.toggle('flex', !!msg);
    };
    const impReady = () => {
        $('imp-go').disabled = imp.tab === 'file' ? !imp.file : !$('imp-url').value.trim();
    };
    function impTab(tab) {
        imp.tab = tab;
        document
            .querySelectorAll('[data-imp-tab]')
            .forEach((b) => b.setAttribute('aria-selected', String(b.dataset.impTab === tab)));
        $('imp-panel-file').classList.toggle('hidden', tab !== 'file');
        $('imp-panel-url').classList.toggle('hidden', tab !== 'url');
        impErr('');
        impReady();
        if (tab === 'url') $('imp-url').focus();
    }
    function impChoose(file) {
        impErr('');
        if (!file) return;
        if (file.size > MAX_IMPORT) {
            imp.file = null;
            impErr(`“${file.name}” is over the 5 MB limit. Try a smaller file.`);
            return impReady();
        }
        imp.file = file;
        $('imp-name').textContent = file.name;
        $('imp-size').textContent = bytes(file.size);
        $('imp-chosen').classList.replace('hidden', 'flex');
        impReady();
        $('imp-go').focus();
    }
    function openImport(target) {
        imp.target = target;
        imp.file = null;
        $('imp-file').value = '';
        $('imp-url').value = '';
        $('imp-chosen').classList.replace('flex', 'hidden');
        const into =
            target === 'b'
                ? 'the changed version'
                : state.task === 'compare'
                  ? 'the original version'
                  : 'your input';
        $('import-title').textContent =
            target === 'b'
                ? 'Import changed version (B)'
                : state.task === 'compare'
                  ? 'Import original version (A)'
                  : 'Import JSON';
        $('import-sub').textContent = `Into ${into}.`;
        impTab('file');
        $('import-dialog').showModal();
        document.getElementById('imp-tab-file').focus();
    }
    function applyImport(text, from) {
        const ta = imp.target === 'b' ? inputB : input;
        const prev = ta.value;
        ta.value = text;
        $('import-dialog').close();
        render();
        const note = P.toast(`Imported ${J.escHtml(from)}`);
        if (prev.trim()) {
            // replacing something: offer Undo
            const u = Object.assign(document.createElement('button'), {
                textContent: 'Undo',
                className: 'font-medium text-brand-600 hover:underline dark:text-brand-400',
            });
            u.onclick = () => {
                ta.value = prev;
                render();
                note.remove();
            };
            note.appendChild(u);
        }
        ta.focus();
    }
    async function runImport() {
        impErr('');
        const go = $('imp-go'),
            label = go.querySelector('span');
        if (imp.tab === 'file') {
            if (!imp.file) return;
            return applyImport(await imp.file.text(), imp.file.name);
        }
        let url;
        try {
            url = new URL($('imp-url').value.trim());
            if (!/^https?:$/.test(url.protocol)) throw 0;
        } catch {
            return impErr('Enter a full web address that starts with https:// or http://');
        }
        go.disabled = true;
        label.textContent = 'Loading…';
        go.querySelector('i').className = 'hgi-stroke hgi-loading-03 animate-spin';
        try {
            const res = await fetch(url, {
                headers: { Accept: 'application/json, text/plain;q=0.9, */*;q=0.5' },
            });
            if (!res.ok)
                throw new Error(
                    `The site answered with ${res.status} ${res.statusText || ''}`.trim() +
                        '. Check the address.',
                );
            const text = await res.text();
            if (text.length > MAX_IMPORT)
                throw new Error('That response is over 5 MB — try a smaller one.');
            applyImport(text, url.hostname + url.pathname);
        } catch (e) {
            impErr(
                e instanceof TypeError
                    ? 'Couldn’t load that address. The site may not allow loading from other websites, or it’s offline. Try downloading the file and importing it from your computer.'
                    : e.message,
            );
        } finally {
            label.textContent = 'Import';
            go.querySelector('i').className = 'hgi-stroke hgi-file-upload';
            impReady();
        }
    }
    document
        .querySelectorAll('[data-imp-tab]')
        .forEach((b) => b.addEventListener('click', () => impTab(b.dataset.impTab)));
    $('import-dialog')
        .querySelector('[role=tablist]')
        .addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                const next = imp.tab === 'file' ? 'url' : 'file';
                impTab(next);
                $(`imp-tab-${next}`).focus();
            }
        });
    $('imp-file').addEventListener('change', (e) => impChoose(e.target.files[0]));
    $('imp-remove').addEventListener('click', () => {
        imp.file = null;
        $('imp-file').value = '';
        $('imp-chosen').classList.replace('flex', 'hidden');
        impReady();
    });
    const impDrop = $('imp-drop');
    ['dragenter', 'dragover'].forEach((ev) =>
        impDrop.addEventListener(ev, (e) => {
            e.preventDefault();
            impDrop.dataset.over = 'true';
        }),
    );
    ['dragleave', 'drop'].forEach((ev) =>
        impDrop.addEventListener(ev, (e) => {
            e.preventDefault();
            impDrop.dataset.over = 'false';
        }),
    );
    impDrop.addEventListener('drop', (e) => impChoose(e.dataTransfer.files[0]));
    $('imp-url').addEventListener('input', () => {
        impErr('');
        impReady();
    });
    $('imp-url').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (!$('imp-go').disabled) runImport();
        }
    });
    $('imp-example').addEventListener('click', () => {
        $('imp-url').value = 'https://jsonplaceholder.typicode.com/users/1';
        impReady();
        $('imp-go').focus();
    });
    $('imp-go').addEventListener('click', runImport);
    $('btn-upload').addEventListener('click', () => openImport('a'));

    // Dropping a file straight onto the editor still works
    function loadFile(file) {
        if (!file) return;
        if (file.size > 5 * 1048576)
            return P.toast('That file is over 5 MB — try a smaller one', { tone: 'error' });
        file.text().then((t) => {
            input.value = t;
            render();
            P.toast(`Opened ${file.name}`);
        });
    }
    $('file-input').addEventListener('change', (e) => {
        loadFile(e.target.files[0]);
        e.target.value = '';
    });
    const dz = $('drop-zone');
    ['dragenter', 'dragover'].forEach((ev) =>
        dz.addEventListener(ev, (e) => {
            e.preventDefault();
            $('drop-overlay').classList.replace('hidden', 'grid');
        }),
    );
    ['dragleave', 'drop'].forEach((ev) =>
        dz.addEventListener(ev, (e) => {
            e.preventDefault();
            $('drop-overlay').classList.replace('grid', 'hidden');
        }),
    );
    dz.addEventListener('drop', (e) => loadFile(e.dataTransfer.files[0]));
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            const s = input.selectionStart;
            input.setRangeText('  ', s, input.selectionEnd, 'end');
            render();
        }
    });
    let t;
    // ---------- Syntax colours in the editable inputs ----------
    // A highlighted copy of the text sits exactly over the textarea; the textarea's own text is transparent
    // (caret and selection stay visible), so you edit normally but see colours like the result pane.
    const HL_LIMIT = 200000; // very large inputs fall back to plain text so typing stays instant
    function attachHighlight(ta, isJson) {
        const hl = document.createElement('pre');
        hl.className = 'editor-hl';
        hl.setAttribute('aria-hidden', 'true');
        ta.after(hl);
        ta.classList.add('has-hl');
        const copy = [
            'paddingTop',
            'paddingRight',
            'paddingBottom',
            'paddingLeft',
            'fontFamily',
            'fontSize',
            'lineHeight',
            'letterSpacing',
            'tabSize',
        ];
        const fit = () => {
            const cs = getComputedStyle(ta);
            copy.forEach((p) => (hl.style[p] = cs[p]));
            hl.style.left = `${ta.offsetLeft}px`;
            hl.style.top = `${ta.offsetTop}px`;
            hl.style.width = `${ta.clientWidth}px`;
            hl.style.height = `${ta.clientHeight}px`; // inside the scrollbars
        };
        const sync = () => {
            const v = ta.value,
                plain = v.length > HL_LIMIT || !isJson();
            ta.classList.toggle('hl-off', v.length > HL_LIMIT);
            hl.classList.toggle('hidden', v.length > HL_LIMIT);
            hl.classList.toggle('wrap', ta.classList.contains('wrap'));
            if (v.length <= HL_LIMIT) hl.innerHTML = (plain ? J.escHtml(v) : J.highlight(v)) + '\n'; // trailing newline keeps the last line's height
            fit();
            hl.scrollTop = ta.scrollTop;
            hl.scrollLeft = ta.scrollLeft;
        };
        ta.addEventListener('input', sync);
        ta.addEventListener('scroll', () => {
            hl.scrollTop = ta.scrollTop;
            hl.scrollLeft = ta.scrollLeft;
        });
        new ResizeObserver(fit).observe(ta);
        sync();
        return sync;
    }
    const jsonInput = () => !TASKS[state.task] || TASKS[state.task].input === 'json';
    const hlA = attachHighlight(input, jsonInput);
    const hlB = attachHighlight(inputB, () => true);
    hlSync = () => {
        hlA();
        hlB();
    };

    input.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(render, 120);
    });

    // ---------- Compare: B editor actions ----------
    inputB.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(render, 120);
    });
    inputB.addEventListener('keydown', (e) => {
        if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            const s = inputB.selectionStart;
            inputB.setRangeText('  ', s, inputB.selectionEnd, 'end');
            render();
        }
    });
    function swap() {
        [input.value, inputB.value] = [inputB.value, input.value];
        render();
        P.toast('Swapped A and B', { tone: 'info' });
    }
    $('btn-swap').addEventListener('click', swap);

    // ---------- Moving content between Workspace and Compare ----------
    // A toast with Undo whenever a move replaces something
    function toastWithUndo(message, undo) {
        const note = P.toast(message, { tone: 'info' });
        const b = Object.assign(document.createElement('button'), {
            textContent: 'Undo',
            className: 'font-medium text-brand-600 hover:underline dark:text-brand-400',
        });
        b.onclick = () => {
            undo();
            note.remove();
        };
        note.appendChild(b);
    }
    // Compare → Workspace
    $('btn-a-to-ws').addEventListener('click', () => {
        if (!input.value.trim())
            return P.toast('A is empty — paste the original version first', { tone: 'info' });
        const a = input.value;
        setTask(state.lastTask);
        const prevWs = input.value;
        input.value = a;
        render();
        if (prevWs.trim() && prevWs !== a)
            toastWithUndo(`Original (A) opened in ${TASKS[state.task].label}`, () => {
                input.value = prevWs;
                render();
            });
        else P.toast(`Original (A) opened in ${TASKS[state.task].label}`, { tone: 'info' });
        input.focus();
    });
    $('btn-b-to-ws').addEventListener('click', () => {
        if (!inputB.value.trim())
            return P.toast('B is empty — paste the changed version first', { tone: 'info' });
        const b = inputB.value;
        setTask(state.lastTask);
        const prevWs = input.value;
        input.value = b;
        render();
        if (prevWs.trim() && prevWs !== b)
            toastWithUndo(`Changed version (B) opened in ${TASKS[state.task].label}`, () => {
                input.value = prevWs;
                render();
            });
        else P.toast(`Changed version (B) opened in ${TASKS[state.task].label}`, { tone: 'info' });
        input.focus();
    });
    // Workspace → Compare (as A or as B)
    const toCmpMenu = $('to-compare-menu'),
        toCmpBtn = $('btn-to-compare');
    const openToCmp = (on) => {
        toCmpMenu.hidden = !on;
        toCmpBtn.setAttribute('aria-expanded', String(on));
        if (on) toCmpMenu.querySelector('[data-to-compare]').focus();
    };
    toCmpBtn.addEventListener('click', () => openToCmp(toCmpMenu.hidden));
    document.addEventListener('click', (e) => {
        if (!toCmpMenu.hidden && !e.target.closest?.('#to-compare-wrap')) openToCmp(false);
    });
    toCmpMenu.addEventListener('keydown', (e) => {
        const items = [...toCmpMenu.querySelectorAll('[data-to-compare]')],
            i = items.indexOf(document.activeElement);
        if (e.key === 'Escape') {
            openToCmp(false);
            toCmpBtn.focus();
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
        }
    });
    toCmpMenu.addEventListener('click', (e) => {
        const b = e.target.closest('[data-to-compare]');
        if (!b) return;
        openToCmp(false);
        const ws = input.value;
        setTask('compare');
        const prevA = input.value,
            prevB = inputB.value;
        const restore = () => {
            input.value = prevA;
            inputB.value = prevB;
            render();
        };
        const replaced =
            (b.dataset.toCompare === 'a' ? prevA : prevB).trim() &&
            (b.dataset.toCompare === 'a' ? prevA : prevB) !== ws;
        if (b.dataset.toCompare === 'a') {
            input.value = ws;
            render();
            replaced
                ? toastWithUndo(
                      'Your JSON is now the original (A). Paste the newer version into B.',
                      restore,
                  )
                : P.toast('Your JSON is now the original (A). Paste the newer version into B.', {
                      tone: 'info',
                  });
            inputB.focus();
        } else {
            inputB.value = ws;
            render();
            replaced
                ? toastWithUndo(
                      'Your JSON is now the changed version (B). Paste the older version into A.',
                      restore,
                  )
                : P.toast(
                      'Your JSON is now the changed version (B). Paste the older version into A.',
                      { tone: 'info' },
                  );
            input.focus();
        }
    });
    $('btn-sample-cmp').addEventListener('click', loadSample);
    $('btn-clear-b').addEventListener('click', () => {
        const prev = inputB.value;
        inputB.value = '';
        render();
        inputB.focus();
        const note = P.toast('Changed version cleared', { tone: 'info' });
        const undo = Object.assign(document.createElement('button'), {
            textContent: 'Undo',
            className: 'font-medium text-brand-600 hover:underline dark:text-brand-400',
        });
        undo.onclick = () => {
            inputB.value = prev;
            render();
            note.remove();
        };
        note.appendChild(undo);
    });
    $('btn-upload-b').addEventListener('click', () => openImport('b'));
    $('file-input-b').addEventListener('change', (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (f)
            f.text().then((txt) => {
                inputB.value = txt;
                render();
                P.toast(`Opened ${f.name} into B`);
            });
    });
    document.addEventListener('keydown', (e) => {
        if (e.altKey && e.key.toLowerCase() === 's' && state.task === 'compare') {
            e.preventDefault();
            swap();
        }
    });

    // ---------- Result actions ----------
    $('btn-copy').addEventListener('click', () => {
        if (!state.result) return;
        P.copy(state.result.copy, `${TASKS[state.task].label} result copied`); // the button confirms itself (app.js)
    });
    $('btn-download').addEventListener('click', async () => {
        if (!state.result) return;
        const res = state.result;
        const name = await askFileName(
            res.filename,
            res.cmp ? 'Text report' : `${ext(res.filename).toUpperCase()} file`,
        );
        if (name) P.download(res.copy, name, res.mime);
    });

    // ---------- Download ▾ : other formats that make sense for the current result ----------
    const ext = (name) => (name.match(/\.(\w+)$/) || [, 'txt'])[1];
    const base = (name) => name.replace(/\.\w+$/, '');
    const LANG = {
        json: 'json',
        ts: 'ts',
        yaml: 'yaml',
        yml: 'yaml',
        csv: 'csv',
        xml: 'xml',
        toon: 'text',
        txt: 'text',
    };
    // A list of flat-ish records → rows (nested objects flattened one level as a.b, arrays kept as JSON)
    function asRecords(v) {
        if (
            !Array.isArray(v) ||
            !v.length ||
            !v.every((x) => x && typeof x === 'object' && !Array.isArray(x))
        )
            return null;
        const flat = (o, pre = '') =>
            Object.entries(o).reduce((m, [k, val]) => {
                if (val && typeof val === 'object' && !Array.isArray(val) && !pre)
                    Object.assign(m, flat(val, `${k}.`));
                else
                    m[pre + k] =
                        val !== null && typeof val === 'object' ? JSON.stringify(val) : val;
                return m;
            }, {});
        const rows = v.map((o) => flat(o));
        const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
        return { cols, rows };
    }
    // JSON Patch (RFC 6902) paths: $.a.b[2] → /a/b/2
    const pointer = (path) =>
        path
            .replace(/^\$/, '')
            .replace(/\[(\d+)\]/g, '.$1')
            .split('.')
            .filter(Boolean)
            .map((k) => k.replace(/~/g, '~0').replace(/\//g, '~1'))
            .join('/')
            .replace(/^/, '/');
    // Unified diff of the two formatted versions (Git / code review compatible)
    function unifiedDiff(a, b) {
        const A = J.format(a, 2).split('\n'),
            B = J.format(b, 2).split('\n');
        if (A.length * B.length > 4e6) return null; // too large to diff in the browser comfortably
        const L = Array.from({ length: A.length + 1 }, () => new Uint32Array(B.length + 1));
        for (let i = A.length - 1; i >= 0; i--)
            for (let j = B.length - 1; j >= 0; j--)
                L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
        const ops = [];
        let i = 0,
            j = 0;
        while (i < A.length || j < B.length) {
            if (i < A.length && j < B.length && A[i] === B[j]) {
                ops.push([' ', A[i]]);
                i++;
                j++;
            } else if (i < A.length && (j >= B.length || L[i + 1][j] >= L[i][j + 1])) {
                ops.push(['-', A[i]]);
                i++;
            } // removals first, as in git
            else {
                ops.push(['+', B[j]]);
                j++;
            }
        }
        // Group into hunks with 3 lines of context
        const out = ['--- a/original.json', '+++ b/changed.json'];
        let k = 0;
        while (k < ops.length) {
            if (ops[k][0] === ' ') {
                k++;
                continue;
            }
            let start = Math.max(0, k - 3),
                end = k;
            while (end < ops.length) {
                if (ops[end][0] !== ' ') {
                    end++;
                    continue;
                }
                let run = 0;
                while (end + run < ops.length && ops[end + run][0] === ' ') run++;
                if (run > 6 || end + run >= ops.length) {
                    end = Math.min(ops.length, end + 3);
                    break;
                }
                end += run;
            }
            const hunk = ops.slice(start, end);
            const aStart = ops.slice(0, start).filter((o) => o[0] !== '+').length + 1,
                bStart = ops.slice(0, start).filter((o) => o[0] !== '-').length + 1;
            out.push(
                `@@ -${aStart},${hunk.filter((o) => o[0] !== '+').length} +${bStart},${hunk.filter((o) => o[0] !== '-').length} @@`,
            );
            hunk.forEach(([t, l]) => out.push(t + l));
            k = end;
        }
        return out.join('\n') + '\n';
    }
    const mdCell = (v) =>
        String(v ?? '')
            .replace(/\|/g, '\\|')
            .replace(/\n/g, ' ');
    function formatsFor(res) {
        const name = res.filename,
            e = ext(name),
            list = [];
        const main = {
            id: 'main',
            icon: 'hgi-download-01',
            label: res.cmp ? 'Text report' : `${e.toUpperCase()} file`,
            hint: res.cmp ? 'Every difference, one per line' : 'The result as shown',
            file: name,
            make: () => [res.copy, res.mime || 'application/json'],
        };
        main.group = 'Data';
        list.push(main);
        if (res.cmp) {
            list.push({
                group: 'Data',
                id: 'diff',
                icon: 'hgi-git-compare',
                label: 'Unified diff',
                hint: 'Line-by-line changes Git and code review tools read',
                file: 'changes.diff',
                make: () => {
                    const d = unifiedDiff(res.cmp.a, res.cmp.b);
                    if (d == null) throw new Error('These versions are too large to diff here');
                    return [d, 'text/x-diff'];
                },
            });
            list.push({
                group: 'Data',
                id: 'patch',
                icon: 'hgi-code',
                label: 'JSON Patch',
                hint: 'Machine-readable list of changes (RFC 6902)',
                file: 'changes.patch.json',
                make: () => [
                    JSON.stringify(
                        res.cmp.changes
                            .filter((c) => c.kind !== 'moved')
                            .map((c) =>
                                c.kind === 'added'
                                    ? { op: 'add', path: pointer(c.path), value: c.to }
                                    : c.kind === 'removed'
                                      ? { op: 'remove', path: pointer(c.path) }
                                      : { op: 'replace', path: pointer(c.path), value: c.to },
                            ),
                        null,
                        2,
                    ),
                    'application/json-patch+json',
                ],
            });
            list.push({
                group: 'Documents',
                id: 'md',
                icon: 'hgi-note-01',
                label: 'Markdown table',
                hint: 'Paste into a ticket, pull request or README',
                file: 'differences.md',
                make: () => [
                    '| Change | Path | Before | After |\n|---|---|---|---|\n' +
                        res.cmp.changes
                            .map(
                                (c) =>
                                    `| ${c.kind} | \`${mdCell(c.path)}\` | ${c.kind === 'added' ? '' : `\`${mdCell(JSON.stringify(c.from))}\``} | ${c.kind === 'removed' ? '' : `\`${mdCell(JSON.stringify(c.to))}\``} |`,
                            )
                            .join('\n') +
                        '\n',
                    'text/markdown',
                ],
            });
        } else {
            const recs = asRecords(
                state.task === 'csv' || TASKS[state.task].input === 'json' ? state.value : null,
            );
            if (
                Array.isArray(state.value) &&
                TASKS[state.task].input === 'json' &&
                state.value.length
            )
                list.push({
                    group: 'Data',
                    id: 'jsonl',
                    icon: 'hgi-left-to-right-list-bullet',
                    label: 'JSON Lines',
                    hint: `${state.value.length} items, one per line · for data and logging pipelines`,
                    file: `${base(name)}.jsonl`,
                    make: () => [
                        state.value.map((x) => JSON.stringify(x)).join('\n') + '\n',
                        'application/x-ndjson',
                    ],
                });
            if (recs) {
                list.push({
                    group: 'Data',
                    id: 'xlsx',
                    icon: 'hgi-table-02',
                    label: 'Excel spreadsheet',
                    hint: `${recs.rows.length} rows · opens in Excel, Sheets or Numbers`,
                    file: `${base(name)}.xlsx`,
                    xlsx: recs,
                });
                list.push({
                    group: 'Data',
                    id: 'tsv',
                    icon: 'hgi-table',
                    label: 'Tab-separated (TSV)',
                    hint: 'Pastes cleanly into any spreadsheet',
                    file: `${base(name)}.tsv`,
                    make: () => [
                        [
                            recs.cols.join('\t'),
                            ...recs.rows.map((r) =>
                                recs.cols
                                    .map((c) => String(r[c] ?? '').replace(/[\t\n]/g, ' '))
                                    .join('\t'),
                            ),
                        ].join('\n') + '\n',
                        'text/tab-separated-values',
                    ],
                });
            }
            list.push({
                group: 'Documents',
                id: 'md',
                icon: 'hgi-note-01',
                label: 'Markdown',
                hint: 'In a code block, for READMEs, tickets and PRs',
                file: `${base(name)}.md`,
                make: () => [
                    '\`\`\`' + (LANG[e] || '') + '\n' + res.copy + '\n\`\`\`\n',
                    'text/markdown',
                ],
            });
        }
        if (e !== 'txt')
            list.push({
                group: 'Data',
                id: 'txt',
                icon: 'hgi-file-01',
                label: 'Plain text',
                hint: 'For tools that only accept .txt',
                file: `${base(name)}.txt`,
                make: () => [res.copy, 'text/plain'],
            });
        // Documents
        if (res.cmp) {
            list.push({
                group: 'Documents',
                id: 'html',
                icon: 'hgi-browser',
                label: 'HTML report',
                hint: 'A coloured page of the differences — opens in any browser',
                file: 'compare-report.html',
                make: () => [compareReport(res), 'text/html'],
            });
            list.push({
                group: 'Documents',
                id: 'pdf',
                icon: 'hgi-pdf-01',
                label: 'PDF',
                hint: 'Prints the report — choose “Save as PDF”',
                file: 'compare-report.pdf',
                print: () => compareReport(res),
            });
            list.push({
                group: 'Documents',
                id: 'docx',
                icon: 'hgi-doc-01',
                label: 'Word document',
                hint: 'The differences as a list, for review notes',
                file: 'compare-report.docx',
                docx: true,
            });
        } else {
            list.push({
                group: 'Documents',
                id: 'html',
                icon: 'hgi-browser',
                label: 'HTML page',
                hint: 'The coloured result as a standalone page',
                file: `${base(name)}.html`,
                make: () => [codePage(res), 'text/html'],
            });
            list.push({
                group: 'Documents',
                id: 'pdf',
                icon: 'hgi-pdf-01',
                label: 'PDF',
                hint: 'Prints the coloured result — choose “Save as PDF”',
                file: `${base(name)}.pdf`,
                print: () => codePage(res),
            });
            list.push({
                group: 'Documents',
                id: 'docx',
                icon: 'hgi-doc-01',
                label: 'Word document',
                hint: 'The coloured result in a .docx',
                file: `${base(name)}.docx`,
                docx: true,
            });
            // Images
            list.push({
                group: 'Images',
                id: 'png',
                icon: 'hgi-image-01',
                label: 'PNG image',
                hint: 'A picture of the coloured code, for slides and posts',
                file: `${base(name)}.png`,
                png: true,
            });
            list.push({
                group: 'Images',
                id: 'svg',
                icon: 'hgi-image-composition',
                label: 'SVG image',
                hint: 'Sharp at any size, editable in design tools',
                file: `${base(name)}.svg`,
                make: () => [codeSvg(res), 'image/svg+xml'],
            });
        }
        const ORDER = ['Data', 'Documents', 'Images'];
        return list.sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group));
    }
    let XLSXLoading = null;
    const loadXLSX = () =>
        window.XLSX
            ? Promise.resolve(window.XLSX)
            : (XLSXLoading ||= new Promise((ok, fail) => {
                  const sc = Object.assign(document.createElement('script'), {
                      src: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
                      onload: () => ok(window.XLSX),
                      onerror: () => {
                          XLSXLoading = null;
                          fail(new Error('load'));
                      },
                  });
                  document.head.appendChild(sc);
              }));
    // ----- Shared pieces for documents and images -----
    const TOK = {
        'tok-key': '#1d4ed8',
        'tok-str': '#15803d',
        'tok-num': '#b45309',
        'tok-bool': '#7c3aed',
        'tok-null': '#be123c',
        'tok-punc': '#64748b',
    };
    const INK = '#1e293b';
    // Each line as coloured runs: [{ text, color }]
    function colouredLines(res) {
        const html =
            lastCodeHtml ??
            (ext(res.filename) === 'json' ? J.highlight(res.copy) : J.escHtml(res.copy));
        const tmp = document.createElement('div');
        return html.split('\n').map((line) => {
            tmp.innerHTML = line;
            const runs = [];
            const walk = (node, color) =>
                node.childNodes.forEach((n) => {
                    if (n.nodeType === 3) {
                        if (n.textContent)
                            runs.push({ text: n.textContent.replace(/	/g, '  '), color });
                    } // tabs → 2 spaces in images and Word
                    else walk(n, TOK[[...n.classList].find((c) => TOK[c])] || color);
                });
            walk(tmp, INK);
            return runs;
        });
    }
    const esc = (t) => J.escHtml(t);
    const stamp = () =>
        new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    const pageShell = (
        title,
        body,
        extraCss = '',
    ) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>body{margin:0;background:#f8fafc;color:${INK};font:14px/1.5 Inter,system-ui,-apple-system,Segoe UI,sans-serif}main{max-width:960px;margin:0 auto;padding:32px 24px}
h1{font-size:20px;margin:0}p.meta{margin:4px 0 20px;color:#64748b;font-size:12px}.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden}
pre{margin:0;padding:16px 0;font:13px/1.7 "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;overflow:auto}.ln{display:inline-block;width:3em;padding-right:1em;text-align:right;color:#94a3b8;user-select:none}
${Object.entries(TOK)
    .map(([k, c]) => `.${k}{color:${c}}`)
    .join('')}${extraCss}
@media print{body{background:#fff}main{padding:0}.card{border:none}pre{white-space:pre-wrap;overflow:visible}}</style></head><body><main>${body}</main></body></html>`;
    // A standalone, coloured page of the result
    function codePage(res) {
        const html =
            lastCodeHtml ??
            (ext(res.filename) === 'json' ? J.highlight(res.copy) : J.escHtml(res.copy));
        const lines = html
            .split('\n')
            .map((l, i) => `<span class="ln">${i + 1}</span>${l}`)
            .join('\n');
        return pageShell(
            `${TASKS[state.task].label} · ${res.filename}`,
            `<h1>${esc(TASKS[state.task].label)} result</h1><p class="meta">${esc(res.filename)} · made with DevTools · ${stamp()}</p><div class="card"><pre>${lines}</pre></div>`,
        );
    }
    // A readable report of a Compare
    function compareReport(res) {
        const c = res.cmp.changes,
            counts = c.reduce((m, x) => ((m[x.kind] = (m[x.kind] || 0) + 1), m), {});
        const tone = {
            added: ['#effaf3', '#1c6642', 'Added'],
            removed: ['#fff1f2', '#be123c', 'Removed'],
            changed: ['#fffbeb', '#b45309', 'Changed'],
            moved: ['#f0f9ff', '#0369a1', 'Reordered'],
        };
        const val = (v) => `<code>${esc(JSON.stringify(v))}</code>`;
        const rows = c
            .map(
                (x) =>
                    `<tr style="box-shadow:inset 4px 0 ${tone[x.kind][1]}"><td><span class="pill" style="background:${tone[x.kind][0]};color:${tone[x.kind][1]}">${tone[x.kind][2]}</span></td><td><code>${esc(x.path)}</code></td><td>${x.kind === 'added' || x.kind === 'moved' ? '' : val(x.from)}</td><td>${x.kind === 'removed' || x.kind === 'moved' ? '' : val(x.to)}</td></tr>`,
            )
            .join('');
        const chips = Object.entries(counts)
            .map(
                ([k, n]) =>
                    `<span class="pill" style="background:${tone[k][0]};color:${tone[k][1]}">${n} ${tone[k][2].toLowerCase()}</span>`,
            )
            .join(' ');
        return pageShell(
            'Compare report',
            `<h1>Compare report</h1><p class="meta">${c.length} difference${c.length === 1 ? '' : 's'} · made with DevTools · ${stamp()}</p><p>${chips}</p>
<div class="card"><table><thead><tr><th>Change</th><th>Path</th><th>Before</th><th>After</th></tr></thead><tbody>${rows}</tbody></table></div>`,
            'table{width:100%;border-collapse:collapse;font-size:13px}th{text-align:left;font-weight:600;color:#475569;background:#f8fafc;padding:10px 14px;border-bottom:1px solid #e2e8f0}td{padding:10px 14px;border-top:1px solid #f1f5f9;vertical-align:top}code{font:12px "JetBrains Mono",ui-monospace,monospace;background:#f1f5f9;padding:2px 6px;border-radius:4px}.pill{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600}',
        );
    }
    // PDF: the same page, through the browser's print dialog ("Save as PDF")
    function printPage(html) {
        const f = Object.assign(document.createElement('iframe'), { title: 'Print' });
        Object.assign(f.style, {
            position: 'fixed',
            right: '0',
            bottom: '0',
            width: '0',
            height: '0',
            border: '0',
        });
        document.body.appendChild(f);
        f.contentDocument.open();
        f.contentDocument.write(html);
        f.contentDocument.close();
        setTimeout(() => {
            f.contentWindow.focus();
            f.contentWindow.print();
            setTimeout(() => f.remove(), 1000);
        }, 150);
        P.toast('Choose “Save as PDF” in the print dialog', { tone: 'info' });
    }
    // Image: an SVG of the coloured lines (and a PNG drawn from it)
    const IMG_MAX = 300; // lines; longer results are cut with a note
    function codeSvg(res) {
        let lines = colouredLines(res);
        const cut = lines.length > IMG_MAX ? lines.length - IMG_MAX : 0;
        if (cut)
            lines = [
                ...lines.slice(0, IMG_MAX),
                [{ text: `… ${cut} more lines`, color: '#94a3b8' }],
            ];
        const ch = 7.8,
            lh = 22,
            pad = 24,
            gutter = 44;
        const width = Math.min(
            2400,
            Math.max(
                480,
                Math.ceil(
                    Math.max(...lines.map((r) => r.reduce((n, x) => n + x.text.length, 0))) * ch,
                ) +
                    gutter +
                    pad * 2,
            ),
        );
        const height = lines.length * lh + pad * 2 + 36;
        const body = lines
            .map(
                (runs, i) =>
                    `<text x="${pad + gutter}" y="${pad + 36 + (i + 1) * lh - 6}" xml:space="preserve">${runs.map((r) => `<tspan fill="${r.color}">${esc(r.text)}</tspan>`).join('')}</text><text x="${pad + gutter - 14}" y="${pad + 36 + (i + 1) * lh - 6}" text-anchor="end" fill="#94a3b8">${i < IMG_MAX ? i + 1 : ''}</text>`,
            )
            .join('');
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="JetBrains Mono, ui-monospace, Menlo, Consolas, monospace" font-size="13">
<rect width="100%" height="100%" rx="14" fill="#ffffff" stroke="#e2e8f0"/><circle cx="${pad + 6}" cy="${pad + 6}" r="6" fill="#fda4af"/><circle cx="${pad + 26}" cy="${pad + 6}" r="6" fill="#fcd34d"/><circle cx="${pad + 46}" cy="${pad + 6}" r="6" fill="#86efac"/>
<text x="${width - pad}" y="${pad + 10}" text-anchor="end" fill="#94a3b8" font-family="Inter, system-ui, sans-serif" font-size="12">${esc(res.filename)}</text>${body}</svg>`;
    }
    function svgToPng(svg) {
        return new Promise((ok, fail) => {
            const img = new Image(),
                scale = 2;
            img.onload = () => {
                const c = Object.assign(document.createElement('canvas'), {
                    width: img.width * scale,
                    height: img.height * scale,
                });
                const g = c.getContext('2d');
                g.scale(scale, scale);
                g.drawImage(img, 0, 0);
                c.toBlob(
                    (b) => (b ? ok(b) : fail(new Error('Couldn’t draw the image'))),
                    'image/png',
                );
            };
            img.onerror = () => fail(new Error('Couldn’t draw the image'));
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        });
    }
    // Word: the coloured lines in a monospace document, or the Compare changes as a list
    let DocxLoading = null;
    const loadDocx = () =>
        window.docx
            ? Promise.resolve(window.docx)
            : (DocxLoading ||= new Promise((ok, fail) => {
                  const sc = Object.assign(document.createElement('script'), {
                      src: 'https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js',
                      onload: () => ok(window.docx),
                      onerror: () => {
                          DocxLoading = null;
                          fail(new Error('load-docx'));
                      },
                  });
                  document.head.appendChild(sc);
              }));
    async function wordDoc(res) {
        const D = await loadDocx();
        const hex = (c) => c.replace('#', '');
        const mono = (text, color = INK, extra = {}) =>
            new D.TextRun({ text, font: 'Consolas', size: 19, color: hex(color), ...extra });
        const title = new D.Paragraph({
            heading: D.HeadingLevel.HEADING_1,
            children: [
                new D.TextRun(res.cmp ? 'Compare report' : `${TASKS[state.task].label} result`),
            ],
        });
        const meta = new D.Paragraph({
            children: [
                new D.TextRun({
                    text: `${res.cmp ? `${res.cmp.changes.length} differences` : res.filename} · made with DevTools · ${stamp()}`,
                    color: '64748B',
                    size: 18,
                }),
            ],
        });
        let body;
        if (res.cmp) {
            const tone = { added: '1C6642', removed: 'BE123C', changed: 'B45309', moved: '0369A1' };
            body = res.cmp.changes.map(
                (c) =>
                    new D.Paragraph({
                        spacing: { after: 80 },
                        children: [
                            new D.TextRun({
                                text: `${c.kind[0].toUpperCase()}${c.kind.slice(1)}  `,
                                bold: true,
                                color: tone[c.kind],
                            }),
                            mono(c.path),
                            ...(c.kind === 'changed'
                                ? [
                                      mono(
                                          `  ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`,
                                          '#475569',
                                      ),
                                  ]
                                : c.kind === 'added'
                                  ? [mono(`  ${JSON.stringify(c.to)}`, '#475569')]
                                  : c.kind === 'removed'
                                    ? [mono(`  was ${JSON.stringify(c.from)}`, '#475569')]
                                    : []),
                        ],
                    }),
            );
        } else {
            body = colouredLines(res).map(
                (runs) =>
                    new D.Paragraph({
                        spacing: { after: 0, line: 276 },
                        children: runs.length ? runs.map((r) => mono(r.text, r.color)) : [mono('')],
                    }),
            );
        }
        const doc = new D.Document({
            sections: [{ children: [title, meta, new D.Paragraph(''), ...body] }],
        });
        return D.Packer.toBlob(doc);
    }

    // ---------- Name the file before it downloads ----------
    // The extension is fixed (it decides the format); only the name is edited. Enter downloads, Esc cancels.
    const nameDlg = document.createElement('dialog');
    nameDlg.id = 'dl-name-dialog';
    nameDlg.className =
        'w-[min(92vw,440px)] rounded-2xl border border-slate-200 bg-white p-0 text-slate-800 shadow-2xl dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100';
    nameDlg.setAttribute('aria-labelledby', 'dl-name-title');
    nameDlg.innerHTML = `<form method="dialog" class="p-6" id="dl-name-form">
        <div class="flex items-start gap-3">
            <span class="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"><i class="hgi-stroke hgi-download-01 text-xl"></i></span>
            <div class="flex-1"><h2 id="dl-name-title" class="text-base font-semibold">Download</h2><p id="dl-name-sub" class="text-sm text-slate-500 dark:text-slate-400"></p></div>
            <button type="button" data-action="close-dialog" class="grid size-8 place-items-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5" aria-label="Close"><i class="hgi-stroke hgi-cancel-01"></i></button>
        </div>
        <div class="mt-5 text-sm">
            <label for="dl-name-input" class="font-medium">File name</label>
            <div class="mt-1.5 flex h-10 items-stretch overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30 dark:border-white/10 dark:bg-zinc-800">
                <input id="dl-name-input" type="text" autocomplete="off" spellcheck="false" maxlength="120" class="min-w-0 flex-1 bg-transparent px-3 outline-none" />
                <span id="dl-name-ext" class="grid place-items-center border-l border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400"></span>
            </div>
            <p id="dl-name-hint" class="mt-1.5 text-xs text-slate-500 dark:text-slate-400"></p>
        </div>
        <div class="mt-6 flex justify-end gap-2">
            <button type="button" data-action="close-dialog" class="h-9 rounded-lg px-3.5 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5">Cancel</button>
            <button type="submit" id="dl-name-go" class="btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-50 px-3.5 text-sm font-semibold text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30 dark:hover:bg-brand-500/20"><i class="hgi-stroke hgi-download-01"></i>Download</button>
        </div>
    </form>`;
    document.body.appendChild(nameDlg);
    const cleanName = (n) =>
        n
            .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
            .replace(/^[\s.]+|[\s.]+$/g, '')
            .slice(0, 120);
    function askFileName(file, label) {
        const e = ext(file),
            dflt = base(file);
        return new Promise((resolve) => {
            const input = $('dl-name-input');
            input.value = dflt;
            $('dl-name-ext').textContent = `.${e}`;
            $('dl-name-sub').textContent = label;
            $('dl-name-hint').textContent =
                'Letters, numbers, spaces, dashes and dots work everywhere.';
            let done = false;
            const finish = (v) => {
                if (done) return;
                done = true;
                nameDlg.removeEventListener('close', onClose);
                resolve(v);
            };
            const onClose = () => finish(null);
            nameDlg.addEventListener('close', onClose);
            $('dl-name-form').onsubmit = (ev) => {
                ev.preventDefault();
                const n = cleanName(input.value) || dflt;
                finish(`${n}.${e}`);
                nameDlg.close();
            };
            nameDlg.showModal();
            input.focus();
            input.select();
        });
    }

    async function downloadAs(f) {
        try {
            if (f.print) return printPage(f.print()); // the print dialog names the PDF itself
            const name = await askFileName(f.file, f.label);
            if (!name) return;
            f = { ...f, file: name };
            if (f.png) {
                const b = await svgToPng(codeSvg(state.result));
                return P.download(b, f.file, 'image/png');
            }
            if (f.docx) {
                const b = await wordDoc(state.result);
                return P.download(
                    b,
                    f.file,
                    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                );
            }
            if (f.xlsx) {
                const X = await loadXLSX();
                const ws = X.utils.json_to_sheet(f.xlsx.rows, { header: f.xlsx.cols });
                const wb = X.utils.book_new();
                X.utils.book_append_sheet(wb, ws, 'Data');
                X.writeFile(wb, f.file);
                return P.toast(`Downloaded ${f.file}`);
            }
            const [text, mime] = f.make();
            P.download(text, f.file, mime);
        } catch (err) {
            P.toast(
                err.message === 'load'
                    ? 'Couldn’t load the spreadsheet tool — check your connection and try again'
                    : err.message === 'load-docx'
                      ? 'Couldn’t load the Word tool — check your connection and try again'
                      : err.message,
                { tone: 'error' },
            );
        }
    }
    const dlBtn = $('btn-dl-more'),
        dlMenu = $('dl-menu');
    let dlItems = [];
    function openDl(on) {
        dlMenu.hidden = !on;
        dlBtn.setAttribute('aria-expanded', String(on));
        if (!on || !state.result) return;
        dlItems = formatsFor(state.result);
        dlMenu.innerHTML = dlItems
            .map(
                (f, i) =>
                    (i === 0 || f.group !== dlItems[i - 1].group
                        ? `<p class="px-3 pb-1 ${i ? 'mt-1 border-t border-slate-100 pt-2.5 dark:border-white/5' : 'pt-2'} text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">${f.group}</p>`
                        : '') +
                    `<button type="button" role="menuitem" data-dl="${i}" title="${f.hint}" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none dark:hover:bg-white/5 dark:focus-visible:bg-white/5">
            <i class="hgi-stroke ${f.icon} text-sm text-slate-500 dark:text-slate-400"></i>
            <span class="min-w-0 flex-1"><span class="flex items-center gap-2">${f.label}${i === 0 ? '<span class="rounded bg-slate-100 px-1 text-[10px] font-medium text-slate-500 dark:bg-white/10 dark:text-slate-400">Default</span>' : ''}</span></span>
            <code class="shrink-0 font-mono text-[11px] text-slate-400">.${ext(f.file)}</code></button>`,
            )
            .join('');
        placeDl();
        dlMenu.querySelector('[data-dl]')?.focus({ preventScroll: true });
    }
    // The menu floats above the page (the result pane would clip it): below the button when it fits,
    // otherwise above it, and never taller than the space on that side
    function placeDl() {
        if (dlMenu.parentElement !== document.body) document.body.appendChild(dlMenu);
        const r = dlBtn.getBoundingClientRect(),
            gap = 6,
            margin = 12;
        const below = innerHeight - r.bottom - gap - margin,
            above = r.top - gap - margin;
        dlMenu.style.maxHeight = '';
        const want = Math.min(dlMenu.scrollHeight, 560);
        const up = want > below && above > below;
        dlMenu.dataset.side = up ? 'top' : 'bottom';
        dlMenu.style.maxHeight = `${Math.max(160, Math.min(want, up ? above : below))}px`;
        dlMenu.style.top = up ? '' : `${r.bottom + gap}px`;
        dlMenu.style.bottom = up ? `${innerHeight - r.top + gap}px` : '';
        dlMenu.style.right = `${Math.max(margin, innerWidth - r.right)}px`;
    }
    addEventListener('resize', () => {
        if (!dlMenu.hidden) placeDl();
    });
    $('workspace').addEventListener(
        'scroll',
        () => {
            if (!dlMenu.hidden) placeDl();
        },
        { passive: true },
    ); // stays attached to the button
    dlBtn.addEventListener('click', () => openDl(dlMenu.hidden));
    document.addEventListener('click', (e) => {
        if (!dlMenu.hidden && !e.target.closest?.('#dl-group, #dl-menu')) openDl(false);
    });
    dlMenu.addEventListener('click', (e) => {
        const b = e.target.closest('[data-dl]');
        if (!b) return;
        openDl(false);
        downloadAs(dlItems[+b.dataset.dl]);
        dlBtn.focus();
    });
    dlMenu.addEventListener('keydown', (e) => {
        const items = [...dlMenu.querySelectorAll('[data-dl]')],
            i = items.indexOf(document.activeElement);
        if (e.key === 'Escape') {
            e.preventDefault();
            openDl(false);
            dlBtn.focus();
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
        }
    });
    // ---------- Save: a small dialog asks for an optional title ----------
    const defaultTitle = () =>
        `${TASKS[state.task].label} · ${new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
    function save() {
        if (!input.value.trim()) return;
        const dlg = $('save-dialog');
        if (dlg.open) return confirmSave(); // Ctrl+S again inside the dialog saves
        const fallback = defaultTitle();
        $('save-title-input').value = '';
        $('save-title-input').placeholder = fallback;
        const cell = (label, value, icon) =>
            `<div class="rounded-lg border border-slate-200 p-2.5 dark:border-white/10"><dt class="flex items-center gap-1 text-slate-500 dark:text-slate-400"><i class="hgi-stroke ${icon}"></i>${label}</dt><dd class="mt-0.5 truncate font-medium text-slate-900 dark:text-white">${J.escHtml(value)}</dd></div>`;
        $('save-summary').innerHTML =
            cell('Task', TASKS[state.task].label, TASKS[state.task].icon) +
            cell('Lines', String(input.value.split('\n').length), 'hgi-text') +
            cell('Size', bytes(new Blob([input.value]).size), 'hgi-file-02');
        dlg.showModal();
        $('save-title-input').focus();
    }
    function confirmSave() {
        const title = $('save-title-input').value.trim() || $('save-title-input').placeholder;
        const lib = P.store.get('proto-library', []);
        lib.unshift({
            id: Date.now(),
            title,
            task: state.task,
            created: Date.now(),
            size: input.value.length,
            content: input.value,
        });
        P.store.set('proto-library', lib.slice(0, 100));
        $('save-dialog').close();
        P.toast(`Saved “${J.escHtml(title)}”`, {
            action: { label: 'View', href: 'library.html#saved' },
        });
    }
    $('btn-save').addEventListener('click', save);
    $('btn-confirm-save').addEventListener('click', confirmSave);
    $('save-title-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            confirmSave();
        }
    });
    // ---------- Share: two steps — 1 Details, 2 Your link ----------
    function shareStep(n) {
        $('share-step-1').classList.toggle('hidden', n !== 1);
        $('share-step-2').classList.toggle('hidden', n !== 2);
        $('share-progress').style.width = n === 2 ? '100%' : '0%';
        document.querySelectorAll('[data-step-ind]').forEach((li) => {
            const s = +li.dataset.stepInd,
                done = s < n,
                current = s === n;
            const dot = li.querySelector('.step-dot');
            dot.className = `step-dot grid size-6 place-items-center rounded-full text-[11px] font-semibold ${done || current ? 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30' : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'}`;
            dot.innerHTML = done ? '<i class="hgi-stroke hgi-tick-02 text-xs"></i>' : s;
            li.querySelector('.step-label').className =
                `step-label ${current ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`;
            li.toggleAttribute('aria-current', current);
            if (current) li.setAttribute('aria-current', 'step');
        });
        $('btn-create-link').classList.toggle('hidden', n !== 1);
        $('share-view-lib').classList.toggle('hidden', n !== 2);
        $('share-view-lib').classList.toggle('inline-flex', n === 2);
        $('share-cancel').textContent = n === 2 ? 'Done' : 'Cancel';
    }
    $('btn-share').addEventListener('click', () => {
        $('share-title-input').value = '';
        $('share-password').value = '';
        $('share-password').type = 'password';
        $('share-expiry').selectedIndex = 1; // In 1 day
        shareStep(1);
        $('share-dialog').showModal();
        $('share-title-input').focus();
    });
    $('share-pw-toggle').addEventListener('click', () => {
        const pw = $('share-password'),
            show = pw.type === 'password';
        pw.type = show ? 'text' : 'password';
        $('share-pw-toggle').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        $('share-pw-toggle').title = show ? 'Hide password' : 'Show password';
        $('share-pw-toggle').querySelector('i').className =
            `hgi-stroke ${show ? 'hgi-view-off' : 'hgi-view'} text-base`;
    });
    $('share-step-1').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
            e.preventDefault();
            $('btn-create-link').click();
        }
    });
    // Only a SHA-256 of the password is kept (the prototype stores links in this browser's localStorage)
    const sha256 = async (s) =>
        [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
    $('btn-create-link').addEventListener('click', async () => {
        const code = Math.random().toString(36).slice(2, 8);
        const title = $('share-title-input').value.trim();
        const expiry = $('share-expiry').value;
        const password = $('share-password').value;
        const hasPw = !!password;
        $('share-link').value = `${location.origin}${window.SHARE_BASE || '/'}${code}`;
        $('share-open-link').href = `${window.SHARE_BASE || '/'}${code}`;
        // Summary of what was chosen in step 1
        const cell = (label, value, icon) =>
            `<div class="rounded-lg border border-slate-200 p-2.5 dark:border-white/10"><dt class="flex items-center gap-1 text-slate-500 dark:text-slate-400"><i class="hgi-stroke ${icon}"></i>${label}</dt><dd class="mt-0.5 truncate font-medium text-slate-900 dark:text-white" title="${J.escHtml(value)}">${J.escHtml(value)}</dd></div>`;
        $('share-summary').innerHTML =
            cell('Title', title || 'No title', 'hgi-text') +
            cell('Expires', expiry, 'hgi-clock-01') +
            cell('Password', hasPw ? 'Protected' : 'None', 'hgi-square-lock-02');
        const shared = P.store.get('proto-shared', []);
        const LIFETIME = {
            'In 1 hour': 3600e3,
            'In 1 day': 864e5,
            'In 7 days': 7 * 864e5,
            'In 30 days': 30 * 864e5,
            Never: null,
        };
        const created = Date.now();
        shared.unshift({
            code,
            task: state.task,
            created,
            views: 0,
            expires: LIFETIME[expiry] == null ? null : created + LIFETIME[expiry],
            ...(title && { title }),
            ...(hasPw && { protected: true, pwHash: await sha256(password) }),
            // what the shared page shows: the input (+ B when comparing) and the task's settings
            content: input.value,
            ...(state.task === 'compare' && { contentB: inputB.value }),
            opts: {
                indent: state.indent,
                sort: state.sort,
                root: state.root,
                schemaMode: state.schemaMode,
                cmp: state.cmp,
            },
        });
        P.store.set('proto-shared', shared.slice(0, 100));
        shareStep(2);
        $('btn-copy-link').focus();
    });
    $('btn-copy-link').addEventListener('click', () =>
        P.copy($('share-link').value, 'Link copied'),
    );

    // ---------- Pane switching on small screens ----------
    function setPane(which) {
        document
            .querySelectorAll('[data-pane-tab]')
            .forEach((b) => b.setAttribute('aria-selected', String(b.dataset.paneTab === which)));
        const show = (el, on) => {
            el.classList.toggle('hidden', !on);
            el.classList.toggle('flex', on);
            el.classList.add('xl:flex');
        };
        show($('pane-input'), which === 'input');
        show($('pane-output'), which === 'output');
    }
    document
        .querySelectorAll('[data-pane-tab]')
        .forEach((b) => b.addEventListener('click', () => setPane(b.dataset.paneTab)));

    // ---------- Navigation + shortcuts ----------
    [menu, $('task-chips')].forEach((el) =>
        el.addEventListener('click', (e) => {
            const a = e.target.closest('[data-task]');
            if (!a) return;
            e.preventDefault();
            setTask(a.dataset.task);
            openMenu(false);
        }),
    );
    // Workspace · Compare switch
    $('mode-switch').addEventListener('click', (e) => {
        const a = e.target.closest('[data-mode]');
        if (!a) return;
        e.preventDefault();
        setTask(a.dataset.mode === 'compare' ? 'compare' : state.lastTask);
    });
    window.addEventListener('hashchange', () => setTask(location.hash.slice(1), { push: false }));
    document.addEventListener('keydown', (e) => {
        const mod = e.metaKey || e.ctrlKey;
        if (mod && e.shiftKey && e.key.toLowerCase() === 'c' && state.result) {
            e.preventDefault();
            $('btn-copy').click();
        } else if (mod && e.key.toLowerCase() === 's') {
            e.preventDefault();
            save();
        } else if (mod && e.key.toLowerCase() === 'o') {
            e.preventDefault();
            openImport('a');
        } else if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            const i = ORDER.indexOf(state.task) + (e.key === 'ArrowDown' ? 1 : -1);
            setTask(ORDER[(i + ORDER.length) % ORDER.length]);
        }
    });

    // ---------- Phones: the Actions menu stands in for Save, Share and the mode switch ----------
    const actBtn = $('btn-actions'),
        actMenu = $('actions-menu');
    if (actBtn && actMenu) {
        const openAct = (on) => {
            actMenu.hidden = !on;
            actBtn.setAttribute('aria-expanded', String(on));
            if (!on) return;
            actMenu.querySelector('[data-act="save"]').disabled = $('btn-save').disabled;
            actMenu.querySelector('[data-act="share"]').disabled = $('btn-share').disabled;
            actMenu.querySelector('[data-act-label]').textContent =
                state.task === 'compare' ? 'Back to the Workspace' : 'Compare two versions';
            actMenu.querySelector('[data-act]:not(:disabled)')?.focus();
        };
        actBtn.addEventListener('click', () => openAct(actMenu.hidden));
        document.addEventListener('click', (e) => {
            if (!actMenu.hidden && !e.target.closest?.('#btn-actions, #actions-menu'))
                openAct(false);
        });
        actMenu.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                openAct(false);
                actBtn.focus();
            }
        });
        actMenu.addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]');
            if (!b || b.disabled) return;
            openAct(false);
            if (b.dataset.act === 'save') $('btn-save').click();
            if (b.dataset.act === 'share') $('btn-share').click();
            if (b.dataset.act === 'mode')
                setTask(state.task === 'compare' ? state.lastTask : 'compare');
        });
    }

    buildPicker();
    setTask(state.task);

    // Used by global search to open a saved/recent item while the workspace is already open
    window.Workspace = {
        load(text, task) {
            if (task && TASKS[task]) setTask(task);
            input.value = text;
            render();
            setPane('input');
            P.toast('Opened from your library', { tone: 'info' });
        },
    };
})();
