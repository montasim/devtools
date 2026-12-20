import { ConfirmButton } from '@/components/ui/confirm-button';
import { Cancel01Icon, CheckmarkCircle02Icon, ClipboardIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { ImageTransformPage } from '@/components/page-types/image-transform';
import { LIVE_TEXT_PAGES, LiveTextPage } from '@/components/page-types/live-text-page';
import { DataXformCode } from '@/components/page-types/data-xform-code';
import { DataXformStatus } from '@/components/page-types/data-xform-status';
import { DataXformTitle } from '@/components/page-types/data-xform-title';
import { DevTransformOutput } from '@/components/page-types/dev-transform-output';
import { DATA_XFORM_TOOLS } from '@/components/page-types/data-xform-tools';
import { DEV_XFORM_TOOLS } from '@/components/page-types/dev-xform-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SvgOptimizeResult } from '@/components/page-types/svg-optimize-result';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import {
    CodeBlock,
    CodeSurface,
    Pane,
    PaneRow,
    PhoneTabs,
    Placeholder,
    StatusNote,
    Token,
    CopyButton,
} from '@/components/ui/code';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer } from '@/components/ui/workspace';
import { ResultEmpty } from '@/components/ui/result-empty';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { convert } from '@/lib/data-convert';
import { jwtJson } from '@/lib/output-views';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    empty: (
        <PaneRow>
            <Placeholder>Paste a token, or drop a text file with one, up to 5 MB</Placeholder>
            <ResultEmpty
                title="The decoded header and payload will appear here"
                hint="Paste a token, or drop a text file with one, up to 5 MB"
            />
        </PaneRow>
    ),
    work: {
        title: 'Verifying signature',
        steps: [
            { label: 'Fetch the JWKS key set', seconds: 1.5, total: 4, unit: 'KB' },
            { label: 'Check the signature', seconds: 1 },
        ],
    },
    error: {
        title: 'Not a JWT',
        detail: 'Line 1 has 2 dots but part 2 isn’t Base64URL. Check for a missing character near position 41.',
        action: 'Show the spot',
    },
    warning: {
        title: 'Token expired',
        detail: 'exp is 3 Dec 2026, 9 days ago. Decoding still works.',
    },
};

const TOKEN =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0IiwibmFtZSI6IkFkYSIsImV4cCI6MTc2NzIyNTYwMH0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

const INPUT = [
    <>
        <Token kind="string">eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9</Token>.
    </>,
    <>
        <Token kind="keyword">eyJzdWIiOiIxMjM0IiwibmFtZSI6IkFkYSIsImV4cCI6MTc2NzIyNTYwMH0</Token>.
    </>,
    <Token key="sig" kind="name">
        SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
    </Token>,
];

const OUTPUT = [
    '▾ header',
    <>
        {'    alg: '}
        <Token kind="string">"HS256"</Token>
    </>,
    <>
        {'    typ: '}
        <Token kind="string">"JWT"</Token>
    </>,
    '▾ payload',
    <>
        {'    sub: '}
        <Token kind="string">"1234"</Token>
    </>,
    <>
        {'    name: '}
        <Token kind="string">"Ada"</Token>
    </>,
    <>
        {'    exp: '}
        <Token kind="number">1767225600</Token>
        {'  '}
        <Token kind="muted">· 31 Dec 2026, in 19 days</Token>
    </>,
    '▸ signature',
];

const HISTORY: HistorySeed[] = [
    { label: 'Paste the token', kind: 'open', minutesAgo: 20 },
    { label: 'Decode', kind: 'run', minutesAgo: 19 },
    { label: 'Add the JWKS URL', kind: 'setting', minutesAgo: 10 },
    { label: 'Verify signature', kind: 'run', minutesAgo: 9 },
];

const IMAGE_MODES: Record<string, 'ascii' | 'base64'> = {
    'image-to-ascii-art': 'ascii',
    'image-to-base64': 'base64',
};

