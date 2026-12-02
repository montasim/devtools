import { type RefObject, useEffect, useRef } from 'react';

/**
 * Scroll reveal (prototype app.js → setupMotion). Put `data-motion` on the returned element; every
 * `[data-reveal]` inside it fades up as it comes on screen. Items arriving in the same moment reveal
 * one after another (70ms apart) in page order, and what is on screen at load waits 300ms for the
 * page entrance to play first. New `[data-reveal]` content (filtered lists, late data) is picked up too.
 * The hidden-until-revealed styles live in home.css and only apply without reduced motion.
 */
export function useScrollReveal<T extends HTMLElement>(): RefObject<T | null> {
    const ref = useRef<T>(null);

    useEffect(() => {
        const root = ref.current;
        if (!root) return;
        const reveal = (el: Element) => el.classList.add('is-in');
        const owned = (el: Element) => el.closest('[data-motion]') === root;
        if (
            matchMedia('(prefers-reduced-motion: reduce)').matches ||
            !('IntersectionObserver' in window)
        ) {
            root.querySelectorAll('[data-reveal]').forEach(reveal);
            return;
        }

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
                        (en.target as HTMLElement).style.setProperty(
                            '--d',
                            `${base + Math.min(k, 8) * 70}ms`,
                        );
                        reveal(en.target);
                        io.unobserve(en.target);
                    }),
            { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
        );
        const watched = new WeakSet<Element>();
        const scan = () =>
            root.querySelectorAll('[data-reveal]:not(.is-in)').forEach((el) => {
                if (watched.has(el) || !owned(el)) return;
                watched.add(el);
                io.observe(el);
            });
        scan();
        const mo = new MutationObserver(scan);
        mo.observe(root, { childList: true, subtree: true });
        return () => {
            io.disconnect();
            mo.disconnect();
        };
    }, []);

    return ref;
}
