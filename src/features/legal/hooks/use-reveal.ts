import { type RefObject, useEffect } from 'react';

/**
 * Scroll reveal for `[data-reveal]` inside `ref` (prototype app.js → setupMotion): items that come
 * on screen together reveal one after another, 70ms apart; what is visible at load waits for the
 * page entrance first. Styles live in legal.css under `.motion [data-reveal]`.
 */
export function useReveal(ref: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const root = ref.current;
        if (
            !root ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
            !('IntersectionObserver' in window)
        )
            return;
        root.classList.add('motion');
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
                        const el = en.target as HTMLElement;
                        const base = performance.now() - loadedAt < 600 ? 300 : 0;
                        el.style.setProperty('--d', `${base + Math.min(k, 8) * 70}ms`);
                        el.classList.add('is-in');
                        io.unobserve(el);
                    }),
            { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
        );
        root.querySelectorAll('[data-reveal]:not(.is-in)').forEach((el) => io.observe(el));
        return () => io.disconnect();
    }, [ref]);
}
