import type { z } from 'zod';

import type { ToolDefinition } from '@/tools/define';
import { caseConverter } from '@/tools/text/case-converter';

export type AnyTool = ToolDefinition<z.ZodObject, unknown, unknown>;

export const TOOLS: Record<string, AnyTool> = Object.fromEntries(
    [caseConverter].map((tool) => [tool.id, tool as unknown as AnyTool]),
);

export const toolDefinition = (id: string | undefined): AnyTool | undefined =>
    id ? TOOLS[id] : undefined;

export const apiTool = (group: string, slug: string) =>
    Object.values(TOOLS).find((tool) => tool.api?.group === group && tool.api.slug === slug);
