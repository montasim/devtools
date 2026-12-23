import { ResultEmpty } from '@/components/ui/result-empty';
import type { CodeState } from '@/lib/code-graphic';
import { cn } from '@/lib/utils';

function CodeGraphic({
    code,
    label,
    fit = 'code',
}: {
    code: CodeState;
    label: string;
    fit?: 'code' | 'actual';
}) {
    if ('need' in code) return <ResultEmpty tone="canvas" hint={code.need} />;
    if ('problem' in code)
        return <ResultEmpty tone="canvas" title="Check the content" hint={code.problem} />;
    return (
        <img
            alt={label}
            src={`data:image/svg+xml,${encodeURIComponent(code.svg)}`}
            className={cn(
                'max-w-full',
                fit === 'actual' ? 'rounded-xl shadow-lg' : 'shadow-sm',
                fit === 'code' && (code.width === code.height ? 'w-[300px]' : 'w-[380px]'),
            )}
        />
    );
}

export { CodeGraphic };
