import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { downloadLine } from '@/components/ui/model-consent-dialog';
import {
    OverlayLayout,
    OverlayPills,
    OverlayText,
    ShareLinkPreview,
} from '@/components/ui/overlays';
import { StripBar } from '@/components/ui/work-card';
import { fileFrom, textFile, type FileChoice } from '@/lib/drive-files';
import {
    connectDrive,
    prepareDrive,
    shareInDrive,
    stopInDrive,
    type DriveFile,
} from '@/lib/google-drive';
import { t } from '@/lib/language';

type Step = 'idle' | 'sign-in' | 'upload' | 'stop';

const COPIED = 'Copied · anyone with the link · kept in your Google Drive';
const MADE = 'Anyone with the link · kept in your Google Drive';
const PRIVATE = 'Not public · kept in your Google Drive';

const reasonOf = (error: unknown) =>
    error instanceof Error ? error.message : 'Google Drive didn’t accept the file.';

const wasCancelled = (error: unknown) =>
    error instanceof DOMException && error.name === 'AbortError';

export function ShareDrive({
    title,
    choices,
    text,
    secretsChoice,
    made,
    onMade,
    onClose,
    onlyYou = false,
}: {
    title: string;
    choices: FileChoice[];
    text?: string;
    secretsChoice: ReactNode;
    made: DriveFile | null;
    onMade: (file: DriveFile | null) => void;
    onClose: () => void;
    onlyYou?: boolean;
}) {
    const [loaded, setLoaded] = useState(false);
    const [step, setStep] = useState<Step>('idle');
    const [picked, setPicked] = useState(choices[0]?.label ?? '');
    const [sent, setSent] = useState({ done: 0, total: 0 });
    const [problem, setProblem] = useState('');
    const [copied, setCopied] = useState(false);
    const work = useRef<AbortController | null>(null);
    const choice = choices.find((one) => one.label === picked) ?? choices[0];

    const prepare = () => {
        setProblem('');
        void prepareDrive().then(
            () => setLoaded(true),
            (error: unknown) => setProblem(reasonOf(error)),
        );
    };
    useEffect(() => {
        let live = true;
        void prepareDrive().then(
            () => live && setLoaded(true),
            (error: unknown) => live && setProblem(reasonOf(error)),
        );
        return () => {
            live = false;
            work.current?.abort();
        };
    }, []);

    const copy = (url: string) =>
        navigator.clipboard.writeText(url).then(
            () => setCopied(true),
            () => setCopied(false),
        );

    const upload = async () => {
        const controller = new AbortController();
        work.current = controller;
        setProblem('');
        setStep('sign-in');
        try {
            const access = await connectDrive(controller.signal);
            controller.signal.throwIfAborted();
            setSent({ done: 0, total: 0 });
            setStep('upload');
            const file =
                text === undefined && choice
                    ? await fileFrom(choice, title)
                    : textFile(title, text ?? '');
            const shared = await shareInDrive(
                file,
                access,
                (done, total) => setSent({ done, total }),
                controller.signal,
                onlyYou,
            );
            controller.signal.throwIfAborted();
            onMade(shared);
            if (shared.permission) await copy(shared.url);
        } catch (error) {
            if (!wasCancelled(error)) setProblem(reasonOf(error));
        } finally {
            if (work.current === controller) setStep('idle');
        }
    };

    const cancel = () => {
        work.current?.abort();
        work.current = null;
        setStep('idle');
    };

    const stop = async () => {
        if (!made) return;
        setProblem('');
        setStep('stop');
        try {
            await stopInDrive(made);
            onMade(null);
            setCopied(false);
        } catch (error) {
            setProblem(reasonOf(error));
        } finally {
            setStep('idle');
        }
    };

    const trouble = problem ? <OverlayText kind="muted-xs">{problem}</OverlayText> : null;

    if (made && onlyYou)
        return (
            <>
                <OverlayText>
                    {t(
                        'Saved to the DevTools folder in your Google Drive. It’s private unless you share that folder.',
                    )}
                </OverlayText>
                <OverlayLayout>
                    <OverlayText kind="spacer" />
                    <Button onClick={() => window.open(made.url, '_blank', 'noopener')}>
                        {t('Open in Google Drive')}
                    </Button>
                    <Button variant="primary" onClick={onClose}>
                        {t('Done')}
                    </Button>
                </OverlayLayout>
            </>
        );

    if (made)
        return (
            <>
                {trouble}
                <ShareLinkPreview
                    url={made.url}
                    note={made.permission ? (copied ? COPIED : MADE) : PRIVATE}
                    change={made.permission ? t('Stop link') : t('Open in Google Drive')}
                    onCopy={() => void copy(made.url)}
                    onChange={() =>
                        made.permission ? void stop() : window.open(made.url, '_blank', 'noopener')
                    }
                />
                <OverlayText kind="muted-xs">
                    {made.permission
                        ? t('Stopping the link keeps the file in your Google Drive.')
                        : t(
                              'The file was uploaded, but Google didn’t make it public. Your account may not allow public links. Share it with people in Google Drive.',
                          )}
                </OverlayText>
                <OverlayLayout>
                    <OverlayText kind="spacer" />
                    <Button variant="primary" onClick={onClose}>
                        {t('Done')}
                    </Button>
                </OverlayLayout>
            </>
        );

    if (step !== 'idle')
        return (
            <>
                <StripBar
                    fraction={step === 'upload' && sent.total ? sent.done / sent.total : undefined}
                />
                <OverlayLayout>
                    <OverlayText kind="muted-xs">
                        {step === 'sign-in'
                            ? t('Continue in the Google window…')
                            : sent.total
                              ? downloadLine(sent)
                              : t('Preparing the file…')}
                    </OverlayText>
                    <OverlayText kind="spacer" />
                    <Button onClick={cancel}>{t('Cancel')}</Button>
                </OverlayLayout>
            </>
        );

    return (
        <>
            {trouble}
            <OverlayText kind="muted-xs">
                {onlyYou
                    ? t(
                          'Uploads the file from this device to the DevTools folder in your own Google Drive. It’s private unless you share that folder.',
                      )
                    : t(
                          'Uploads the file from this device to the DevTools folder in your own Google Drive and makes a link anyone can open. It stays there until you delete it.',
                      )}
            </OverlayText>
            {text === undefined && choices.length > 1 ? (
                <OverlayPills
                    label="File type"
                    options={choices.map((one) => one.label)}
                    value={choice?.label ?? ''}
                    onChange={setPicked}
                />
            ) : null}
            {secretsChoice}
            <OverlayLayout>
                <OverlayText kind="spacer" />
                <Button
                    variant="primary"
                    disabled={!loaded && !problem}
                    onClick={() => (loaded ? void upload() : prepare())}
                >
                    {!loaded && problem
                        ? t('Try again')
                        : onlyYou
                          ? t('Save')
                          : t('Upload and create link')}
                </Button>
            </OverlayLayout>
        </>
    );
}
