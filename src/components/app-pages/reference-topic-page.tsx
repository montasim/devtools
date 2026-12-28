import { Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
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
} from '@/components/ui/launcher';
import { ReferenceNote, ReferenceTable } from '@/components/ui/reference';
import { ArrowLeft02Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';
import { entriesFor, findTopic, TOPIC_LOOKS, TOPICS } from '@/lib/reference';

export default function ReferenceTopicPage({
    state,
    topicId,
}: {
    state: string;
    topicId?: string;
}) {
    const navigate = useNavigate();
    const [query, setQuery] = useState(state === 'nomatch' ? 'zzz' : '');
    const topic = findTopic(topicId ?? '') ?? TOPICS[0];
    const look = TOPIC_LOOKS[topic.label];
    const entries = entriesFor(topic, query);
    return (
        <AppShell toolName={topic.label} page="Reference">
            {(size) => (
                <LauncherBody scrollable>
                    <GroupHeader
                        glyph={<GroupGlyph icon={look.icon} hue={look.art.hue} size={36} />}
                        back={
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t('Back to Reference')}
                                onClick={() => void navigate({ to: '/reference' })}
                            >
                                <HugeiconsIcon icon={ArrowLeft02Icon} />
                            </Button>
                        }
                        title={topic.label}
                        detail={topic.detail}
                    >
                        <FilterBox>
                            <Input
                                icon={Search01Icon}
                                type="search"
                                placeholder={t('Search this list')}
                                aria-label={t('Search this list')}
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                            />
                        </FilterBox>
                    </GroupHeader>
                    {entries.length ? (
                        <>
                            <ReferenceTable
                                label={topic.label}
                                columns={topic.columns}
                                entries={entries}
                                commands={topic.commands}
                                stacked={size === 'phone'}
                            />
                            <ReferenceNote inset>
                                {topic.commands
                                    ? 'A skill tells your agent what to do. Read it before you install it.'
                                    : 'Limits and prices change. Open the link to check before you rely on one.'}
                            </ReferenceNote>
                        </>
                    ) : (
                        <NoMatch
                            icon={Search01Icon}
                            title={t('Nothing in this list matches “{{a}}”', { a: query.trim() })}
                            detail="Try a shorter word, or clear the search to see the whole list."
                        >
                            <Button onClick={() => setQuery('')}>{t('Clear the search')}</Button>
                        </NoMatch>
                    )}
                </LauncherBody>
            )}
        </AppShell>
    );
}
