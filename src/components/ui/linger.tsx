import { useState, type ReactNode } from 'react';

function Linger({ children }: { children: ReactNode }) {
    const [last, setLast] = useState(children);
    if (children && children !== last) setLast(children);
    if (!children && !last) return null;
    return (
        <div
            className="contents"
            data-leaving={children ? undefined : ''}
            inert={!children}
            onAnimationEnd={(event) => {
                if (event.animationName === 'toast-out') setLast(null);
            }}
        >
            {children || last}
        </div>
    );
}

export { Linger };
