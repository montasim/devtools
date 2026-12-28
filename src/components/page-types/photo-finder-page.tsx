import { FolderSearchIcon, UserSearch01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { FilesSavedPage } from '@/components/page-types/files-saved-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PhotoFinderDetails } from '@/components/page-types/photo-finder-details';
import { PhotoFinderNeeds } from '@/components/page-types/photo-finder-needs';
import { PhotoFinderMain } from '@/components/page-types/photo-finder-main';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Pane, StatusNote } from '@/components/ui/code';
import { NoMatch } from '@/components/ui/launcher';
import { DropZone } from '@/components/ui/state';
import { BarSpacer, ZoomControl } from '@/components/ui/workspace';
import { useDroppedFiles } from '@/hooks/use-dropped-files';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { problemOf, runMessage } from '@/hooks/use-tool-run';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { ArrowLeft02Icon } from '@/lib/arrow-icons';
import { downloadBlob } from '@/lib/download';
import { chosenLabel, commonFolder, pathOf, pickFolder } from '@/lib/file-paths';
import { t } from '@/lib/language';
import { useChosenFiles } from '@/stores/chosen-files';
import { usePersonRun } from '@/hooks/use-person-run';
import { choosePerson, saveFoundPhotos } from '@/lib/person-photo';
import { useSavedReports } from '@/stores/saved-reports';
import { foundLine, noPhotos, PERSON_FINDER } from '@/tools/images/person-finder';

const PHOTOS = 'image/*,.heic,.heif,.avif';

const countOf = (count: number) => (count === 1 ? t('1 photo') : t('{{a}} photos', { a: count }));
const photosLine = (photos: File[]) =>
    photos.length === 1 || commonFolder(photos.map(pathOf))
        ? [chosenLabel(photos), countOf(photos.length)].join(' · ')
        : countOf(photos.length);
const choosePhotos = (files: File[]) => useChosenFiles.getState().choose(PERSON_FINDER, files);
const pickPerson = () =>
    new Promise<boolean>((resolve) =>
        pickFile(
            (files) => {
                choosePerson(files);
                resolve(true);
            },
            false,
            PHOTOS,
        ),
    );

const FOLDER_DROP = {
    icon: FolderSearchIcon,
    title: '1. Add the photos to search',
    detail: 'A folder or several photos, such as everything from an event. In step 2, you add one photo of the person to find.',
    action: 'Choose photos',
    limit: 'Folders inside it are searched too',
    folder: 'Choose folder',
    multiple: true,
    onFiles: choosePhotos,
    onChoose: () =>
        new Promise<boolean>((resolve) =>
            pickFile(
                (files) => {
                    choosePhotos(files);
                    resolve(true);
                },
                true,
                PHOTOS,
            ),
        ),
    onFolder: () =>
        new Promise<boolean>((resolve) =>
            pickFolder((files) => {
                choosePhotos(files);
                resolve(true);
            }),
        ),
};

const REST_DROP = {
    ...FOLDER_DROP,
    detail: 'The person’s photo is ready. Now add a folder or several photos to look for them in.',
};

const PERSON_DROP = {
    icon: UserSearch01Icon,
    title: '2. Add one photo of the person to find',
    detail: 'Your photos are searched for this person only. A clear photo of their face from the front works best.',
    action: 'Choose the person’s photo',
    limit: 'JPG, PNG, WebP, AVIF or HEIC',
    onFiles: choosePerson,
    onChoose: pickPerson,
    onUrl: (file: File) => choosePerson([file]),
};

