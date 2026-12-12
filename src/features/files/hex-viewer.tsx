import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import { downloadFile } from '@/features/security/components/local-file-page';
import { ToolError } from '@/features/security/components/security-results';
import { BarSelect, Motion, SplitDownload } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { StatusNote } from '@/features/security/components/split-mode';
import { Segmented } from '@/components/ui/segmented';
import { InspectorSection, KeyValue, ModeLayout, StatusSpacer } from '@/components/workspace/mode';
import { formatBytes } from '@/features/json/engine/inspect';

import { findBytes, HEX_PAGE, hexLines, inspectOffset, searchBytes } from './hex';
import type { FileRow } from './file-operations';

export function HexViewer({ file, onReplace }: { file: File; onReplace: () => void }) {
    const [offset, setOffset] = useState(0);
    const [address, setAddress] = useState('0');
    const [query, setQuery] = useState('');
    const [mode, setMode] = useState<'hex' | 'text'>('hex');
    const [order, setOrder] = useState<'little' | 'big'>('little');
    const [match, setMatch] = useState<number>();
    const [missing, setMissing] = useState(false);
    const [error, setError] = useState('');
    const [searching, setSearching] = useState(false);
    const [page, setPage] = useState<{
        offset: number;
        text: string;
        values: FileRow[];
        order: string;
    }>();
    const activeSearch = useRef<AbortController>(null);
    const start = Math.floor(offset / HEX_PAGE) * HEX_PAGE;

    useEffect(() => {
        let active = true;
        void Promise.all([
            file.slice(start, start + HEX_PAGE).arrayBuffer(),
            inspectOffset(file, offset, order === 'little'),
        ]).then(
            ([bytes, values]) => {
                if (active)
                    setPage({
                        offset,
                        text: hexLines(new Uint8Array(bytes), start),
                        values,
                        order,
                    });
            },
            () => {
                if (active) setError('The browser could not read these bytes.');
            },
        );
        return () => {
            active = false;
        };
    }, [file, offset, order, start]);
    useEffect(() => () => activeSearch.current?.abort(), []);

    function jump(next: number) {
        setOffset(next);
        setAddress(next.toString(16));
    }

    function goto(event: React.FormEvent) {
        event.preventDefault();
        const input = address.replace(/^0x/i, '').trim();
        const next = Number.parseInt(input, 16);
        if (!/^[0-9a-f]+$/i.test(input) || !Number.isSafeInteger(next) || next >= file.size) {
            setError('Enter a hex offset within the file.');
            return;
        }
        setError('');
        jump(next);
    }

    function clearSearch() {
        activeSearch.current?.abort();
        setSearching(false);
        setMatch(undefined);
        setMissing(false);
        setError('');
    }

    async function search(event: React.FormEvent) {
        event.preventDefault();
        if (searching || !query || !file.size) return;
        const work = new AbortController();
        activeSearch.current = work;
        setSearching(true);
        setMissing(false);
        setError('');
        try {
            const needle = searchBytes(query, mode);
            const found = await findBytes(
                file,
                needle,
                match === undefined || missing ? 0 : match + 1,
                work.signal,
            );
            if (work.signal.aborted) return;
            if (found === undefined) setMissing(true);
            else {
                setMatch(found);
                jump(found);
            }
        } catch (error) {
            if (!work.signal.aborted) setError((error as Error).message);
        } finally {
            if (!work.signal.aborted) setSearching(false);
        }
    }

    const current = page?.offset === offset && page.order === order ? page : undefined;
    const text = current?.text ?? '';
    const signature = text.split('\n')[0]?.slice(10, 21).toUpperCase() ?? '';
    // The spec's hex mode: find and go-to in the strip, the bytes on the canvas, the selected
    // offset read as numbers and the file in the inspector, the position in the status bar
    return (
        <div data-enter-group className="flex h-full min-h-[420px] flex-col">
            <ModeLayout
                sheet="Selection"
                options={
                    <div
                        data-guide="files-settings"
                        className="flex min-w-0 flex-1 items-center gap-2"
                    >
                        <form onSubmit={search} className="flex items-center gap-2">
                            <Input
                                aria-label="Find bytes or text"
                                placeholder={
                                    mode === 'hex' ? 'Find bytes, e.g. 50 4B' : 'Find text'
                                }
                                value={query}
                                maxLength={3072}
                                className="h-8 w-48"
                                onChange={(event) => {
                                    clearSearch();
                                    setQuery(event.target.value);
                                }}
                            />
                            <Segmented
                                variant="spec"
                                ariaLabel="Search as"
                                value={mode}
                                onChange={(value) => {
                                    clearSearch();
                                    setMode(value);
                                }}
                                items={[
                                    { value: 'hex', label: 'Hex' },
                                    { value: 'text', label: 'Text' },
                                ]}
                            />
                            <Button
                                type="submit"
                                variant="outline"
                                size="sm"
                                disabled={!query || !file.size || searching}
                            >
                                {match === undefined || missing ? 'Find' : 'Find next'}
                            </Button>
                        </form>
                        <form onSubmit={goto} className="flex items-center gap-2">
                            <label className="flex items-center gap-2 text-xs font-medium">
                                Go to
                                <Input
                                    aria-label="Offset (hex)"
                                    value={address}
                                    onChange={(event) => setAddress(event.target.value)}
                                    className="h-8 w-24 font-mono"
                                    maxLength={16}
                                />
                            </label>
                            <Button type="submit" variant="outline" size="sm" disabled={!file.size}>
                                Go
                            </Button>
                        </form>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={!start}
                            onClick={() => jump(Math.max(0, start - HEX_PAGE))}
                        >
                            Previous
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={start + HEX_PAGE >= file.size}
                            onClick={() => jump(start + HEX_PAGE)}
                        >
                            Next
                        </Button>
                        <span className="ml-auto flex items-center gap-2">
                            <Button variant="outline" size="sm" onClick={onReplace}>
                                Change file
                            </Button>
                            {text && (
                                <>
                                    <CopyChip text={text} what="hex page" />
                                    <SplitDownload
                                        formats={[
                                            downloadFile(
                                                new File([text + '\n'], 'hex-page.txt', {
                                                    type: 'text/plain',
                                                }),
                                            ),
                                        ]}
                                    />
                                </>
                            )}
                        </span>
                    </div>
                }
                inspector={
                    <>
                        <InspectorSection title={'Offset 0x' + offset.toString(16)}>
                            <BarSelect
                                label="Byte order"
                                value={order}
                                options={[
                                    { value: 'little', label: 'Little-endian' },
                                    { value: 'big', label: 'Big-endian' },
                                ]}
                                onChange={setOrder}
                            />
                            {current?.values.map(({ name, detail }) => (
                                <KeyValue key={name} name={name}>
                                    <span className="font-mono wrap-anywhere">{detail}</span>
                                </KeyValue>
                            ))}
                        </InspectorSection>
                        <InspectorSection title="File">
                            <KeyValue name="Name">
                                <span className="wrap-anywhere">{file.name}</span>
                            </KeyValue>
                            <KeyValue name="Size">{file.size.toLocaleString()} bytes</KeyValue>
                            {file.type && <KeyValue name="Type">{file.type}</KeyValue>}
                            {start === 0 && signature && (
                                <KeyValue name="Signature">
                                    <span className="font-mono">{signature}</span>
                                </KeyValue>
                            )}
                        </InspectorSection>
                    </>
                }
                status={
                    <>
                        {error ? (
                            <StatusNote tone="err">{error}</StatusNote>
                        ) : (
                            <StatusNote>Offset 0x{offset.toString(16)}</StatusNote>
                        )}
                        {file.size > 0 && (
                            <span>
                                Bytes {start.toLocaleString()}–
                                {(Math.min(start + HEX_PAGE, file.size) - 1).toLocaleString()}
                            </span>
                        )}
                        {match !== undefined && <span>Match at 0x{match.toString(16)}</span>}
                        <StatusSpacer />
                        <span>{formatBytes(file.size)}</span>
                    </>
                }
            >
                <section
                    data-guide="files-result"
                    aria-label="Hex and ASCII"
                    className="panel-scroll flex min-h-0 flex-1 flex-col overflow-auto"
                >
                    {error && (
                        <div className="p-3">
                            <ToolError message={error} />
                        </div>
                    )}
                    {missing && (
                        <NoMatches title="No more matching bytes">
                            Try another query or search again from the start.
                        </NoMatches>
                    )}
                    {searching || !current ? (
                        <WorkSkeleton
                            kind="hash"
                            label={searching ? 'Searching file' : 'Reading bytes'}
                        />
                    ) : (
                        <Motion motionKey={String(start)}>
                            {text ? (
                                <pre className="overflow-x-auto p-4 font-mono text-xs leading-6">
                                    {text}
                                </pre>
                            ) : (
                                <NoMatches title="This file is empty">
                                    Choose a file containing bytes to inspect.
                                </NoMatches>
                            )}
                        </Motion>
                    )}
                </section>
            </ModeLayout>
        </div>
    );
}
