import { useState } from 'react';

import { CodeFacts } from '@/components/page-types/code-facts';
import { DesignGenCode } from '@/components/page-types/design-gen-code';
import { DesignGenPreview } from '@/components/page-types/design-gen-preview';
import { DesignPicturePage } from '@/components/page-types/design-picture-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CopyButton, StatusNote } from '@/components/ui/code';
import { CodeGraphic } from '@/components/ui/code-graphic';
import { ControlRow } from '@/components/ui/figures';
import { BarSpacer, Canvas, InspectorSection } from '@/components/ui/workspace';
import { useOwnValues } from '@/hooks/use-own-values';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { codeImage } from '@/lib/code-graphic';
import { cssFile } from '@/lib/css-file';
import { designLook } from '@/lib/design-look';
import { downloadBlob, downloadText } from '@/lib/download';
import { isDesignPicture } from '@/tools/design/pictures';
import type { ToolValue } from '@/stores/tool-values';
import { drawSvg } from '@/tools/images/page-engines';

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

const CODES: Record<string, { kind: string; name: string; holds?: string }> = {
    'code-to-image': { kind: 'shot', name: 'Code image' },
    'qr-code-generator': { kind: 'qr', name: 'QR code' },
    'wifi-qr-code': { kind: 'qr', name: 'Wi-Fi QR code', holds: 'Wi-Fi' },
    'contact-qr-code': { kind: 'qr', name: 'Contact QR code', holds: 'Contact' },
    'barcode-generator': { kind: 'barcode', name: 'Barcode' },
    'ean-13-barcode': { kind: 'ean', name: 'EAN-13 barcode' },
    'upc-a-barcode': { kind: 'upc', name: 'UPC-A barcode' },
};

export function DesignGeneratorPage({ title = 'Shadow generator', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const id = identity?.id ?? 'shadow-generator';
    const [secrets, setSecrets] = useState<Record<string, ToolValue>>({});
    const values = { ...useOwnValues(id), ...secrets };
    if (isDesignPicture(id))
        return <DesignPicturePage key={id} id={id} title={title} tasks={tasks} state={state} />;
    const code = CODES[id];
    const drawsCode = Boolean(code) && code?.kind !== 'shot';
    const made = code
        ? codeImage(code.kind, code.holds ? { ...values, 'content-type': code.holds } : values)
        : undefined;
    const drawn = made && 'svg' in made ? made : undefined;
    const scale = code?.kind === 'shot' ? 2 : 1;
    const name = id.replace(/-generator$/, '');
    const css = code
        ? undefined
        : designLook(id, (key) => (values as Record<string, unknown>)[key])?.css;
    const downloads = made
        ? [
              {
                  label: 'PNG (.png)',
                  waiting: !drawn,
                  onSelect: drawn
                      ? async () => {
                            const picture = await drawSvg(
                                new File([drawn.svg], `${name}.svg`, { type: 'image/svg+xml' }),
                                () => ({
                                    width: drawn.width * scale,
                                    height: drawn.height * scale,
                                }),
                            );
                            downloadBlob(picture.name, picture.blob);
                        }
                      : undefined,
              },
              {
                  label: 'SVG (.svg)',
                  onSelect: drawn
                      ? () => downloadText(`${name}.svg`, drawn.svg, 'image/svg+xml')
                      : undefined,
              },
          ]
        : [
              {
                  label: 'CSS (.css)',
                  onSelect: css
                      ? () => downloadText(`${name}.css`, cssFile(name, css), 'text/css')
                      : undefined,
              },
          ];
    return (
        <ToolWorkspace
            history={[{ label: 'Change the settings', kind: 'setting', minutesAgo: 3 }]}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            exactFormats
            secrets={secrets}
            onSecret={(key, value) => setSecrets((current) => ({ ...current, [key]: value }))}
            settingsFirst={drawsCode}
            optionsRight={drawsCode}
            mainAction={{ label: 'Download', menuLabel: 'Download options', items: downloads }}
            main={(size) => (
                <Canvas>
                    {made && code ? (
                        <CodeGraphic
                            code={made}
                            label={`${code.name} preview`}
                            fit={code.kind === 'shot' ? 'actual' : 'code'}
                        />
                    ) : (
                        <DesignGenPreview phone={size === 'phone'} />
                    )}
                </Canvas>
            )}
            status={
                <>
                    {code ? (
                        <StatusNote>{drawn ? drawn.status : 'Nothing made yet'}</StatusNote>
                    ) : null}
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
                    <CodeFacts facts={drawn?.facts ?? [['Export', 'PNG · SVG']]} />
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
