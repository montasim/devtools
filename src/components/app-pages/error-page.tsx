import {
    ArrowLeft02Icon,
    BracesIcon,
    CodeIcon,
    Copy01Icon,
    HelpCircleIcon,
    RefreshIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';

import { AppShell } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Row } from '@/components/ui/layout';
import {
    BareTopBar,
    FaultCard,
    FaultCentre,
    FaultDetails,
    FaultLabel,
    FaultLink,
    FaultNote,
    FaultStrong,
    FaultText,
    FaultTitle,
    NotFoundAddress,
    NotFoundColumn,
    NotFoundTitle,
    PlainPageBody,
    SearchEcho,
    SuggestionList,
    SuggestionRow,
    UpdateNotice,
} from '@/components/ui/misc-pages';
import { BarSpacer, FileChip, TaskBar, TaskTitle } from '@/components/ui/workspace';
import { findTool, groupIcon, searchTools, type ToolHit } from '@/lib/catalog';

type Suggestion = { id: string; icon: IconSvgElement; title: string; detail: string };

const SAMPLE_PATH = '/tools/jsno';

const SUGGESTIONS: Suggestion[] = [
    {
        id: 'json-studio',
        icon: BracesIcon,
        title: 'JSON formatter',
        detail: 'Data · Format and validate',
    },
    { id: 'json-to-csv', icon: BracesIcon, title: 'JSON to CSV', detail: 'Data · Convert' },
    {
        id: 'json-schema-generator',
        icon: CodeIcon,
        title: 'JSON Schema validator',
        detail: 'Developer',
    },
];

const ISSUES = 'https://github.com/montasim/devtools/issues/new';
const SAMPLE_INPUT = '{"orders":[{"id":"A1","total":120},{"id":"A2","total":85.5}]}';

function report(title: string, lines: string[]) {
    const body = `What I was doing:\n\n\n${lines.join('\n')}`;
    window.open(
        `${ISSUES}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`,
        '_blank',
        'noopener',
    );
}

function startWithoutSavedData() {
    for (const key of Object.keys(localStorage).filter((name) => name.startsWith('devtools.'))) {
        localStorage.setItem(`devtools-backup:${key}`, localStorage.getItem(key) ?? '');
        localStorage.removeItem(key);
    }
    window.location.assign('/');
}

const POPULAR = ['json-studio', 'image-compressor', 'merge-pdf'];

const ERROR_LINES = {
    app: [
        'TypeError: Cannot read properties of undefined',
        'Error ID: e7f2-91c4 · v4.12.0 · Chrome 131',
    ],
    err: [
        'RangeError: Maximum call stack size exceeded',
        'Error ID: a41c-0d9e · v4.12.0 · Chrome 131',
    ],
};

function addressWords(path: string) {
    return path
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 2 && word !== 'tools');
}

function swaps(word: string) {
    return [...word.slice(1)].map(
        (_, index) => word.slice(0, index) + word[index + 1] + word[index] + word.slice(index + 2),
    );
}

function row({ tool, group, section }: ToolHit): Suggestion {
    return {
        id: tool.id,
        icon: groupIcon(group.id),
        title: tool.name,
        detail: `${group.label} · ${section.name}`,
    };
}

function suggestionsFor(path: string) {
    const hits = new Map<string, ToolHit>();
    for (const word of addressWords(path))
        for (const variant of [word, ...swaps(word)])
            for (const hit of searchTools(variant, 3)) hits.set(hit.tool.id, hit);
    const found = [...hits.values()].slice(0, 3).map(row);
    if (found.length > 0) return { label: 'Did you mean', rows: found };
    const popular = POPULAR.map((id) => findTool(id)).filter((hit) => hit !== undefined);
    return { label: 'Popular tools', rows: popular.map(row) };
}

console.assert(
    suggestionsFor('/tools/jsno-typo').rows.some((item) => item.title.startsWith('JSON')),
    'a mistyped address suggests the tools it was meant to be',
);
console.assert(
    suggestionsFor('/x/y').label === 'Popular tools',
    'an address with no words suggests popular tools',
);

