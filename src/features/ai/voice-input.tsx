import { Mic01Icon, StopIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    checkModel,
    downloadMb,
    ensureModel,
    onDevice,
    runModel,
    useModel,
    useModels,
} from '@/features/ai/models';
import { decodeAudio } from '@/features/media/audio-processing';
import { SPEECH_RATE } from '@/features/media/transcribe';
import { speechPieces } from '@/features/media/speech-pieces';
import { clock } from '@/lib/utils';
import { cn } from '@/lib/utils';

/** A spoken request is short: stop by itself after two minutes. */
const MAX_MS = 120_000;

type Voice = 'idle' | 'starting' | 'recording' | 'transcribing';

const canRecord = () =>
    typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/**
 * Speak a request instead of typing it. Moonshine base (English) turns it into text on this device; the
 * first click asks before downloading it. The words land in the message box to check and send.
 */
export function useVoiceInput(onText: (text: string) => void, what = 'request') {
    const model = useModel('voice');
    const runtime = useModels((s) => s.runtime);
    const [voice, setVoice] = useState<Voice>('idle');
    const [asking, setAsking] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [problem, setProblem] = useState('');
    const recorder = useRef<MediaRecorder>(null);
    const work = useRef<AbortController>(null);

    useEffect(() => {
        void checkModel('voice');
        return () => {
            work.current?.abort();
            recorder.current?.stop();
        };
    }, []);
    useEffect(() => {
        if (voice !== 'recording') return;
        const start = performance.now();
        const tick = window.setInterval(() => {
            const ms = performance.now() - start;
            setElapsed(ms);
            if (ms >= MAX_MS) recorder.current?.stop();
        }, 200);
        return () => clearInterval(tick);
    }, [voice]);

    async function record() {
        setProblem('');
        setVoice('starting');
        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
            setVoice('idle');
            return setProblem('Allow the microphone for this site to speak a request.');
        }
        const chunks: Blob[] = [];
        const rec = new MediaRecorder(stream);
        recorder.current = rec;
        rec.ondataavailable = (event) => chunks.push(event.data);
        rec.onstop = async () => {
            for (const track of stream.getTracks()) track.stop();
            recorder.current = null;
            setVoice('transcribing');
            const controller = new AbortController();
            work.current = controller;
            try {
                const audio = await decodeAudio(
                    new Blob(chunks, { type: rec.mimeType }),
                    SPEECH_RATE,
                );
                const mono = audio.channels[0];
                // Pieces of at most 28 s, cut at pauses; a request is usually one piece
                let text = '';
                for (const [from, to] of speechPieces(mono, SPEECH_RATE)) {
                    const piece = await runModel<{ text: string }>('voice', mono.slice(from, to));
                    controller.signal.throwIfAborted();
                    text += ' ' + piece.text;
                }
                text = text.replace(/\s+/g, ' ').trim();
                if (text) onText(text);
                else setProblem('No speech heard. Try again, a little closer to the microphone.');
            } catch (e) {
                if (!controller.signal.aborted)
                    setProblem(e instanceof Error ? e.message : 'Could not turn that into text.');
            } finally {
                setVoice('idle');
            }
        };
        setElapsed(0);
        rec.start();
        setVoice('recording');
    }

    function click() {
        if (voice === 'recording') return recorder.current?.stop();
        if (onDevice(model.status)) return void record();
        setAsking(true);
    }

    async function download() {
        setAsking(false);
        setProblem('');
        try {
            await ensureModel('voice');
            await record(); // they clicked the mic to speak: start as soon as it's here
        } catch {
            setProblem('The speech model download stopped. Try the microphone again.');
        }
    }

    const shown = canRecord() && model.status !== 'unsupported';
    const status =
        problem ||
        (model.status === 'downloading'
            ? `Downloading the speech model… ${Math.round(model.progress * 100)}%`
            : voice === 'recording'
              ? `Listening… ${clock(elapsed / 1000)} · click stop when you're done`
              : voice === 'transcribing'
                ? 'Turning your words into text on this device…'
                : '');

    const button = shown && (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
                'size-8 rounded-full',
                voice === 'recording' &&
                    'bg-rose-600 text-white hover:bg-rose-700 hover:text-white dark:bg-rose-500 dark:hover:bg-rose-400',
            )}
            aria-label={voice === 'recording' ? 'Stop and use what you said' : `Speak your ${what}`}
            title={voice === 'recording' ? 'Stop' : `Speak your ${what}`}
            aria-pressed={voice === 'recording'}
            disabled={
                voice === 'starting' || voice === 'transcribing' || model.status === 'downloading'
            }
            onClick={click}
        >
            <HugeiconsIcon icon={voice === 'recording' ? StopIcon : Mic01Icon} size={18} />
        </Button>
    );

    const dialog = (
        <Dialog open={asking} onOpenChange={setAsking}>
            <DialogContent className="w-[min(92vw,460px)]">
                <DialogHeader icon={<HugeiconsIcon icon={Mic01Icon} size={20} />}>
                    <DialogTitle>Speak instead of typing</DialogTitle>
                    <DialogDescription>
                        Voice typing needs a speech model (Moonshine base, English). It downloads
                        once, {downloadMb('voice', runtime)} MB, and runs on this device: your voice
                        is never uploaded.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="ghost">
                            Not now
                        </Button>
                    </DialogClose>
                    <Button type="button" variant="primary" onClick={() => void download()}>
                        Download ({downloadMb('voice', runtime)} MB)
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );

    return { button, dialog, status, problem };
}
