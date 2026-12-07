import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import { downloadFile } from '@/features/security/components/local-file-page';
import { Bar } from '@/features/security/components/layout';
import { ToolError } from '@/features/security/components/security-results';
import {
    BarSelect,
    Motion,
    Panel,
    SplitDownload,
} from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { FileField } from './file-settings';
import { findBytes, HEX_PAGE, hexLines, inspectOffset, searchBytes } from './hex';
import type { FileRow } from './file-operations';

export function HexViewer({ file }: { file: File }) {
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
    return (
        <Panel
            title="Hex and ASCII"
            fill
            guide="files-result"
            actions={
                text && (
                    <>
                        <CopyChip text={text} what="hex page" />
                        <SplitDownload
                            formats={[
                                downloadFile(
                                    new File([text + '\n'], 'hex-page.txt', { type: 'text/plain' }),
                                ),
                            ]}
                        />
                    </>
                )
            }
        >
            <div data-guide="files-settings">
                <form onSubmit={search}>
                    <Bar
                        actions={
                            <Button
                                type="submit"
                                variant="outline"
                                size="sm"
                                disabled={!query || !file.size || searching}
                            >
                                {match === undefined || missing ? 'Find' : 'Find next'}
                            </Button>
                        }
                    >
                        <BarSelect
                            label="Search as"
                            value={mode}
                            options={[
                                { value: 'hex', label: 'Hex' },
                                { value: 'text', label: 'UTF-8 text' },
                            ]}
                            onChange={(value) => {
                                clearSearch();
                                setMode(value);
                            }}
                        />
                        <Input
                            aria-label="Search bytes"
                            placeholder={mode === 'hex' ? '50 4B' : 'Search text'}
                            value={query}
                            maxLength={3072}
                            className="w-40 max-w-full"
                            onChange={(event) => {
                                clearSearch();
                                setQuery(event.target.value);
                            }}
                        />
                    </Bar>
                </form>
                <form onSubmit={goto}>
                    <Bar>
                        <FileField label="Offset (hex)">
                            <Input
                                value={address}
                                onChange={(event) => setAddress(event.target.value)}
                                className="w-28"
                                maxLength={16}
                            />
                        </FileField>
                        <Button type="submit" variant="outline" size="sm" disabled={!file.size}>
                            Go
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!start}
                            onClick={() => jump(Math.max(0, start - HEX_PAGE))}
                        >
                            Previous
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={start + HEX_PAGE >= file.size}
                            onClick={() => jump(start + HEX_PAGE)}
                        >
                            Next
                        </Button>
                    </Bar>
                </form>
            </div>
            {error && <ToolError message={error} />}
            {missing && (
                <NoMatches title="No more matching bytes">
                    Try another query or search again from the start.
                </NoMatches>
            )}
            {searching || !current ? (
                <WorkSkeleton kind="hash" label={searching ? 'Searching file' : 'Reading bytes'} />
            ) : (
                <Motion motionKey={String(start)}>
                    {text ? (
                        <>
                            <p className="px-4 pt-3 text-xs text-slate-500">
                                Bytes {start.toLocaleString()}–
                                {(Math.min(start + HEX_PAGE, file.size) - 1).toLocaleString()} of{' '}
                                {file.size.toLocaleString()}
                                {match !== undefined && ' · Match at 0x' + match.toString(16)}
                            </p>
                            <pre className="overflow-x-auto p-4 font-mono text-xs leading-6">
                                {text}
                            </pre>
                            <div className="border-t border-slate-200 px-4 py-3 dark:border-white/10">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-sm font-medium">
                                        Inspect 0x{offset.toString(16)}
                                    </h3>
                                    <BarSelect
                                        label="Byte order"
                                        value={order}
                                        options={[
                                            { value: 'little', label: 'Little-endian' },
                                            { value: 'big', label: 'Big-endian' },
                                        ]}
                                        onChange={setOrder}
                                    />
                                </div>
                                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                                    {current.values.map(({ name, detail }) => (
                                        <div key={name} className="contents">
                                            <dt>{name}</dt>
                                            <dd className="wrap-anywhere font-mono">{detail}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                        </>
                    ) : (
                        <NoMatches title="This file is empty">
                            Choose a file containing bytes to inspect.
                        </NoMatches>
                    )}
                </Motion>
            )}
        </Panel>
    );
}
