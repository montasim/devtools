import {
    AlertCircleIcon,
    CursorEdit02Icon,
    GitCompareIcon,
    InformationCircleIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ReactNode } from 'react';

import { EmptyArt } from '@/features/api/components/page-art';
import { OpenPdfButton } from '@/features/pdf/open-pdf-button';
import { cn } from '@/lib/utils';

import type { ParseError } from '../../engine';
import { INPUT_COPY, type InputKind, type TaskDef } from '../../tasks/registry';
import { SuccessBanner } from './stat-card';

const TONES = {
    brand: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
    slate: 'bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400',
} as const;

/** Icon tile + title + body, centred in the result pane (empty, error and "can't do this" states). */
export function Centered({
    icon,
    tone,
    title,
    art,
    children,
}: {
    icon: IconSvgElement;
    tone: keyof typeof TONES;
    /** "Will appear here" states: the animated picture instead of the icon tile. */
    art?: boolean;
    title: string;
    children: ReactNode;
}) {
    return (
        <div className="grid h-full flex-1 place-items-center p-4 sm:p-8">
            <div className="max-w-sm text-center">
                {art ? (
                    <EmptyArt icon={icon} />
                ) : (
                    <span
                        className={cn(
                            'mx-auto grid size-14 place-items-center rounded-2xl',
                            TONES[tone],
                        )}
                    >
                        <HugeiconsIcon icon={icon} size={24} />
                    </span>
                )}
                <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                    {title}
                </h3>
                {children}
            </div>
        </div>
    );
}

const Body = ({ children }: { children: ReactNode }) => (
    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{children}</p>
);

const Step = ({ n, children }: { n: number; children: ReactNode }) => (
    <li className="flex gap-3">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold dark:bg-white/10">
            {n}
        </span>
        <span className="min-w-0 pt-0.5">{children}</span>
    </li>
);

export function EmptyState({ def }: { def: TaskDef }) {
    const noun = INPUT_COPY[def.input].noun;
    return (
        <Centered
            icon={def.icon}
            tone="brand"
            art
            title={def.twoInputs ? 'Differences will appear here' : 'Your result will appear here'}
        >
            <ol className="mt-4 space-y-2 text-left text-sm text-slate-600 dark:text-slate-300">
                {def.twoInputs ? (
                    <>
                        <Step n={1}>
                            Paste the <strong>older</strong> version into{' '}
                            <strong>A · Original</strong>
                        </Step>
                        <Step n={2}>
                            Paste the <strong>newer</strong> version into{' '}
                            <strong>B · Changed</strong>, next to it
                        </Step>
                        <Step n={3}>
                            Every difference shows up below — filter it, or copy the report
                        </Step>
                    </>
                ) : (
                    <>
                        <Step n={1}>
                            {def.stacked
                                ? `Type or drop your ${noun} in the bar above`
                                : `Paste, type or drop your ${noun} on the left`}
                        </Step>
                        <Step n={2}>
                            Pick a task in the bar at the top (more under “More”) — switch any time
                        </Step>
                        <Step n={3}>Copy, download, save or share the result</Step>
                    </>
                )}
            </ol>
        </Centered>
    );
}

interface ErrorStateProps {
    error: ParseError;
    /** The changed version (B) of Compare: the message names B and there is no jump button. */
    which?: 'B';
    /** Validate explains the error in place (message, how to fix, common mistakes) instead of the centred card. */
    variant?: 'default' | 'validate';
    /** What was being read, for Validate's wording and tips (default JSON). */
    input?: InputKind;
    onShowLine: () => void;
}

export function ErrorState({
    error,
    which,
    variant = 'default',
    onShowLine,
    input = 'json',
}: ErrorStateProps) {
    if (error.kind === 'unsupported-format') return <UnsupportedPdf message={error.message} />;
    if (which)
        return (
            <Centered icon={AlertCircleIcon} tone="rose" title="Fix the changed version (B)">
                <Body>
                    There’s a problem on <strong>line {error.line}</strong> of B.{' '}
                    {error.hint || error.message}
                </Body>
            </Centered>
        );
    if (variant === 'validate')
        return <ValidateErrorView error={error} input={input} onShowLine={onShowLine} />;
    return (
        <Centered icon={AlertCircleIcon} tone="rose" title="Fix the input to see the result">
            <Body>
                There’s a problem on <strong>line {error.line}</strong>.{' '}
                {error.hint || error.message}
            </Body>
            <button
                type="button"
                onClick={onShowLine}
                className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-rose-50 px-4 text-sm font-semibold text-rose-700 ring-1 ring-rose-200 ring-inset hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30 dark:hover:bg-rose-500/20"
            >
                <HugeiconsIcon icon={CursorEdit02Icon} size={14} />
                Show me line {error.line}
            </button>
        </Centered>
    );
}

export function UnsupportedPdf({ message }: { message: string }) {
    return (
        <Centered icon={AlertCircleIcon} tone="rose" title="PDF documents need PDF Tools">
            <Body>
                {message} Import the original PDF from your computer or a URL to open it in PDF
                Tools.
            </Body>
            <div className="mt-5">
                <OpenPdfButton />
            </div>
        </Centered>
    );
}

