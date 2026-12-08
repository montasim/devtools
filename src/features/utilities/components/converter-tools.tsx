import { useState } from 'react';

import { Input } from '@/components/ui/input';
import { htmlToJsx } from '@/features/json/engine/html-to-jsx';
import { svgToCss } from '@/features/json/engine/svg-to-css';
import type { TaskId } from '@/features/json/tasks/registry';
import { BarSelect } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import { checksum, CRC_PRESETS, type CrcPreset, luhnResult } from '../checksum';
import ConversionWorkspace from './conversion-workspace';

export default function ConverterTools({
    task,
    operation,
}: {
    task: TaskId;
    operation: Operation;
}) {
    const [component, setComponent] = useState(false);
    const [componentName, setName] = useState('Component');
    const [optimize, setOptimize] = useState(true);
    const [encoding, setEncoding] = useState<'text' | 'hex'>('text');
    const [preset, setPreset] = useState<CrcPreset>('CRC-32/ISO-HDLC');
    const [luhnMode, setLuhnMode] = useState<'generate' | 'validate'>('generate');
    const { clear } = operation;

    switch (task) {
        case 'html-jsx':
            return (
                <ConversionWorkspace
                    task={task}
                    operation={operation}
                    inputLabel="HTML"
                    resultLabel="JSX"
                    placeholder="Paste HTML markup"
                    settings={
                        <>
                            <label className="flex items-center gap-2 text-xs">
                                <input
                                    type="checkbox"
                                    checked={component}
                                    onChange={(event) => {
                                        setComponent(event.target.checked);
                                        clear();
                                    }}
                                />
                                Wrap in component
                            </label>
                            {component && (
                                <label className="flex items-center gap-2 text-xs">
                                    Component name
                                    <Input
                                        className="h-8 w-36"
                                        value={componentName}
                                        onChange={(event) => {
                                            setName(event.target.value);
                                            clear();
                                        }}
                                    />
                                </label>
                            )}
                        </>
                    }
                    run={(input) => {
                        const result = htmlToJsx(input, { component, componentName });
                        if (!result.ok) throw new Error(result.error);
                        if (!result.value)
                            throw new Error('This input contains no JSX elements or text.');
                        return {
                            cards: [
                                { label: 'JSX', text: result.value },
                                ...(result.handlers
                                    ? [
                                          {
                                              label: 'Inline handlers replaced',
                                              text: String(result.handlers),
                                          },
                                      ]
                                    : []),
                            ],
                            text: result.value,
                            file: 'converted.jsx',
                        };
                    }}
                />
            );
        case 'svg-css':
            return (
                <ConversionWorkspace
                    task={task}
                    operation={operation}
                    inputLabel="SVG"
                    resultLabel="CSS and data URIs"
                    placeholder="Paste SVG markup"
                    accept=".svg,image/svg+xml"
                    maxFileBytes={500_000}
                    settings={
                        <label className="flex items-center gap-2 text-xs">
                            <input
                                type="checkbox"
                                checked={optimize}
                                onChange={(event) => {
                                    setOptimize(event.target.checked);
                                    clear();
                                }}
                            />
                            Optimize SVG
                        </label>
                    }
                    run={async (input, file) => {
                        if (file && file.size > 500_000)
                            throw new Error('Choose an SVG smaller than 500 KB.');
                        const result = await svgToCss(file ? await file.text() : input, optimize);
                        const bytes = (value: string) =>
                            new TextEncoder().encode(value).byteLength.toLocaleString() + ' B';
                        return {
                            cards: [
                                { label: 'CSS background', text: result.backgroundCss },
                                { label: 'CSS mask', text: result.maskCss },
                                { label: 'HTML image', text: result.imgTag },
                                {
                                    label: 'Percent-encoded URI · ' + bytes(result.miniDataUri),
                                    text: result.miniDataUri,
                                },
                                {
                                    label: 'Base64 URI · ' + bytes(result.base64DataUri),
                                    text: result.base64DataUri,
                                },
                                ...result.notes.map((text, index) => ({
                                    label: 'Note ' + (index + 1),
                                    text,
                                })),
                            ],
                            text: result.backgroundCss + '\n' + result.maskCss,
                            file: 'svg-image.css',
                        };
                    }}
                    render={(report) => (
                        <div className="sec-cascade">
                            <img
                                src={report.cards[3]?.text}
                                alt="Converted SVG preview"
                                className="m-4 max-h-40 max-w-[75%]"
                            />
                            {report.cards.map(({ label, text }) => (
                                <section className="border-t p-4" key={label}>
                                    <h3 className="text-xs font-medium">{label}</h3>
                                    <pre className="mt-2 whitespace-pre-wrap break-all text-sm">
                                        {text}
                                    </pre>
                                </section>
                            ))}
                        </div>
                    )}
                />
            );
        case 'check-luhn':
            return (
                <ConversionWorkspace
                    task={task}
                    operation={operation}
                    inputLabel="Digits"
                    resultLabel="Luhn result"
                    placeholder="Enter a sequence of digits"
                    actionLabel="Calculate"
                    settings={
                        <BarSelect
                            label="Mode"
                            guide="checksum-options"
                            value={luhnMode}
                            options={[
                                { value: 'generate', label: 'Generate check digit' },
                                { value: 'validate', label: 'Validate' },
                            ]}
                            onChange={(value) => {
                                setLuhnMode(value);
                                clear();
                            }}
                        />
                    }
                    run={(input) => {
                        const result = luhnResult(input, luhnMode);
                        const digits = input.trim().replace(/[ -]/g, '');
                        return {
                            cards:
                                result.checkDigit !== undefined
                                    ? [
                                          { label: 'Check digit', text: result.checkDigit },
                                          {
                                              label: 'Full number',
                                              text: digits + result.checkDigit,
                                          },
                                      ]
                                    : [
                                          {
                                              label: 'Luhn check',
                                              text: result.valid
                                                  ? 'Valid: the last digit is the right check digit.'
                                                  : 'Not valid: the last digit is not the right check digit.',
                                          },
                                      ],
                            file: 'luhn.txt',
                        };
                    }}
                />
            );
        default:
            return (
                <ConversionWorkspace
                    task={task}
                    operation={operation}
                    inputLabel="Text or hex"
                    resultLabel="Checksum"
                    placeholder="Paste text or hex, or import a file"
                    actionLabel="Calculate"
                    accept="*"
                    maxFileBytes={50_000_000}
                    allowEmpty
                    settings={
                        <>
                            <BarSelect
                                label="Preset"
                                guide="checksum-options"
                                hideLabel
                                value={preset}
                                options={Object.keys(CRC_PRESETS).map((value) => ({
                                    value: value as CrcPreset,
                                    label: value,
                                }))}
                                onChange={(value) => {
                                    setPreset(value);
                                    clear();
                                }}
                            />
                            <BarSelect
                                label="Encoding"
                                hideLabel
                                value={encoding}
                                options={[
                                    { value: 'text', label: 'UTF-8' },
                                    { value: 'hex', label: 'Hex' },
                                ]}
                                onChange={(value) => {
                                    setEncoding(value);
                                    clear();
                                }}
                            />
                        </>
                    }
                    run={async (input, file) => {
                        if (file && file.size > 50_000_000)
                            throw new Error('Choose a file smaller than 50 MB.');
                        const result = checksum(
                            file ? new Uint8Array(await file.arrayBuffer()) : input,
                            preset,
                            encoding,
                        );
                        return {
                            cards: [
                                { label: preset, text: result.checksum },
                                { label: 'Input size', text: result.bytes + ' bytes' },
                            ],
                            text: result.checksum,
                            file: 'checksum.txt',
                        };
                    }}
                />
            );
    }
}
