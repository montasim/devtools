import { cn } from '@/lib/utils';

/**
 * Code as the spec shows it: `numbered` lines (`code`, 12px/1.75 with faint line numbers) or a
 * boxed block (`.codeb`, on the canvas colour with a border).
 */
function CodeBlock({
    code,
    numbered = false,
    className,
}: {
    code: string;
    numbered?: boolean;
    className?: string;
}) {
    const lines = code.split('\n');
    return (
        <pre
            data-slot="code-block"
            className={cn(
                'm-0 overflow-auto font-mono text-xs whitespace-pre text-ink',
                numbered
                    ? 'leading-[1.75]'
                    : 'rounded-lg border border-line bg-canvas px-3 py-2.5 leading-[1.6]',
                className,
            )}
        >
            {numbered
                ? lines.map((l, i) => (
                      <span key={i} className="block">
                          <span className="inline-block w-[2.2em] text-subtle opacity-60 select-none">
                              {i + 1}
                          </span>
                          {l}
                      </span>
                  ))
                : code}
        </pre>
    );
}

export { CodeBlock };
