import { Add01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';

import { Button } from '@/components/ui/button';
import { t } from '@/lib/language';
import { fillCells, tableCells, tableText } from '@/lib/typed-table';
import { cn } from '@/lib/utils';

const MOST_ROWS = 100;
const HINTS = [
    ['Month', 'Sales', 'Cost'],
    ['January', '120', '80'],
    ['February', '95', '70'],
    ['March', '140', '90'],
];

function TableEditor({ value, onChange }: { value: string; onChange: (text: string) => void }) {
    const box = useRef<HTMLDivElement>(null);
    const [held, setHeld] = useState(() => ({ text: value, cells: tableCells(value) }));
    if (held.text !== value) setHeld({ text: value, cells: tableCells(value) });
    const { cells } = held;
    const width = cells[0]?.length ?? 0;
    const hidden = Math.max(0, cells.length - 1 - MOST_ROWS);
    const keep = (next: string[][]) => {
        const text = tableText(next);
        setHeld({ text, cells: next });
        if (text !== value) onChange(text);
    };
    const focus = (row: number, column: number) =>
        box.current?.querySelector<HTMLInputElement>(`[data-cell="${row}-${column}"]`)?.focus();
    const addRow = (column = 0) => {
        flushSync(() => keep([...cells, Array.from({ length: width }, () => '')]));
        focus(cells.length, column);
    };
    const addColumn = () => {
        flushSync(() => keep(cells.map((row) => [...row, ''])));
        focus(0, width);
    };
    const move = (event: KeyboardEvent, row: number, column: number) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'ArrowUp' && row) focus(row - 1, column);
        else if (event.key === 'ArrowDown' && row < cells.length - 1) focus(row + 1, column);
        else if (event.key === 'Enter' && row < cells.length - 1) focus(row + 1, column);
        else if (event.key === 'Enter' && !hidden) addRow(column);
        else return;
        event.preventDefault();
    };
    const paste = (event: ClipboardEvent, row: number, column: number) => {
        const text = event.clipboardData.getData('text/plain');
        if (!/[\t\n]/.test(text.trim())) return;
        event.preventDefault();
        keep(fillCells(cells, row, column, text));
    };
    const removal = (label: string, onRemove: () => void) => (
        <button
            type="button"
            aria-label={label}
            title={label}
            onClick={onRemove}
            className="tap-area flex flex-none cursor-pointer items-center rounded-sm p-1 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-3.5"
        >
            <HugeiconsIcon icon={Cancel01Icon} />
        </button>
    );
    return (
        <div ref={box} className="grid content-start justify-items-start gap-3 p-5">
            <div className="max-w-full overflow-x-auto rounded-lg border border-border">
                <table className="border-collapse text-sm">
                    <tbody>
                        {cells.slice(0, MOST_ROWS + 1).map((row, y) => (
                            <tr key={y}>
                                {row.map((cell, x) => (
                                    <td
                                        key={x}
                                        className={cn(
                                            'border-e border-b border-border p-0',
                                            y === 0 && 'bg-secondary',
                                        )}
                                    >
                                        <span className="flex items-center">
                                            <input
                                                data-cell={`${y}-${x}`}
                                                aria-label={
                                                    y
                                                        ? t('Row {{a}}, column {{b}}', {
                                                              a: y,
                                                              b: x + 1,
                                                          })
                                                        : t('Name of column {{a}}', { a: x + 1 })
                                                }
                                                dir="auto"
                                                value={cell}
                                                placeholder={
                                                    value ? undefined : t(HINTS[y]?.[x] ?? '')
                                                }
                                                onChange={(event) =>
                                                    keep(
                                                        cells.map((line, at) =>
                                                            at === y
                                                                ? line.with(x, event.target.value)
                                                                : line,
                                                        ),
                                                    )
                                                }
                                                onKeyDown={(event) => move(event, y, x)}
                                                onPaste={(event) => paste(event, y, x)}
                                                className={cn(
                                                    'h-8 w-[90px] min-w-0 flex-1 bg-transparent px-2.5 outline-none placeholder:font-normal placeholder:text-placeholder focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring phone:h-9',
                                                    y === 0 && 'font-semibold',
                                                )}
                                            />
                                            {y === 0 && width > 1
                                                ? removal(
                                                      t('Remove column {{a}}', { a: x + 1 }),
                                                      () =>
                                                          keep(
                                                              cells.map((line) =>
                                                                  line.toSpliced(x, 1),
                                                              ),
                                                          ),
                                                  )
                                                : null}
                                        </span>
                                    </td>
                                ))}
                                <td className="border-b border-border px-1">
                                    {y && cells.length > 2
                                        ? removal(t('Remove row {{a}}', { a: y }), () =>
                                              keep(cells.toSpliced(y, 1)),
                                          )
                                        : null}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {hidden ? (
                <span className="text-xs text-muted-foreground">
                    {t(
                        'The first {{a}} rows are here. All {{b}} are drawn; edit the rest in Text.',
                        {
                            a: MOST_ROWS,
                            b: cells.length - 1,
                        },
                    )}
                </span>
            ) : null}
            <span className="flex flex-wrap gap-2">
                {hidden ? null : (
                    <Button size="sm" onClick={() => addRow()}>
                        <HugeiconsIcon icon={Add01Icon} />
                        {t('Add row')}
                    </Button>
                )}
                <Button size="sm" onClick={addColumn}>
                    <HugeiconsIcon icon={Add01Icon} />
                    {t('Add column')}
                </Button>
            </span>
        </div>
    );
}

export { TableEditor };
