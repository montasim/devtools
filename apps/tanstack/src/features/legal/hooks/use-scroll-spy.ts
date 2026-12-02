import { type MouseEvent, type RefObject, useCallback, useEffect, useState } from 'react';

/** Gap kept above a section after jumping to it (matches `scroll-mt-6`). */
const JUMP_OFFSET = 24;

/**
 * The section whose top is nearest above the upper third of the scroll area is the current one;
 * at the very end, the last section wins. Ported from the prototype's legal.js.
 */
export function useScrollSpy(
    scrollRef: RefObject<HTMLElement | null>,
    contentRef: RefObject<HTMLElement | null>,
    initialId: string,
) {
    const [activeId, setActiveId] = useState(initialId);

    useEffect(() => {
        const main = scrollRef.current;
        const content = contentRef.current;
        if (!main || !content) return;
        const update = () => {
            // Read the sections each time: a page may filter them (Tools search) and render new ones
            const sections = [...content.querySelectorAll<HTMLElement>('section[id]')];
            const line = main.getBoundingClientRect().top + main.clientHeight / 3;
            let current: string | undefined = sections[0]?.id;
            for (const s of sections) if (s.getBoundingClientRect().top <= line) current = s.id;
            if (main.scrollTop + main.clientHeight >= main.scrollHeight - 4)
                current = sections.at(-1)?.id;
            if (current) setActiveId(current);
        };
        main.addEventListener('scroll', update, { passive: true });
        update();
        return () => main.removeEventListener('scroll', update);
    }, [scrollRef, contentRef]);

    return activeId;
}

/**
 * Click handler for "On this page" links: smooth jump inside the scroll area, update the hash
 * without a navigation, and close the mobile `<details>` menu. Also honours a hash on first load.
 */
export function useSectionJump(scrollRef: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const id = decodeURIComponent(window.location.hash.slice(1));
        if (id) document.getElementById(id)?.scrollIntoView();
    }, []);

    return useCallback(
        (e: MouseEvent<HTMLAnchorElement>, id: string) => {
            const main = scrollRef.current;
            const target = document.getElementById(id);
            if (!main || !target) return;
            e.preventDefault();
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const top =
                target.getBoundingClientRect().top -
                main.getBoundingClientRect().top +
                main.scrollTop -
                JUMP_OFFSET;
            main.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
            // Keep the router's history state; only the hash changes
            window.history.replaceState(window.history.state, '', `#${id}`);
            e.currentTarget.closest('details')?.removeAttribute('open');
        },
        [scrollRef],
    );
}
