import { useEffect } from 'react';

import { LogoMark } from './logo';

const STARTING = 'data-app-starting';

// Enable before the first paint. If hydration fails, uncover the server-rendered page.
export const startupScript = `(function(){
    if(document.readyState!=='loading')return;
    var root=document.documentElement;
    root.setAttribute('${STARTING}','');
    setTimeout(function(){root.removeAttribute('${STARTING}')},3500)
})()`;

/** A document-level introduction. Route changes keep their own loading states. */
export function StartupScreen() {
    useEffect(() => {
        const frame = window.requestAnimationFrame(() => {
            document.documentElement.removeAttribute(STARTING);
        });
        return () => window.cancelAnimationFrame(frame);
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
