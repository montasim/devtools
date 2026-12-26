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
import { LinkResultCard } from '@/components/app-pages/link-result-card';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { HeroBadge, HeroTitle, HomeHero, NoMatch } from '@/components/ui/launcher';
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
import { ResultEmpty } from '@/components/ui/result-empty';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useHydrated } from '@/hooks/use-hydrated';
import { useLinkStats } from '@/hooks/use-link-stats';
import { destinationOf, SHORT_DAYS, sparkPoints } from '@/lib/short-links';
import { SITE } from '@/lib/site';
import type { Expiry } from '@/server/share-inputs';
import { revokeShare, shortenLink } from '@/server/share.functions';
import { type OwnedShortLink, shortRow, useShortLinks } from '@/stores/short-links';
import { t } from '@/lib/language';
import { EMPTY_ART } from '@/lib/tool-art';

const LONG_URL = 'https://example.com/blog/2026/how-we-cut-build-times';

const PROMISES = [
    { icon: Copy01Icon, label: 'Copied for you' },
    { icon: QrCodeIcon, label: 'With a QR code' },
    { icon: ChartLineData01Icon, label: 'Counts clicks' },
];

const EXPIRY = ['1 day', '7 days', '30 days', 'Always'];

const SAMPLE_MADE: OwnedShortLink = {
    code: 'x7kp2m4q',
    ownerToken: '',
    url: `${SITE}/x7kp2m4q`,
    href: LONG_URL,
    madeAt: '2026-12-01T10:00:00Z',
    expiresAt: null,
    clicks: 128,
    days: [2, 6, 10, 8, 16, 14, 30],
    ended: false,
};

type Problem = { fix?: string; text?: string };

function problemIn(raw: string): Problem | null {
    const text = raw.trim();
    if (/\s/.test(text)) return { fix: text.replace(/\s+/g, '') };
    const to = destinationOf(text);
    return 'problem' in to ? { text: to.problem } : null;
}

