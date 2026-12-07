import { type ReactNode } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { OUTPUT_TYPES, type OutputType } from '@/features/image/image';
import { Bar } from '@/features/security/components/layout';
import { BarSelect } from '@/features/security/components/security-ui';

import { RENAME_DEFAULTS } from './file-operations';
import type { LocalFilesTask } from './specs';

export const FILE_DEFAULTS = {
    rename: RENAME_DEFAULTS,
    batch: { type: 'image/png' as OutputType, width: 0, height: 0, keep: true, quality: 85 },
    sheet: { columns: 4, tile: 180, captions: true, background: '#ffffff' },
    archiveName: 'archive',
    compress: true,
};
export type FileOptions = typeof FILE_DEFAULTS;

export function FileField({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="grid min-w-0 gap-1 text-xs font-medium">
            {label}
            {children}
        </label>
    );
}

function NumberField({
    label,
    value,
    onChange,
    min,
    max,
    optional,
}: {
    label: string;
    value: number;
    onChange: (value: number) => void;
    min: number;
    max: number;
    optional?: boolean;
}) {
    return (
        <FileField label={label}>
            <Input
                className="w-24"
                type="number"
                min={min}
                max={max}
                step={1}
                value={optional && !value ? '' : value}
                placeholder={optional ? 'Auto' : undefined}
                onChange={(event) => {
                    const number = event.currentTarget.valueAsNumber;
                    onChange(
                        Number.isFinite(number)
                            ? Math.max(min, Math.min(max, Math.round(number)))
                            : min,
                    );
                }}
            />
        </FileField>
    );
}

function Check({
    label,
    checked,
    onChange,
}: {
    label: string;
    checked: boolean;
    onChange: (value: boolean) => void;
}) {
    return (
        <label className="inline-flex items-center gap-2 text-sm">
            <Checkbox checked={checked} onCheckedChange={(value) => onChange(value === true)} />
            {label}
        </label>
    );
}

export function FileSettings({
    task,
    options,
    onChange,
    actions,
}: {
    task: LocalFilesTask;
    options: FileOptions;
    onChange: (options: FileOptions) => void;
    actions: ReactNode;
}) {
    const { rename, batch, sheet } = options;
    const changeRename = (next: Partial<typeof rename>) =>
        onChange({ ...options, rename: { ...rename, ...next } });
    const changeBatch = (next: Partial<typeof batch>) =>
        onChange({ ...options, batch: { ...batch, ...next } });
    const changeSheet = (next: Partial<typeof sheet>) =>
        onChange({ ...options, sheet: { ...sheet, ...next } });
    return (
        <div data-guide="files-settings">
            <Bar actions={actions}>
                {task === 'zip-create' && (
                    <>
                        <FileField label="Archive name">
                            <Input
                                value={options.archiveName}
                                maxLength={200}
                                onChange={(event) =>
                                    onChange({ ...options, archiveName: event.target.value })
                                }
                            />
                        </FileField>
                        <Check
                            label="Compress files"
                            checked={options.compress}
                            onChange={(compress) => onChange({ ...options, compress })}
                        />
                    </>
                )}
                {task === 'file-rename' && (
                    <>
                        <FileField label="Filename pattern">
                            <Input
                                value={rename.pattern}
                                maxLength={240}
                                onChange={(event) => changeRename({ pattern: event.target.value })}
                            />
                        </FileField>
                        <FileField label="Find in name">
                            <Input
                                value={rename.find}
                                maxLength={240}
                                onChange={(event) => changeRename({ find: event.target.value })}
                            />
                        </FileField>
                        <FileField label="Replace with">
                            <Input
                                value={rename.replacement}
                                maxLength={240}
                                onChange={(event) =>
                                    changeRename({ replacement: event.target.value })
                                }
                            />
                        </FileField>
                        <BarSelect
                            label="Letter case"
                            value={rename.letterCase}
                            options={[
                                { value: 'keep', label: 'Keep' },
                                { value: 'lower', label: 'Lowercase' },
                                { value: 'upper', label: 'Uppercase' },
                            ]}
                            onChange={(letterCase) => changeRename({ letterCase })}
                        />
                        <NumberField
                            label="Start number"
                            value={rename.start}
                            min={0}
                            max={999_999}
                            onChange={(start) => changeRename({ start })}
                        />
                        <NumberField
                            label="Number width"
                            value={rename.padding}
                            min={1}
                            max={9}
                            onChange={(padding) => changeRename({ padding })}
                        />
                        <p className="w-full text-xs text-slate-500">
                            {'{name}'} original name · {'{ext}'} extension · {'{dotext}'} extension
                            with dot · {'{n}'} sequence
                        </p>
                    </>
                )}
                {task === 'image-batch' && (
                    <>
                        <BarSelect
                            label="Output format"
                            value={batch.type}
                            options={OUTPUT_TYPES}
                            onChange={(type) => changeBatch({ type })}
                        />
                        <NumberField
                            label="Width (px)"
                            optional
                            min={0}
                            max={8192}
                            value={batch.width}
                            onChange={(width) => changeBatch({ width })}
                        />
                        <NumberField
                            label="Height (px)"
                            optional
                            min={0}
                            max={8192}
                            value={batch.height}
                            onChange={(height) => changeBatch({ height })}
                        />
                        <Check
                            label="Keep aspect ratio"
                            checked={batch.keep}
                            onChange={(keep) => changeBatch({ keep })}
                        />
                        {batch.type !== 'image/png' && (
                            <NumberField
                                label="Quality (%)"
                                min={1}
                                max={100}
                                value={batch.quality}
                                onChange={(quality) => changeBatch({ quality })}
                            />
                        )}
                    </>
                )}
                {task === 'image-contact-sheet' && (
                    <>
                        <NumberField
                            label="Columns"
                            min={1}
                            max={12}
                            value={sheet.columns}
                            onChange={(columns) => changeSheet({ columns })}
                        />
                        <NumberField
                            label="Tile size (px)"
                            min={64}
                            max={512}
                            value={sheet.tile}
                            onChange={(tile) => changeSheet({ tile })}
                        />
                        <Check
                            label="Filename captions"
                            checked={sheet.captions}
                            onChange={(captions) => changeSheet({ captions })}
                        />
                        <BarSelect
                            label="Background"
                            value={sheet.background}
                            options={[
                                { value: '#ffffff', label: 'White' },
                                { value: '#172033', label: 'Dark' },
                            ]}
                            onChange={(background) => changeSheet({ background })}
                        />
                    </>
                )}
            </Bar>
        </div>
    );
}
