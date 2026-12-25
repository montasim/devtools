import { Delete02Icon, PlayIcon, Search01Icon, StopIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { ControlRow } from '@/components/ui/figures';
import { ExplorerFile, ExplorerItem } from '@/components/ui/ide';
import { Input } from '@/components/ui/input';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import type { PlaygroundState } from '@/hooks/use-playground';
import type { Sandbox } from '@/hooks/use-sandbox';
import { outlineOf, searchFiles, type FileKey } from '@/lib/playground/files';
import { libraryName } from '@/lib/playground/page';
import { LOOP_SECONDS } from '@/lib/playground/prelude';
import { dateLocale, t } from '@/lib/language';

const MOST_FOUND = 100;

export function PlaygroundPanel({
    playground,
    sandbox,
    onRun,
    onJump,
}: {
    playground: PlaygroundState;
    sandbox: Sandbox;
    onRun: () => void;
    onJump: (file: FileKey, line: number) => void;
}) {
    const { files, file, code, libraries } = playground;
    const { run, count } = sandbox;
    const [search, setSearch] = useState('');
    const [asked, setAsked] = useState('');
    const [refused, setRefused] = useState(false);
    const found = searchFiles(files, code, search);
    const outline = file ? outlineOf(file.key, code[file.key]) : [];
    const add = () => {
        const added = playground.addLibrary(asked);
        setRefused(!added);
        if (added) setAsked('');
    };
    return (
        <>
            <InspectorSection title="Run">
                <ControlRow>
                    <Button size="sm" disabled={playground.empty} onClick={onRun}>
                        <HugeiconsIcon icon={PlayIcon} />
                        {t('Run')}
                    </Button>
                    {run && run.status !== 'stopped' ? (
                        <Button size="sm" variant="outline" onClick={sandbox.stop}>
                            <HugeiconsIcon icon={StopIcon} />
                            {t('Stop')}
                        </Button>
                    ) : null}
                </ControlRow>
                {run ? (
                    <>
                        <KeyValue label="Last run">
                            {new Date(run.at).toLocaleTimeString(dateLocale(), {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                            })}
                        </KeyValue>
                        <KeyValue label="Took">
                            {run.ms === undefined
                                ? run.status === 'stopped'
                                    ? t('Stopped')
                                    : t('Running')
                                : `${run.ms < 10 ? run.ms.toFixed(1) : Math.round(run.ms)} ms`}
                        </KeyValue>
                        <KeyValue label="Runs">{String(count)}</KeyValue>
                    </>
                ) : null}
                <ExplorerItem>
                    {t('Runs in a sandbox with no network. A loop is stopped after')} {LOOP_SECONDS}{' '}
                    {t('seconds.')}
                </ExplorerItem>
                {playground.formatError ? (
                    <StatusNote tone="danger">{playground.formatError}</StatusNote>
                ) : null}
            </InspectorSection>
            <InspectorSection title="Files">
                {files.map(({ key, name, color }) => (
                    <ExplorerFile
                        key={key}
                        color={color}
                        active={key === file?.key}
                        onClick={() => playground.open(key)}
                    >
                        {name}
                    </ExplorerFile>
                ))}
            </InspectorSection>
            <InspectorSection title="Search">
                <Input
                    icon={Search01Icon}
                    width="full"
                    placeholder={files.length > 1 ? t('Find in every file') : t('Find in the file')}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    aria-label={t('Search in files')}
                />
                {found.slice(0, MOST_FOUND).map(({ key, name, line, text }) => (
                    <ExplorerItem key={`${key}:${line}`} onClick={() => onJump(key, line)}>
                        {name}:{line} · {text}
                    </ExplorerItem>
                ))}
                {found.length > MOST_FOUND ? (
                    <ExplorerItem>
                        {(found.length - MOST_FOUND).toLocaleString('en')} {t('more lines')}
                    </ExplorerItem>
                ) : null}
                {search.trim() && !found.length ? (
                    <ExplorerItem>
                        {t('No line contains “')}
                        {search.trim()}”
                    </ExplorerItem>
                ) : null}
            </InspectorSection>
            <InspectorSection title="Outline">
                {outline.length ? (
                    outline.map(({ name, line }) => (
                        <ExplorerItem
                            key={`${name}:${line}`}
                            onClick={() => file && onJump(file.key, line)}
                        >
                            {name}
                        </ExplorerItem>
                    ))
                ) : (
                    <ExplorerItem>
                        {file?.key === 'js'
                            ? t('Functions, classes and variables show here')
                            : file?.key === 'css'
                              ? t('Selectors show here')
                              : t('Headings, sections and ids show here')}
                    </ExplorerItem>
                )}
            </InspectorSection>
            <InspectorSection title="Libraries">
                {libraries.map((url) => (
                    <ControlRow key={url}>
                        <ExplorerItem>{libraryName(url)}</ExplorerItem>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t('Remove {{a}}', { a: libraryName(url) })}
                            onClick={() => playground.removeLibrary(url)}
                        >
                            <HugeiconsIcon icon={Delete02Icon} />
                        </Button>
                    </ControlRow>
                ))}
                <Input
                    width="full"
                    aria-label={t('Library to add')}
                    placeholder={t('npm name or https address')}
                    value={asked}
                    aria-invalid={refused || undefined}
                    spellCheck={false}
                    onChange={(event) => {
                        setAsked(event.target.value);
                        setRefused(false);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.nativeEvent.isComposing) add();
                    }}
                />
                <ControlRow>
                    <Button variant="outline" size="sm" disabled={!asked.trim()} onClick={add}>
                        {t('Add library')}
                    </Button>
                </ControlRow>
                {refused ? (
                    <StatusNote tone="danger">
                        {t('Use a name such as lodash@4 or an address that starts with https://')}
                    </StatusNote>
                ) : (
                    <ExplorerItem>
                        {t('Names load from cdn.jsdelivr.net when the code runs')}
                    </ExplorerItem>
                )}
            </InspectorSection>
        </>
    );
}