export default function ShortPage({ state }: { state: string }) {
    const live = state === 'live';
    const hydrated = useHydrated();
    const own = useShortLinks((links) => links.links);
    useLinkStats(live && hydrated);
    const [url, setUrl] = useState(
        state === 'made' ? LONG_URL : state === 'err' ? 'example .com/blog' : '',
    );
    const [expiry, setExpiry] = useState('30 days');
    const [problem, setProblem] = useState<Problem | null>(
        state === 'err' ? { fix: 'example.com/blog' } : null,
    );
    const [busy, setBusy] = useState(false);
    const [madeCode, setMadeCode] = useState('');
    const link =
        state === 'made' ? SAMPLE_MADE : own.find((one) => one.code === madeCode && !one.ended);
    const made = link ? { ...shortRow(link), link } : null;
    const rows = live ? (hydrated ? own.map(shortRow) : []) : state === 'empty' ? [] : SHORT_LINKS;
    const [started, setStarted] = useState(!live && state !== 'empty');
    const [filter, setFilter] = useState('live');
    const [query, setQuery] = useState('');

    const ownOf = (short: string) => own.find((one) => shortRow(one).short === short);
    const copy = (short: string) =>
        void navigator.clipboard.writeText(ownOf(short)?.url ?? `https://${short}`);
    const shorten = async () => {
        if (busy) return;
        setStarted(true);
        const wrong = problemIn(url);
        setProblem(wrong);
        if (wrong) return;
        setBusy(true);
        try {
            const next = await shortenLink({
                data: { url, expiry: expiry === 'Always' ? 'Never' : (expiry as Expiry) },
            });
            useShortLinks
                .getState()
                .add({ ...next, clicks: 0, days: Array<number>(SHORT_DAYS).fill(0), ended: false });
            setUrl(next.href);
            setMadeCode(next.code);
            void navigator.clipboard.writeText(next.url).catch(() => undefined);
        } catch (error) {
            setProblem({
                text: error instanceof Error ? error.message : 'The link couldn’t be made.',
            });
        } finally {
            setBusy(false);
        }
    };
    const stop = async (one: OwnedShortLink | undefined) => {
        if (!one?.ownerToken) return;
        try {
            await revokeShare({ data: { code: one.code, ownerToken: one.ownerToken } });
            useShortLinks.getState().end(one.code);
        } catch {
            setProblem({ text: 'The link couldn’t be stopped. Try again in a moment.' });
        }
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
        <Button variant="primary" disabled={busy} onClick={() => void shorten()}>
            {busy ? t('Shortening') : t('Shorten')}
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
                        {expiry === 'Always'
                            ? t('Works always')
                            : t('Works for {{a}}', { a: expiry })}
                    </KeepMenuField>
                );
                const links = (
                    <KeepLayout kind="links-card">
                        <KeepLayout kind={phone ? 'links-head-phone' : 'links-head'}>
                            {phone ? null : (
                                <KeepText kind="strong">{t('Your short links')}</KeepText>
                            )}
                            <ToggleGroup
                                type="single"
                                value={filter}
                                onValueChange={(value) => {
                                    if (value) setFilter(value);
                                }}
                            >
                                <ToggleGroupItem value="live">
                                    {t('Live ·')} {liveCount}
                                </ToggleGroupItem>
                                <ToggleGroupItem value="ended">
                                    {t('Ended ·')} {rows.length - liveCount}
                                </ToggleGroupItem>
                            </ToggleGroup>
                            <KeepText kind="spacer" />
                            {phone ? (
                                <KeepField
                                    icon={Search01Icon}
                                    width="stretch"
                                    label="Search links"
                                    value={query}
                                    onValueChange={setQuery}
                                >
                                    {t('Search links')}
                                </KeepField>
                            ) : (
                                <KeepField
                                    icon={Search01Icon}
                                    width="links"
                                    label="Search links"
                                    value={query}
                                    onValueChange={setQuery}
                                >
                                    {t('Search links')}
                                </KeepField>
                            )}
                        </KeepLayout>
                        {shown.length === 0 ? (
                            <KeepLayout kind={phone ? 'links-tiles' : 'links-table'}>
                                {query ? (
                                    <NoMatch
                                        icon={Search01Icon}
                                        title={t('No links match “{{a}}”', { a: query.trim() })}
                                        detail="Try part of the short link or the site it opens."
                                    >
                                        <Button onClick={() => setQuery('')}>
                                            {t('Clear the search')}
                                        </Button>
                                    </NoMatch>
                                ) : (
                                    <ResultEmpty
                                        art={EMPTY_ART.short}
                                        title={
                                            filter === 'ended' ? 'No ended links' : 'No live links'
                                        }
                                        hint={
                                            filter === 'ended'
                                                ? 'Links you stop, or whose time runs out, are listed here.'
                                                : 'Shorten a long link and it is listed here with its clicks.'
                                        }
                                    />
                                )}
                            </KeepLayout>
                        ) : phone ? (
                            <KeepLayout kind="links-tiles">
                                {shown.map((row) => (
                                    <KeepLinkTile
                                        key={row.short}
                                        title={row.short}
                                        detail={t('{{a}} · {{b}} clicks · {{c}}', {
                                            a: row.site,
                                            b: row.clicks,
                                            c: row.left,
                                        })}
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
                                                    ownOf(row.short)?.href ?? `https://${row.site}`,
                                                ),
                                        },
                                        ...(row.ended
                                            ? []
                                            : [
                                                  {
                                                      label: 'Stop the link',
                                                      danger: true,
                                                      onSelect: () => void stop(ownOf(row.short)),
                                                  },
                                              ]),
                                        {
                                            label: 'Delete from the list',
                                            danger: true,
                                            onSelect: () => {
                                                const one = ownOf(row.short);
                                                if (one)
                                                    useShortLinks.getState().remove([one.code]);
                                            },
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
                                {t('Short links that count clicks')}
                            </HeroBadge>
                            <HeroTitle size={phone ? 'compact' : 'default'}>
                                {t('Make a short link')}
                            </HeroTitle>
                            <KeepShortenBox
                                icon={Link01Icon}
                                big
                                placeholder={t('Paste a long link')}
                                value={url}
                                onValueChange={setUrl}
                                onSubmit={() => void shorten()}
                            >
                                {phone ? null : expiryMenu}
                                {shortenButton}
                            </KeepShortenBox>
                            {phone ? phoneExpiry : null}
                            <KeepLayout kind={phone ? 'promises-phone' : 'promises'}>
                                {PROMISES.map((promise) => (
                                    <KeepLayout key={promise.label} kind="promise">
                                        <HugeiconsIcon icon={promise.icon} size={17} />
                                        {t(promise.label)}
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
                                placeholder={t('Paste a long link')}
                                value={url}
                                onValueChange={setUrl}
                                onSubmit={() => void shorten()}
                            >
                                {phone ? null : expiryMenu}
                                {shortenButton}
                            </KeepShortenBox>
                            {phone ? phoneExpiry : null}
                            {problem ? (
                                <KeepErrorLine icon={AlertCircleIcon}>
                                    {problem.fix !== undefined ? (
                                        <>
                                            {t(
                                                'That isn’t a web address: there’s a space in it. Did you mean',
                                            )}{' '}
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
                                        problem.text
                                    )}
                                </KeepErrorLine>
                            ) : null}
                        </KeepLayout>
                        {problem || !made ? null : (
                            <KeepLayout kind={phone ? 'made-wrap-phone' : 'made-wrap'}>
                                <KeepLayout kind="made">
                                    <KeepLayout kind="made-main">
                                        <LinkResultCard
                                            href={made.link.url}
                                            detail={`→ ${made.link.href.replace(/^https?:\/\//, '')}`}
                                            phone={phone}
                                            onOpen={() =>
                                                window.open(made.link.href, '_blank', 'noopener')
                                            }
                                        />
                                        <KeepDestination
                                            initial={made.site.charAt(0)}
                                            title={made.title}
                                            detail={t('{{a}} · where the link goes', {
                                                a: made.site,
                                            })}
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
                                                    {t('Clicks, last 7 days')}
                                                </KeepText>
                                                <KeepSparkline
                                                    label="Clicks over the last 7 days"
                                                    points={sparkPoints(made.link.days)}
                                                />
                                            </KeepLayout>
                                            <ConfirmButton
                                                confirmation={{
                                                    title: 'Stop this short link?',
                                                    action: 'Stop link',
                                                }}
                                                variant="outline-danger"
                                                onClick={() => void stop(made.link)}
                                            >
                                                {t('Stop the link')}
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
