import { DesignGenPreview } from '@/components/page-types/design-gen-preview';
import { DesignGenCode } from '@/components/page-types/design-gen-code';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote, CopyButton } from '@/components/ui/code';
import { BarSpacer, Canvas, InspectorSection } from '@/components/ui/workspace';
import { CodeGraphic, type CodeGraphicKind } from '@/components/ui/code-graphic';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { CodeFacts } from '@/components/page-types/code-facts';
import { ControlRow } from '@/components/ui/figures';

const STATES: ToolStates = {
    work: { title: 'Rendering', steps: [{ label: 'Draw the preview', seconds: 1 }] },
    error: {
        title: 'Check the settings',
        detail: 'One of the values can’t be used. The preview keeps the last valid one.',
    },
    warning: {
        title: 'Unusual values',
        detail: 'Some values are far outside the usual range; the preview uses what you set.',
    },
};

const CODES: Record<string, CodeGraphicKind> = {
    'code-to-image': 'shot',
    'qr-code-generator': 'qr',
    'barcode-generator': 'barcode',
    'ean-13-barcode': 'ean',
    'upc-a-barcode': 'upc',
};

const UTILITY_CODE_IDS = new Set(['qr-code-generator', 'ean-13-barcode', 'upc-a-barcode']);

export function DesignGeneratorPage({ title = 'Shadow generator', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const kind = identity ? CODES[identity.id] : undefined;
    const code = kind ? { kind } : undefined;
    return (
        <ToolWorkspace
            history={[{ label: 'Change the settings', kind: 'setting', minutesAgo: 3 }]}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            optionsRight={Boolean(identity && UTILITY_CODE_IDS.has(identity.id))}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: code ? [{ label: 'SVG' }, { label: 'PNG' }] : [{ label: 'CSS' }],
            }}
            main={(size) => (
                <Canvas>
                    {code ? (
                        <CodeGraphic kind={code.kind} phone={size === 'phone'} />
                    ) : (
                        <DesignGenPreview phone={size === 'phone'} />
                    )}
                </Canvas>
            )}
            status={
                <>
                    {code ? <CodeFacts kind={code.kind} part="status" /> : null}
                    <BarSpacer />
                    <StatusNote>
                        {code?.kind === 'shot'
                            ? 'Exported exactly as shown'
                            : code
                              ? 'Scan it with a phone to check'
                              : 'Updates as you change it'}
                    </StatusNote>
                </>
            }
            inspectorLabel={code ? 'Details' : 'Code'}
            keepInspector
            inspector={
                code ? (
                    <CodeFacts kind={code.kind} part="side" />
                ) : (
                    <InspectorSection title="Code">
                        <ControlRow>
                            <BarSpacer />
                            <CopyButton />
                        </ControlRow>
                        <DesignGenCode />
                    </InspectorSection>
                )
            }
        />
    );
}
