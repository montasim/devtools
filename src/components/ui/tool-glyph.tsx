import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

function ToolGlyph({ icon, hue }: { icon: IconSvgElement; hue: string }) {
    return (
        <span
            className="-ml-0.5 grid size-[22px] flex-none place-items-center rounded-md"
            style={{
                color: `color-mix(in oklab, ${hue} 82%, var(--foreground))`,
                backgroundColor: `color-mix(in oklab, ${hue} 15%, transparent)`,
            }}
        >
            <HugeiconsIcon icon={icon} className="size-[14px]" />
        </span>
    );
}

export { ToolGlyph };
