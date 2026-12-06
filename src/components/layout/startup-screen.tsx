import { useEffect } from 'react';

import { LogoMark } from './logo';

const STARTING = 'data-app-starting';
const START_MARK = 'devtools-startup';
const INTRO_MS = 700;

// Enable before the first paint. If hydration fails, uncover the server-rendered page.
export const startupScript = `(function(){
    if(document.readyState!=='loading'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    var root=document.documentElement;
    performance.mark('${START_MARK}');
    root.setAttribute('${STARTING}','');
    setTimeout(function(){root.removeAttribute('${STARTING}')},3500)
})()`;

/** A document-level introduction. Route changes keep their own loading states. */
export function StartupScreen() {
    useEffect(() => {
        const root = document.documentElement;
        if (!root.hasAttribute(STARTING)) return;
        const start = performance.getEntriesByName(START_MARK, 'mark')[0]?.startTime;
        const remaining =
            start === undefined ? 0 : Math.max(0, INTRO_MS - (performance.now() - start));
        const timer = window.setTimeout(() => {
            root.removeAttribute(STARTING);
            performance.clearMarks(START_MARK);
        }, remaining);
        return () => window.clearTimeout(timer);
    }, []);

    return (
        <div className="startup-screen" aria-hidden="true">
            <div className="startup-brand">
                <LogoMark className="startup-mark" />
                <span className="startup-name">DevTools</span>
                <span className="startup-line" />
            </div>
        </div>
    );
}
