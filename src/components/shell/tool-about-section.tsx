import { use } from 'react';

import { ToolAbout } from '@/components/shell/tool-about';
import type { ToolHit } from '@/lib/catalog';
import type { ToolAboutText } from '@/lib/tool-about';

export type LoadedAbout = ToolAboutText | null | Promise<ToolAboutText | null>;

export function ToolAboutSection({ hit, about }: { hit: ToolHit; about: LoadedAbout }) {
    const text = about instanceof Promise ? use(about) : about;
    return text ? <ToolAbout hit={hit} about={text} /> : null;
}
