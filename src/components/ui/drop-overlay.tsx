import { Upload04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { t } from '@/lib/language';

export function DropOverlay({ active }: { active: boolean }) {
    return (
        <div
            aria-hidden={!active}
            className={`pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-2xl border-2 border-dashed border-primary bg-primary-soft/80 backdrop-blur-[2px] motion-safe:transition-opacity motion-safe:duration-150 ${active ? 'opacity-100' : 'opacity-0'}`}
        >
            <div className="grid justify-items-center gap-2 text-center text-primary-text">
                <HugeiconsIcon icon={Upload04Icon} className="size-9 motion-safe:animate-bounce" />
                <b className="text-[19px] font-semibold">
                    {t('Drop to find a tool for this file')}
                </b>
                <span className="text-sm">
                    {t('It stays on this device; only its name and type are read.')}
                </span>
            </div>
        </div>
    );
}
