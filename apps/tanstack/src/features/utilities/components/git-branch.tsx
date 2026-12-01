import { GitBranchIcon, Ticket01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useState } from 'react';

import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import { usePreference } from '../preferences';
import { rowsReport, TextBox, ValueRows, type ValueRow } from './kit';

const TYPES = [
    { value: 'none', label: 'No type' },
    { value: 'feature', label: 'Feature' },
    { value: 'fix', label: 'Bug fix' },
    { value: 'hotfix', label: 'Hotfix' },
    { value: 'refactor', label: 'Refactor' },
    { value: 'docs', label: 'Docs' },
    { value: 'test', label: 'Test' },
    { value: 'chore', label: 'Chore' },
    { value: 'perf', label: 'Performance' },
    { value: 'style', label: 'Style' },
    { value: 'ci', label: 'CI/CD' },
] as const;
type BranchType = (typeof TYPES)[number]['value'];
const MAX_SLUG = 50;

/** A title as a branch segment: lowercase words joined by dashes, at most 50 characters. */
export function slugify(text: string): string {
    return text
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9\s-]/g, ' ')
        .trim()
        .replace(/[\s-]+/g, '-')
        .slice(0, MAX_SLUG)
        .replace(/-+$/, '');
}

/** A ticket ID as it goes in a branch: kept as written (JIRA-123), spaces and slashes made safe. */
const ticketPart = (id: string) =>
    id
        .trim()
        .replace(/[^A-Za-z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '');

/** Git branch name: a ticket title (and type, ticket ID) in the bar, the name and its commands below. */
export default function GitBranch({ operation }: { operation: Operation }) {
    const [type, setType] = usePreference<BranchType>('git-branch.type', 'feature');
    const [ticket, setTicket] = useState('');
    const [title, setTitle] = useState('');
    const slug = slugify(title);
    const name = [type === 'none' ? '' : type, ticketPart(ticket), slug].filter(Boolean).join('/');
    const unusable = title.trim() !== '' && !slug;

    const rows = useMemo<ValueRow[]>(
        () =>
            slug
                ? [
                      { label: 'Branch name', value: name, current: true },
                      { label: 'Create and switch', value: `git switch -c ${name}` },
                      { label: 'Older Git', value: `git checkout -b ${name}` },
                      { label: 'Publish', value: `git push -u origin ${name}` },
                  ]
                : [],
        [name, slug],
    );
    const { publish } = operation;
    useEffect(() => {
        publish(rows.length ? { ...rowsReport(rows), text: name } : undefined);
    }, [name, publish, rows]);

    const sample = () => {
        setType('fix');
        setTicket('PROJ-142');
        setTitle('Login button does nothing on Safari 17');
    };
    return (
        <Card label="Git branch name">
            <Bar
                className="gap-x-3"
                actions={
                    rows.length > 0 && (
                        <ResultActions
                            operation={operation}
                            copyLabel="branch name"
                            filename="branch.txt"
                        />
                    )
                }
            >
                <BarSelect label="Type" value={type} onChange={setType} options={TYPES} />
                <TextBox
                    label="Ticket ID"
                    icon={Ticket01Icon}
                    value={ticket}
                    onChange={setTicket}
                    placeholder="PROJ-142 (optional)"
                    mono
                    className="sm:max-w-44"
                />
                <TextBox
                    label="Ticket title"
                    icon={GitBranchIcon}
                    value={title}
                    onChange={setTitle}
                    placeholder="What the branch is for, e.g. “Add dark mode to settings”"
                    className="sm:max-w-xl"
                />
            </Bar>
            <Motion
                motionKey={slug ? 'name' : unusable ? 'error' : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {unusable ? (
                    <div className="p-4">
                        <ToolError message="Use some letters or numbers in the title — a branch name can’t be made from symbols alone." />
                    </div>
                ) : slug ? (
                    <ValueRows rows={rows} />
                ) : (
                    <Empty
                        task="git-branch-name"
                        title="Your branch name will appear here"
                        onSample={sample}
                    >
                        Type the ticket title in the bar above. Pick a type and add the ticket ID if
                        your team uses them.
                    </Empty>
                )}
            </Motion>
        </Card>
    );
}
