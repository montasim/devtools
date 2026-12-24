import {
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent,
    type Ref,
} from 'react';

import {
    closePair,
    deletePair,
    emacsKey,
    formatJson,
    indent,
    indentUnit,
    outdent,
    VIM_START,
    vimKey,
    type Edit,
} from '@/lib/editor-keys';
import { markedLines, type TextMark } from '@/lib/text-marks';
import { cn } from '@/lib/utils';
import { usePhone } from '@/hooks/use-phone';
import { useHydrated } from '@/hooks/use-hydrated';
import { useSettingsStore, type SettingValue } from '@/stores/settings';

const FONTS: Record<string, string> = {
    'JetBrains Mono': "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace",
    'Fira Code':
        "'Fira Code', 'Fira Mono', 'Cascadia Code', Consolas, 'DejaVu Sans Mono', monospace",
    'System mono': "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace",
};

const LINE_HEIGHTS: Record<string, number> = { Tight: 1.45, Normal: 1.75, Roomy: 2.05 };

const MAX_DECORATED_LINES = 4000;

function apply(field: HTMLTextAreaElement, next: Edit, onChange: (value: string) => void) {
    const before = field.value;
    let prefix = 0;
    while (
        prefix < before.length &&
        prefix < next.text.length &&
        before[prefix] === next.text[prefix]
    )
        prefix += 1;
    let suffix = 0;
    while (
        suffix < before.length - prefix &&
        suffix < next.text.length - prefix &&
        before[before.length - 1 - suffix] === next.text[next.text.length - 1 - suffix]
    )
        suffix += 1;
    if (before !== next.text) {
        const middle = next.text.slice(prefix, next.text.length - suffix);
        field.setSelectionRange(prefix, before.length - suffix);
        const done = document.execCommand(middle ? 'insertText' : 'delete', false, middle);
        if (!done || field.value !== next.text) {
            field.value = next.text;
            onChange(next.text);
        }
    }
    field.setSelectionRange(next.start, next.end);
}