/** The usual suspects per language: [label, "bad→good"], plus one rule without an example. */
const MISTAKES: Partial<Record<InputKind, { pairs: [string, string][]; rule: string }>> = {
    json: {
        pairs: [
            ['Trailing comma: ', '[1, 2,]→[1, 2]'],
            ['Single quotes: ', `{'a': 1}→{"a": 1}`],
            ['Unquoted keys: ', '{a: 1}→{"a": 1}'],
        ],
        rule: 'Comments are not allowed',
    },
    xml: {
        pairs: [
            ['Unclosed tag: ', '<a><b></a>→<a><b></b></a>'],
            ['Unquoted attribute: ', '<a id=1>→<a id="1">'],
            ['Bare ampersand: ', 'Tom & Jerry→Tom &amp; Jerry'],
        ],
        rule: 'Exactly one root element wraps everything',
    },
    css: {
        pairs: [
            ['Unclosed block: ', '.a { color: red→.a { color: red }'],
            ['Unclosed quote: ', "content: 'hi;→content: 'hi';"],
            ['Unclosed bracket: ', 'calc(100% - 2px→calc(100% - 2px)'],
        ],
        rule: 'Every { needs its }',
    },
    sql: {
        pairs: [
            ['Unclosed quote: ', "WHERE name = 'Ada→WHERE name = 'Ada'"],
            ['Quote inside text: ', "'O'Brien'→'O''Brien'"],
            ['Unclosed bracket: ', 'COUNT(id→COUNT(id)'],
        ],
        rule: 'Pick the dialect your database uses',
    },
    csv: {
        pairs: [
            ['Unclosed quote: ', 'a,"b,c→a,"b",c'],
            ['Quote inside quotes: ', '"27" screen"→"27"" screen"'],
            ['Comma in a value: ', 'Paris, FR→"Paris, FR"'],
        ],
        rule: 'The first row names the columns',
    },
    yaml: {
        pairs: [
            ['No space after colon: ', 'name:Ada→name: Ada'],
            ['List item without space: ', '-apple→- apple'],
            ['Unquoted colon: ', 'note: a: b→note: "a: b"'],
        ],
        rule: 'Indent with spaces, never tabs',
    },
    toml: {
        pairs: [
            ['Text without quotes: ', 'name = app→name = "app"'],
            ['Key set twice: ', 'port = 80 … port = 81→port = 81'],
            ['Colon instead of =: ', 'port: 80→port = 80'],
        ],
        rule: 'Text values go in "quotes"',
    },
    env: {
        pairs: [
            ['Spaces in a name: ', 'API KEY=1→API_KEY=1'],
            ['Unclosed quote: ', 'NAME="Ada→NAME="Ada"'],
            ['Missing =: ', 'DEBUG true→DEBUG=true'],
        ],
        rule: 'One NAME=value a line',
    },
};

/** Validate with an error: what's wrong, how to fix it, and the usual suspects. */
function ValidateErrorView({
    error,
    input,
    onShowLine,
}: {
    error: ParseError;
    input: InputKind;
    onShowLine: () => void;
}) {
    const noun = INPUT_COPY[input].noun;
    const mistakes = MISTAKES[input];
    return (
        <div className="p-5">
            <SuccessBanner
                tone="rose"
                align="start"
                icon={AlertCircleIcon}
                title={`Not valid ${noun} yet`}
                body={`Line ${error.line}, column ${error.col}: ${error.message}`}
            >
                {error.hint && (
                    <p className="mt-2 text-sm text-rose-700 dark:text-rose-300">
                        <strong>How to fix:</strong> {error.hint}
                    </p>
                )}
                <button
                    type="button"
                    onClick={onShowLine}
                    className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-rose-700 ring-1 ring-rose-300 ring-inset hover:bg-rose-100 dark:bg-transparent dark:text-rose-200 dark:ring-rose-500/40"
                >
                    <HugeiconsIcon icon={CursorEdit02Icon} size={12} />
                    Show me line {error.line}
                </button>
            </SuccessBanner>
            {mistakes && (
                <>
                    <h3 className="mt-6 text-sm font-semibold text-slate-900 dark:text-white">
                        Common {noun} mistakes
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                        {mistakes.pairs.map(([label, pair]) => {
                            const [bad, good] = pair.split('→');
                            return (
                                <li key={label}>
                                    • {label}
                                    <code className="font-mono text-xs">{bad}</code> →{' '}
                                    <code className="font-mono text-xs">{good}</code>
                                </li>
                            );
                        })}
                        <li>• {mistakes.rule}</li>
                    </ul>
                </>
            )}
        </div>
    );
}

export function NeedBState({ noun = 'JSON' }: { noun?: string }) {
    return (
        <Centered icon={GitCompareIcon} tone="brand" art title="Now add the changed version">
            <Body>
                Paste the newer {noun} into <strong>B · Changed version</strong> (next to the
                original) to see every difference.
            </Body>
        </Centered>
    );
}

export function FailedState({ message }: { message: string }) {
    return (
        <Centered icon={InformationCircleIcon} tone="amber" title="Can’t do this with your data">
            <Body>{message}</Body>
        </Centered>
    );
}

/** A search or filter that matches nothing: what happened, and what to try instead. */
export function NoMatches({
    title = 'No matches',
    children,
}: {
    title?: string;
    children: ReactNode;
}) {
    return (
        <Centered icon={Search01Icon} tone="slate" title={title}>
            <Body>{children}</Body>
        </Centered>
    );
}
