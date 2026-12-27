import { useMemo, useState, type ComponentType } from 'react';

import { ChartView } from '@/components/page-types/chart-view';
import { DataResult } from '@/components/page-types/data-result';
import { DataResultDetails } from '@/components/page-types/data-result-details';
import { LinkedTablesView } from '@/components/page-types/linked-tables-view';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { QueryPlanView } from '@/components/page-types/query-plan-view';
import { TextXformMain } from '@/components/page-types/text-xform-main';
import { UnicodeDetails } from '@/components/page-types/unicode-details';
import { UnicodeMain } from '@/components/page-types/unicode-main';
import { useTypedSecrets } from '@/hooks/use-typed-secrets';
import { handedSecrets } from '@/lib/share-secrets';
import { useDataView } from '@/hooks/use-data-view';
import { useDelayed } from '@/hooks/use-delayed';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { EditorTab, EditorTabs } from '@/components/ui/ide';
import { TableEditor } from '@/components/ui/table-editor';
import { BarSpacer } from '@/components/ui/workspace';
import { useKeptSteps } from '@/hooks/use-kept-steps';
import { useToolRun, runMessage } from '@/hooks/use-tool-run';
import { downloadResult } from '@/lib/result-downloads';
import { saveView } from '@/lib/data-saves';
import { dataDownloads, hasDataDetails } from '@/lib/data-views';
import { DEV_LIVE_PAGES } from '@/lib/dev-guides';
import { FILE_LIMITS } from '@/lib/file-limits';
import { isPrivateKey } from '@/lib/private-key';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import type { LinkedData } from '@/tools/dev/linked-data';
import type { PlanReport } from '@/tools/dev/query-plan';
import { toolDefinition } from '@/tools/index';
import {
    asnLines,
    certLines,
    checksumLines,
    type AsnTree,
    type CertReport,
    type ChecksumResult,
} from '@/tools/security/decoders';
import { unicodeLines, type UnicodeReport } from '@/tools/text/unicode';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};
const EXACT = new Set(['chart-generator', 'query-plan-viewer', 'linked-test-data']);
const WRAPPED = new Set(['sql-checker', 'webhook-signature-checker']);

export type LiveTextSetup = {
    toolId: string;
    resultTitle: string;
    waiting: string;
    hint: string;
    work: string;
    files?: boolean;
    show?: (result: unknown) => string;
    characters?: boolean;
    grid?: boolean;
    drawn?: { View: ComponentType<{ result: unknown }>; unless: string };
    guide: { steps: string[]; tip?: string };
};

