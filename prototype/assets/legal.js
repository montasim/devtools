// Legal pages: reading time, "On this page" highlighting as you scroll, smooth jumps.
(() => {
    const main = document.getElementById('legal-page');
    const content = document.getElementById('content');
    if (!main || !content) return;

    // ~220 words a minute
    const words = content.textContent.trim().split(/\s+/).length;
    document.querySelectorAll('[data-read]').forEach((el) => {
        el.textContent = Math.max(1, Math.round(words / 220));
    });

    const sections = [...content.querySelectorAll('section[id]')];
    const links = [...document.querySelectorAll('[data-toc]')];
    const mark = (id) =>
        links.forEach((a) => a.setAttribute('aria-current', String(a.dataset.toc === id)));

    // The section whose top is nearest above the upper third of the scroll area is the current one
    const update = () => {
        const line = main.getBoundingClientRect().top + main.clientHeight / 3;
        let cur = sections[0]?.id;
        for (const s of sections) if (s.getBoundingClientRect().top <= line) cur = s.id;
        if (main.scrollTop + main.clientHeight >= main.scrollHeight - 4) cur = sections.at(-1)?.id; // reached the end
        mark(cur);
    };
    main.addEventListener('scroll', update, { passive: true });
    update();

    // Smooth jump inside the scroll area; close the mobile "On this page" menu after picking
    links.forEach((a) =>
        a.addEventListener('click', (e) => {
            const target = document.getElementById(a.dataset.toc);
            if (!target) return;
            e.preventDefault();
            const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
            main.scrollTo({ top: target.offsetTop - 24, behavior: reduce ? 'auto' : 'smooth' });
            history.replaceState(null, '', `#${target.id}`);
            a.closest('details')?.removeAttribute('open');
        }),
    );
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
})();
