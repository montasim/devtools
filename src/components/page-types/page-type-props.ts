import type { ComponentType } from 'react';

import type { ToolState } from '@/components/shell/tool-workspace';

export type PageTypeProps = {
    title?: string;
    tasks?: { label: string; onSelect?: () => void }[];
    state?: ToolState;
};

export type PageTypeComponent = ComponentType<PageTypeProps>;
