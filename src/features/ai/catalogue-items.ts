import { ALL_TOOLS } from '@/features/catalog/tools';
import { TASK_IDS, TASKS } from '@/features/json/tasks/registry';

import type { SearchItem } from './search-model';

const text = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' ');

/** What search by meaning reads: every tool and tab, with the ids ⌘K gives their entries. */
export function catalogueSearchItems(): SearchItem[] {
    return ALL_TOOLS.flatMap((t) => [
        { id: `tool-${t.name}`, text: text(t.name, '—', t.description, t.group) },
        ...(t.route
            ? TASK_IDS.filter((id) => TASKS[id].tool === t.route?.params.tool).map((id) => ({
                  id: `tab-${id}`,
                  text: text(
                      `${t.name}:`,
                      TASKS[id].label,
                      '—',
                      TASKS[id].description,
                      TASKS[id].searchAliases,
                  ),
              }))
            : t.tabs.map((tab) => ({
                  id: `tab-${t.name}-${tab}`,
                  text: text(`${t.name}:`, tab, '—', `Opens ${t.name} on this tab`),
              }))),
    ]);
}
