import { useEffect, useState } from 'react';

import { useHandedInput } from '@/features/library/paste-input';

import { analysePassword as analyse } from '../checks';
import type { Operation, Report } from './security-workspace';
import { Bar, Card, Empty, Motion, SecretBox } from './security-ui';
import { StrengthResult } from './strength-result';

/**
 * What Save / Share keep: the verdict, the numbers and every check — never the password itself,
 * so a saved report or a shared link can't leak it.
 */
function strengthReport(password: string): Report {
    const { strength, unique, checks, passed, entropy } = analyse(password);
    const summary = `${strength.label} · ${strength.score + 1} of 5 · ${passed} of ${checks.length} checks passed`;
    return {
        summary,
        cards: [
            { label: 'Strength', text: summary },
            { label: 'Length', text: `${password.length} characters` },
            { label: 'Unique characters', text: String(unique) },
            { label: 'Estimated entropy', text: `${entropy} bits` },
            ...checks.map(([label, ok]) => ({
                label,
                text: ok ? 'Pass' : 'Fail',
                group: 'Checks',
            })),
        ],
        text: [
            'Password strength report (the password itself is not included)',
            '',
            `Strength: ${summary}`,
            `Length: ${password.length} characters · Unique: ${unique} · Entropy: ${entropy} bits`,
            '',
            ...checks.map(([label, ok]) => `${ok ? '✓' : '✗'} ${label}`),
        ].join('\n'),
    };
}

/** Strength checker: type in the bar, the score and every check update below. Nothing is sent anywhere. */
export default function PasswordStrength({ operation }: { operation: Operation }) {
    const [password, setPassword] = useState('');
    // Open in tool (AI Workspace) hands the password over in memory
    useHandedInput(operation.initialInput, password, setPassword);
    const { publish } = operation;
    // Save / Share follow the report as you type (nothing to keep while the box is empty)
    useEffect(() => {
        publish(password ? strengthReport(password) : undefined);
    }, [password, publish]);
    return (
        <Card label="Password strength checker">
            <Bar>
                <SecretBox
                    label="Password to check"
                    placeholder="Type a password to check"
                    value={password}
                    onChange={setPassword}
                />
            </Bar>
            <Motion
                motionKey={password ? 'checked' : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {!password ? (
                    <Empty task="password-strength" title="The strength check will appear here">
                        Type a password in the bar above. It is checked in your browser and never
                        sent anywhere.
                    </Empty>
                ) : (
                    <StrengthResult analysis={analyse(password)} length={password.length} />
                )}
            </Motion>
        </Card>
    );
}
