import { useMemo, useState } from 'react';

import { ImageToolStage } from '@/components/page-types/image-tool-stage';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CodeBlock, CopyButton, StatusNote } from '@/components/ui/code';
import { DesignPreview } from '@/components/ui/design';
import { ControlRow } from '@/components/ui/figures';
import { BarSpacer, Canvas, InspectorSection, ZoomControl } from '@/components/ui/workspace';
import { useChatResult } from '@/hooks/use-chat-result';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { designDownloads, svgFile } from '@/lib/design-downloads';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { designPicture } from '@/tools/design/pictures';
import { toolDefinition } from '@/tools/index';

const NO_VALUES: Record<string, ToolValue> = {};

const ICON = 'letter-emoji-favicon';

export function DesignPicturePage({ id, title, tasks, state }: PageTypeProps & { id: string }) {
    const saved = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const run = useToolRun(toolDefinition(id), undefined, saved);
    const [fit, setFit] = useState(100);
    const { options } = run;
    const code = run.status === 'ready' ? String(run.result) : '';
    const picture = useMemo(() => {
        if (!code) return undefined;
        const { svg, width, height, rule } = designPicture(id, options);
        const blob = svgFile(id, svg);
        return { name: blob.name, blob, width, height, rule: rule[1] };
    }, [id, code, options]);
    useChatResult(picture ? () => [picture.blob] : undefined);
    const css = id === 'css-pattern-generator';
    const name = title ?? id;
    const message = runMessage(run);
    const states: ToolStates = {
        work: { title: 'Drawing', steps: [{ label: 'Draw the picture', seconds: 1 }] },
        error: message,
        warning: { title: 'Unusual values', detail: 'The preview uses what you set.' },
    };
    const style = Object.fromEntries(
        (picture?.rule ?? []).map((line) => {
            const at = line.indexOf(':');
            const key = line
                .slice(0, at)
                .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
            return [key, line.slice(at + 1, -1).trim()];
        }),
    );
    return (
        <ToolWorkspace
            history={[{ label: 'Change the settings', kind: 'setting', minutesAgo: 3 }]}
            run={run}
            state={state && state !== 'ready' ? state : run.status === 'error' ? 'error' : 'ready'}
            states={states}
            title={name}
            tasks={tasks ?? [{ label: name }]}
            canUndo
            exactFormats
            fitPercent={fit}
            guide={{
                steps: [
                    'Set the size, colors and style. The picture updates as you go',
                    'Zoom in to check the details',
                    id === ICON
                        ? 'Download the favicon package, or one PNG, ICO or SVG'
                        : css
                          ? 'Copy the CSS, or download it'
                          : 'Copy the code, or download the picture from Download options',
                ],
                tip: 'Everything is drawn on this device.',
            }}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: code
                    ? designDownloads(id, code, options).map((item) => ({
                          label: item.label,
                          onSelect: () => Promise.resolve(item.run()),
                      }))
                    : [],
            }}
            main={() =>
                !picture ? (
                    <Canvas>{null}</Canvas>
                ) : css ? (
                    <Canvas>
                        <DesignPreview
                            look={{ box: { ...style, width: 640, maxWidth: '90%', height: 400 } }}
                        />
                    </Canvas>
                ) : (
                    <ImageToolStage picture={picture} onFit={setFit} />
                )
            }
            status={
                <>
                    {css ? null : <ZoomControl />}
                    <StatusNote>{run.summary[0]}</StatusNote>
                    <BarSpacer />
                    <StatusNote>Made on this device</StatusNote>
                </>
            }
            inspectorLabel="Code"
            keepInspector
            inspector={
                code ? (
                    <InspectorSection title={code.startsWith('<svg') ? 'SVG' : 'CSS'}>
                        <ControlRow>
                            <BarSpacer />
                            <CopyButton text={code} />
                        </ControlRow>
                        <CodeBlock lines={code.split('\n')} wrap numbered={false} boxed />
                    </InspectorSection>
                ) : null
            }
        />
    );
}
