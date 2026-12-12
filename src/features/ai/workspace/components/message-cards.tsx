import { useEffect, useState } from 'react';
import {
    ArrowRight01Icon,
    Cancel01Icon,
    File01Icon,
    Image01Icon,
    LinkSquare02Icon,
    Pdf01Icon,
    TextIcon,
    NoteEditIcon as DecisionReadIcon,
    Search01Icon,
    Clock01Icon,
    CheckmarkCircle02Icon,
    SlidersHorizontalIcon,
    ArrowDown01Icon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { readSetting, useSetting } from '@/features/settings/app-settings';

import { type Decision, decisionSteps } from '../decision';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ACTION_BY_NAME, secretKeysOf } from '@/features/ai/file-commands/actions';
import { labelOf, missingOf, settingsText, type Option } from '@/features/ai/file-commands/plan';
import type { Args } from '@/features/ai/file-commands/settings';
import { settingLabel } from '@/features/ai/tool-commands/params';
import { toolActionByName } from '@/features/ai/tool-commands/tool-actions';
import { sizeLabel } from '@/features/image/image';
import { useImageUrl } from '@/features/image/image-viewer';
import { DownloadButton } from '@/features/json/components/download-button';
import { ResultContent } from '@/features/json/components/result/result-content';
import { DEFAULT_OPTIONS } from '@/features/json/tasks/options';
import type { DownloadFormat } from '@/features/json/download/formats';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import { useDownload } from '@/features/json/download/use-download';
import { PdfPreview } from '@/features/pdf/pdf-preview';
import { downloadFile } from '@/features/security/components/local-file-page';
import { BarSelect, SecretBox } from '@/features/security/components/security-ui';
import { textFormats } from '@/features/security/components/text-formats';
import { cn } from '@/lib/utils';

import { useExampleIndex } from '@/features/ai/semantic-search';

import { hasChatView, TaskChatView } from '../chat-views';
import { TIPS } from '../tips';
import { HIDDEN, type Message, type PlannedStep, type ReplyStats } from '../chats';
import { isTextFile } from '../route';
import { runsInChat } from '../run';

type Plan = Extract<Message, { kind: 'plan' }>;
type Result = Extract<Message, { kind: 'result' }>;

export const CARD_BOX =
    'grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5';

/** A stored option, with its action looked up again (actions aren't stored, only their names). */
export const optionOf = (step: PlannedStep, index: number): Option | undefined => {
    const option = step.options[index];
    const action = option && (ACTION_BY_NAME.get(option.name) ?? toolActionByName(option.name));
    return action && { action, settings: option.settings };
};

const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

export { isTextFile };

export function FileChip({ file }: { file: File }) {
    return (
        <span className="inline-flex h-7 max-w-full min-w-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
            <HugeiconsIcon
                icon={isPdf(file) ? File01Icon : isTextFile(file) ? TextIcon : Image01Icon}
                size={14}
                className="shrink-0"
            />
            <span className="truncate">{file.name}</span>
            <span className="shrink-0 text-slate-500 dark:text-slate-400">
                {sizeLabel(file.size)}
            </span>
        </span>
    );
}

