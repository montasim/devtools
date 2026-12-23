import { CopyButton, LineList, MatchItem, MatchList } from '@/components/ui/code';
import { ControlRow } from '@/components/ui/figures';
import { Text } from '@/components/ui/typography';
import { InspectorSection } from '@/components/ui/workspace';
import type { RegexView } from '@/lib/regex-view';

const SHOWN = 200;

const REFERENCE = [
    '\\d digit · \\w word character · \\s space',
    '. any character · ^ start · $ end',
    '* 0 or more · + 1 or more · ? optional',
    '{n,m} between n and m · | or',
    '(…) group · (?<name>…) named group',
    '(?:…) group without a number',
    '(?=…) followed by · (?!…) not followed by',
    '[abc] one of these · [^abc] none of these',
    'g all · i ignore case · m each line',
    's . matches line breaks · u Unicode · y from the start only',
];

export function RegexItems({
    title,
    view,
    waiting,
    reference = false,
    onJump,
}: {
    title: string;
    view?: RegexView;
    waiting: string;
    reference?: boolean;
    onJump: (line: number) => void;
}) {
    const items = view?.items ?? [];
    const left = (view?.count ?? 0) - Math.min(items.length, SHOWN);
    return (
        <>
            {reference ? (
                <InspectorSection title="Pattern reference">
                    <LineList lines={REFERENCE} />
                </InspectorSection>
            ) : null}
            <InspectorSection
                title={view ? `${title} · ${view.count.toLocaleString('en')}` : title}
            >
                {items.length ? (
                    <>
                        <ControlRow>
                            <CopyButton label="Copy all" text={view?.list} />
                        </ControlRow>
                        <MatchList>
                            {items.slice(0, SHOWN).map(({ value, detail, line }, at) => (
                                <MatchItem
                                    key={at}
                                    value={value.length > 300 ? `${value.slice(0, 300)}…` : value}
                                    detail={detail}
                                    onClick={line ? () => onJump(line) : undefined}
                                />
                            ))}
                        </MatchList>
                        {left > 0 ? (
                            <Text tone="muted" size="inherit">
                                …and {left.toLocaleString('en')} more. Download has{' '}
                                {items.length < (view?.count ?? 0)
                                    ? `the first ${items.length.toLocaleString('en')}`
                                    : 'them all'}
                                .
                            </Text>
                        ) : null}
                    </>
                ) : (
                    <Text tone="muted" size="inherit">
                        {view ? 'Nothing matches' : waiting}
                    </Text>
                )}
            </InspectorSection>
        </>
    );
}