export function DevTransformPage({ title = 'JWT decoder', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const [input, setInput] = useState<'sample' | 'pasted' | 'empty'>('sample');
    const [phoneSide, setPhoneSide] = useState('output');
    const [mode, setMode] = useState('decode');
    const [view, setView] = useState('tree');
    const imageMode = identity ? IMAGE_MODES[identity.id] : undefined;
    if (imageMode) return <ImageTransformPage title={title} state={state} mode={imageMode} />;
    const liveText = identity ? LIVE_TEXT_PAGES[identity.id] : undefined;
    if (liveText)
        return <LiveTextPage setup={liveText} title={title} tasks={tasks} state={state} />;
    const data = identity
        ? (DATA_XFORM_TOOLS[identity.id] ?? DEV_XFORM_TOOLS[identity.id])
        : undefined;
    const live = Boolean(identity && convert(identity.id, () => undefined));
    const swapped = mode === 'encode';
    const fromTree = data?.from ?? INPUT;
    const toTree = data?.to ?? OUTPUT;
    const fromText = data?.from ?? TOKEN.split(/(?<=\.)/);
    const toText = data?.to ?? jwtJson(TOKEN);
    const inputLines = swapped ? toTree : fromTree;
    const inSide = swapped ? 'to' : 'from';
    const outSide = swapped ? 'from' : 'to';
    const [inputTitle, outputTitle] = swapped
        ? [data?.output ?? 'Decoded', data?.input ?? 'Token']
        : [data?.input ?? 'Token', data?.output ?? 'Decoded'];
    const states: ToolStates = data
        ? {
              ...STATES,
              empty: (
                  <PaneRow>
                      <Placeholder>Paste {data.input}, or drop a text file up to 5 MB</Placeholder>
                      <ResultEmpty
                          title={`The ${data.output} will appear here`}
                          hint={`Paste ${data.input}, or drop a text file up to 5 MB`}
                      />
                  </PaneRow>
              ),
              work: {
                  title: `Converting to ${data.output}`,
                  steps: [
                      { label: `Read the ${data.input}`, seconds: 1 },
                      { label: `Write the ${data.output}`, seconds: 1 },
                  ],
              },
              error: { ...data.error, action: 'Show the spot' },
              warning: {
                  title: `Large ${data.input}`,
                  detail: 'Only the first 1,000 lines are shown here; the download has everything.',
              },
          }
        : STATES;
    const history: HistorySeed[] = data
        ? [
              { label: `Paste the ${data.input}`, kind: 'open', minutesAgo: 6 },
              { label: `Convert to ${data.output}`, kind: 'run', minutesAgo: 5 },
          ]
        : HISTORY;
    const filled = input !== 'empty';
    const inputPane =
        filled && live ? (
            <DataXformCode side={inSide} />
        ) : filled ? (
            <CodeSurface>
                <CodeBlock lines={inputLines} />
            </CodeSurface>
        ) : (
            <Placeholder>Paste {inputTitle}, or drop a text file up to 5 MB</Placeholder>
        );
    const outputPane = filled ? (
        identity?.id === 'svg-optimizer' ? (
            <SvgOptimizeResult />
        ) : live ? (
            <DevTransformOutput side={outSide} lines={[]} view={view} />
        ) : (
            <DevTransformOutput
                lines={swapped ? fromText : toText}
                tree={swapped ? fromTree : toTree}
                view={view}
            />
        )
    ) : (
        <ResultEmpty
            title="The result will appear here"
            hint={`Paste ${inputTitle}, or drop a text file up to 5 MB`}
        />
    );
    return (
        <ToolWorkspace
            history={history}
            state={state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            guide={data?.guide}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (data?.downloads ?? ['JSON', 'Text']).map((label) => ({ label })),
            }}
            options={
                <>
                    <ToggleGroup
                        type="single"
                        value={mode}
                        onValueChange={(next) => next && setMode(next)}
                        aria-label="Mode"
                    >
                        <ToggleGroupItem value="decode">Decode</ToggleGroupItem>
                        <ToggleGroupItem value="encode">Encode</ToggleGroupItem>
                        <ToggleGroupItem value="verify">Verify</ToggleGroupItem>
                    </ToggleGroup>
                    <BarSpacer />
                    <ToggleGroup
                        type="single"
                        value={view}
                        onValueChange={(next) => next && setView(next)}
                        aria-label="View"
                    >
                        <ToggleGroupItem value="tree">Tree</ToggleGroupItem>
                        <ToggleGroupItem value="raw">Raw</ToggleGroupItem>
                        <ToggleGroupItem value="table">Table</ToggleGroupItem>
                    </ToggleGroup>
                </>
            }
            main={(size) =>
                size === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneSide}
                                onValueChange={(next) => {
                                    if (next) setPhoneSide(next);
                                }}
                                aria-label="Show"
                            >
                                <ToggleGroupItem value="input">Input</ToggleGroupItem>
                                <ToggleGroupItem value="output">Output</ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneSide === 'input' ? inputPane : outputPane}
                    </Pane>
                ) : (
                    <PaneRow>
                        <Pane
                            title={<DataXformTitle side={inSide} fallback={inputTitle} />}
                            titleSize="xs"
                            actions={
                                <>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setInput('pasted')}
                                    >
                                        <HugeiconsIcon icon={ClipboardIcon} />
                                        Paste
                                    </Button>
                                    <ConfirmButton
                                        confirmation={{
                                            title: `Clear the ${inputTitle.toLowerCase()} input?`,
                                            action: 'Clear',
                                        }}
                                        variant="outline-danger"
                                        size="icon-sm"
                                        aria-label="Clear"
                                        disabled={!filled}
                                        onClick={() => setInput('empty')}
                                    >
                                        <HugeiconsIcon icon={Cancel01Icon} />
                                    </ConfirmButton>
                                </>
                            }
                        >
                            {inputPane}
                        </Pane>
                        <Pane
                            title={<DataXformTitle side={outSide} fallback={outputTitle} />}
                            titleSize="xs"
                            actions={<CopyButton />}
                        >
                            {outputPane}
                        </Pane>
                    </PaneRow>
                )
            }
            status={
                filled && live ? (
                    <DataXformStatus pasted={input === 'pasted'} />
                ) : filled ? (
                    <>
                        <StatusNote tone="success" icon={CheckmarkCircle02Icon}>
                            {data?.valid ?? 'Valid structure'}
                        </StatusNote>
                        <StatusNote>
                            {input === 'pasted'
                                ? `Pasted from the clipboard · ${inputLines.length} lines`
                                : (data?.detail ??
                                  (mode === 'verify'
                                      ? 'Signature not checked · no secret given for HS256'
                                      : 'Signature not checked · add a secret in Verify'))}
                        </StatusNote>
                        <BarSpacer />
                        <StatusNote>{data?.size ?? 'UTF-8 · 172 B'}</StatusNote>
                    </>
                ) : (
                    <StatusNote>Input cleared · paste or drop to start again</StatusNote>
                )
            }
        />
    );
}
