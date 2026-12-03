import { GitBranchIcon, Ticket01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useState } from 'react';

import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import {
    BRANCH_TYPES as TYPES,
    branchCommands,
    branchName,
    slugify,
    type BranchType,
} from '../branch';
import { usePreference } from '../preferences';
import { rowsReport, TextBox, ValueRows, type ValueRow } from './kit';

/** Git branch name: a ticket title (and type, ticket ID) in the bar, the name and its commands below. */
export default function GitBranch({ operation }: { operation: Operation }) {
    const [type, setType] = usePreference<BranchType>('git-branch.type', 'feature');
    const [ticket, setTicket] = useState('');
    const [title, setTitle] = useState('');
    const slug = slugify(title);
    const name = branchName(type, ticket, title);
    const commands = branchCommands(name);
    const unusable = title.trim() !== '' && !slug;

    const rows = useMemo<ValueRow[]>(
        () =>
            slug
                ? [
                      { label: 'Branch name', value: name, current: true },
                      { label: 'Create and switch', value: commands.switch },
                      { label: 'Older Git', value: commands.checkout },
                      { label: 'Publish', value: commands.push },
                  ]
                : [],
        [commands, name, slug],
    );
    const { publish } = operation;
    useEffect(() => {
        publish(rows.length ? { ...rowsReport(rows), text: name } : undefined);
    }, [name, publish, rows]);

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
                    <Empty task="git-branch-name" title="Your branch name will appear here">
                        Type the ticket title in the bar above. Pick a type and add the ticket ID if
                        your team uses them.
                    </Empty>
                )}
            </Motion>
        </Card>
    );
}
