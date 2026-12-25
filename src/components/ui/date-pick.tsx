import { Calendar03Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRef, type ReactNode } from 'react';

import type { SettingField } from '@/lib/tool-settings';
import { t } from '@/lib/language';

const DATE = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/;

export function DatePick({
    kind,
    label,
    value,
    onPick,
    children,
}: {
    kind: NonNullable<SettingField['pick']>;
    label: string;
    value: string;
    onPick: (value: string) => void;
    children: ReactNode;
}) {
    const picker = useRef<HTMLInputElement>(null);
    const [, day = '', time = '00:00'] = DATE.exec(value.trim()) ?? [];
    return (
        <span data-slot="date-pick" className="relative inline-flex w-full">
            {t(children)}
            <input
                ref={picker}
                type={kind === 'time' ? 'datetime-local' : 'date'}
                tabIndex={-1}
                aria-hidden
                value={kind === 'time' && day ? `${day}T${time}` : day}
                onChange={(event) => onPick(event.target.value)}
                className="pointer-events-none absolute inset-0 size-full opacity-0"
            />
            <button
                type="button"
                aria-label={t('Pick {{a}}', { a: label })}
                onClick={() => picker.current?.showPicker()}
                className="tap-area absolute end-2 top-1/2 flex -translate-y-1/2 cursor-pointer items-center text-muted-foreground hover:text-foreground [&_svg]:size-[15px]"
            >
                <HugeiconsIcon icon={Calendar03Icon} />
            </button>
        </span>
    );
}
