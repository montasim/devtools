import type { CSSProperties } from 'react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

function ToolGlyph({ icon, hue }: { icon: IconSvgElement; hue: string }) {
    return (
        <span
            className="-ms-0.5 grid size-[22px] flex-none place-items-center rounded-md bg-[color-mix(in_oklab,var(--h)_15%,transparent)] text-[color-mix(in_oklab,var(--h)_82%,var(--foreground))]"
            style={{ '--h': hue } as CSSProperties}
        >
            <HugeiconsIcon icon={icon} className="size-[14px]" />
        </span>
    );
}

export { ToolGlyph };
