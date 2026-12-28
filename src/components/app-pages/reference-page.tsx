import { Bookmark02Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    FilterBox,
    GroupGlyph,
    GroupHeader,
    LauncherBody,
    NoMatch,
    ToolCard,
    ToolList,
    ToolSection,
} from '@/components/ui/launcher';
import { ReferenceNote, ReferenceTable } from '@/components/ui/reference';
import { ToolArt } from '@/components/ui/tool-art';
import { t } from '@/lib/language';
import { ENTRY_TOTAL, entriesFor, TOPIC_LOOKS, TOPICS } from '@/lib/reference';
import { ART_HUES } from '@/lib/tool-art';

export default function ReferencePage({ state }: { state: string }) {
    const navigate = useNavigate();
    const [query, setQuery] = useState(state === 'nomatch' ? 'zzz' : '');
    const typed = query.trim();
    const found = TOPICS.map((topic) => ({ topic, entries: entriesFor(topic, typed) })).filter(
        ({ entries }) => entries.length,
    );
    return (
        <AppShell toolName="Reference" page="Reference">
            {(size) => (
                <LauncherBody>
                    <GroupHeader
                        glyph={<GroupGlyph icon={Bookmark02Icon} hue={ART_HUES.pink} size={36} />}
                        title="Reference"
                        detail={t('{{a}} links worth keeping, each with its catch', {
                            a: ENTRY_TOTAL,
                        })}
                    >
                        <FilterBox>
                            <Input
                                icon={Search01Icon}
                                type="search"
                                placeholder={t('Search the reference')}
                                aria-label={t('Search the reference')}
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                            />
                        </FilterBox>
                    </GroupHeader>
                    {typed && !found.length ? (
                        <NoMatch
                            icon={Search01Icon}
                            title={t('Nothing in the reference matches “{{a}}”', { a: typed })}
                            detail="Try a name such as Vercel, or a word such as domain."
                        >
                            <Button onClick={() => setQuery('')}>{t('Clear the search')}</Button>
                        </NoMatch>
                    ) : (
                        <ToolList scroll>
                            {typed ? (
                                found.map(({ topic, entries }) => (
                                    <ToolSection
                                        key={topic.id}
                                        title={`${t(topic.label)} · ${entries.length}`}
                                        columns="full"
                                    >
                                        <ReferenceTable
                                            label={topic.label}
                                            columns={topic.columns}
                                            entries={entries}
                                            commands={topic.commands}
                                            stacked={size === 'phone'}
                                        />
                                    </ToolSection>
                                ))
                            ) : (
                                <ToolSection columns="three">
                                    {TOPICS.map((topic) => (
                                        <ToolCard
                                            key={topic.id}
                                            art={<ToolArt recipe={TOPIC_LOOKS[topic.label].art} />}
                                            title={topic.label}
                                            detail={topic.detail}
                                            onClick={() =>
                                                void navigate({
                                                    to: '/reference/$topicId',
                                                    params: { topicId: topic.id },
                                                })
                                            }
                                        />
                                    ))}
                                </ToolSection>
                            )}
                            {typed ? null : (
                                <ReferenceNote>
                                    Limits and prices change. Each entry shows the day it was
                                    checked and links to the page it came from.
                                </ReferenceNote>
                            )}
                        </ToolList>
                    )}
                </LauncherBody>
            )}
        </AppShell>
    );
}
