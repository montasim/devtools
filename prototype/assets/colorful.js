// Colorful variant: decorates the shared markup with hue variables and tile/grain classes.
// Runs only on pages with <html data-variant="color">; the classic pages never load it.
(() => {
    if (document.documentElement.dataset.variant !== 'color') return;

    // Two-stop hues. Tasks get a fixed pair; everything else is picked by a stable hash of its name.
    const PAIRS = [
        ['#f97316', '#f43f5e'],
        ['#0ea5e9', '#6366f1'],
        ['#10b981', '#14b8a6'],
        ['#8b5cf6', '#ec4899'],
        ['#f59e0b', '#f97316'],
        ['#06b6d4', '#3b82f6'],
        ['#ec4899', '#f43f5e'],
        ['#84cc16', '#10b981'],
        ['#a855f7', '#6366f1'],
        ['#3b82f6', '#06b6d4'],
    ];
    const TASK = {
        format: 0,
        minify: 1,
        validate: 2,
        compare: 3,
        schema: 8,
        tree: 7,
        inspect: 5,
        typescript: 9,
        yaml: 6,
        csv: 7,
        xml: 4,
        toon: 3,
        escape: 1,
        'from-toon': 8,
        unescape: 5,
    };
    const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    const pairFor = (key) => PAIRS[key in TASK ? TASK[key] : hash(key) % PAIRS.length];
    const paint = (el, key) => {
        const [a, b] = pairFor(key);
        if (el.style.getPropertyValue('--c1') !== a) {
            el.style.setProperty('--c1', a);
            el.style.setProperty('--c2', b);
        }
    };
    const tile = (el, key, size) => {
        paint(el, key);
        if (!el.classList.contains('cf-tile')) el.classList.add('cf-tile');
        if (size && !el.classList.contains(size)) el.classList.add(size);
    };
    const currentTask = () => location.hash.slice(1) || 'format';

    function decorate() {
        // Task chips and the "More" task menu
        document
            .querySelectorAll('#task-chips [data-task], #task-menu [data-task]')
            .forEach((a) => {
                paint(a, a.dataset.task);
                const i = a.querySelector('i');
                if (i && a.closest('#task-menu')) tile(i, a.dataset.task, 'cf-sm');
            });
        // All tools menu: tile per tool, hue per group so a group reads as one family
        document.querySelectorAll('[data-tools-group]').forEach((g) => {
            g.querySelectorAll('[data-tool-item] > i').forEach((i) =>
                tile(i, g.getAttribute('aria-label'), 'cf-sm'),
            );
        });
        // Global search results: hue per result title
        document.querySelectorAll('#search-results span.size-8.rounded-lg').forEach((s) => {
            const row = s.closest('[role="option"], li, a, button');
            tile(s, row?.textContent.trim().split('\n')[0] || s.innerHTML);
        });
        // My library rows: hue per tool/task label shown in the row
        document.querySelectorAll('#list > li span.size-10.rounded-xl').forEach((s) => {
            const icon = s.querySelector('i')?.className || '';
            tile(s, icon, 'cf-lg');
        });
        // Pane headings: input in cool blue, result in the current task's hue
        const inp = document.getElementById('input-icon');
        if (inp) tile(inp, 'inspect', 'cf-sm');
        const out = document.getElementById('output-icon');
        if (out) tile(out, currentTask(), 'cf-sm');
        // Dialog / state badges: grainy gradients
        document
            .querySelectorAll(
                'dialog span.size-10.rounded-xl, #shared span.size-10.rounded-xl, #shared span.size-12, #shared span.size-14',
            )
            .forEach((s) => {
                if (s.classList.contains('cf-grain')) return;
                const d = s.closest('dialog')?.id || '';
                const tone = /rose/.test(s.className)
                    ? 'cf-danger'
                    : d === 'import-dialog'
                      ? 'cf-cool'
                      : d === 'save-dialog'
                        ? 'cf-warm'
                        : '';
                s.classList.add('cf-grain');
                if (tone) s.classList.add(tone);
            });
    }

    let queued = false;
    const schedule = () => {
        if (!queued) {
            queued = true;
            requestAnimationFrame(() => {
                queued = false;
                decorate();
            });
        }
    };
    new MutationObserver(schedule).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'aria-current', 'aria-checked'],
    });
    addEventListener('hashchange', schedule);
    decorate();
})();
