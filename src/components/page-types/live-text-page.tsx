import { useMemo, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TextXformMain } from '@/components/page-types/text-xform-main';
import { UnicodeDetails } from '@/components/page-types/unicode-details';
import { UnicodeMain } from '@/components/page-types/unicode-main';
import { useDelayed } from '@/hooks/use-delayed';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolRun, runMessage } from '@/hooks/use-tool-run';
import { downloadText } from '@/lib/download';
import { fileNameFor } from '@/lib/shown-result';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';
import { unicodeLines, type UnicodeReport } from '@/tools/text/unicode';

const NO_VALUES: Record<string, ToolValue> = {};

export type LiveTextSetup = {
    toolId: string;
    resultTitle: string;
    waiting: string;
    hint: string;
    work: string;
    history: string;
    show?: (result: unknown) => string;
    characters?: boolean;
    guide: { steps: string[]; tip?: string };
};

export const LIVE_TEXT_PAGES: Record<string, LiveTextSetup> = {
    'find-and-replace': {
        toolId: 'find-and-replace',
        resultTitle: 'Result',
        waiting: 'The changed text will appear here',
        hint: 'Paste or type text, then type a pattern',
        work: 'Replacing',
        history: 'Edit the pattern',
        guide: {
            steps: [
                'Paste or type the text in Input',
                'Type a regular expression in Pattern, or turn on Literal to match the text as typed',
                'Type the replacement in Replace ($1 inserts the first group), or turn on Delete matches',
                'Change Flags if needed: g replaces every match, i ignores case, m makes ^ and $ match each line',
            ],
            tip: 'the result updates as you type; Copy or Download it from the task bar.',
        },
    },
    'encrypt-text': {
        toolId: 'encrypt-text',
        resultTitle: 'Encrypted',
        waiting: 'The encrypted text will appear here',
        hint: 'Paste or type text, then type a password',
        work: 'Encrypting',
        history: 'Encrypt',
        guide: {
            steps: [
                'Paste or type the text in Input',
                'Type a password in Password',
                'Pick a Cipher: GCM is the safest; OpenSSL makes text that openssl enc -aes-256-cbc -pbkdf2 -a can read',
                'Copy the encrypted text and send the password another way',
            ],
            tip: 'the password is never saved, shared or emailed. Each run gives different text: a new salt and IV.',
        },
    },
    'decrypt-text': {
        toolId: 'decrypt-text',
        resultTitle: 'Decrypted',
        waiting: 'The decrypted text will appear here',
        hint: 'Paste the encrypted text, then type the password',
        work: 'Decrypting',
        history: 'Decrypt',
        guide: {
            steps: [
                'Paste the encrypted text in Input',
                'Type the password in Password',
                'Read or copy the decrypted text; the status bar shows which cipher was used',
            ],
            tip: 'the password is never saved, shared or emailed. A wrong password shows an error, never garbled text.',
        },
    },
    'unicode-inspector': {
        toolId: 'unicode-inspector',
        resultTitle: 'Characters',
        waiting: 'Each character will appear here',
        hint: 'Paste or type the characters to inspect',
        work: 'Reading the characters',
        history: 'Inspect',
        show: (result) => unicodeLines(result as UnicodeReport),
        characters: true,
        guide: {
            steps: [
                'Paste or type the characters in Input',
                'Each character appears as a tile with its name, code point and category',
                'Click a tile: Details shows its block and every escape (HTML, CSS, JavaScript, UTF-8 bytes); click a value to copy it',
                'Invisible characters such as spaces and zero-width spaces show their U+ code',
            ],
            tip: 'arrow keys move between tiles. Download gives the list as text or JSON.',
        },
    },
};

export function LiveTextPage({
    setup,
    title,
    tasks,
    state,
}: PageTypeProps & { setup: LiveTextSetup }) {
    const tool = toolDefinition(setup.toolId);
    const saved = useToolValuesStore((store) => store.tools[setup.toolId] ?? NO_VALUES);
    const remember = useToolValuesStore((store) => store.set);
    const [secrets, setSecrets] = useState<Record<string, ToolValue>>({});
    const values = useMemo(() => ({ ...saved, ...secrets }), [saved, secrets]);
    const typed = typeof saved.text === 'string' ? saved.text : '';
    const run = useToolRun(tool, typed, values);
    const [pasted, setPasted] = useState(false);
    const [picked, setPicked] = useState(0);
    const shown = run.status === 'ready' ? run.result : run.previous;
    const firstLoad = useDelayed(
        Boolean(typed) && run.status === 'work' && run.previous === undefined,
    );
    const result = shown === undefined ? '' : setup.show ? setup.show(shown) : String(shown);
    const summary = run.summary.join(' · ') || setup.hint;
    const states: ToolStates = {
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 0.5 }] },
        error: runMessage(run),
        warning: { title: 'Long text', detail: 'Results update after you stop typing.' },
    };
    return (
        <ToolWorkspace
            history={[
                { label: 'Paste the text', kind: 'open', minutesAgo: 6 },
                { label: setup.history, kind: 'edit', minutesAgo: 3 },
            ]}
            run={run}
            guide={setup.guide}
            secrets={secrets}
            onSecret={(key, value) => setSecrets((current) => ({ ...current, [key]: value }))}
            state={
                !state || state === 'ready'
                    ? run.status === 'error'
                        ? 'error'
                        : run.status === 'work'
                          ? 'work'
                          : 'ready'
                    : state
            }
            states={states}
            title={title ?? setup.resultTitle}
            tasks={tasks ?? [{ label: title ?? setup.resultTitle }]}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (tool?.downloads ?? ['Text']).map((label) => ({
                    label,
                    onSelect: () =>
                        !result
                            ? undefined
                            : label === 'JSON'
                              ? downloadText(
                                    fileNameFor(title ?? setup.toolId, 'json'),
                                    JSON.stringify(run.result, null, 2),
                                    'application/json',
                                )
                              : downloadText(fileNameFor(title ?? setup.toolId, 'txt'), result),
                })),
            }}
            inspectorLabel={setup.characters ? 'Details' : undefined}
            inspector={
                setup.characters ? (
                    <UnicodeDetails
                        entry={
                            typed && run.status === 'ready'
                                ? (run.result as UnicodeReport).characters[picked]
                                : undefined
                        }
                    />
                ) : undefined
            }
            main={(size) =>
                setup.characters ? (
                    <UnicodeMain
                        report={run.status === 'ready' ? (run.result as UnicodeReport) : undefined}
                        value={typed}
                        onChange={(text) => {
                            setPicked(0);
                            remember(setup.toolId, 'text', text);
                        }}
                        pasted={pasted}
                        onPaste={() => setPasted(true)}
                        picked={picked}
                        onPick={setPicked}
                    />
                ) : (
                    <TextXformMain
                        size={size}
                        tool={{
                            input: typed.split('\n'),
                            result: result.split('\n'),
                            resultTitle: setup.resultTitle,
                            summary,
                            loads: setup.work,
                        }}
                        skeleton={firstLoad ? 1 : undefined}
                        fallback={{
                            input: [],
                            result: [],
                            resultTitle: setup.resultTitle,
                            summary,
                        }}
                        pasted={pasted}
                        onPaste={() => setPasted(true)}
                        editor={{
                            value: typed,
                            onChange: (text) => remember(setup.toolId, 'text', text),
                            waiting: setup.waiting,
                        }}
                    />
                )
            }
            status={
                <>
                    <StatusNote>{summary}</StatusNote>
                    <BarSpacer />
                    <StatusNote>Updates as you type</StatusNote>
                </>
            }
        />
    );
}