export function CodeEditor({
    ref,
    label,
    value,
    placeholder,
    onChange,
    short,
    marks,
    wrap: ownWrap,
    numbers: ownNumbers,
}: {
    ref: Ref<HTMLTextAreaElement>;
    label: string;
    value: string;
    placeholder?: string;
    onChange: (value: string) => void;
    short?: boolean;
    marks?: TextMark[];
    wrap?: boolean;
    numbers?: boolean;
}) {
    const hydrated = useHydrated();
    const changes = useSettingsStore((state) => state.changes);
    const setting = <T extends SettingValue>(name: string, fallback: T): T =>
        ((hydrated ? changes[`Editors: ${name}`] : undefined) ?? fallback) as T;
    const font = setting<string>('Font', 'JetBrains Mono');
    const fontSize = setting<string>('Font size', '14 px');
    const lineHeight = setting<string>('Line height', 'Normal');
    const ligatures = setting<boolean>('Ligatures', false);
    const tabSize = Number(setting<string>('Tab size', '2')) || 2;
    const tabs = setting<string>('Indent with', 'Spaces') === 'Tabs';
    const wrapped = setting<boolean>('Word wrap', true);
    const numbered = setting<boolean>('Line numbers', true);
    const wrap = ownWrap ?? wrapped;
    const numbers = ownNumbers ?? numbered;
    const highlight = setting<boolean>('Highlight the current line', true);
    const whitespace = setting<string>('Show whitespace', 'Trailing');
    const pairs = setting<boolean>('Close brackets and quotes', true);
    const jsonPaste = setting<boolean>('Format JSON on paste', false);
    const bindings = setting<string>('Key bindings', 'Default');
    const phone = usePhone();
    const field = useRef<HTMLTextAreaElement>(null);
    const backdrop = useRef<HTMLDivElement>(null);
    const kill = useRef('');
    const tabLeaves = useRef(false);
    const [vim, setVim] = useState(VIM_START);
    const [caretLine, setCaretLine] = useState(-1);
    const unit = indentUnit(tabSize, tabs);
    const lines = useMemo(() => value.split('\n'), [value]);
    const marked = useMemo(
        () =>
            marks?.length && lines.length <= MAX_DECORATED_LINES
                ? markedLines(lines, marks)
                : undefined,
        [lines, marks],
    );
    const decorated =
        lines.length <= MAX_DECORATED_LINES &&
        (numbers || highlight || whitespace !== 'None' || Boolean(marked));
    const gutter = decorated && numbers ? `calc(${String(lines.length).length}ch + 1rem)` : '0px';
    const vimOn = bindings === 'Vim';
    const look: CSSProperties = {
        fontFamily: FONTS[font] ?? FONTS['JetBrains Mono'],
        fontSize: `${Math.max(parseInt(fontSize, 10) || 14, phone ? 16 : 0)}px`,
        lineHeight: LINE_HEIGHTS[lineHeight] ?? 1.75,
        fontVariantLigatures: ligatures ? 'normal' : 'none',
        tabSize,
        whiteSpace: wrap ? 'pre-wrap' : 'pre',
        overflowWrap: wrap ? 'break-word' : 'normal',
        scrollbarGutter: 'stable',
    };
    const sync = () => {
        const area = field.current;
        if (!area || !backdrop.current) return;
        backdrop.current.scrollTop = area.scrollTop;
        backdrop.current.scrollLeft = area.scrollLeft;
    };
    useLayoutEffect(sync);
    const track = () => {
        const area = field.current;
        if (!area) return;
        setCaretLine(area.value.slice(0, area.selectionStart).split('\n').length - 1);
    };
    const attach = (node: HTMLTextAreaElement | null) => {
        field.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
    };
    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        const area = event.currentTarget;
        if (event.nativeEvent.isComposing) return;
        const leave = tabLeaves.current;
        tabLeaves.current = event.key === 'Escape';
        const state: Edit = {
            text: area.value,
            start: area.selectionStart,
            end: area.selectionEnd,
        };
        const run = (next: Edit | undefined) => {
            if (!next) return false;
            event.preventDefault();
            event.stopPropagation();
            apply(area, next, onChange);
            track();
            return true;
        };
        const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
        if (vimOn && (vim.mode === 'normal' || event.key === 'Escape') && plain) {
            const result = vimKey(area.value, area.selectionStart, event.key, vim);
            if (result) {
                setVim(result.vim);
                if (result.undo) {
                    event.preventDefault();
                    document.execCommand('undo');
                    return;
                }
                run({ text: result.text, start: result.cursor, end: result.cursor });
                event.preventDefault();
                return;
            }
        }
        if (
            bindings === 'Emacs' &&
            event.ctrlKey &&
            !event.altKey &&
            !event.shiftKey &&
            !event.metaKey
        ) {
            const result = emacsKey(
                area.value,
                area.selectionStart,
                event.key.toLowerCase(),
                kill.current,
            );
            if (result) {
                kill.current = result.kill;
                run({ text: result.text, start: result.cursor, end: result.cursor });
                return;
            }
        }
        if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey && !leave) {
            run(event.shiftKey ? outdent(state, tabSize) : indent(state, unit));
            return;
        }
        if (!pairs || !plain) return;
        if (event.key === 'Backspace') run(deletePair(state));
        else if (event.key.length === 1) run(closePair(state, event.key));
    };
    return (
        <div
            className={cn('relative h-full w-full', short ? 'min-h-0' : 'min-h-40')}
            style={{ ...look, '--gutter': gutter } as CSSProperties}
        >
            {decorated ? (
                <div
                    ref={backdrop}
                    aria-hidden
                    data-slot="code-editor-backdrop"
                    className="pointer-events-none absolute inset-0 overflow-hidden select-none"
                    style={look}
                >
                    <div className={cn('pb-8', !wrap && 'w-max min-w-full')}>
                        {lines.map((line, index) => {
                            const parts = marked?.[index];
                            const plain =
                                whitespace === 'All'
                                    ? 0
                                    : whitespace === 'Trailing'
                                      ? line.trimEnd().length
                                      : line.length;
                            return (
                                <div
                                    key={index}
                                    data-line={index + 1}
                                    data-current={highlight && index === caretLine ? '' : undefined}
                                    className="flex data-current:bg-muted"
                                >
                                    {numbers ? (
                                        <span
                                            className={cn(
                                                'sticky left-0 z-10 w-(--gutter) flex-none bg-card pr-3 text-right text-muted-foreground opacity-80',
                                                highlight && index === caretLine && 'opacity-100',
                                            )}
                                        >
                                            {index + 1}
                                        </span>
                                    ) : null}
                                    <span className="min-w-0 flex-1 text-transparent">
                                        {parts?.length
                                            ? parts.map((part, at) =>
                                                  part.mark === undefined ? (
                                                      part.text
                                                  ) : (
                                                      <mark
                                                          key={at}
                                                          className={cn(
                                                              'rounded-[3px] text-transparent',
                                                              part.mark % 2
                                                                  ? 'bg-primary/35'
                                                                  : 'bg-primary/20',
                                                          )}
                                                      >
                                                          {part.text}
                                                      </mark>
                                                  ),
                                              )
                                            : line.slice(0, plain) ||
                                              (plain === line.length ? '\u200b' : '')}
                                        {[...(parts?.length ? '' : line.slice(plain))].map(
                                            (char, at) =>
                                                char === ' ' || char === '\t' ? (
                                                    <span
                                                        key={at}
                                                        data-ws={char === ' ' ? 'space' : 'tab'}
                                                        className={cn(
                                                            'relative before:absolute before:left-0 before:text-muted-foreground before:opacity-70',
                                                            char === ' '
                                                                ? "before:content-['·']"
                                                                : "before:content-['→']",
                                                        )}
                                                    >
                                                        {char}
                                                    </span>
                                                ) : (
                                                    char
                                                ),
                                        )}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : null}
            <textarea
                ref={attach}
                aria-label={label}
                value={value}
                placeholder={placeholder}
                spellCheck={false}
                wrap={wrap ? 'soft' : 'off'}
                data-keys={bindings.toLowerCase()}
                data-vim-mode={vimOn ? vim.mode : undefined}
                onChange={(event) => onChange(event.target.value)}
                onScroll={sync}
                onSelect={track}
                onBlur={() => setCaretLine(-1)}
                onKeyDown={onKeyDown}
                onPaste={(event) => {
                    if (!jsonPaste) return;
                    const pretty = formatJson(event.clipboardData.getData('text/plain'), unit);
                    if (pretty === undefined) return;
                    event.preventDefault();
                    const area = event.currentTarget;
                    const at = area.selectionStart + pretty.length;
                    apply(
                        area,
                        {
                            text:
                                area.value.slice(0, area.selectionStart) +
                                pretty +
                                area.value.slice(area.selectionEnd),
                            start: at,
                            end: at,
                        },
                        onChange,
                    );
                }}
                className={cn(
                    'absolute inset-0 block size-full resize-none overflow-auto bg-transparent pl-(--gutter) text-foreground outline-none [clip-path:inset(0_0_0_var(--gutter))] placeholder:text-muted-foreground',
                    vimOn && vim.mode === 'normal' && 'caret-primary',
                )}
                style={look}
            />
            {vimOn ? (
                <span
                    data-slot="vim-mode"
                    className="pointer-events-none absolute right-2 bottom-1 z-20 rounded-sm bg-muted px-1.5 font-sans text-[10px] font-semibold tracking-wide text-muted-foreground uppercase"
                >
                    {vim.mode === 'normal' ? 'Normal' : 'Insert'}
                </span>
            ) : null}
        </div>
    );
}
