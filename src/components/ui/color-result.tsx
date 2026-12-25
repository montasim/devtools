import { CopyButton } from '@/components/ui/code';
import { t } from '@/lib/language';

function ColorResultGrid({ colors }: { colors: string[] }) {
    return (
        <div
            aria-label={t('Generated colors')}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            role="list"
        >
            {colors.map((color, index) => (
                <div
                    key={`${color}-${index}`}
                    className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-muted px-2.5 py-2"
                    role="listitem"
                >
                    <span
                        aria-hidden
                        className="size-8 flex-none rounded-md border border-border-strong"
                        style={{ background: color }}
                    />
                    <span className="min-w-0 flex-1 truncate font-mono text-xs font-medium">
                        {color}
                    </span>
                    <CopyButton label="Copy" text={color} iconOnly />
                </div>
            ))}
        </div>
    );
}

export { ColorResultGrid };
