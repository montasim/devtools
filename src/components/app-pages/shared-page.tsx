import {
    AlertCircleIcon,
    BracesIcon,
    Clock01Icon,
    CommandLineIcon,
    Copy01Icon,
    Download04Icon,
    Edit02Icon,
    File01Icon,
    FileEditIcon,
    InformationCircleIcon,
    Link01Icon,
    SquareLock02Icon,
    ViewIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useHydrated } from '@/hooks/use-hydrated';
import { useMemo, useState, type ReactNode } from 'react';

import { ChartView } from '@/components/page-types/chart-view';
import { AppShell } from '@/components/shell/app-shell';
import { TOOL_TOTAL } from '@/lib/catalog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CodeBlock, Token } from '@/components/ui/code';
import { DiffLines } from '@/components/ui/diff-lines';
import {
    KeepArticle,
    KeepCard,
    KeepErrorLine,
    KeepField,
    KeepGhostPage,
    KeepHeading,
    KeepInlineCode,
    KeepLayout,
    KeepListItem,
    KeepLoadLine,
    KeepLogo,
    KeepOrderedList,
    KeepParagraph,
    KeepRouteLink,
    KeepStats,
    KeepSkeleton,
    KeepText,
    KeepTileIcon,
    KeepCode,
} from '@/components/ui/keep';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { toolIdFor } from '@/lib/app-routes';
import { isDiffTool } from '@/lib/diff-look';
import { startFresh } from '@/lib/combined-tables';
import { handSecrets } from '@/lib/share-secrets';
import { saveChart } from '@/lib/chart-saves';
import { goneText, sharedChart, sharedContent } from '@/lib/shared-view';
import { SharedSecretsNote } from '@/components/app-pages/shared-secrets-note';
import { useSharedResult } from '@/hooks/use-shared-result';
import { fileNameFor } from '@/lib/shown-result';
import { unlockShare, type SharedView } from '@/server/share.functions';
import { useToolValuesStore } from '@/stores/tool-values';
import { t } from '@/lib/language';

const RESULT = [
    '{',
    <>
        {'  '}
        <Token kind="name">&quot;orders&quot;</Token>: [
    </>,
    <>
        {'    { '}
        <Token kind="name">&quot;id&quot;</Token>: <Token kind="string">&quot;A1&quot;</Token>,{' '}
        <Token kind="name">&quot;total&quot;</Token>: <Token kind="number">120</Token>
        {' },'}
    </>,
    <>
        {'    { '}
        <Token kind="name">&quot;id&quot;</Token>: <Token kind="string">&quot;A2&quot;</Token>,{' '}
        <Token kind="name">&quot;total&quot;</Token>: <Token kind="number">85.5</Token>
        {' }'}
    </>,
    '  ]',
    '}',
];

const INPUT = ['{"orders":[{"id":"A1","total":120},', '{"id":"A2","total":85.5}]}'];

const RESULT_TEXT = JSON.stringify(
    {
        orders: [
            { id: 'A1', total: 120 },
            { id: 'A2', total: 85.5 },
        ],
    },
    null,
    2,
);

const DOC_TEXT = [
    '# Deploy checklist',
    '',
    'Before Friday’s release:',
    '',
    '1. Run the migrations on staging',
    '2. Turn on the `new-checkout` flag for 10%',
    '3. Watch the error rate for 15 min',
];

const EXPIRED_MESSAGE =
    'Hi, the link you sent me (devtoolsn.vercel.app/k3Lm9) has expired. Could you share it again?';

function download(name: string, type: string, text: string) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
}

const askAgain = (link: SharedView | undefined, hydrated: boolean) =>
    link
        ? `Hi, the link you sent me${hydrated ? ` (${window.location.href})` : ''} doesn’t work any more. Could you share it again?`
        : EXPIRED_MESSAGE;

function copyText(text: string) {
    void navigator.clipboard.writeText(text);
}

