import { ConfirmButton } from '@/components/ui/confirm-button';
import {
    AlertCircleIcon,
    ChartLineData01Icon,
    Clock01Icon,
    Copy01Icon,
    Link01Icon,
    MoreHorizontalIcon,
    QrCodeIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { SHORT_LINKS } from '@/components/app-pages/link-data';
import { LinkResultCard, newLinkId } from '@/components/app-pages/link-result-card';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { HeroBadge, HeroTitle, HomeHero } from '@/components/ui/launcher';
import {
    KeepDestination,
    KeepErrorLine,
    KeepField,
    KeepLayout,
    KeepLinkTable,
    KeepLinkTile,
    KeepMenuField,
    KeepShortenBox,
    KeepSparkline,
    KeepStats,
    KeepText,
    KeepTextButton,
} from '@/components/ui/keep';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const LONG_URL = 'https://example.com/blog/2026/how-we-cut-build-times';

const PROMISES = [
    { icon: Copy01Icon, label: 'Copied for you' },
    { icon: QrCodeIcon, label: 'With a QR code' },
    { icon: ChartLineData01Icon, label: 'Counts clicks' },
];

const EXPIRY = ['1 day', '7 days', '30 days', 'Always'];

const SAMPLE_MADE = {
    short: 'dtls.to/x7Kp2',
    href: LONG_URL,
    site: 'example.com',
    title: 'How we cut build times by 60%',
    clicks: '128',
    left: '29 days',
    points: '0,32 20,30 40,26 60,28 80,18 100,20 120,10 140,12 160,4',
};

const SAMPLE_ERROR = { fix: 'example.com/blog' };

type Made = typeof SAMPLE_MADE;
type Problem = { fix?: string; empty?: boolean };

function parse(raw: string): URL | Problem {
    const text = raw.trim();
    if (!text) return { empty: true };
    if (/\s/.test(text)) return { fix: text.replace(/\s+/g, '') };
    try {
        const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
        if (/^https?:$/.test(url.protocol) && url.hostname.includes('.')) return url;
    } catch {
        return {};
    }
    return {};
}

export default function ShortPage({ state }: { state: string }) {
    const [url, setUrl] = useState(
        state === 'made' ? LONG_URL : state === 'err' ? 'example .com/blog' : '',
    );
    const [expiry, setExpiry] = useState('30 days');
    const [problem, setProblem] = useState<Problem | null>(state === 'err' ? SAMPLE_ERROR : null);
    const [made, setMade] = useState<Made | null>(state === 'made' ? SAMPLE_MADE : null);
    const [rows, setRows] = useState(SHORT_LINKS);
    const [started, setStarted] = useState(state !== 'empty');
    const [filter, setFilter] = useState('live');
    const [query, setQuery] = useState('');

    const copy = (short: string) => void navigator.clipboard.writeText(`https://${short}`);
    const shorten = () => {
        setStarted(true);
        const result = parse(url);
        if (!(result instanceof URL)) {
            setProblem(result);
            return;
        }
        const site = result.hostname.replace(/^www\./, '');
        const left = expiry === 'Always' ? 'Always' : expiry;
        const next = {
            short: `dtls.to/${newLinkId()}`,
            href: result.href,
            site,
            title: result.pathname.length > 1 ? `${site}${result.pathname}` : site,
            clicks: '0',
            left,
            points: '0,34 160,34',
        };
        setProblem(null);
        setUrl(result.href);
        setMade(next);
        setRows((all) => [
            {
                short: next.short,
                site,
                title: next.title,
                clicks: '0',
                left,
                created: 'Just now',
                ended: false,
            },
            ...all,
        ]);
        void navigator.clipboard.writeText(`https://${next.short}`).catch(() => undefined);
    };
    const stopRow = (short: string) => {
        setRows((all) =>
            all.map((row) => (row.short === short ? { ...row, left: '—', ended: true } : row)),
        );
        if (made?.short === short) setMade(null);
    };
    const stop = () => {
        if (made) stopRow(made.short);
    };
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = rows
        .filter((row) => row.ended === (filter === 'ended'))
        .filter((row) =>
            words.every((word) =>
                `${row.short} ${row.site} ${row.title}`.toLowerCase().includes(word),
            ),
        );
    const liveCount = rows.filter((row) => !row.ended).length;

    const shortenButton = (
        <Button variant="primary" onClick={shorten}>
            Shorten
        </Button>
    );
    const expiryMenu = (
        <KeepMenuField
            icon={Clock01Icon}
            label="Link works for"
            value={expiry}
            options={EXPIRY}
            onValueChange={setExpiry}
        />
    );
    return (
        <AppShell toolName="URL shortener" page="URL shortener">
            {(size) => {
                const phone = size === 'phone';
                const phoneExpiry = (
                    <KeepMenuField
                        icon={Clock01Icon}
                        label="Link works for"
                        value={expiry}
                        options={EXPIRY}
                        onValueChange={setExpiry}
                        width={started ? 'start' : 'fit'}
                    >
                        {expiry === 'Always' ? 'Works always' : `Works for ${expiry}`}
                    </KeepMenuField>
                );
                const links = (
                    <KeepLayout kind="links-card">
                        <KeepLayout kind={phone ? 'links-head-phone' : 'links-head'}>
                            {phone ? null : <KeepText kind="strong">Your short links</KeepText>}
                            <ToggleGroup
                                type="single"
                                value={filter}
                                onValueChange={(value) => {
                                    if (value) setFilter(value);
                                }}
                            >
                                <ToggleGroupItem value="live">Live · {liveCount}</ToggleGroupItem>
                                <ToggleGroupItem value="ended">
                                    Ended · {rows.length - liveCount}
                                </ToggleGroupItem>
                            </ToggleGroup>
                            <KeepText kind="spacer" />
                            {phone ? (
                                <HugeiconsIcon icon={Search01Icon} size={17} />
                            ) : (
                                <KeepField
                                    icon={Search01Icon}
                                    width="links"
                                    label="Search links"
                                    value={query}
                                    onValueChange={setQuery}
                                >
                                    Search links
                                </KeepField>
                            )}
                        </KeepLayout>
                        {shown.length === 0 ? (
                            <KeepLayout kind={phone ? 'links-tiles' : 'links-table'}>
                                <KeepText kind="muted-pad">
                                    {query ? 'No links match that search.' : 'No links here yet.'}
                                </KeepText>
                            </KeepLayout>
                        ) : phone ? (
                            <KeepLayout kind="links-tiles">
                                {shown.map((row) => (
                                    <KeepLinkTile
                                        key={row.short}
                                        title={row.short}
                                        detail={`${row.site} · ${row.clicks} clicks · ${row.left}`}
                                        icon={Copy01Icon}
                                        onCopy={() => copy(row.short)}
                                    />
                                ))}
                            </KeepLayout>
                        ) : (
                            <KeepLayout kind="links-table">
                                <KeepLinkTable
                                    rows={shown.map((row) => ({
                                        ...row,
                                        selected: row.short === made?.short && !problem,
                                    }))}
                                    copyIcon={Copy01Icon}
                                    moreIcon={MoreHorizontalIcon}
                                    onCopy={(row) => copy(row.short)}
                                    actions={(row) => [
                                        {
                                            label: 'Copy short link',
                                            onSelect: () => copy(row.short),
                                        },
                                        {
                                            label: 'Copy where it goes',
                                            onSelect: () =>
                                                void navigator.clipboard.writeText(
                                                    `https://${row.site}`,
                                                ),
                                        },
                                        ...(row.ended
                                            ? []
                                            : [
                                                  {
                                                      label: 'Stop the link',
                                                      danger: true,
                                                      onSelect: () => stopRow(row.short),
                                                  },
                                              ]),
                                        {
                                            label: 'Delete from the list',
                                            danger: true,
                                            onSelect: () =>
                                                setRows((all) =>
                                                    all.filter((one) => one.short !== row.short),
                                                ),
                                        },
                                    ]}
                                />
                            </KeepLayout>
                        )}
                    </KeepLayout>
                );
                if (!started) {
                    const hero = (
                        <HomeHero>
                            <HeroBadge icon={Link01Icon}>
                                Short dtls.to links that count clicks
                            </HeroBadge>
                            <HeroTitle size={phone ? 'compact' : 'default'}>
                                Make a short link
                            </HeroTitle>
                            <KeepShortenBox
                                icon={Link01Icon}
                                big
                                placeholder="Paste a long link"
                                value={url}
                                onValueChange={setUrl}
                                onSubmit={shorten}
                            >
                                {phone ? null : expiryMenu}
                                {shortenButton}
                            </KeepShortenBox>
                            {phone ? phoneExpiry : null}
                            <KeepLayout kind={phone ? 'promises-phone' : 'promises'}>
                                {PROMISES.map((promise) => (
                                    <KeepLayout key={promise.label} kind="promise">
                                        <HugeiconsIcon icon={promise.icon} size={17} />
                                        {promise.label}
                                    </KeepLayout>
                                ))}
                            </KeepLayout>
                        </HomeHero>
                    );
                    return (
                        <KeepLayout kind="clip">
                            <KeepLayout kind="scroll">
                                <KeepLayout kind="short-column">
                                    {hero}
                                    {rows.length > 0 ? (
                                        <KeepLayout kind="links-center">{links}</KeepLayout>
                                    ) : null}
                                </KeepLayout>
                            </KeepLayout>
                        </KeepLayout>
                    );
                }
                return (
                    <KeepLayout kind="clip">
                        <KeepLayout kind={phone ? 'short-head-phone' : 'short-head'}>
                            <KeepShortenBox
                                icon={Link01Icon}
                                placeholder="Paste a long link"
                                value={url}
                                onValueChange={setUrl}
                                onSubmit={shorten}
                            >
                                {phone ? null : expiryMenu}
                                {shortenButton}
                            </KeepShortenBox>
                            {phone ? phoneExpiry : null}
                            {problem ? (
                                <KeepErrorLine icon={AlertCircleIcon}>
                                    {problem.empty ? (
                                        'Paste a long link first.'
                                    ) : problem.fix !== undefined ? (
                                        <>
                                            That isn’t a web address: there’s a space in it. Did you
                                            mean{' '}
                                            <KeepTextButton
                                                kind="underline"
                                                onClick={() => {
                                                    setUrl(problem.fix ?? '');
                                                    setProblem(null);
                                                }}
                                            >
                                                {problem.fix}
                                            </KeepTextButton>
                                            ?
                                        </>
                                    ) : (
                                        'That isn’t a web address. Check it and try again.'
                                    )}
                                </KeepErrorLine>
                            ) : null}
                        </KeepLayout>
                        {problem || !made ? null : (
                            <KeepLayout kind={phone ? 'made-wrap-phone' : 'made-wrap'}>
                                <KeepLayout kind="made">
                                    <KeepLayout kind="made-main">
                                        <LinkResultCard
                                            href={`https://${made.short}`}
                                            detail={`→ ${made.href.replace(/^https?:\/\//, '')}`}
                                            phone={phone}
                                            onOpen={() =>
                                                window.open(made.href, '_blank', 'noopener')
                                            }
                                        />
                                        <KeepDestination
                                            initial={made.site.charAt(0)}
                                            title={made.title}
                                            detail={`${made.site} · where the link goes`}
                                        />
                                    </KeepLayout>
                                    {phone ? null : (
                                        <KeepLayout
                                            kind={
                                                size === 'desktop'
                                                    ? 'made-side'
                                                    : 'made-side-narrow'
                                            }
                                        >
                                            <KeepStats
                                                columns={2}
                                                items={[
                                                    { label: 'Clicks', value: made.clicks },
                                                    { label: 'Time left', value: made.left },
                                                ]}
                                            />
                                            <KeepLayout kind="spark-group">
                                                <KeepText kind="label">
                                                    Clicks, last 7 days
                                                </KeepText>
                                                <KeepSparkline
                                                    label="Clicks over the last 7 days"
                                                    points={made.points}
                                                />
                                            </KeepLayout>
                                            <ConfirmButton
                                                confirmation={{
                                                    title: 'Stop this short link?',
                                                    action: 'Stop link',
                                                }}
                                                variant="outline-danger"
                                                onClick={stop}
                                            >
                                                Stop the link
                                            </ConfirmButton>
                                        </KeepLayout>
                                    )}
                                </KeepLayout>
                            </KeepLayout>
                        )}
                        <KeepLayout kind={phone ? 'links-wrap-phone' : 'links-wrap'}>
                            {links}
                        </KeepLayout>
                    </KeepLayout>
                );
            }}
        </AppShell>
    );
}