/** What the request seems to ask, with the other close matches, before anything runs. */
/** A web address or a domain: https://example.com/page, example.com. */
const ADDRESS = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?([/?#]\S*)?$/i;

export function PlanCard({
    message,
    busy,
    onChoose,
    onRun,
    onCancel,
    onOpen,
    onSettings,
    onInput,
}: {
    message: Plan;
    busy: boolean;
    onChoose: (step: number, option: number) => void;
    /** A tool task's settings changed in the card. */
    onSettings: (step: number, option: number, settings: Args) => void;
    /** The typed input corrected in the card. */
    onInput: (index: number, value: string) => void;
    onRun: () => void;
    onCancel: () => void;
    onOpen: (option: Option) => void;
}) {
    const open = message.state === 'proposed';
    const chosen = message.steps.map((step) => optionOf(step, step.chosen));
    // Required settings the request didn't give (a JWT key, a PDF password): asked for before Run
    const missing = chosen.flatMap((option) => (option ? missingOf(option) : []));
    // Unlocking needs the PDF's password only when it has one
    const unlock = chosen.some(
        (option) =>
            option?.action.name === 'pdf_unlock' &&
            [undefined, '', HIDDEN].includes(option.settings.currentPassword as string),
    );
    // A web lookup or short link: its input is an address, asked for until it is one
    const address = Boolean(chosen[0]?.action.tool?.server);
    // A text-by-meaning task asked for without its text: the lines, asked for until given
    const asksText = Boolean(chosen[0]?.action.tool?.asksText) && !message.files.length;
    const first = message.inputs?.[0]?.trim() ?? '';
    const ready =
        chosen.every(Boolean) &&
        !missing.length &&
        (!address || ADDRESS.test(first)) &&
        (!asksText || Boolean(first));
    const elsewhere = chosen.findIndex((option) => option && !runsInChat(option.action));
    return (
        <div className={cn(CARD_BOX, !open && 'opacity-80')}>
            {(message.inputTyped || address || asksText) &&
                chosen[0]?.action.tool?.endpoint.input !== 'none' &&
                (message.inputs?.length ? message.inputs : ['']).map((input, index) => (
                    <label key={index} className="grid gap-1">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {address
                                ? 'Address to look up'
                                : asksText && !message.inputTyped
                                  ? 'Text to work on'
                                  : message.guessed
                                    ? 'Input (guessed from your message: check it)'
                                    : 'Input, from your message'}
                        </span>
                        <textarea
                            value={input}
                            readOnly={!open || busy}
                            rows={1}
                            spellCheck={false}
                            onChange={(event) => onInput(index, event.target.value)}
                            className="field-sizing-content max-h-40 min-h-8 w-full resize-none rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-hidden read-only:bg-slate-50 dark:border-white/10 dark:bg-zinc-900 dark:text-slate-200"
                        />
                    </label>
                ))}
            {message.steps.map((step, index) => {
                const pick = chosen[index];
                return (
                    <div key={index} className="grid gap-2">
                        {message.steps.length > 1 && (
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                Step {index + 1} · “{step.text}”
                            </p>
                        )}
                        {pick ? (
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 dark:text-white">
                                    {labelOf(pick)}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                                    {settingsText(pick)}
                                </p>
                                {(pick.action.tool ||
                                    pick.action.secretKeys ||
                                    pick.action.editable) &&
                                    open && (
                                        <ToolSettings
                                            option={pick}
                                            disabled={busy}
                                            onChange={(settings) =>
                                                onSettings(index, step.chosen, settings)
                                            }
                                        />
                                    )}
                            </div>
                        ) : (
                            <p className="text-sm text-slate-700 dark:text-slate-200">
                                {step.fits
                                    ? 'Pick one of these, or describe it differently.'
                                    : step.choose
                                      ? 'Did you mean one of these?'
                                      : 'No action seems to do that. The closest ones:'}
                            </p>
                        )}
                        {open && (
                            <div className="flex flex-wrap items-center gap-2">
                                {pick && (
                                    <span className="text-xs text-slate-600 dark:text-slate-400">
                                        Or:
                                    </span>
                                )}
                                {step.options.map((_, option) => {
                                    const other = optionOf(step, option);
                                    if (!other || option === step.chosen) return null;
                                    return (
                                        <Button
                                            key={other.action.name}
                                            size="sm"
                                            variant="outline"
                                            disabled={busy}
                                            onClick={() => onChoose(index, option)}
                                        >
                                            {labelOf(other)}
                                        </Button>
                                    );
                                })}
                                {pick && (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        disabled={busy}
                                        onClick={() => onChoose(index, -1)}
                                    >
                                        None of these
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
            {open ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5 dark:border-white/10">
                    {elsewhere < 0 ? (
                        <Button
                            size="sm"
                            variant="primary"
                            className="btn-accent"
                            disabled={!ready || busy}
                            onClick={onRun}
                        >
                            {message.steps.length > 1 ? `Run ${message.steps.length} steps` : 'Run'}
                            <HugeiconsIcon icon={ArrowRight01Icon} />
                        </Button>
                    ) : (
                        <Button
                            size="sm"
                            variant="primary"
                            className="btn-accent"
                            disabled={busy}
                            onClick={() => onOpen(chosen[elsewhere]!)}
                        >
                            Open in {labelOf(chosen[elsewhere]!)}
                            <HugeiconsIcon icon={ArrowRight01Icon} />
                        </Button>
                    )}
                    <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
                        Cancel
                    </Button>
                    {elsewhere >= 0 && (
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                            {labelOf(chosen[elsewhere]!)} works in its own tool
                            {message.steps.length > 1 ? '; run the other steps from there.' : '.'}
                        </span>
                    )}
                    {elsewhere < 0 && chosen.some((option) => option?.action.tool?.server) && (
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                            {chosen.some(
                                (option) => option?.action.tool?.endpoint.task === 'url-shorten',
                            )
                                ? 'Sends the address to the DevTools server, which makes a public short link to it.'
                                : 'Sends the address to the DevTools server, which looks it up on the web.'}
                        </span>
                    )}
                    {missing.length > 0 && elsewhere < 0 && (
                        <span className="text-xs text-amber-700 dark:text-amber-300">
                            Fill in {missing.join(', ')} under Change settings to run it.
                        </span>
                    )}
                    {unlock && ready && elsewhere < 0 && (
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                            Enter the PDF’s password under Change settings, or leave it empty if it
                            opens without one.
                        </span>
                    )}
                    {!ready && !missing.length && elsewhere < 0 && (
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                            {!chosen.every(Boolean)
                                ? 'Pick an action for every step.'
                                : address
                                  ? 'Type a web address, like example.com.'
                                  : 'Paste the text to work on.'}
                        </span>
                    )}
                </div>
            ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {
                            {
                                ran: 'Ran',
                                failed: 'Didn’t finish',
                                cancelled: 'Cancelled',
                                replaced: 'Replaced by your next request',
                                opened: 'Opened in its tool',
                                proposed: '',
                            }[message.state]
                        }
                    </p>
                    {chosen[0] && canOpen(message) && (
                        <OpenInTool option={chosen[0]} onOpen={onOpen} disabled={busy} />
                    )}
                </div>
            )}
        </div>
    );
}

/**
 * Every setting of a tool task, filled with what the request said or the page's default, to
 * check and change before it runs. Closed unless the request set something.
 */
function ToolSettings({
    option,
    disabled,
    onChange,
}: {
    option: Option;
    disabled: boolean;
    onChange: (settings: Args) => void;
}) {
    const { action, settings } = option;
    const secret = new Set(secretKeysOf(action));
    // Open from the start when a required value or a file's password is missing; typing it in
    // doesn't close it
    const [startOpen] = useState(
        () =>
            missingOf(option).length > 0 ||
            (!action.tool && [...secret].some((k) => !settings[k] || settings[k] === HIDDEN)),
    );
    const params = Object.entries(action.parameters.properties);
    if (!params.length) return null;
    const set = (key: string, value: string | number) => onChange({ ...settings, [key]: value });
    return (
        <details
            className="group mt-1.5"
            open={startOpen || readSetting('ai-step-settings') === 'open' || undefined}
        >
            <summary className="w-fit cursor-pointer text-xs font-medium text-brand-700 hover:underline dark:text-brand-300">
                Change settings
            </summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {params.map(([key, p]) => {
                    const value = settings[key] ?? action.defaults[key] ?? '';
                    const label = settingLabel(key, p.description);
                    if (p.enum)
                        return (
                            <BarSelect
                                key={key}
                                label={label}
                                value={String(value || p.enum[0])}
                                options={p.enum.map((choice) => ({ value: choice, label: choice }))}
                                disabled={disabled}
                                onChange={(next) => set(key, next)}
                            />
                        );
                    if (secret.has(key))
                        return (
                            <SecretBox
                                key={key}
                                label={label}
                                value={value === HIDDEN ? '' : String(value)}
                                placeholder={label}
                                className="sm:col-span-2"
                                onChange={(next) => set(key, next)}
                            />
                        );
                    return (
                        <label
                            key={key}
                            className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"
                            title={p.description}
                        >
                            <span className="max-w-40 truncate whitespace-nowrap">{label}</span>
                            <Input
                                type={p.type === 'number' ? 'number' : 'text'}
                                value={String(value)}
                                min={p.minimum}
                                max={p.maximum}
                                disabled={disabled}
                                onChange={(event) =>
                                    set(
                                        key,
                                        p.type === 'number' && event.target.value !== ''
                                            ? Number(event.target.value)
                                            : event.target.value,
                                    )
                                }
                                className="h-8 min-w-0 flex-1 text-xs"
                            />
                        </label>
                    );
                })}
            </div>
        </details>
    );
}

function ImagePreview({ file }: { file: File }) {
    const url = useImageUrl(file);
    return url ? (
        <img
            src={url}
            alt={`Result: ${file.name}`}
            className="max-h-80 w-auto max-w-full rounded-lg border border-slate-200 bg-white object-contain dark:border-white/10 dark:bg-zinc-900"
        />
    ) : (
        <span className="sk block h-48 w-64 max-w-full rounded-lg" />
    );
}

/** What a run produced: a preview, any report text, and Copy / Download. */
/** Plans whose input can go to the tool's page: not one kept secret (saved as hidden). */
export const canOpen = (plan: Plan) => !plan.inputs?.includes(HIDDEN);

/** Opens the task's own page with the same input, where it shows the result too. */
function OpenInTool({
    option,
    onOpen,
    disabled,
}: {
    option: Option;
    onOpen: (option: Option) => void;
    disabled?: boolean;
}) {
    return (
        <Button
            size="sm"
            variant="ghost"
            disabled={disabled}
            title={`Open ${labelOf(option)} with this input`}
            onClick={() => onOpen(option)}
        >
            <HugeiconsIcon icon={LinkSquare02Icon} />
            Open in tool
        </Button>
    );
}

/** @param from the plan it ran from, when its input can be opened in the tool */
export function ResultCard({
    message,
    from,
    onOpen,
}: {
    message: Result;
    from?: Plan;
    onOpen: (option: Option) => void;
}) {
    const [first] = message.files;
    const files: DownloadFormat[] = message.files.map((file, index) => ({
        ...downloadFile(file),
        id: `${file.name}-${index}`,
        isDefault: index === 0,
        label: message.files.length > 1 ? file.name : downloadFile(file).label,
    }));
    // Markdown and Text to PDF: the page they print, as their pages print it
    if (message.print) {
        const page = message.print;
        files.push({
            id: 'print-pdf',
            group: 'Documents',
            label: 'Print / Save as PDF',
            hint: 'Open your browser’s print dialog',
            icon: Pdf01Icon,
            file: 'document.pdf',
            isDefault: !files.length,
            print: () => page,
        });
    }
    // A text result also offers what the tools' Download menu does: documents and images of it
    const formats =
        message.text && message.text !== HIDDEN
            ? [
                  ...files,
                  ...textFormats({
                      text: message.text,
                      file: first?.name ?? 'result.txt',
                      title: message.summary,
                  }).filter(
                      (format) =>
                          (!files.length || format.id !== 'main') &&
                          (!message.print || format.id !== 'pdf'),
                  ),
              ]
            : files;
    // The task's own view (its page's display part), else the page engine's view, else text
    const ownView = message.data !== undefined && hasChatView(message.task);
    const opens = from && canOpen(from) ? optionOf(from.steps[0], from.steps[0].chosen) : null;
    const download = useDownload();
    const labels = message.ran.map((name) => {
        const action = ACTION_BY_NAME.get(name) ?? toolActionByName(name);
        return action ? labelOf({ action, settings: {} }) : name;
    });
    return (
        <div className={CARD_BOX}>
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white" role="status">
                        {message.summary}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {labels.join(' → ')}
                    </p>
                </div>
                <div className="flex shrink-0 gap-2">
                    {/* A scan has no text layer: its OCR (and model download) is on PDF to text */}
                    {(!!message.scans || message.empty) &&
                        opens?.action.task === 'pdf-workflow-to-markdown' && (
                            <Button
                                size="sm"
                                variant="primary"
                                onClick={() =>
                                    onOpen({
                                        ...opens,
                                        action: { ...opens.action, task: 'pdf-to-text' },
                                    })
                                }
                            >
                                <HugeiconsIcon icon={LinkSquare02Icon} />
                                Read scanned pages
                            </Button>
                        )}
                    {opens && <OpenInTool option={opens} onOpen={onOpen} />}
                    {message.text && message.text !== HIDDEN && (
                        <CopyChip
                            text={message.text}
                            what={message.language ? 'the result' : 'the report'}
                            variant="ghost"
                        />
                    )}
                    {formats.length > 0 && (
                        <DownloadButton
                            formats={formats}
                            disabled={false}
                            onPick={download.start}
                        />
                    )}
                </div>
            </div>
            {first?.type.startsWith('image/') && <ImagePreview file={first} />}
            {first && isPdf(first) && <PdfPreview file={first} title="Result preview" />}
            {!first && message.print && (
                <iframe
                    title="Print preview"
                    sandbox=""
                    srcDoc={message.print}
                    className="h-72 w-full rounded-lg border border-slate-200 bg-white dark:border-white/10"
                />
            )}
            {message.text === HIDDEN ? (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                    Hidden by an earlier version of the chat. Ask again to see it.
                </p>
            ) : ownView ? (
                <TaskChatView
                    task={message.task!}
                    data={message.data}
                    input={from?.inputs?.[0] === HIDDEN ? undefined : from?.inputs?.[0]}
                />
            ) : message.view ? (
                <div className="chat-view max-h-96 overflow-auto rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900">
                    <ResultContent view={message.view} options={DEFAULT_OPTIONS} wrap />
                </div>
            ) : (
                message.text && (
                    <pre
                        data-language={message.language}
                        className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs whitespace-pre-wrap text-slate-800 dark:border-white/10 dark:bg-zinc-900 dark:text-slate-200"
                    >
                        {message.text}
                    </pre>
                )
            )}
            {message.files.length > 1 && (
                <div className="flex flex-wrap gap-2">
                    {message.files.map((file, index) => (
                        <FileChip key={index} file={file} />
                    ))}
                </div>
            )}
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </div>
    );
}

/** A file waiting in the message box: a thumbnail for an image, a name card for a PDF or text. */
export function AttachmentTile({ file, onRemove }: { file: File; onRemove: () => void }) {
    const url = useImageUrl(file.type.startsWith('image/') ? file : undefined);
    return (
        <span className="group relative block">
            {file.type.startsWith('image/') ? (
                url ? (
                    <img
                        src={url}
                        alt={file.name}
                        title={`${file.name} · ${sizeLabel(file.size)}`}
                        className="size-14 rounded-xl border border-slate-200 object-cover dark:border-white/10"
                    />
                ) : (
                    <span className="sk block size-14 rounded-xl" />
                )
            ) : (
                <span className="flex h-14 max-w-56 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-2 dark:border-white/10 dark:bg-white/5">
                    <span
                        className={cn(
                            'grid size-10 shrink-0 place-items-center rounded-lg text-white',
                            isTextFile(file) ? 'bg-slate-600 dark:bg-slate-500' : 'bg-rose-500',
                        )}
                    >
                        <HugeiconsIcon icon={isTextFile(file) ? TextIcon : File01Icon} size={18} />
                    </span>
                    <span className="min-w-0">
                        <span className="block truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                            {file.name}
                        </span>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                            {isTextFile(file) ? 'Text' : 'PDF'} · {sizeLabel(file.size)}
                        </span>
                    </span>
                </span>
            )}
            <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={onRemove}
                className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-slate-900 text-white shadow-sm ring-2 ring-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:bg-white dark:text-slate-900 dark:ring-zinc-900"
            >
                <HugeiconsIcon icon={Cancel01Icon} size={11} strokeWidth={2.5} />
            </button>
        </span>
    );
}

/** "2:41:07 PM" today, "Dec 10, 2:41:07 PM" before. */
function timeLabel(at: number) {
    const date = new Date(at);
    const today = date.toDateString() === new Date().toDateString();
    return date.toLocaleString(undefined, {
        ...(today ? {} : { month: 'short', day: 'numeric' }),
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
    });
}

/** Under each message: when it came, and Copy for words (results have their own). */
const seconds = (ms: number) =>
    ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;

export function MessageMeta({
    at,
    stats,
    copy,
}: {
    at?: number;
    stats?: ReplyStats;
    copy?: string;
}) {
    if (!at && !copy) return null;
    return (
        <div className="-mt-1 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            {at && (
                <time dateTime={new Date(at).toISOString()} title={new Date(at).toLocaleString()}>
                    {timeLabel(at)}
                </time>
            )}
            {stats && (
                <span
                    className="tabular-nums"
                    title={
                        stats.tokens
                            ? `Took ${seconds(stats.ms)}. The on-device model read ${stats.tokens} tokens of your request; nothing was sent anywhere.`
                            : `Took ${seconds(stats.ms)}, on this device.`
                    }
                >
                    · {seconds(stats.ms)}
                    {stats.tokens ? ` · ${stats.tokens} tokens` : ''}
                </span>
            )}
            {copy && <CopyChip text={copy} what="the message" variant="ghost" className="-my-1" />}
        </div>
    );
}

/** What the chat does while it reads a request, in the order it does it. */
const READING = [
    'Reading your request',
    'Comparing it with how people ask for each tool',
    'Picking the closest tools',
    'Reading the settings you gave',
];

/** A changing value every `ms`, from 0 (for the waiting cards). */
function useTick(ms: number) {
    const [tick, setTick] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => setTick((t) => t + 1), ms);
        return () => clearInterval(timer);
    }, [ms]);
    return tick;
}

/** Tool cards with a lens passing over them: the chat looking for the right one. */
function SearchArt() {
    return (
        <svg viewBox="0 0 48 32" className="think-art h-8 w-12 shrink-0" aria-hidden="true">
            {[0, 1, 2].map((i) => (
                <rect
                    key={i}
                    className="think-card"
                    style={{ animationDelay: `${i * 0.4}s` }}
                    x={4 + i * 14}
                    y={10}
                    width={11}
                    height={14}
                    rx={2.5}
                />
            ))}
            <g className="think-lens">
                <circle cx={10} cy={14} r={6} />
                <path d="M14.5 18.5 19 23" />
            </g>
        </svg>
    );
}

/** While the request is read: what it is doing now, the request's words lit in turn, and a tip. */
export function ThinkingCard({ request }: { request: string }) {
    const tick = useTick(1400);
    const examples = useExampleIndex();
    const words = request.split(/\s+/).filter(Boolean).slice(0, 30);
    const doing =
        examples.status === 'building'
            ? `Learning how people ask for each tool, the first time only · ${Math.round(examples.progress * 100)}%`
            : READING[Math.min(tick, READING.length - 1)];
    return (
        <li className={CARD_BOX} aria-busy="true">
            <div className="flex items-center gap-3">
                <SearchArt />
                <p
                    key={doing}
                    className="think-swap text-sm text-slate-700 dark:text-slate-200"
                    role="status"
                >
                    {doing}…
                </p>
            </div>
            {words.length > 0 && (
                <p
                    className="think-words line-clamp-2 text-xs text-slate-500 dark:text-slate-400"
                    style={
                        { '--think-total': `${words.length * 0.15 + 0.6}s` } as React.CSSProperties
                    }
                >
                    {words.map((word, index) => (
                        <span key={index} style={{ animationDelay: `${index * 0.15}s` }}>
                            {word}{' '}
                        </span>
                    ))}
                </p>
            )}
            <p key={tick >> 2} className="think-swap text-xs text-slate-500 dark:text-slate-400">
                {TIPS[(tick >> 2) % TIPS.length]}
            </p>
        </li>
    );
}

/** While an action runs: which one, which step, how long so far. */
export function WorkingCard({ step, of, label }: { step: number; of: number; label: string }) {
    const seconds = useTick(1000);
    return (
        <div className={CARD_BOX} aria-busy="true">
            <div className="flex items-center gap-3">
                <SearchArt />
                <div className="min-w-0">
                    <p className="text-sm text-slate-700 dark:text-slate-200" role="status">
                        {of > 1 ? `Step ${step + 1} of ${of}: ` : ''}
                        {label}…
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {seconds < 2 ? 'Starting' : `${seconds} s, on this device`}
                    </p>
                </div>
            </div>
            {of > 1 && (
                <div className="flex gap-1" aria-hidden="true">
                    {Array.from({ length: of }, (_, i) => (
                        <span
                            key={i}
                            className={cn(
                                'h-1 flex-1 rounded-full bg-slate-200 dark:bg-white/10',
                                i < step && 'bg-brand-500 dark:bg-brand-400',
                                i === step && 'think-bar bg-brand-300 dark:bg-brand-500/60',
                            )}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

const DECISION_ICONS = {
    read: DecisionReadIcon,
    file: File01Icon,
    match: Search01Icon,
    history: Clock01Icon,
    decide: CheckmarkCircle02Icon,
    settings: SlidersHorizontalIcon,
} as const;

/**
 * How it decided: a line above the answer ("Decided in 0.4 s · 5 steps") that opens into the
 * ranking's real steps and scores, as chat apps show their thinking. Settings → AI workspace →
 * Show how it decided folds, opens or hides it.
 */
export function HowItDecided({ decision }: { decision: Decision }) {
    const [mode] = useSetting('ai-decided');
    const [open, setOpen] = useState(mode === 'opened');
    if (mode === 'hidden') return null;
    const steps = decisionSteps(decision);
    const top = decision.trace.scores[0]?.score ?? 0;
    return (
        <div className="max-w-[720px] text-[13px]">
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="flex items-center gap-1.5 text-subtle hover:text-ink"
            >
                <HugeiconsIcon icon={SparklesIcon} size={14} className="text-ai" />
                Decided
                {decision.ms !== undefined && ` in ${(decision.ms / 1000).toFixed(1)} s`} ·{' '}
                {steps.length} steps
                <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={14}
                    className={cn('transition-transform', open && 'rotate-180')}
                />
            </button>
            {open && (
                <ol className="sec-cascade mt-2 grid gap-2.5 border-l-2 border-line pl-3">
                    {steps.map((step, index) => (
                        <li key={index} className="grid gap-1">
                            <span className="flex items-center gap-2 font-medium text-ink">
                                <HugeiconsIcon
                                    icon={DECISION_ICONS[step.icon]}
                                    size={14}
                                    className="text-subtle"
                                />
                                {step.title}
                            </span>
                            {step.icon === 'match' ? (
                                <ul className="grid gap-1">
                                    {decision.trace.scores.map(({ label, score }, i) => (
                                        <li
                                            key={label}
                                            className="grid grid-cols-[minmax(0,12rem)_1fr_2.5rem] items-center gap-2 text-xs"
                                        >
                                            <span
                                                className={cn(
                                                    'truncate',
                                                    i === 0 && 'font-medium text-ink',
                                                )}
                                            >
                                                {label}
                                            </span>
                                            <span className="h-1.5 overflow-hidden rounded-[3px] bg-surface-2">
                                                <span
                                                    className={cn(
                                                        'block h-full rounded-[3px]',
                                                        i === 0 ? 'bg-ai' : 'bg-line-strong',
                                                    )}
                                                    style={{
                                                        width: `${Math.max(0, Math.min(1, top ? score / Math.max(top, 1) : 0)) * 100}%`,
                                                    }}
                                                />
                                            </span>
                                            <span className="text-right tabular-nums text-subtle">
                                                {score.toFixed(2)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                step.body && <span className="text-subtle">{step.body}</span>
                            )}
                        </li>
                    ))}
                </ol>
            )}
        </div>
    );
}
