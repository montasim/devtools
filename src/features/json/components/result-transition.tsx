import { Component, type ReactNode } from 'react';

interface ResultTransitionProps {
    /** Changes whenever the result should move (task, indent, view, a setting); null = never animate. */
    motionKey: string;
    /** 1 = moved forward (new content comes from the right), -1 = moved back, 0 = in place (fades up). */
    dir: number;
    className?: string;
    children: ReactNode;
}

const reducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The scrolling result area. When `motionKey` changes, a frozen copy of the old result eases out
 * (and slightly away) while the new one eases in from the other side — one continuous motion, not a cut.
 * A class component because only getSnapshotBeforeUpdate can copy the DOM before React replaces it.
 */
export class ResultTransition extends Component<ResultTransitionProps> {
    private el: HTMLDivElement | null = null;
    private ghost: HTMLElement | null = null;

    getSnapshotBeforeUpdate(prev: ResultTransitionProps): HTMLElement | null {
        const out = this.el;
        if (prev.motionKey === this.props.motionKey || !out || !out.offsetParent || reducedMotion())
            return null;
        this.ghost?.remove();
        const ghost = out.cloneNode(true) as HTMLElement;
        ghost.removeAttribute('id');
        ghost.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
        ghost.setAttribute('aria-hidden', 'true');
        ghost.removeAttribute('tabindex');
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
        const scroll = { top: out.scrollTop, left: out.scrollLeft };
        out.parentElement?.appendChild(ghost);
        ghost.scrollTop = scroll.top;
        ghost.scrollLeft = scroll.left;
        return ghost;
    }

    componentDidUpdate(_prev: ResultTransitionProps, _state: unknown, ghost: HTMLElement | null) {
        const out = this.el;
        if (!ghost || !out) return;
        this.ghost = ghost;
        const { dir } = this.props;
        const dx = dir * 20;
        ghost.animate(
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
            ghost.remove();
            if (this.ghost === ghost) this.ghost = null;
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

    componentWillUnmount() {
        this.ghost?.remove();
    }

    render() {
        return (
            <div
                ref={(el) => {
                    this.el = el;
                }}
                id="output"
                className={this.props.className}
                tabIndex={0}
                // A named region, so screen readers announce "Result" when it takes focus
                role="region"
                aria-label="Result"
            >
                {this.props.children}
            </div>
        );
    }
}
