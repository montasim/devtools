// Shared shell behaviour for every prototype page: theme, toasts, dialogs, tool search, shortcuts.
(function () {
    'use strict';

    const store = {
        get(k, d) {
            try {
                const v = localStorage.getItem(k);
                return v === null ? d : JSON.parse(v);
            } catch {
                return d;
            }
        },
        set(k, v) {
            try {
                localStorage.setItem(k, JSON.stringify(v));
            } catch {
                /* storage unavailable */
            }
        },
    };

    // ---------- Theme ----------
    const root = document.documentElement;
    function applyTheme(t) {
        const dark =
            t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
        root.classList.toggle('dark', dark);
        document
            .querySelectorAll('[data-theme-label]')
            .forEach((el) => (el.textContent = dark ? 'Light mode' : 'Dark mode'));
        document.querySelectorAll('[data-theme-icon]').forEach((el) => {
            el.classList.toggle('hgi-sun-01', dark);
            el.classList.toggle('hgi-moon-02', !dark);
        });
    }
    applyTheme(store.get('proto-theme', 'system'));
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () =>
        applyTheme(store.get('proto-theme', 'system')),
    );

    // ---------- Toasts: a stack (like Sonner) ----------
    // Newest in front; older ones peek out behind it, slightly smaller (max 3 visible).
    // Hover the stack to fan them out and pause the timers. The same message again replaces the old toast.
    const STACK = { visible: 3, peek: 16, gap: 8, scale: 0.04 };
    let toastHost,
        toastMore,
        expanded = false,
        pinned = false; // pinned = opened with the "+N more" badge
    const toastItems = () => [...toastHost.children].filter((el) => el.dataset.msg != null);
    function toastLayout() {
        const items = toastItems().reverse(); // newest first
        if (!items.length) {
            pinned = false;
            expanded = false;
        }
        // "+N more" badge: shows there are more messages behind the front one; click to open / close the list
        const live = items.filter((el) => !el.dataset.leaving).length;
        toastMore.hidden = live < 2;
        toastMore.textContent = expanded ? 'Show less' : `+${live - 1} more`;
        toastMore.setAttribute('aria-expanded', String(expanded));
        let offset = 0;
        items.forEach((el, i) => {
            const y = expanded ? -offset : -i * STACK.peek;
            const s = expanded ? 1 : 1 - i * STACK.scale;
            el.style.transform = el.dataset.leaving
                ? `translateY(${y + 12}px) scale(${s})`
                : `translateY(${y}px) scale(${s})`;
            el.style.opacity = el.dataset.leaving || (!expanded && i >= STACK.visible) ? '0' : '1';
            el.style.zIndex = String(100 - i);
            el.style.pointerEvents = expanded || i === 0 ? 'auto' : 'none';
            // cards behind the front one get a stronger edge so the stack reads clearly
            el.classList.toggle('shadow-lg', !expanded && i > 0);
            offset += el.offsetHeight + STACK.gap;
        });
        // the host covers the visible stack so hovering anywhere on it expands it
        const front = items[0]?.offsetHeight || 0;
        const height = expanded
            ? Math.max(0, offset - STACK.gap)
            : front + Math.min(items.length - 1, STACK.visible - 1) * STACK.peek;
        toastHost.style.height = `${height}px`;
        toastMore.style.bottom = `${height - 10}px`; // sits on the top edge of the stack
    }
    function ensureToastHost() {
        if (toastHost) return;
        toastHost = document.createElement('div');
        toastHost.id = 'toast-host';
        toastHost.className =
            'fixed bottom-14 right-4 z-50 w-[356px] max-w-[calc(100vw-2rem)] sm:right-6';
        toastHost.setAttribute('role', 'status');
        toastHost.setAttribute('aria-live', 'polite');
        document.body.appendChild(toastHost);
        toastMore = document.createElement('button');
        toastMore.type = 'button';
        toastMore.hidden = true;
        toastMore.className =
            'absolute right-3 z-[200] h-6 rounded-full border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/15 dark:bg-zinc-700 dark:text-slate-100 dark:hover:bg-zinc-600';
        toastMore.setAttribute('aria-label', 'Show all notifications');
        toastMore.addEventListener('click', () => {
            pinned = !pinned;
            setExpanded(pinned);
        });
        toastHost.appendChild(toastMore);
        new MutationObserver(toastLayout).observe(toastHost, { childList: true }); // also when callers do toast.remove()
        toastHost.addEventListener('mouseenter', () => setExpanded(true));
        toastHost.addEventListener('mouseleave', () => {
            if (!pinned) setExpanded(false);
        });
    }
    function setExpanded(on) {
        if (on === expanded) return toastLayout();
        expanded = on;
        toastItems().forEach(on ? pauseToast : resumeToast); // timers pause while the list is open
        toastLayout();
    }
    function dismissToast(el) {
        if (el.dataset.leaving) return;
        el.dataset.leaving = '1';
        toastLayout();
        setTimeout(() => el.remove(), 200);
    }
    function pauseToast(el) {
        clearTimeout(el._timer);
        el._left -= Date.now() - el._start;
    }
    function resumeToast(el) {
        el._start = Date.now();
        el._timer = setTimeout(() => dismissToast(el), Math.max(800, el._left));
    }

    function toast(message, { tone = 'success', action } = {}) {
        ensureToastHost();
        // Same message again: replace the old one instead of piling up copies
        [...toastHost.children].filter((t) => t.dataset.msg === message).forEach((t) => t.remove());
        const icon = {
            success: 'hgi-checkmark-circle-02 text-brand-500',
            error: 'hgi-alert-circle text-rose-500',
            info: 'hgi-information-circle text-sky-500',
        }[tone];
        const el = document.createElement('div');
        el.dataset.msg = message;
        el.className =
            'absolute inset-x-0 bottom-0 flex origin-bottom items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-soft transition-[transform,opacity] duration-300 ease-out dark:border-white/10 dark:bg-zinc-800 dark:text-slate-100';
        el.innerHTML = `<i class="hgi-stroke ${icon} text-lg"></i><span class="flex-1">${message}</span>`;
        if (action) {
            const a = document.createElement('a');
            a.href = action.href;
            a.textContent = action.label;
            a.className = 'font-medium text-brand-600 hover:underline dark:text-brand-400';
            el.appendChild(a);
        }
        // enter from slightly below, then settle into the stack
        el.style.transform = 'translateY(16px)';
        el.style.opacity = '0';
        toastHost.appendChild(el);
        void el.offsetHeight;
        toastLayout();
        el._left = action || tone === 'info' ? 5000 : 3200;
        if (expanded) el._start = Date.now();
        else resumeToast(el);
        return el;
    }

    // ---------- Clipboard / download ----------
    // The button the user pressed last, so a successful copy can confirm on that button
    let lastPressed = null;
    document.addEventListener(
        'pointerdown',
        (e) => {
            lastPressed = e.target.closest?.('button, a');
        },
        true,
    );
    document.addEventListener(
        'keydown',
        (e) => {
            if (e.key === 'Enter' || e.key === ' ') lastPressed = document.activeElement;
        },
        true,
    );
    function confirmCopied(btn) {
        const icon = btn?.querySelector('i.hgi-copy-01, i.hgi-tick-02');
        if (!icon) return;
        const label =
            [...btn.childNodes].find(
                (n) => n.nodeType === 3 && /^\s*Copy( link)?\s*$/.test(n.textContent),
            ) ||
            [...btn.querySelectorAll('span')].find((s) =>
                /^\s*Copy( link)?\s*$/.test(s.textContent),
            );
        if (!btn._copyRestore)
            btn._copyRestore = { icon: icon.className, text: label?.textContent };
        icon.className = icon.className.replace('hgi-copy-01', 'hgi-tick-02');
        if (label) label.textContent = 'Copied';
        btn.classList.add('copied');
        clearTimeout(btn._copyT);
        btn._copyT = setTimeout(() => {
            icon.className = btn._copyRestore.icon;
            if (label) label.textContent = btn._copyRestore.text;
            btn.classList.remove('copied');
            btn._copyRestore = null;
        }, 1400);
    }
    async function copy(text, what = 'Copied') {
        const btn = lastPressed;
        try {
            await navigator.clipboard.writeText(text);
            toast(`${what} to clipboard`);
            confirmCopied(btn);
        } catch {
            toast('Could not copy — select the text and press Ctrl+C', { tone: 'error' });
        }
    }
    function download(text, filename, type = 'application/json') {
        const url = URL.createObjectURL(new Blob([text], { type }));
        const a = Object.assign(document.createElement('a'), { href: url, download: filename });
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast(`Downloaded ${filename}`);
    }

    // ---------- Tool catalogue (shared by the tools menu and ⌘K search) ----------
    // [name, description, icon, href]. Only the JSON pages exist in this prototype; others link to '#'.
    const CATALOG = [
        {
            group: 'Data & formats',
            items: [
                [
                    'JSON',
                    'Format, validate, convert and explore JSON',
                    'hgi-source-code',
                    'index.html',
                ],
                ['XML', 'Format, minify and convert XML', 'hgi-code-square', '#'],
                ['YAML', 'Validate and convert YAML', 'hgi-file-script', '#'],
                ['CSV', 'Preview and convert CSV', 'hgi-table-02', '#'],
                ['SQL', 'Format and minify SQL', 'hgi-database', '#'],
                ['Markdown', 'Write and preview Markdown', 'hgi-note-01', '#'],
                ['Sample data', 'Fake names, emails and more', 'hgi-dice', '#'],
            ],
        },
        {
            group: 'Encode & decode',
            items: [
                ['Base64', 'Encode and decode text and files', 'hgi-exchange-01', '#'],
                ['URL encode', 'Encode and decode URLs', 'hgi-link-01', '#'],
                ['HTML entities', 'Escape and unescape HTML', 'hgi-code', '#'],
                ['Unicode', 'Look up any character', 'hgi-text-font', '#'],
                ['Emoji', 'Browse and copy emoji', 'hgi-smile', '#'],
                ['Fancy text', 'Stylish Unicode text', 'hgi-magic-wand-01', '#'],
                ['Leet text', 'Convert to and from 1337', 'hgi-cursor-text', '#'],
                ['Text art', 'ASCII art banners', 'hgi-artboard', '#'],
            ],
        },
        {
            group: 'Security',
            items: [
                ['Hash', 'MD5, SHA and HMAC', 'hgi-fingerprint-scan', '#'],
                ['Password generator', 'Strong random passwords', 'hgi-key-01', '#'],
                ['Passphrase', 'Memorable word passwords', 'hgi-key-generator-fob', '#'],
                ['Password hash', 'bcrypt and Argon2', 'hgi-lock-password', '#'],
                ['RSA keys', 'Generate key pairs', 'hgi-shield-key', '#'],
                ['Certificate decoder', 'Read SSL/TLS certificates', 'hgi-certificate-01', '#'],
            ],
        },
        {
            group: 'Generators',
            items: [
                ['UUID & IDs', 'UUID, ULID and Nano ID', 'hgi-sparkles', '#'],
                ['QR code', 'Create QR codes', 'hgi-qr-code', '#'],
                ['Git branch name', 'From a ticket title', 'hgi-git-branch', '#'],
                ['Cron builder', 'Build cron schedules', 'hgi-calendar-03', '#'],
                ['URL shortener', 'Short, shareable links', 'hgi-link-square-01', '#'],
            ],
        },
        {
            group: 'Web & network',
            items: [
                ['API builder', 'Send HTTP requests', 'hgi-api', '#'],
                [
                    'cURL converter',
                    'Turn cURL into code',
                    'hgi-arrow-data-transfer-horizontal',
                    '#',
                ],
                ['WebSocket tester', 'Connect and send messages', 'hgi-plug-01', '#'],
                ['Webhook inbox', 'Catch and inspect webhooks', 'hgi-satellite-01', '#'],
                ['CORS checker', 'Test cross-origin rules', 'hgi-shield-01', '#'],
                ['DNS lookup', 'Query DNS records', 'hgi-global-search', '#'],
                ['IP tools', 'Analyze IPs and subnets', 'hgi-location-01', '#'],
                ['HTTP headers', 'Parse request headers', 'hgi-information-square', '#'],
                ['User agent', 'Detect browser and device', 'hgi-smart-phone-01', '#'],
                ['STUN / TURN', 'Check WebRTC servers', 'hgi-radar-01', '#'],
                ['RSS', 'Analyze feeds', 'hgi-rss', '#'],
            ],
        },
        {
            group: 'Code & text',
            items: [
                ['Regex tester', 'Build and test patterns', 'hgi-search-replace', '#'],
                ['CSS', 'Format and minify CSS', 'hgi-paint-board', '#'],
                ['HTML', 'Format, minify and validate', 'hgi-browser', '#'],
                ['Web playground', 'HTML, CSS and JS live', 'hgi-play-list', '#'],
                ['SVG optimizer', 'Shrink and preview SVG', 'hgi-layers-01', '#'],
                ['Text tools', 'Case, clean up and diff', 'hgi-text', '#'],
            ],
        },
        {
            group: 'Convert & time',
            items: [
                ['Timestamp', 'Unix time ⇄ dates', 'hgi-clock-01', '#'],
                ['Timezones', 'World clock and converter', 'hgi-earth', '#'],
                ['Units', 'Length, data, time…', 'hgi-calculator', '#'],
                ['CSS units', 'px, rem, em, vw', 'hgi-ruler', '#'],
                ['Number base', 'Binary, hex, decimal', 'hgi-binary-code', '#'],
                ['Color', 'Pick and convert colors', 'hgi-color-picker', '#'],
            ],
        },
        {
            group: 'Reference',
            items: [
                ['HTTP status codes', 'What each code means', 'hgi-dashboard-speed-01', '#'],
                ['MIME types', 'File extensions and types', 'hgi-file-attachment', '#'],
                ['Content types', 'Common Content-Type values', 'hgi-file-01', '#'],
                ['ASCII table', 'Codes for every character', 'hgi-grid-table', '#'],
            ],
        },
        {
            group: 'Email',
            items: [
                ['Temp email checker', 'Spot disposable addresses', 'hgi-mail-block-01', '#'],
                ['Free email checker', 'Gmail, Outlook and others', 'hgi-mail-01', '#'],
                ['Spam words', 'Check copy for spam triggers', 'hgi-spam', '#'],
            ],
        },
    ];
    // Every tool's tabs, taken from the real app's tool pages (JSON uses the prototype's own tasks below).
    const TABS = {
        XML: ['Diff', 'Format', 'Minify', 'Viewer', 'Parser'],
        YAML: ['Format', 'YAML → JSON', 'JSON → YAML', 'Validate'],
        CSV: ['Convert', 'Preview'],
        SQL: ['Format', 'Minify', 'Escape'],
        Markdown: ['Preview'],
        'Sample data': ['Reference'],
        Base64: ['Media to Base64', 'Base64 to Media'],
        'URL encode': ['Encode', 'Decode'],
        'HTML entities': ['Encode', 'Decode'],
        Unicode: ['Lookup'],
        Emoji: ['Browse'],
        'Fancy text': ['Generate', 'Decode', 'Characters'],
        'Leet text': ['Encode', 'Decode', 'Characters'],
        'Text art': ['Generate', 'Decode', 'Styles'],
        Hash: ['Generate', 'HMAC'],
        'Password generator': ['Generate', 'Strength checker', 'Sample data', 'API reference'],
        Passphrase: ['Generate', 'Sample data'],
        'Password hash': ['Hash', 'Verify'],
        'RSA keys': ['Generate'],
        'Certificate decoder': ['Decode'],
        'UUID & IDs': ['UUID', 'ULID', 'NanoID'],
        'QR code': ['Create'],
        'Git branch name': ['Generator'],
        'Cron builder': ['Builder'],
        'URL shortener': ['Shorten'],
        'API builder': ['Request', 'Load balancer'],
        'cURL converter': ['Convert', 'Test'],
        'WebSocket tester': ['Test'],
        'Webhook inbox': ['Inbox'],
        'CORS checker': ['Check'],
        'DNS lookup': ['Lookup'],
        'IP tools': ['Analyze', 'CIDR calculator'],
        'HTTP headers': ['Parser'],
        'User agent': ['Analyzer', 'Sample data'],
        'STUN / TURN': ['STUN check', 'TURN check'],
        RSS: ['Analyzer', 'URL analyzer'],
        'Regex tester': ['Test', 'Escape'],
        CSS: ['Format', 'Minify'],
        HTML: ['Format', 'Minify', 'Validate'],
        'Web playground': ['Playground', 'Live editor'],
        'SVG optimizer': ['Optimizer', 'Previewer'],
        'Text tools': ['Diff', 'Convert', 'Clean'],
        Timestamp: ['Convert'],
        Timezones: ['World clock', 'Browser'],
        Units: ['Data size', 'Time', 'Timezone'],
        'CSS units': ['Convert'],
        'Number base': ['Convert'],
        Color: ['Picker', 'Palette'],
        'HTTP status codes': ['Reference'],
        'MIME types': ['Reference'],
        'Content types': ['Reference'],
        'ASCII table': ['Reference'],
        'Temp email checker': ['Checker', 'Sample data', 'API reference'],
        'Free email checker': ['Checker', 'Sample data'],
        'Spam words': ['Checker', 'Browser', 'API reference'],
    };
    const JSON_TASK_DESC = {
        format: 'Make it readable with indentation',
        minify: 'Remove spaces to make it smaller',
        validate: 'Find and explain syntax errors',
        compare: 'See what changed between two versions (diff)',
        schema: 'Create a schema or check against one',
        tree: 'Browse nested data step by step',
        inspect: 'See types, paths, size and depth',
        typescript: 'Generate interfaces from the data',
        yaml: 'Convert JSON to YAML',
        csv: 'Convert JSON to CSV',
        xml: 'Convert JSON to XML',
        toon: 'Compact format for AI prompts',
        escape: 'Put text safely inside a JSON string',
        'from-toon': 'Turn TOON back into JSON',
        unescape: 'Turn \\n and \\" back into plain text',
    };

    // ---------- "All tools" menu (opened from the tool name in the breadcrumb) ----------
    function setupToolsMenu() {
        const btn = document.querySelector('[data-tools-trigger]');
        const menu = document.querySelector('[data-tools-menu]');
        if (!btn || !menu) return;
        const current = btn.dataset.toolsTrigger;
        const total = CATALOG.reduce((n, g) => n + g.items.length, 0);
        menu.innerHTML = `
            <div class="flex items-center gap-2 border-b border-slate-100 p-2 dark:border-white/5">
                <label class="relative flex-1"><span class="sr-only">Filter tools</span>
                    <i class="hgi-stroke hgi-search-01 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"></i>
                    <input type="search" data-tools-filter placeholder="Filter ${total} tools…" class="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-white/5" />
                </label>
            </div>
            <div class="scroll-thin max-h-[min(70vh,560px)] overflow-y-auto p-2">
                <div class="columns-1 gap-2 sm:columns-2 lg:columns-4">${CATALOG.map(
                    (g) => `
                    <div role="group" aria-label="${g.group}" data-tools-group class="mb-3 break-inside-avoid">
                        <p class="mb-1 px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">${g.group}</p>
                        ${g.items
                            .map(
                                ([
                                    n,
                                    d,
                                    i,
                                    href,
                                ]) => `<a href="${href}" role="menuitem" data-tool-item data-q="${(n + ' ' + d + ' ' + g.group).toLowerCase()}" title="${d}" ${n === current ? 'aria-current="page"' : ''} class="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm outline-none hover:bg-slate-100 focus-visible:bg-slate-100 aria-[current=page]:bg-brand-50 dark:hover:bg-white/5 dark:focus-visible:bg-white/5 dark:aria-[current=page]:bg-brand-500/10">
                            <i class="hgi-stroke ${i} text-base text-slate-500 group-aria-[current=page]:text-brand-600 dark:text-slate-400 dark:group-aria-[current=page]:text-brand-400"></i>
                            <span class="min-w-0"><span class="block truncate text-slate-800 group-aria-[current=page]:text-brand-700 dark:text-slate-200 dark:group-aria-[current=page]:text-brand-300">${n}</span><span class="block truncate text-xs text-slate-500 dark:text-slate-400">${d}</span></span></a>`,
                            )
                            .join('')}
                    </div>`,
                ).join('')}</div>
                <p data-tools-empty hidden class="px-3 py-8 text-center text-sm text-slate-500">No tools match that search.</p>
            </div>`;
        const filter = menu.querySelector('[data-tools-filter]');
        const items = () => [...menu.querySelectorAll('[data-tool-item]')].filter((a) => !a.hidden);
        const open = (on) => {
            menu.hidden = !on;
            btn.setAttribute('aria-expanded', String(on));
            if (on) {
                filter.value = '';
                applyFilter();
                filter.focus();
            }
        };
        function applyFilter() {
            const q = filter.value.trim().toLowerCase();
            menu.querySelectorAll('[data-tool-item]').forEach(
                (a) => (a.hidden = q && !a.dataset.q.includes(q)),
            );
            menu.querySelectorAll('[data-tools-group]').forEach(
                (g) => (g.hidden = !g.querySelector('[data-tool-item]:not([hidden])')),
            );
            menu.querySelector('[data-tools-empty]').hidden = items().length > 0;
        }
        btn.addEventListener('click', () => open(menu.hidden));
        filter.addEventListener('input', applyFilter);
        menu.addEventListener('keydown', (e) => {
            const list = items();
            const i = list.indexOf(document.activeElement);
            if (e.key === 'Escape') {
                open(false);
                btn.focus();
            }
            if (e.key === 'Enter' && document.activeElement === filter && list[0]) list[0].click();
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const next = e.key === 'ArrowDown' ? (i < 0 ? 0 : i + 1) : i - 1;
                if (next < 0) filter.focus();
                else list[Math.min(next, list.length - 1)]?.focus();
            }
        });
        document.addEventListener('click', (e) => {
            if (!menu.hidden && !e.target.closest?.('[data-tools-menu], [data-tools-trigger]'))
                open(false);
        });
    }
    setupToolsMenu();
    // ---------- Global search (⌘K): tools, tabs, library items, pages and actions ----------
    const GROUP_ORDER = ['Tools', 'Tabs', 'Saved', 'Shared links', 'Recent', 'Pages & actions'];
    const GROUP_LIMIT = {
        Tools: 5,
        Tabs: 6,
        Saved: 4,
        'Shared links': 3,
        Recent: 3,
        'Pages & actions': 4,
    };
    const LIB_TAB = { Saved: 'saved', 'Shared links': 'shared', Recent: 'recent' };
    const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    function buildIndex() {
        const out = [];
        CATALOG.forEach((g) =>
            g.items.forEach(([n, d, i, href]) => {
                out.push({ group: 'Tools', title: n, sub: d, icon: i, href, kw: g.group });
                if (n === 'JSON') {
                    const T = window.LibraryData ? LibraryData.TASK : {};
                    Object.entries(T).forEach(([id, [label, icon]]) =>
                        out.push({
                            group: 'Tabs',
                            title: label,
                            crumb: 'JSON',
                            sub: JSON_TASK_DESC[id],
                            icon,
                            href: `index.html#${id}`,
                        }),
                    );
                } else
                    (TABS[n] || []).forEach((t) =>
                        out.push({
                            group: 'Tabs',
                            title: t,
                            crumb: n,
                            sub: `Opens ${n} on this tab`,
                            icon: i,
                            href,
                        }),
                    );
            }),
        );
        if (window.LibraryData) {
            const L = LibraryData,
                { data } = L.load(store);
            const short = (c) => (c || '').replace(/\s+/g, ' ').slice(0, 70);
            data.saved.forEach((x) =>
                out.push({
                    group: 'Saved',
                    title: x.title,
                    sub: `${L.label(x)} · ${short(x.content)}`,
                    icon: L.icon(x),
                    item: x,
                    tab: 'saved',
                    content: x.content,
                }),
            );
            data.shared.forEach((x) =>
                out.push({
                    group: 'Shared links',
                    title: x.title || `${location.host}${window.SHARE_BASE || '/'}${x.code}`,
                    sub: `${x.title ? `${location.host}${window.SHARE_BASE || '/'}${x.code} · ` : ''}${L.label(x)} · ${x.expires > Date.now() ? 'active' : 'expired'} · ${x.views} views`,
                    icon: 'hgi-link-01',
                    item: x,
                    tab: 'shared',
                    kw: `${x.code} shared link`,
                }),
            );
            data.recent.forEach((x) =>
                out.push({
                    group: 'Recent',
                    title: L.label(x),
                    sub: short(x.content),
                    icon: L.icon(x),
                    item: x,
                    tab: 'recent',
                    content: x.content,
                    kw: 'recent history',
                }),
            );
        }
        out.push(
            {
                group: 'Pages & actions',
                title: 'My library',
                sub: 'Saved items, shared links and recent work',
                icon: 'hgi-folder-library',
                href: 'library.html#saved',
                kw: 'library saved',
            },
            {
                group: 'Pages & actions',
                title: 'Shared links',
                sub: 'Links you created — copy or revoke them',
                icon: 'hgi-link-01',
                href: 'library.html#shared',
                kw: 'library share',
            },
            {
                group: 'Pages & actions',
                title: 'History',
                sub: 'Your recent work in any tool',
                icon: 'hgi-clock-01',
                href: 'library.html#recent',
                kw: 'recent library',
            },
            {
                group: 'Pages & actions',
                title: 'Switch theme',
                sub: 'Toggle dark and light mode',
                icon: 'hgi-moon-02',
                run: () => document.querySelector('[data-action="toggle-theme"]')?.click(),
                kw: 'dark light mode appearance',
            },
            {
                group: 'Pages & actions',
                title: 'Keyboard shortcuts',
                sub: 'See every shortcut',
                icon: 'hgi-keyboard',
                run: () => document.getElementById('shortcuts-dialog')?.showModal(),
                kw: 'keys hotkeys help',
            },
        );
        return out;
    }

    // Every typed word must match somewhere; title matches rank above description and content matches.
    function score(e, words) {
        const title = e.title.toLowerCase(),
            crumb = (e.crumb || '').toLowerCase();
        const rest = `${e.sub || ''} ${e.kw || ''}`.toLowerCase(),
            content = (e.content || '').toLowerCase();
        let s = 0;
        for (const w of words) {
            const wordStart = new RegExp(`(^|[^a-z0-9])${reEsc(w)}`); // match from the start of a word, not mid-word
            if (title === w) s += 120;
            else if (title.startsWith(w)) s += 100;
            else if (wordStart.test(title)) s += 80;
            else if (title.includes(w)) s += 60;
            else if (crumb.startsWith(w)) s += 50;
            else if (wordStart.test(rest)) s += 30;
            else if (wordStart.test(content)) s += 15;
            else return 0;
        }
        return s;
    }
    function mark(text, words) {
        let h = JsonLib.escHtml(text);
        words.forEach((w) => {
            if (w.length < 2) return;
            h = h.replace(
                new RegExp(`(${reEsc(JsonLib.escHtml(w))})`, 'i'),
                '<mark class="rounded bg-brand-100 px-0.5 text-inherit dark:bg-brand-500/25">$1</mark>',
            );
        });
        return h;
    }

    function go(e) {
        document.getElementById('search-dialog')?.close();
        if (e.run) return e.run();
        let href = e.href,
            input = null;
        if (e.item) {
            const x = e.item;
            if (x.tool === 'JSON' && x.content) {
                input = x.content;
                href = `index.html#${x.task || 'format'}`;
            } else
                href = `library.html?q=${encodeURIComponent(x.title || x.code || x.tool)}#${e.tab}`;
        }
        if (href === '#')
            return toast(
                `The ${e.crumb || e.title} page isn’t part of this prototype yet — only JSON is.`,
                { tone: 'info' },
            );
        const url = new URL(href, document.baseURI); // baseURI honours <base> (the shared page lives at /<code>)
        // Already on the workspace: load the content directly (no reload, nothing lost)
        if (input != null && window.Workspace && url.pathname === location.pathname)
            return window.Workspace.load(input, url.hash.slice(1));
        if (input != null)
            store.set(url.hash === '#compare' ? 'proto-cmp-left' : 'proto-json-input', input);
        if (url.pathname === location.pathname && url.search === location.search)
            location.hash = url.hash;
        else location.href = url.href;
    }

    function openSearch() {
        const dlg = document.getElementById('search-dialog');
        if (!dlg) return;
        // First results cascade in only on open (CSS: #search-dialog.just-opened), not while typing
        dlg.classList.add('just-opened');
        clearTimeout(dlg._jo);
        dlg._jo = setTimeout(() => dlg.classList.remove('just-opened'), 600);
        const input = dlg.querySelector('input');
        const list = dlg.querySelector('[data-results]');
        const index = buildIndex();
        let flat = [],
            sel = 0;

        const row = (
            e,
            words,
            i,
        ) => `<li role="option" id="sr-${i}" data-i="${i}" aria-selected="${i === sel}" class="group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 aria-selected:bg-slate-100 dark:aria-selected:bg-white/5">
            <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300"><i class="hgi-stroke ${e.icon} text-base"></i></span>
            <span class="min-w-0 flex-1"><span class="block truncate text-sm font-medium">${e.crumb ? `<span class="font-normal text-slate-500 dark:text-slate-400">${JsonLib.escHtml(e.crumb)} › </span>` : ''}${mark(e.title, words)}</span>
            <span class="block truncate text-xs text-slate-500 dark:text-slate-400">${mark(e.sub || '', words)}</span></span>
            <i class="hgi-stroke hgi-arrow-right-02 text-sm text-slate-400 opacity-0 group-aria-selected:opacity-100"></i></li>`;
        const heading = (g, n, extra = '') =>
            `<li role="presentation" class="flex items-center justify-between gap-3 px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"><span>${g}${n != null ? ` · ${n}` : ''}</span>${extra}</li>`;

        function render() {
            const q = input.value.trim().toLowerCase();
            const words = q.split(/\s+/).filter(Boolean);
            flat = [];
            sel = 0;
            let html = '';
            if (!words.length) {
                // Nothing typed yet: useful suggestions instead of an empty box
                const pick = (g, titles) =>
                    index.filter((e) => e.group === g && (!titles || titles.includes(e.title)));
                [
                    [
                        'Jump to',
                        [
                            ...pick('Tools', ['JSON']),
                            ...pick('Tabs', ['Compare']),
                            ...pick('Pages & actions', ['My library']),
                        ],
                    ],
                    ['Recent', pick('Recent').slice(0, 3)],
                    ['Saved', pick('Saved').slice(0, 3)],
                ].forEach(([g, items]) => {
                    if (!items.length) return;
                    html += heading(g);
                    items.forEach((e) => {
                        html += row(e, [], flat.length);
                        flat.push(e);
                    });
                });
            } else {
                const hits = index.map((e) => ({ e, s: score(e, words) })).filter((h) => h.s > 0);
                // The group holding the best match comes first (e.g. "minify" → Tabs before Tools)
                const best = (g) =>
                    Math.max(0, ...hits.filter((h) => h.e.group === g).map((h) => h.s));
                [...GROUP_ORDER]
                    .sort(
                        (a, b) =>
                            best(b) - best(a) || GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b),
                    )
                    .forEach((g) => {
                        const inGroup = hits
                            .filter((h) => h.e.group === g)
                            .sort((a, b) => b.s - a.s);
                        if (!inGroup.length) return;
                        const more = inGroup.length - GROUP_LIMIT[g];
                        const extra =
                            more > 0 && LIB_TAB[g]
                                ? `<a href="library.html?q=${encodeURIComponent(input.value.trim())}#${LIB_TAB[g]}" class="normal-case tracking-normal text-brand-600 hover:underline dark:text-brand-400">See all ${inGroup.length} in My library</a>`
                                : more > 0
                                  ? `<span class="normal-case tracking-normal">+${more} more — keep typing</span>`
                                  : '';
                        html += heading(g, inGroup.length, extra);
                        inGroup.slice(0, GROUP_LIMIT[g]).forEach(({ e }) => {
                            html += row(e, words, flat.length);
                            flat.push(e);
                        });
                    });
                if (!flat.length)
                    html = `<li class="px-3 py-10 text-center text-sm text-slate-500"><i class="hgi-stroke hgi-search-01 mb-2 block text-2xl text-slate-400"></i>Nothing matches “${JsonLib.escHtml(input.value.trim())}”.<br><span class="text-xs">Try a tool (“base64”), a tab (“minify”) or something you saved.</span></li>`;
            }
            list.innerHTML = html;
            input.setAttribute('aria-activedescendant', flat.length ? 'sr-0' : '');
        }
        function select(i) {
            if (!flat.length) return;
            sel = (i + flat.length) % flat.length;
            list.querySelectorAll('[role=option]').forEach((li) =>
                li.setAttribute('aria-selected', String(+li.dataset.i === sel)),
            );
            list.querySelector(`#sr-${sel}`)?.scrollIntoView({ block: 'nearest' });
            input.setAttribute('aria-activedescendant', `sr-${sel}`);
        }

        input.value = '';
        render();
        input.oninput = render;
        input.onkeydown = (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                select(sel + 1);
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                select(sel - 1);
            }
            if (e.key === 'Enter' && flat[sel]) {
                e.preventDefault();
                go(flat[sel]);
            }
        };
        list.onmousemove = (e) => {
            const li = e.target.closest('[role=option]');
            if (li && +li.dataset.i !== sel) select(+li.dataset.i);
        };
        list.onclick = (e) => {
            const li = e.target.closest('[role=option]');
            if (li) go(flat[+li.dataset.i]);
        };
        dlg.showModal();
        input.focus();
    }

    // ---------- Wiring ----------
    document.addEventListener('click', (e) => {
        const t = e.target.closest?.('[data-action]');
        if (!t) {
            if (e.target.tagName === 'DIALOG') e.target.close(); // click on backdrop closes
            return;
        }
        const a = t.dataset.action;
        if (t.tagName === 'A' && t.getAttribute('href') === '#') e.preventDefault();
        if (a === 'toggle-theme') {
            const next = root.classList.contains('dark') ? 'light' : 'dark';
            store.set('proto-theme', next);
            // Cross-fade colours for a moment instead of snapping, and give the icon a turn
            const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (smooth) {
                root.classList.add('theme-fade');
                setTimeout(() => root.classList.remove('theme-fade'), 400);
            }
            applyTheme(next);
            if (smooth)
                t.querySelector('[data-theme-icon]')?.animate(
                    [
                        { transform: 'rotate(-90deg) scale(.6)', opacity: 0 },
                        { transform: 'none', opacity: 1 },
                    ],
                    { duration: 350, easing: 'cubic-bezier(.22,1,.36,1)' },
                );
        }
        if (a === 'open-search') openSearch();
        if (a === 'open-shortcuts') document.getElementById('shortcuts-dialog')?.showModal();
        if (a === 'close-dialog') t.closest('dialog')?.close();
    });

    document.addEventListener('keydown', (e) => {
        const mod = e.metaKey || e.ctrlKey;
        const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
        if (mod && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            openSearch();
        }
        if (!typing && e.key === '/') {
            e.preventDefault();
            openSearch();
        }
        if (!typing && e.key === '?') {
            e.preventDefault();
            document.getElementById('shortcuts-dialog')?.showModal();
        }
    });

    // Show the right modifier key label (⌘ on Mac, Ctrl elsewhere)
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
    document
        .querySelectorAll('[data-mod]')
        .forEach((el) => (el.textContent = isMac ? '⌘' : 'Ctrl'));

    // ---------- Themed selects ----------
    // A native <select>'s open list is drawn by the OS and can't follow our theme. Each select gets a
    // button + listbox styled like our menus; the real select stays (hidden) as the source of truth,
    // so page code keeps using .value, .innerHTML and 'change' events exactly as before.
    function enhanceSelect(sel) {
        if (sel.dataset.enhanced) return;
        sel.dataset.enhanced = '1';
        const uid = sel.id || `sel-${Math.random().toString(36).slice(2, 8)}`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = `${uid}-btn`;
        btn.className = `${sel.className} relative inline-flex items-center text-left`;
        btn.setAttribute('aria-haspopup', 'listbox');
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = `<span class="truncate" data-label></span><i class="sel-chevron hgi-stroke hgi-arrow-down-01 pointer-events-none absolute right-3 top-1/2 -mt-2 text-base leading-none text-slate-400" aria-hidden="true"></i>`;
        sel.before(btn); // first in the label, so clicking the label opens our button
        sel.hidden = true;
        sel.tabIndex = -1;
        document.querySelectorAll(`label[for="${sel.id}"]`).forEach((l) => (l.htmlFor = btn.id));

        const list = document.createElement('ul');
        list.id = `${uid}-list`;
        list.setAttribute('role', 'listbox');
        list.hidden = true;
        list.dataset.state = 'closed';
        list.className =
            'sel-list scroll-thin fixed z-[60] max-h-72 w-max max-w-[min(90vw,22rem)] overflow-auto rounded-xl border border-slate-200 bg-white p-1 text-sm text-slate-800 shadow-2xl outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100';
        list.tabIndex = -1;
        btn.setAttribute('aria-controls', list.id);
        // Inside a <dialog> the list must live in the dialog to render above it
        (sel.closest('dialog') || document.body).appendChild(list);

        let active = 0;
        const opts = () => [...sel.options];
        // Like a native select, stay as wide as the longest option so the layout doesn't jump on change
        const measure = document.createElement('canvas').getContext('2d');
        function fitWidth() {
            if (sel.className.includes('w-full')) return;
            const cs = getComputedStyle(btn);
            measure.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            const widest = Math.max(0, ...opts().map((o) => measure.measureText(o.text).width));
            btn.style.minWidth = `${Math.ceil(widest + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 2)}px`;
        }
        const label = () => {
            btn.querySelector('[data-label]').textContent =
                sel.options[sel.selectedIndex]?.text ?? '';
            fitWidth();
        };

        function renderList() {
            list.innerHTML = opts()
                .map(
                    (
                        o,
                        i,
                    ) => `<li role="option" id="${uid}-opt-${i}" data-i="${i}" aria-selected="${i === sel.selectedIndex}" data-active="${i === active}" class="flex min-h-9 cursor-pointer items-center gap-6 rounded-lg px-3 py-2 data-[active=true]:bg-slate-100 dark:data-[active=true]:bg-white/5 aria-selected:font-medium aria-selected:text-brand-700 dark:aria-selected:text-brand-300">
                <span class="flex-1 truncate">${JsonLib.escHtml(o.text)}</span><i class="hgi-stroke hgi-tick-02 w-4 shrink-0 text-base text-brand-600 dark:text-brand-400 ${i === sel.selectedIndex ? '' : 'invisible'}"></i></li>`,
                )
                .join('');
            list.setAttribute('aria-activedescendant', `${uid}-opt-${active}`);
        }
        function place() {
            const r = btn.getBoundingClientRect();
            // At least as wide as the button, never cramped (≥ 12rem), and wide enough for the longest option
            list.style.minWidth = `${Math.max(r.width, 192)}px`;
            list.style.left = `${Math.min(r.left, innerWidth - list.offsetWidth - 8)}px`;
            const below = innerHeight - r.bottom;
            // Open upwards when there isn't room below
            const up = below < list.offsetHeight + 8 && r.top > below;
            list.dataset.side = up ? 'top' : 'bottom';
            list.style.top = up ? `${r.top - list.offsetHeight - 4}px` : `${r.bottom + 4}px`;
        }
        let hideTimer;
        function open() {
            clearTimeout(hideTimer);
            active = Math.max(0, sel.selectedIndex);
            renderList();
            list.hidden = false;
            list.dataset.state = 'closed';
            btn.setAttribute('aria-expanded', 'true');
            place();
            void list.offsetHeight; // commit the "closed" frame so the transition runs
            list.dataset.state = 'open';
            // Options cascade in only as the list opens (CSS: .sel-list.just-opened)
            list.classList.add('just-opened');
            clearTimeout(list._jo);
            list._jo = setTimeout(() => list.classList.remove('just-opened'), 500);
            list.focus();
            list.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
        }
        function close(refocus = true) {
            if (list.hidden || list.dataset.state === 'closed') return;
            list.dataset.state = 'closed';
            btn.setAttribute('aria-expanded', 'false');
            hideTimer = setTimeout(() => (list.hidden = true), 150); // after the fade-out
            if (refocus) btn.focus();
        }
        function choose(i) {
            if (i !== sel.selectedIndex) {
                sel.selectedIndex = i;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
            }
            label();
            close();
        }
        function move(i) {
            active = Math.max(0, Math.min(opts().length - 1, i));
            list.querySelectorAll('[role=option]').forEach(
                (li) => (li.dataset.active = String(+li.dataset.i === active)),
            );
            list.setAttribute('aria-activedescendant', `${uid}-opt-${active}`);
            list.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
        }

        btn.addEventListener('click', () => (list.dataset.state === 'open' ? close() : open()));
        btn.addEventListener('keydown', (e) => {
            if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
                e.preventDefault();
                open();
            }
        });
        let typed = '',
            typedAt = 0;
        list.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                move(active + 1);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                move(active - 1);
            } else if (e.key === 'Home') {
                e.preventDefault();
                move(0);
            } else if (e.key === 'End') {
                e.preventDefault();
                move(opts().length - 1);
            } else if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                choose(active);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                close();
            } // don't close the dialog too
            else if (e.key === 'Tab') close(false);
            else if (e.key.length === 1) {
                // type to jump, e.g. "j" → JSON
                typed =
                    Date.now() - typedAt > 700 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
                typedAt = Date.now();
                const i = opts().findIndex((o) => o.text.toLowerCase().startsWith(typed));
                if (i >= 0) move(i);
            }
        });
        list.addEventListener('mousemove', (e) => {
            const li = e.target.closest('[role=option]');
            if (li && +li.dataset.i !== active) move(+li.dataset.i);
        });
        list.addEventListener('click', (e) => {
            const li = e.target.closest('[role=option]');
            if (li) choose(+li.dataset.i);
        });
        document.addEventListener('mousedown', (e) => {
            if (!list.hidden && !list.contains(e.target) && !btn.contains(e.target)) close(false);
        });
        addEventListener('resize', () => close(false));
        document.addEventListener(
            'scroll',
            (e) => {
                if (!list.hidden && !list.contains(e.target)) close(false);
            },
            true,
        );

        // Keep the button label in sync when page code rebuilds options or sets .value / .selectedIndex
        new MutationObserver(label).observe(sel, {
            childList: true,
            subtree: true,
            characterData: true,
        });
        ['value', 'selectedIndex'].forEach((prop) => {
            const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
            Object.defineProperty(sel, prop, {
                get() {
                    return d.get.call(this);
                },
                set(v) {
                    d.set.call(this, v);
                    label();
                },
                configurable: true,
            });
        });
        sel.addEventListener('change', label);
        label();
    }
    document.querySelectorAll('select').forEach(enhanceSelect);

    // ---------- Site footer: fills any <footer data-site-footer> (pages that scroll: home, library) ----------
    function renderFooter() {
        const el = document.querySelector('[data-site-footer]');
        if (!el) return;
        const total = CATALOG.reduce((n, g) => n + g.items.length, 0);
        const link = (href, text, extra = '') =>
            `<li><a href="${href}" ${extra} class="text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">${text}</a></li>`;
        const col = (title, icon, items) =>
            `<div><h3 class="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"><i class="hgi-stroke ${icon} text-brand-600 dark:text-brand-400"></i>${title}</h3><ul class="space-y-2">${items}</ul></div>`;
        const groupCol = (name, icon) => {
            const g = CATALOG.find((x) => x.group === name);
            return col(
                name,
                icon,
                g.items
                    .slice(0, 5)
                    .map(([n, , , href]) => link(href === '#' ? 'home.html#tools' : href, n))
                    .join(''),
            );
        };
        el.innerHTML = `
            <div data-reveal class="mx-auto max-w-6xl px-4 sm:px-6">
                <div class="grid gap-10 py-12 lg:grid-cols-12">
                    <div class="lg:col-span-4">
                        <a href="home.html" class="logo inline-flex items-center gap-2" aria-label="DevTools home">
                            <svg class="logo-mark size-8" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="currentColor" /><path d="m9 10.5 5.5 5.5L9 21.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /><path class="logo-cursor" d="M17.5 21.5H23" stroke="#fff" stroke-width="2.6" stroke-linecap="round" /></svg>
                            <span class="logo-text text-lg font-semibold tracking-tight">DevTools</span>
                        </a>
                        <p class="mt-4 max-w-xs text-sm leading-relaxed text-slate-500 dark:text-slate-400">${total} free developer tools that run in your browser. No installs, no sign-ups.</p>
                        <p class="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30"><i class="hgi-stroke hgi-shield-01"></i>Your data never leaves your device</p>
                        <div class="mt-5 flex items-center gap-2">
                            <a href="https://github.com/montasim/devtools" target="_blank" rel="noopener" class="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white" title="Source on GitHub"><i class="hgi-stroke hgi-github text-lg"></i><span class="sr-only">GitHub</span></a>
                            <a href="https://montasim.dev/projects/devtools/contact" target="_blank" rel="noopener" class="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white" title="Send feedback"><i class="hgi-stroke hgi-message-01 text-lg"></i><span class="sr-only">Feedback</span></a>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8">
                        ${groupCol('Data & formats', 'hgi-source-code')}
                        ${groupCol('Encode & decode', 'hgi-exchange-01')}
                        ${groupCol('Security', 'hgi-shield-01')}
                        ${col('Product', 'hgi-grid-view', link('home.html#tools', `All ${total} tools`) + link('index.html', 'JSON workspace') + link('index.html#compare', 'Compare JSON') + link('library.html', 'My library') + link('#', 'Keyboard shortcuts', 'data-action="open-shortcuts"'))}
                    </div>
                </div>
                <div class="flex flex-col items-center justify-between gap-3 border-t border-slate-200 py-6 text-sm text-slate-500 sm:flex-row dark:border-white/10 dark:text-slate-400">
                    <p>© ${new Date().getFullYear()} DevTools. Free and open source.</p>
                    <ul class="flex flex-wrap items-center gap-x-4 gap-y-1">${[
                        ['Privacy', 'privacy'],
                        ['Terms', 'terms'],
                        ['Cookies', 'cookies'],
                        ['Disclaimer', 'disclaimer'],
                    ]
                        .map(
                            ([t, f]) =>
                                `<li><a href="${f}.html" class="hover:text-slate-900 dark:hover:text-white">${t}</a></li>`,
                        )
                        .join('')}</ul>
                </div>
            </div>`;
    }
    renderFooter();

    // ---------- Motion: scroll reveal for [data-reveal]; children of [data-stagger] reveal one after another ----------
    function setupMotion() {
        if (
            matchMedia('(prefers-reduced-motion: reduce)').matches ||
            !('IntersectionObserver' in window)
        )
            return;
        root.classList.add('motion');
        // Items that come on screen in the same moment reveal one after another (70ms apart), in page order
        // What is on screen at load waits for the page entrance (header, hero) to play first
        const loadedAt = performance.now();
        const io = new IntersectionObserver(
            (entries) =>
                entries
                    .filter((en) => en.isIntersecting)
                    .sort(
                        (a, b) =>
                            a.boundingClientRect.top - b.boundingClientRect.top ||
                            a.boundingClientRect.left - b.boundingClientRect.left,
                    )
                    .forEach((en, k) => {
                        const base = performance.now() - loadedAt < 600 ? 300 : 0;
                        en.target.style.setProperty('--d', `${base + Math.min(k, 8) * 70}ms`);
                        en.target.classList.add('is-in');
                        io.unobserve(en.target);
                    }),
            { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
        );
        const scan = () => {
            document.querySelectorAll('[data-stagger]').forEach((box) =>
                [...box.children].forEach((c, i) => {
                    if (c.hasAttribute('data-reveal')) return;
                    c.setAttribute('data-reveal', '');
                }),
            );
            document
                .querySelectorAll('[data-reveal]:not(.is-in):not([data-watched])')
                .forEach((el) => {
                    el.setAttribute('data-watched', '');
                    io.observe(el);
                });
        };
        scan();
        window.Proto.reveal = scan; // pages call this after rendering new content
    }

    // ---------- Sliding highlight for segmented controls / tabs ----------
    // <div data-pill="classes for the highlight"> … children marked aria-selected="true" / aria-current … </div>
    // The highlight glides to the active child; the child's own background is cleared by CSS (.pill-host).
    function setupPill(host) {
        if (host._pill) return;
        host._pill = true;
        host.classList.add('pill-host');
        const isActive = (c) =>
            c.matches?.(
                '[aria-selected="true"], [aria-current="page"], [aria-current="true"], [aria-checked="true"]',
            ) &&
            !c.classList.contains('pill') &&
            c.offsetParent !== null;
        let el = null,
            last = null;
        const apply = (r, instant) => {
            if (instant) el.style.transition = 'none';
            el.style.opacity = '1';
            el.style.width = `${r.w}px`;
            el.style.height = `${r.h}px`;
            el.style.transform = `translate(${r.x}px, ${r.y}px)`;
            if (instant) {
                void el.offsetWidth;
                el.style.transition = '';
            }
        };
        const place = (instant) => {
            if (!el || !el.isConnected) {
                el = document.createElement('span');
                el.className = `pill ${host.dataset.pill}`;
                el.setAttribute('aria-hidden', 'true');
                host.prepend(el);
                if (last)
                    apply(last, true); // re-rendered children: glide on from where it was
                else instant = true;
            }
            const act = [...host.children].find(isActive);
            if (!act) {
                el.style.opacity = '0';
                return;
            }
            ['--c1', '--c2'].forEach((v) => el.style.setProperty(v, act.style.getPropertyValue(v)));
            const r = {
                x: act.offsetLeft,
                y: act.offsetTop,
                w: act.offsetWidth,
                h: act.offsetHeight,
            };
            if (
                last &&
                r.x === last.x &&
                r.y === last.y &&
                r.w === last.w &&
                r.h === last.h &&
                el.style.opacity === '1'
            )
                return;
            apply(r, instant);
            last = r;
        };
        let raf = 0;
        const schedule = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => place(false));
        };
        new MutationObserver(schedule).observe(host, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['aria-selected', 'aria-current', 'aria-checked'],
        });
        new ResizeObserver(() => place(true)).observe(host);
        place(true);
    }
    const setupPills = () => document.querySelectorAll('[data-pill]').forEach(setupPill);

    // ---------- Dialogs close with a short animation too (button, backdrop or Esc) ----------
    function setupDialogMotion() {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.HTMLDialogElement)
            return;
        const P = HTMLDialogElement.prototype;
        if (P._animated) return;
        P._animated = true;
        const nativeClose = P.close,
            nativeShow = P.showModal;
        P.close = function (rv) {
            if (!this.open || this._closing) return;
            this._closing = true;
            this.classList.add('is-closing');
            this._closeT = setTimeout(() => {
                this.classList.remove('is-closing');
                this._closing = false;
                nativeClose.call(this, rv);
            }, 160);
        };
        P.showModal = function () {
            if (this._closing) {
                clearTimeout(this._closeT);
                this.classList.remove('is-closing');
                this._closing = false;
                return;
            } // reopened mid-close: stay open
            return nativeShow.call(this);
        };
        document.addEventListener(
            'cancel',
            (e) => {
                if (e.target instanceof HTMLDialogElement) {
                    e.preventDefault();
                    e.target.close();
                }
            },
            true,
        );
    }

    window.Proto = {
        store,
        toast,
        copy,
        download,
        isMac,
        enhanceSelect,
        CATALOG,
        reveal: () => {},
        pills: setupPills,
    };
    setupMotion();
    setupPills();
    setupDialogMotion();
})();