export const LIVE_TEXT_PAGES: Record<string, LiveTextSetup> = {
    ...DEV_LIVE_PAGES,
    'chart-generator': {
        ...DEV_LIVE_PAGES['chart-generator'],
        grid: true,
        show: (result) => JSON.stringify(result, null, 2),
        drawn: { View: ChartView, unless: 'Code' },
    },
    'query-plan-viewer': {
        ...DEV_LIVE_PAGES['query-plan-viewer'],
        show: (result) => (result as PlanReport).report,
        drawn: { View: QueryPlanView, unless: 'Report' },
    },
    'linked-test-data': {
        ...DEV_LIVE_PAGES['linked-test-data'],
        show: (result) => (result as LinkedData).output,
        drawn: { View: LinkedTablesView, unless: 'Output' },
    },
    checksum: {
        toolId: 'checksum',
        resultTitle: 'Checksum',
        waiting: 'The checksum will appear here',
        hint: 'Paste or type the text, or hex bytes with Encoding set to hex, or open any file',
        work: 'Working out the checksum',
        files: true,
        show: (result) => checksumLines(result as ChecksumResult),
        guide: {
            steps: [
                'Paste or type the text in Input; it is read as UTF-8 bytes',
                'Or open or drop any file up to 10 GB: its bytes are read on this device in parts, with progress, and Encoding does not apply',
                'Set Encoding to hex to give the bytes themselves: spaces, colons and 0x are ignored',
                'Pick the Preset: CRC-32/ISO-HDLC is the one zip, PNG and Ethernet use',
                'Read the checksum in hex and decimal',
            ],
            tip: 'a CRC finds accidental changes, not deliberate ones: use a hash such as SHA-256 when someone might tamper with the data.',
        },
    },
    'asn-1-inspector': {
        toolId: 'asn-1-inspector',
        resultTitle: 'Structure',
        waiting: 'The ASN.1 structure will appear here',
        hint: 'Paste DER as hex, Base64 or a PEM block',
        work: 'Reading the structure',
        show: (result) => asnLines(result as AsnTree),
        guide: {
            steps: [
                'Paste the bytes in Input: hex, Base64, or one PEM block such as a certificate or key',
                'Format auto tells them apart; pick hex, Base64 or PEM to be sure',
                'Each line shows the byte offset, the type and the value; object identifiers are named',
                'DER wrapped inside OCTET STRING and BIT STRING values is opened and indented',
            ],
            tip: 'only DER is read: BER with indefinite lengths shows an error saying so. Private keys pasted here stay on this device.',
        },
    },
    'certificate-decoder': {
        toolId: 'certificate-decoder',
        resultTitle: 'Certificate',
        waiting: 'What the certificate says will appear here',
        hint: 'Paste a PEM certificate, a chain or a signing request',
        work: 'Reading the certificate',
        show: (result) => certLines(result as CertReport),
        guide: {
            steps: [
                'Paste the certificate in Input: the whole -----BEGIN CERTIFICATE----- block, a chain of several, or a CERTIFICATE REQUEST',
                'Read who it is for, who issued it, when it is valid and how many days are left',
                'Names lists every DNS name, IP address and email it covers',
                'The fingerprints match what browsers and openssl x509 -fingerprint show',
            ],
            tip: 'nothing is fetched or checked online: the signature, revocation and the chain of trust are not verified.',
        },
    },
    'find-and-replace': {
        toolId: 'find-and-replace',
        resultTitle: 'Result',
        waiting: 'The changed text will appear here',
        hint: 'Paste or type text, then type a pattern',
        work: 'Replacing',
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
        guide: {
            steps: [
                'Paste or type the text in Input',
                'Type a password in Password',
                'Pick a Cipher: GCM is the safest; OpenSSL makes text that openssl enc -aes-256-cbc -pbkdf2 -a can read',
                'Copy the encrypted text and send the password another way',
            ],
            tip: 'the password is never saved, and shared or emailed only if you turn on Include secrets. Each run gives different text: a new salt and IV.',
        },
    },
    'decrypt-text': {
        toolId: 'decrypt-text',
        resultTitle: 'Decrypted',
        waiting: 'The decrypted text will appear here',
        hint: 'Paste the encrypted text, then type the password',
        work: 'Decrypting',
        guide: {
            steps: [
                'Paste the encrypted text in Input',
                'Type the password in Password',
                'Read or copy the decrypted text; the status bar shows which cipher was used',
            ],
            tip: 'the password is never saved, and shared or emailed only if you turn on Include secrets. A wrong password shows an error, never garbled text.',
        },
    },
    'unicode-inspector': {
        toolId: 'unicode-inspector',
        resultTitle: 'Characters',
        waiting: 'Each character will appear here',
        hint: 'Paste or type the characters to inspect',
        work: 'Reading the characters',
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
    const definition = toolDefinition(setup.toolId);
    const saved = useToolValuesStore((store) => store.tools[setup.toolId] ?? NO_VALUES);
    const store = useToolValuesStore((state) => state.set);
    const [secrets, setSecrets] = useTypedSecrets(setup.toolId);
    const [held, setHeld] = useState<string | undefined>(() => handedSecrets(setup.toolId).text);
    const note = useKeptSteps<string | undefined>(setup.toolId, '$text', setup.toolId, setHeld);
    const hold = (next: string | undefined) => {
        if (next !== held) note(held, next);
        setHeld(next);
    };
    const [opened, setFile] = useState<File>();
    const file = saved.text || held ? undefined : opened;
    const values = useMemo(() => ({ ...saved, ...secrets }), [saved, secrets]);
    const typed = held ?? (typeof saved.text === 'string' ? saved.text : '');
    const tool = useMemo(
        () =>
            definition && held !== undefined
                ? { ...definition, effects: 'secret' as const }
                : definition,
        [definition, held],
    );
    const remember = (id: string, key: string, text: string) => {
        const secret = isPrivateKey(text);
        if (text) setFile(undefined);
        hold(secret ? text : undefined);
        store(id, key, secret ? '' : text);
    };
    const run = useToolRun(tool, file ?? typed, values);
    const [pasted, setPasted] = useState(false);
    const [picked, setPicked] = useState(0);
    const [asText, setAsText] = useState(false);
    const shown = run.status === 'ready' ? run.result : run.previous;
    const firstLoad = useDelayed(
        Boolean(typed) && run.status === 'work' && run.previous === undefined,
    );
    const result = shown === undefined ? '' : setup.show ? setup.show(shown) : String(shown);
    const data = useDataView(setup.toolId, values, result);
    const summary = run.summary.join(' · ') || setup.hint;
    const drawn = setup.drawn && shown !== undefined && values.view !== setup.drawn.unless;
    const View = setup.drawn?.View;
    const states: ToolStates = {
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 0.5 }] },
        error: runMessage(run),
        warning: { title: 'Long text', detail: 'Results update after you stop typing.' },
    };
    return (
        <ToolWorkspace
            exactFormats={EXACT.has(setup.toolId)}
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
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: dataDownloads(setup.toolId, values, tool?.downloads ?? ['Text'], result).map(
                    (label) => ({
                        label,
                        onSelect: () => {
                            const name = title ?? setup.toolId;
                            if (!result || run.status !== 'ready') return;
                            const saving = saveView(setup.toolId, data.kind, label, name, result, {
                                ...values,
                                text: typed,
                            });
                            if (!saving)
                                downloadResult(
                                    name,
                                    label,
                                    setup.toolId === 'linked-test-data' ? result : run.result,
                                    result,
                                );
                            return saving;
                        },
                    }),
                ),
            }}
            keepInspector={data.kind === 'table' || data.kind === 'tree'}
            inspectorLabel={
                setup.characters || hasDataDetails(setup.toolId) ? 'Details' : undefined
            }
            inspector={
                setup.characters ? (
                    <UnicodeDetails
                        entry={
                            typed && run.status === 'ready'
                                ? (run.result as UnicodeReport).characters[picked]
                                : undefined
                        }
                    />
                ) : data.kind === 'table' || data.kind === 'tree' ? (
                    <DataResultDetails view={data} />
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
                            wraps: WRAPPED.has(setup.toolId),
                        }}
                        view={
                            drawn && View
                                ? { shown: <View result={shown} />, copy: result }
                                : data.kind && {
                                      shown: (
                                          <DataResult
                                              view={data}
                                              result={result}
                                              wrap={values['wrap-lines'] === true}
                                              before={values.view === 'Before' ? typed : undefined}
                                          />
                                      ),
                                      copy: result,
                                  }
                        }
                        skeleton={firstLoad ? 1 : undefined}
                        problem={run.status === 'error' ? run.error : undefined}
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
                            ...(setup.grid
                                ? {
                                      tabs: (
                                          <EditorTabs label="Input as">
                                              <EditorTab
                                                  active={!asText}
                                                  onClick={() => setAsText(false)}
                                              >
                                                  {t('Table')}
                                              </EditorTab>
                                              <EditorTab
                                                  active={asText}
                                                  onClick={() => setAsText(true)}
                                              >
                                                  {t('Text')}
                                              </EditorTab>
                                          </EditorTabs>
                                      ),
                                      grid: asText ? undefined : (
                                          <TableEditor
                                              value={typed}
                                              onChange={(text) =>
                                                  remember(setup.toolId, 'text', text)
                                              }
                                          />
                                      ),
                                  }
                                : {}),
                            ...(setup.files
                                ? {
                                      limit: FILE_LIMITS.checksum,
                                      onFile: (chosen: File) => {
                                          hold(undefined);
                                          store(setup.toolId, 'text', '');
                                          setFile(chosen);
                                      },
                                      file: file && {
                                          name: file.name,
                                          size: file.size,
                                          onClose: () => setFile(undefined),
                                      },
                                  }
                                : {}),
                        }}
                    />
                )
            }
            status={
                <>
                    <StatusNote>{summary}</StatusNote>
                    <BarSpacer />
                    <StatusNote>{t('Updates as you type')}</StatusNote>
                </>
            }
        />
    );
}