export default function ErrorPage({ state, path }: { state: string; path?: string }) {
    const navigate = useNavigate();
    const address = path ?? SAMPLE_PATH;
    const suggested = path ? suggestionsFor(path) : { label: 'Did you mean', rows: SUGGESTIONS };
    const query = addressWords(address).join(' ');
    const openTool = (toolId: string) =>
        void navigate({ to: '/tools/$toolId', params: { toolId } });
    const first = suggested.rows[0]?.id;
    useEffect(() => {
        if (state !== 'ready' || !first) return;
        const pick = (event: KeyboardEvent) => {
            if (event.key === 'Enter' && event.target === document.body)
                void navigate({ to: '/tools/$toolId', params: { toolId: first } });
        };
        window.addEventListener('keydown', pick);
        return () => window.removeEventListener('keydown', pick);
    }, [state, first, navigate]);
    const bare = state === 'app' || state === 'chunk';
    return (
        <AppShell toolName="Not found" page="" bare={bare}>
            {(size, openSearch) => {
                const phone = size === 'phone';
                if (state === 'chunk') {
                    return (
                        <PlainPageBody>
                            <BareTopBar />
                            <UpdateNotice
                                title="DevTools was just updated"
                                detail="Loading the new version. Your work in this browser is kept."
                                progress={60}
                            />
                        </PlainPageBody>
                    );
                }
                if (state === 'app') {
                    return (
                        <PlainPageBody>
                            <BareTopBar />
                            <FaultCentre>
                                <FaultCard>
                                    <FaultTitle>DevTools couldn’t start</FaultTitle>
                                    <FaultText>
                                        Something failed while loading the app. Your saved work is
                                        stored in this browser and isn’t affected.
                                    </FaultText>
                                    <Row gap={2}>
                                        <Button
                                            variant="primary"
                                            onClick={() => window.location.reload()}
                                        >
                                            <HugeiconsIcon icon={RefreshIcon} />
                                            Reload
                                        </Button>
                                        <Button onClick={startWithoutSavedData}>
                                            Start without saved data
                                        </Button>
                                    </Row>
                                    <FaultDetails lines={ERROR_LINES.app} />
                                    <FaultNote>
                                        Still broken?{' '}
                                        <FaultLink
                                            onClick={() =>
                                                report('DevTools couldn’t start', ERROR_LINES.app)
                                            }
                                        >
                                            Report it on GitHub
                                        </FaultLink>{' '}
                                        with the error ID.
                                    </FaultNote>
                                </FaultCard>
                            </FaultCentre>
                        </PlainPageBody>
                    );
                }
                if (state === 'err') {
                    return (
                        <PlainPageBody>
                            <TaskBar>
                                <TaskTitle title="JSON formatter" />
                                <FileChip name="orders.json" />
                                <BarSpacer />
                                <Button
                                    variant="ghost"
                                    aria-label="Guide"
                                    onClick={() =>
                                        void navigate({
                                            to: '/design/pages/$pageId',
                                            params: { pageId: 'guide' },
                                            search: { state: 'ready' },
                                        })
                                    }
                                >
                                    <HugeiconsIcon icon={HelpCircleIcon} />
                                    {phone ? null : 'Guide'}
                                </Button>
                            </TaskBar>
                            <FaultCentre>
                                <FaultCard wide>
                                    <FaultTitle>The JSON formatter stopped</FaultTitle>
                                    <FaultText>
                                        An error on our side, not in your JSON.{' '}
                                        <FaultStrong>Your input is kept</FaultStrong> and comes back
                                        when the tool restarts.
                                    </FaultText>
                                    <Row gap={2}>
                                        <Button
                                            variant="primary"
                                            onClick={() => window.location.reload()}
                                        >
                                            <HugeiconsIcon icon={RefreshIcon} />
                                            Restart the tool
                                        </Button>
                                        <Button
                                            onClick={() =>
                                                void navigator.clipboard.writeText(SAMPLE_INPUT)
                                            }
                                        >
                                            <HugeiconsIcon icon={Copy01Icon} />
                                            Copy my input
                                        </Button>
                                    </Row>
                                    <FaultDetails open lines={ERROR_LINES.err}>
                                        <Button
                                            size="sm"
                                            onClick={() =>
                                                void navigator.clipboard.writeText(
                                                    ERROR_LINES.err.join('\n'),
                                                )
                                            }
                                        >
                                            <HugeiconsIcon icon={Copy01Icon} />
                                            Copy details
                                        </Button>
                                        <Button
                                            size="sm"
                                            onClick={() =>
                                                report(
                                                    'The JSON formatter stopped',
                                                    ERROR_LINES.err,
                                                )
                                            }
                                        >
                                            Report on GitHub
                                        </Button>
                                    </FaultDetails>
                                </FaultCard>
                            </FaultCentre>
                        </PlainPageBody>
                    );
                }
                return (
                    <PlainPageBody>
                        <NotFoundColumn compact={phone}>
                            <Badge>404</Badge>
                            <NotFoundTitle compact={phone}>
                                {address.startsWith('/tools/')
                                    ? 'There’s no tool at this address'
                                    : 'There’s no page at this address'}
                            </NotFoundTitle>
                            <FaultText>
                                You opened <NotFoundAddress>{address}</NotFoundAddress>. It may be
                                mistyped, or the page has moved.
                            </FaultText>
                            <FaultLabel>{suggested.label}</FaultLabel>
                            <SuggestionList>
                                {suggested.rows.map(({ id, ...item }, index) => (
                                    <SuggestionRow
                                        key={id}
                                        {...item}
                                        selected={index === 0}
                                        shortcut={index === 0 ? '↵' : undefined}
                                        onSelect={() => openTool(id)}
                                    />
                                ))}
                            </SuggestionList>
                            <SearchEcho
                                query={query || 'Search tools'}
                                onClick={() => openSearch(query)}
                            />
                            <Row gap={2}>
                                <Button onClick={() => window.history.back()}>
                                    <HugeiconsIcon icon={ArrowLeft02Icon} />
                                    Go back
                                </Button>
                                <Button onClick={() => void navigate({ to: '/' })}>Home</Button>
                                <BarSpacer />
                                <FaultNote>
                                    Came from a link on our site?{' '}
                                    <FaultLink
                                        onClick={() =>
                                            report(`Broken link to ${address}`, [
                                                `Address: ${address}`,
                                            ])
                                        }
                                    >
                                        Tell us
                                    </FaultLink>
                                </FaultNote>
                            </Row>
                        </NotFoundColumn>
                    </PlainPageBody>
                );
            }}
        </AppShell>
    );
}
