import type { IconSvgElement } from '@hugeicons/react';
import { useMemo } from 'react';

import { useMeaningHits } from '@/hooks/use-meaning-hits';
import { matchTools, type ToolHit } from '@/lib/catalog';
import { toolLook } from '@/lib/tool-look';

export type MentionTool = {
    id: string;
    name: string;
    detail: string;
    icon: IconSvgElement;
    hue?: string;
    meaning: boolean;
};

const row = ({ tool, group, section }: ToolHit, meaning: boolean): MentionTool => ({
    id: tool.id,
    name: tool.name,
    detail: `${group.label} · ${section.name}`,
    ...toolLook(tool, group.id, section.name),
    meaning,
});

export function useMentionTools(query: string, limit = 8) {
    const typed = query.trim();
    const found = useMemo(() => (typed ? matchTools(typed, limit) : []), [typed, limit]);
    const meaning = useMeaningHits(typed, found, 4, 'AI workspace');
    return [...found.map((hit) => row(hit, false)), ...meaning.map((hit) => row(hit, true))];
}
