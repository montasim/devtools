import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';

import type { check } from '../semver';
import { ValueRows, type ValueRow } from './kit';

type Checked = ReturnType<typeof check>;

/** A version taken apart, its next versions, and whether the range takes it. */
export function semverRows(c: Checked): ValueRow[] {
    return [
        ...(c.range !== null
            ? [
                  {
                      label: 'In the range',
                      value: c.satisfies
                          ? `Yes: ${c.version} is in ${c.range}`
                          : `No: ${c.version} is outside ${c.range}`,
                      plain: true,
                      current: true,
                  },
                  { label: 'The range means', value: c.rangeMeans!, detail: 'As npm reads it' },
              ]
            : []),
        { label: 'Version', value: c.version, current: c.range === null },
        { label: 'Major', value: String(c.major) },
        { label: 'Minor', value: String(c.minor) },
        { label: 'Patch', value: String(c.patch) },
        ...(c.prerelease ? [{ label: 'Pre-release', value: c.prerelease }] : []),
        ...(c.build ? [{ label: 'Build', value: c.build, detail: 'Ignored when comparing' }] : []),
        { label: 'Next patch', value: c.next.patch },
        { label: 'Next minor', value: c.next.minor },
        { label: 'Next major', value: c.next.major },
        { label: 'Next pre-release', value: c.next.prerelease },
    ];
}

/** The AI Workspace chat's view of a checked version (or a bumped one), the same rows as its page. */
export default function SemverChatView({ data }: ChatViewProps<Checked | { version: string }>) {
    return (
        <ChatFrame>
            <ValueRows
                rows={
                    'major' in data
                        ? semverRows(data)
                        : [{ label: 'Next version', value: data.version, current: true }]
                }
            />
        </ChatFrame>
    );
}