export function PhotoFinderPage({ title = PERSON_FINDER, tasks, state }: PageTypeProps) {
    const { opened, photos, person, run, found } = usePersonRun();
    const savedReport = useSavedReports((store) => store.reports[PERSON_FINDER]);
    useOpenedFiles(PERSON_FINDER);
    const [openFile, setOpenFile] = useState<File>();
    const [fit, setFit] = useState(100);
    const open = found?.matches.find(({ file }) => file === openFile);
    const message =
        opened.length && !photos.length
            ? {
                  ...problemOf(noPhotos()),
                  action: 'Choose another',
                  onAction: () => void FOLDER_DROP.onFolder(),
              }
            : run.error?.action
              ? runMessage(run)
              : {
                    ...runMessage(run),
                    action: 'Choose another',
                    onAction: () => void pickPerson(),
                };
    const states: ToolStates = {
        drop: photos.length ? PERSON_DROP : person ? REST_DROP : FOLDER_DROP,
        work: { title: 'Looking for faces', steps: [{ label: 'Looking for faces', seconds: 5 }] },
        error: message,
        warning: { title: 'Check the photos', detail: 'Some of them can’t be used.' },
    };
    const shownState =
        state && state !== 'ready'
            ? state
            : !opened.length
              ? 'empty'
              : !photos.length || run.status === 'error'
                ? 'error'
                : run.status === 'work' && !found
                  ? 'work'
                  : 'ready';
    useDroppedFiles(shownState === 'ready' || shownState === 'work', (files) =>
        files.length === 1 ? choosePerson(files) : choosePhotos(files),
    );
    if (savedReport && !opened.length)
        return (
            <FilesSavedPage id={PERSON_FINDER} saved={savedReport} title={title} tasks={tasks} />
        );
    const matches = run.status === 'ready' ? (found?.matches ?? []) : [];
    return (
        <ToolWorkspace
            run={run}
            state={shownState}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={
                opened.length
                    ? {
                          name: chosenLabel(opened),
                          detail: countOf(photos.length),
                          icon: FolderSearchIcon,
                          onRemove: () => choosePerson([]),
                      }
                    : undefined
            }
            exactFormats
            settingsFirst
            keepInspector
            needed={
                <PhotoFinderNeeds
                    chosen={photos.length ? photosLine(photos) : undefined}
                    person={person}
                    faces={found?.personFaces ?? 0}
                    onFolder={() => void FOLDER_DROP.onFolder()}
                    onPhotos={() => void FOLDER_DROP.onChoose()}
                    onPerson={() => void pickPerson()}
                />
            }
            fitPercent={fit}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    ...(open && matches.length
                        ? [
                              {
                                  label: 'This photo',
                                  onSelect: () => downloadBlob(open.file.name, open.file),
                              },
                          ]
                        : []),
                    ...(matches.length
                        ? [
                              {
                                  label: 'Found photos (.zip)',
                                  onSelect: () => saveFoundPhotos(matches),
                              },
                          ]
                        : []),
                ],
            }}
            main={(size) => {
                if (!photos.length) return <DropZone {...(person ? REST_DROP : FOLDER_DROP)} />;
                if (run.error?.consent)
                    return (
                        <NoMatch
                            icon={UserSearch01Icon}
                            title="The photos and the person are ready"
                            detail="Download the face matcher to start the search."
                        />
                    );
                if (!person || run.status === 'error') return <DropZone {...PERSON_DROP} />;
                return found ? (
                    <Pane
                        title={open?.path ?? countOf(found.matches.length)}
                        titleSize="xs"
                        lead={
                            open ? (
                                <Button size="sm" onClick={() => setOpenFile(undefined)}>
                                    <HugeiconsIcon icon={ArrowLeft02Icon} />
                                    {t('All photos')}
                                </Button>
                            ) : undefined
                        }
                        actions={
                            open ? (
                                <StatusNote>
                                    {t('{{a}} of {{b}}', {
                                        a: found.matches.indexOf(open) + 1,
                                        b: found.matches.length,
                                    })}
                                </StatusNote>
                            ) : undefined
                        }
                    >
                        <PhotoFinderMain
                            matches={found.matches}
                            open={open}
                            size={size}
                            onOpen={({ file }) => setOpenFile(file)}
                            onFit={setFit}
                        />
                    </Pane>
                ) : (
                    <Pane
                        title={t('Searching {{a}}', { a: countOf(photos.length) })}
                        titleSize="xs"
                    >
                        <PhotoFinderMain
                            waiting={photos.length}
                            matches={[]}
                            size={size}
                            onOpen={({ file }) => setOpenFile(file)}
                            onFit={setFit}
                        />
                    </Pane>
                );
            }}
            status={
                found && person && run.status !== 'error' ? (
                    <>
                        {open ? <ZoomControl /> : null}
                        <StatusNote tone={found.matches.length ? 'success' : 'warning'}>
                            {foundLine(found)}
                        </StatusNote>
                        <BarSpacer />
                        <StatusNote>{t('The photos are read on this device')}</StatusNote>
                    </>
                ) : run.status === 'work' ? (
                    <StatusNote>{t('The photos are read on this device')}</StatusNote>
                ) : undefined
            }
            inspectorLabel="Details"
            inspector={
                found ? (
                    <PhotoFinderDetails photos={photos.length} found={found} open={open} />
                ) : undefined
            }
        />
    );
}
