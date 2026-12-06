import { Share08Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { SearchSelect } from '@/components/ui/search-select';
import { SHARE_PANES } from '@/features/security/components/layout';
import { Empty, Motion, Panel, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { usePreference } from '@/features/utilities/preferences';

import { detectFormat, FORMAT, SHARE_FORMATS, type ShareFormat } from '../format';
import { useOwnLinks } from './own-links';
import { SharedLinks } from './shared-links';

/** "Release checklist v2.4" → "release-checklist-v2-4"; "shared" when there's no title. */
const fileName = (title: string) =>
    title
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 60) || 'shared';

/** Words, characters, lines and a reading time, for the status bar. */
function counts(text: string) {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const minutes = Math.max(1, Math.round(words / 230));
    return [
        `${words.toLocaleString()} word${words === 1 ? '' : 's'}`,
        `${text.length.toLocaleString()} characters`,
        `${text ? text.split('\n').length : 0} lines`,
        ...(words ? [`${minutes} min read`] : []),
    ].join(' · ');
}

/**
 * A text pad whose Share action turns the text into a read-only link, with an expiry
 * and an optional password; the links made from here are listed beside it with their views.
 */
export default function ShareText({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('share.text', '');
    const [title, setTitle] = usePreference('share.title', '');
    const [picked, setPicked] = usePreference<'auto' | ShareFormat>('share.format', 'auto');
    const detected = useMemo(() => detectFormat(text), [text]);
    const format: ShareFormat = picked === 'auto' ? detected : picked;
    const { links, stats, stop, clearEnded } = useOwnLinks('text-share');

    const { publish } = operation;
    useEffect(() => {
        publish(
            text.trim()
                ? {
                      cards: [{ label: title.trim() || FORMAT[format].label, text }],
                      text,
                      file: `${fileName(title)}.${FORMAT[format].ext}`,
                      shareOptions: { shareFormat: format },
                      ...(title.trim() && { title: title.trim() }),
                  }
                : undefined,
        );
    }, [format, publish, text, title]);

    return (
        <div data-enter-group className={SHARE_PANES}>
            <TextPane
                wrapHeader
                title={
                    picked === 'auto' && text.trim()
                        ? `${FORMAT[format].label} · detected`
                        : FORMAT[format].label
                }
                colour={FORMAT[format].colour}
                heading={
                    <input
                        data-guide="share-title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        maxLength={80}
                        aria-label="Title"
                        placeholder="Untitled"
                        title="The link’s title, the name in Library and the file name"
                        className="mr-auto h-8 min-w-20 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-sm font-semibold text-slate-900 outline-hidden transition-colors placeholder:font-normal placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:bg-zinc-900"
                    />
                }
                action={
                    <div className="flex items-center gap-2">
                        <div data-guide="share-format">
                            <SearchSelect
                                label="Format"
                                placeholder="Search formats…"
                                empty="No format matches"
                                value={picked}
                                onChange={setPicked}
                                options={[
                                    {
                                        value: 'auto',
                                        label: text.trim()
                                            ? `Auto (${FORMAT[detected].label})`
                                            : 'Auto',
                                    },
                                    ...SHARE_FORMATS.map((f) => ({
                                        value: f,
                                        label: FORMAT[f].label,
                                    })),
                                ]}
                            />
                        </div>
                        <Button
                            size="sm"
                            data-guide="share-action"
                            disabled={!text.trim() || !operation.share}
                            onClick={operation.share}
                            title={
                                text.trim()
                                    ? 'Share a read-only link to this text'
                                    : 'Add text to share it'
                            }
                        >
                            <HugeiconsIcon
                                icon={Share08Icon}
                                size={14}
                                className="nudge nudge-share"
                            />
                            Share
                        </Button>
                    </div>
                }
                text={text}
                setText={setText}
                placeholder={
                    'Write or paste a note, a snippet or a log.\nThen press Share above to get a link.'
                }
                onFileDrop={(file) => void file.text().then(setText)}
                meta={counts(text)}
            />
            <Panel guide="share-links" fill flush title="Your shared texts">
                <Motion
                    motionKey={links.length ? 'list' : 'empty'}
                    className="flex min-h-0 flex-1 flex-col overflow-y-auto"
                >
                    {!links.length ? (
                        <Empty task="text-share" title="Share the text as a link">
                            Write or paste on the left, then press Share beside Format. Pick how
                            long the link works and add a password if you like. Links you make are
                            listed here with how often they were opened.
                        </Empty>
                    ) : (
                        <SharedLinks
                            links={links}
                            stats={stats}
                            onStop={(l) => void stop(l)}
                            onClearEnded={clearEnded}
                        />
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
