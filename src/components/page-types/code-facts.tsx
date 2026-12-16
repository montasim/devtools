import { StatusNote } from '@/components/ui/code';
import type { CodeGraphicKind } from '@/components/ui/code-graphic';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { codeFacts } from '@/lib/code-graphic';

export function CodeFacts({ kind, part }: { kind: CodeGraphicKind; part: 'status' | 'side' }) {
    const ctx = useToolValues();
    const values = Object.fromEntries(
        (ctx?.fields ?? []).map((field) => [field.key, ctx?.values[field.key] ?? field.i]),
    );
    const { status, facts } =
        kind === 'shot'
            ? {
                  status: 'PNG at 2× · 1040 px wide',
                  facts: [['Export', 'PNG 2× · SVG']] as [string, string][],
              }
            : codeFacts(kind, values);
    if (part === 'status') return <StatusNote>{status}</StatusNote>;
    return (
        <InspectorSection title="Details">
            {facts.map(([label, value]) => (
                <KeyValue key={label} label={label}>
                    {value}
                </KeyValue>
            ))}
        </InspectorSection>
    );
}
