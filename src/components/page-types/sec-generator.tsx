import { SquareLock02Icon } from '@hugeicons/core-free-icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SecGenResult } from '@/components/page-types/sec-gen-result';
import { SEC_GEN_TOOLS } from '@/components/page-types/sec-gen-tools';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { SettingControl } from '@/components/ui/tool-settings';
import { BarSpacer, InspectorSection } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';
import type { SettingField } from '@/lib/tool-settings';

const STATES: ToolStates = {
    work: {
        title: 'Generating',
        steps: [
            { label: 'Generate 1,000 passwords', seconds: 1, total: 1000, unit: 'passwords' },
            { label: 'Check their strength', seconds: 0.6 },
        ],
    },
    error: {
        title: 'No characters to use',
        detail: 'Turn on at least one of uppercase, lowercase, numbers or symbols.',
        action: 'Turn on lowercase',
    },
    warning: {
        title: 'Short password',
        detail: '8 characters is weak for accounts that matter. 14 or more is better.',
    },
};

const OWN_STATES: ToolStates = {
    work: { title: 'Generating', steps: [{ label: 'Generate on this device', seconds: 1 }] },
    error: {
        title: 'Check the settings',
        detail: 'One of the settings can’t be used. The result keeps the last valid one.',
    },
    warning: {
        title: 'Weak result',
        detail: 'These settings give fewer than 64 bits of randomness.',
    },
};

const PASSWORD_FIELDS: SettingField[] = [
    { key: 'length', l: 'Length', k: 'number', i: 16, min: 4, max: 128 },
    { key: 'uppercase', l: 'Uppercase', k: 'switch', i: true },
    { key: 'lowercase', l: 'Lowercase', k: 'switch', i: true },
    { key: 'numbers', l: 'Numbers', k: 'switch', i: true },
    { key: 'symbols', l: 'Symbols', k: 'switch', i: true },
    { key: 'noLookAlikes', l: 'Avoid look-alikes (I, l, 1, O, 0, o)', k: 'switch', i: false },
];

const HISTORY: HistorySeed[] = [
    { label: 'Length 20', kind: 'setting', minutesAgo: 11 },
    { label: 'Add symbols', kind: 'setting', minutesAgo: 10 },
    { label: 'New password', kind: 'run', minutesAgo: 9 },
    { label: 'Copy', kind: 'export', minutesAgo: 1 },
];

const GUIDES: Record<string, { steps: string[]; tip: string }> = {
    'password-generator': {
        steps: [
            'Set the length and the kinds of characters in Options',
            'Press New for another password',
            'Copy it into your password manager',
        ],
        tip: 'Passwords are made on this device and are never saved, shared or kept in history.',
    },
    'passphrase-generator': {
        steps: [
            'Set how many words, the separator and the case',
            'Set Count for how many passphrases to make',
            'Press New for a fresh set, then copy the one you like',
        ],
        tip: 'More words add more strength than a number or capitals do.',
    },
    'random-hex-generator': {
        steps: [
            'Set Length to the number of random bytes',
            'Press New for another value',
            'Copy it or download it as a text file',
        ],
        tip: 'Each byte is two hex digits: 16 bytes give 32 digits and 128 bits.',
    },
    'pin-generator': {
        steps: [
            'Set Length to the number of digits',
            'Press New for another PIN',
            'Copy it or download it as a text file',
        ],
        tip: 'Short PINs are only safe where wrong guesses are limited.',
    },
};

export function SecGeneratorPage({ title = 'Password generator', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const id = identity?.id ?? 'password-generator';
    const example = id === 'password-generator';
    const tool = SEC_GEN_TOOLS[id] ?? SEC_GEN_TOOLS['password-generator'];
    return (
        <ToolWorkspace
            history={example ? HISTORY : [{ label: 'Generate', kind: 'run', minutesAgo: 2 }]}
            state={state}
            states={example ? STATES : OWN_STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [{ label: 'Text file' }],
            }}
            guide={GUIDES[id]}
            fields={example ? PASSWORD_FIELDS : undefined}
            sheetTitle="Options"
            main={(size) => (tool ? <SecGenResult tool={tool} size={size} /> : null)}
            status={
                <>
                    <StatusNote>
                        {tool?.kind === 'otp'
                            ? 'Computed on this device from the secret'
                            : 'Generated on this device'}
                    </StatusNote>
                    <BarSpacer />
                    {tool?.shareable ? (
                        <StatusNote>Save keeps the settings</StatusNote>
                    ) : (
                        <StatusNote icon={SquareLock02Icon}>Never saved or shared</StatusNote>
                    )}
                </>
            }
            inspectorLabel="Options"
            inspector={
                example ? (
                    <InspectorSection title="Options">
                        {PASSWORD_FIELDS.map((field) => (
                            <SettingControl key={field.key} place="panel" field={field} />
                        ))}
                    </InspectorSection>
                ) : undefined
            }
        />
    );
}
