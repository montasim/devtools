import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

import ABOUT from '@/data/tool-about.json' with { type: 'json' };
import type { ToolAboutText } from '@/lib/tool-about';

export const toolAbout = createServerFn({ method: 'GET' })
    .validator(z.string().regex(/^[a-z0-9-]{1,80}$/))
    .handler(({ data }) => (ABOUT as unknown as Record<string, ToolAboutText>)[data] ?? null);