export default function SharedPage({ state, link: given }: { state: string; link?: SharedView }) {
    const navigate = useNavigate();
    const hydrated = useHydrated();
    const [link, setLink] = useState(given);
    const shownResult = useSharedResult(link?.status === 'open' ? link : undefined);
    const real = link?.status === 'open' ? sharedContent(link, shownResult ?? '') : undefined;
    const chart = useMemo(() => sharedChart(link?.status === 'open' ? link : undefined), [link]);
    const working = link?.status === 'open' && shownResult === undefined;
    const gone =
        link && link.status !== 'open' && link.status !== 'locked' && link.status !== 'away'
            ? goneText(link.status)
            : undefined;
    const toolName = real?.name ?? 'JSON formatter';
    const sharedText = real?.toolId === 'share-text';
    const [view, setView] = useState<string | null>(null);
    const [plain, setPlain] = useState(false);
    const [password, setPassword] = useState('');
    const [tries, setTries] = useState(0);
    const [unlocked, setUnlocked] = useState(false);
    const shown = link
        ? link.status === 'open'
            ? 'ready'
            : link.status === 'locked'
              ? 'lock'
              : 'gone'
        : state === 'lock' && unlocked
          ? 'ready'
          : state;
    const openTool = () => {
        if (real && sharedText) {
            useToolValuesStore.getState().set('share-text', 'text', real.resultText);
            void navigate({ to: '/share' });
            return;
        }
        if (real) {
            const { set } = useToolValuesStore.getState();
            handSecrets(real.toolId, real.typed);
            startFresh(real.toolId);
            for (const [key, value] of Object.entries(real.values)) set(real.toolId, key, value);
            void navigate({ to: '/tools/$toolId', params: { toolId: real.toolId } });
            return;
        }
        const toolId = toolIdFor('JSON studio');
        if (toolId) void navigate({ to: '/tools/$toolId', params: { toolId } });
    };
    const home = () => void navigate({ to: '/' });
    const unlock = () => {
        if (link?.status === 'locked') {
            void unlockShare({
                data: { code: link.code, password },
            }).then((answer) => (answer.ok ? setLink(answer.view) : setTries(tries + 1)));
            return;
        }
        if (password.length >= 4) setUnlocked(true);
        else setTries(tries + 1);
    };
    return (
        <AppShell toolName="Opened share link" bare>
            {(size) => {
                const phone = size === 'phone';
                const opened = shown === 'ready' || shown === 'doc';
                const noInput = real?.input.length === 0;
                const shownView = noInput
                    ? 'result'
                    : (view ?? (phone || chart ? 'result' : 'side'));
                const top = (
                    <KeepLayout kind="top-bar">
                        <KeepRouteLink kind="home" to="/" aria-label={t('DevTools home')}>
                            <KeepLogo icon={CommandLineIcon} />
                            <KeepText kind="strong">{t('DevTools')}</KeepText>
                        </KeepRouteLink>
                        {phone ? null : (
                            <KeepText kind="muted-sm">{t('· Shared with you')}</KeepText>
                        )}
                        <KeepText kind="spacer" />
                        {opened ? (
                            <>
                                {phone ? null : (
                                    <Button
                                        variant="ghost"
                                        onClick={() => copyText(window.location.href)}
                                    >
                                        <HugeiconsIcon icon={Link01Icon} />
                                        {t('Copy link')}
                                    </Button>
                                )}
                                <Button
                                    variant="primary"
                                    onClick={
                                        shown === 'doc'
                                            ? () => void navigate({ to: '/share' })
                                            : openTool
                                    }
                                >
                                    <HugeiconsIcon icon={Edit02Icon} />
                                    {shown === 'doc' || sharedText
                                        ? t('Edit a copy')
                                        : phone
                                          ? t('Open')
                                          : t('Open in {{a}}', { a: toolName })}
                                </Button>
                            </>
                        ) : shown === 'load' ? null : (
                            <Button onClick={home}>{t('Open DevTools')}</Button>
                        )}
                    </KeepLayout>
                );
                const foot = phone ? null : (
                    <KeepLayout kind="page-foot">
                        {t('DevTools ·')} {TOOL_TOTAL} {t('free tools that run in your browser ·')}{' '}
                        <KeepText kind="underline">{t('Report this link')}</KeepText>
                    </KeepLayout>
                );
                const badges = (
                    <KeepLayout kind="badge-row">
                        <Badge>
                            <HugeiconsIcon icon={File01Icon} /> {t('Shared text')}
                        </Badge>
                        <Badge>
                            <HugeiconsIcon icon={Clock01Icon} />{' '}
                            {link ? t('Password protected') : t('Expires 19 Dec')}
                        </Badge>
                    </KeepLayout>
                );
                const overlay = (wide: boolean, content: ReactNode) => (
                    <KeepLayout kind={phone ? 'overlay-bottom' : 'overlay-center'}>
                        <KeepCard kind={phone ? 'sheet' : wide ? 'dialog-wide' : 'dialog'}>
                            {content}
                        </KeepCard>
                    </KeepLayout>
                );
                if (shown === 'load') {
                    return (
                        <>
                            {top}
                            <KeepLoadLine percent={45} />
                            <KeepLayout kind="stage">
                                <KeepGhostPage phone={phone} />
                                {phone ? null : (
                                    <KeepLayout kind="stage-note">
                                        {t(
                                            'Still opening after 3 seconds? It says so here and offers Try again.',
                                        )}
                                    </KeepLayout>
                                )}
                            </KeepLayout>
                        </>
                    );
                }
                if (shown === 'lock') {
                    return (
                        <>
                            {top}
                            <KeepLayout kind="stage">
                                <KeepGhostPage blur phone={phone} />
                                {overlay(
                                    false,
                                    <>
                                        <KeepLayout kind="card-head">
                                            <KeepTileIcon
                                                icon={SquareLock02Icon}
                                                size="lg"
                                                tone="quiet"
                                            />
                                            <KeepLayout kind="card-title">
                                                <KeepHeading size="card">
                                                    {t('Enter the password to open')}
                                                </KeepHeading>
                                                <KeepText kind="muted-sm">
                                                    {t('The sender protected this link.')}
                                                </KeepText>
                                            </KeepLayout>
                                        </KeepLayout>
                                        {badges}
                                        <KeepLayout kind="field-group">
                                            <KeepText kind="label">{t('Password')}</KeepText>
                                            <KeepField
                                                width="full"
                                                tone={tries > 0 ? 'invalid' : undefined}
                                                label="Password"
                                                secret
                                                value={password}
                                                onValueChange={setPassword}
                                                onEnter={password && tries < 5 ? unlock : undefined}
                                            >
                                                {t('The password you were given')}
                                            </KeepField>
                                            {tries > 0 ? (
                                                <KeepErrorLine icon={AlertCircleIcon} size="xs">
                                                    {tries >= 5
                                                        ? t(
                                                              'Too many tries. Wait a minute, then try again.',
                                                          )
                                                        : t(
                                                              'That password isn’t right. {{a}} {{b}} left before a short wait.',
                                                              {
                                                                  a: 5 - tries,
                                                                  b:
                                                                      5 - tries === 1
                                                                          ? 'try'
                                                                          : 'tries',
                                                              },
                                                          )}
                                                </KeepErrorLine>
                                            ) : null}
                                        </KeepLayout>
                                        <Button
                                            variant="primary"
                                            disabled={!password || tries >= 5}
                                            onClick={unlock}
                                        >
                                            <HugeiconsIcon icon={SquareLock02Icon} />
                                            {t('Unlock')}
                                        </Button>
                                        <KeepLayout kind="note-row">
                                            <HugeiconsIcon icon={InformationCircleIcon} size={17} />
                                            <KeepText>
                                                {t(
                                                    'Don’t have it? Ask the person who sent the link; DevTools can’t recover it.',
                                                )}
                                            </KeepText>
                                        </KeepLayout>
                                    </>,
                                )}
                            </KeepLayout>
                        </>
                    );
                }
                if (shown === 'gone') {
                    return (
                        <>
                            {top}
                            <KeepLayout kind="stage">
                                <KeepGhostPage blur phone={phone} />
                                {overlay(
                                    true,
                                    <>
                                        <KeepTileIcon icon={Clock01Icon} size="lg" tone="grey" />
                                        <KeepHeading size="notice">
                                            {t(gone?.title) ?? t('This link has expired')}
                                        </KeepHeading>
                                        <KeepText kind="muted">
                                            {t(gone?.detail) ??
                                                t(
                                                    'The sender set it to work for 7 days. What it shared is no longer kept, so only they can send it again.',
                                                )}
                                        </KeepText>
                                        {gone ? null : (
                                            <KeepStats
                                                columns={2}
                                                value="base"
                                                items={[
                                                    {
                                                        label: 'Expired',
                                                        value: '5 Dec, after 7 days',
                                                    },
                                                    {
                                                        label: 'Opened',
                                                        value: '14 times before then',
                                                    },
                                                ]}
                                            />
                                        )}
                                        <KeepLayout kind="ask-box">
                                            <KeepText kind="label">
                                                {t('Ask for a new one')}
                                            </KeepText>
                                            <KeepText kind="sm">
                                                “{askAgain(link, hydrated)}”
                                            </KeepText>
                                            <Button
                                                size="sm"
                                                onClick={() => copyText(askAgain(link, hydrated))}
                                            >
                                                <HugeiconsIcon icon={Copy01Icon} />
                                                {t('Copy this message')}
                                            </Button>
                                        </KeepLayout>
                                        <KeepLayout kind="wrap-row">
                                            <Button onClick={home}>{t('Explore DevTools')}</Button>
                                            <KeepText kind="spacer" />
                                            <KeepText kind="muted-xs">
                                                {t('Sent it yourself?')}{' '}
                                                <KeepRouteLink
                                                    kind="underline"
                                                    to="/library"
                                                    search={{ view: 'shared' }}
                                                >
                                                    {t('Find it in your Library')}
                                                </KeepRouteLink>
                                            </KeepText>
                                        </KeepLayout>
                                    </>,
                                )}
                            </KeepLayout>
                        </>
                    );
                }
                const meta = (title: string, kinds: ReactNode) => (
                    <KeepLayout kind="meta">
                        <KeepLayout kind="badge-row">{kinds}</KeepLayout>
                        <KeepHeading size={phone ? 'page-phone' : 'page'}>{title}</KeepHeading>
                        <KeepText kind="muted-sm">
                            {real?.meta ?? t('Shared 2 hours ago · 14 views · expires in 6 days')}
                        </KeepText>
                    </KeepLayout>
                );
                if (shown === 'doc') {
                    return (
                        <>
                            {top}
                            <KeepLayout kind="doc-scroll">
                                <KeepLayout kind={phone ? 'doc-column-phone' : 'doc-column'}>
                                    {meta(
                                        'Deploy checklist',
                                        <>
                                            <Badge>
                                                <HugeiconsIcon icon={FileEditIcon} />{' '}
                                                {t('Markdown')}
                                            </Badge>
                                            <Badge>
                                                <HugeiconsIcon icon={ViewIcon} /> {t('Read-only')}
                                            </Badge>
                                        </>,
                                    )}
                                    <KeepLayout kind="tool-row">
                                        <ToggleGroup
                                            type="single"
                                            value={plain ? 'plain' : 'formatted'}
                                            onValueChange={(value) => {
                                                if (value) setPlain(value === 'plain');
                                            }}
                                        >
                                            <ToggleGroupItem value="formatted">
                                                {t('Formatted')}
                                            </ToggleGroupItem>
                                            <ToggleGroupItem value="plain">
                                                {t('Plain text')}
                                            </ToggleGroupItem>
                                        </ToggleGroup>
                                        <KeepText kind="spacer" />
                                        <Button
                                            size="sm"
                                            onClick={() => copyText(DOC_TEXT.join('\n'))}
                                        >
                                            <HugeiconsIcon icon={Copy01Icon} />
                                            {t('Copy text')}
                                        </Button>
                                        <Button
                                            size="sm"
                                            aria-label={t('Download')}
                                            onClick={() =>
                                                download(
                                                    'deploy-checklist.md',
                                                    'text/markdown',
                                                    DOC_TEXT.join('\n'),
                                                )
                                            }
                                        >
                                            <HugeiconsIcon icon={Download04Icon} />
                                        </Button>
                                    </KeepLayout>
                                    {plain ? (
                                        <KeepCode lines={DOC_TEXT} />
                                    ) : (
                                        <KeepArticle>
                                            <KeepParagraph>
                                                {t('Before Friday’s release:')}
                                            </KeepParagraph>
                                            <KeepOrderedList>
                                                <KeepListItem>
                                                    {t('Run the migrations on staging')}
                                                </KeepListItem>
                                                <KeepListItem>
                                                    {t('Turn on the')}{' '}
                                                    <KeepInlineCode>
                                                        {t('new-checkout')}
                                                    </KeepInlineCode>{' '}
                                                    {t('flag for 10%')}
                                                </KeepListItem>
                                                <KeepListItem>
                                                    {t('Watch the error rate for 15 min')}
                                                </KeepListItem>
                                            </KeepOrderedList>
                                        </KeepArticle>
                                    )}
                                </KeepLayout>
                            </KeepLayout>
                            {foot}
                        </>
                    );
                }
                return (
                    <>
                        {top}
                        <KeepLayout kind="doc-scroll">
                            <KeepLayout kind={phone ? 'result-column-phone' : 'result-column'}>
                                {meta(
                                    real?.title ?? 'orders-api-response',
                                    <>
                                        <Badge>
                                            <HugeiconsIcon icon={BracesIcon} />{' '}
                                            {real?.name ?? t('JSON formatter · Format')}
                                        </Badge>
                                        <Badge>
                                            <HugeiconsIcon icon={ViewIcon} /> {t('Read-only')}
                                        </Badge>
                                    </>,
                                )}
                                <KeepLayout kind="tool-row">
                                    {noInput ? null : (
                                        <ToggleGroup
                                            type="single"
                                            value={shownView}
                                            onValueChange={(value) => {
                                                if (value) setView(value);
                                            }}
                                        >
                                            <ToggleGroupItem value="result">
                                                {t('Result')}
                                            </ToggleGroupItem>
                                            <ToggleGroupItem value="input">
                                                {t('Input')}
                                            </ToggleGroupItem>
                                            {phone ? null : (
                                                <ToggleGroupItem value="side">
                                                    {t('Side by side')}
                                                </ToggleGroupItem>
                                            )}
                                        </ToggleGroup>
                                    )}
                                    <KeepText kind="spacer" />
                                    <Button
                                        size="sm"
                                        aria-label={t('Copy')}
                                        onClick={() =>
                                            copyText(
                                                shownView === 'input'
                                                    ? (real?.input.join('\n') ?? INPUT.join(''))
                                                    : (real?.resultText ?? RESULT_TEXT),
                                            )
                                        }
                                    >
                                        <HugeiconsIcon icon={Copy01Icon} />
                                        {phone ? null : t('Copy')}
                                    </Button>
                                    <Button
                                        size="sm"
                                        aria-label={t('Download')}
                                        onClick={() =>
                                            real && chart
                                                ? void saveChart(
                                                      real.title,
                                                      'PNG',
                                                      JSON.stringify(chart),
                                                  )
                                                : real
                                                  ? download(
                                                        fileNameFor(real.title, 'txt'),
                                                        'text/plain',
                                                        real.resultText,
                                                    )
                                                  : download(
                                                        'orders-api-response.json',
                                                        'application/json',
                                                        RESULT_TEXT,
                                                    )
                                        }
                                    >
                                        <HugeiconsIcon icon={Download04Icon} />
                                    </Button>
                                </KeepLayout>
                                {real?.secrets ? (
                                    <SharedSecretsNote secrets={real.secrets} />
                                ) : null}
                                <KeepLayout kind={phone ? 'panes-phone' : 'panes'}>
                                    {shownView === 'input' ? null : (
                                        <KeepCard kind="pane">
                                            <KeepText kind="label">{t('Result')}</KeepText>
                                            {working ? (
                                                <KeepSkeleton width="60%" height={14} />
                                            ) : chart ? (
                                                <ChartView result={chart} inPage />
                                            ) : real && isDiffTool(real.toolId) ? (
                                                <DiffLines lines={real.result} />
                                            ) : (
                                                <CodeBlock lines={real?.result ?? RESULT} />
                                            )}
                                        </KeepCard>
                                    )}
                                    {shownView === 'result' ? null : (
                                        <KeepCard kind="pane-muted">
                                            <KeepText kind="label">{t('Input')}</KeepText>
                                            <CodeBlock lines={real?.input ?? INPUT} />
                                        </KeepCard>
                                    )}
                                </KeepLayout>
                                {sharedText ? null : (
                                    <KeepCard kind="made-with">
                                        <KeepTileIcon icon={BracesIcon} tone="quiet" />
                                        <KeepText kind="grow">
                                            <KeepText kind="strong-ink">
                                                {t('Made with the')} {toolName}.
                                            </KeepText>{' '}
                                            {t(
                                                'Open it with this input to change the settings or try your own.',
                                            )}
                                        </KeepText>
                                        {phone ? null : (
                                            <Button onClick={openTool}>
                                                {t('Open in')} {toolName}
                                            </Button>
                                        )}
                                    </KeepCard>
                                )}
                            </KeepLayout>
                        </KeepLayout>
                        {foot}
                    </>
                );
            }}
        </AppShell>
    );
}
