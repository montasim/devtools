import { createFileRoute } from '@tanstack/react-router';

import { ToolBrowser } from '@/components/design/tool-browser';

export const Route = createFileRoute('/design/tools/')({ component: ToolBrowser });
