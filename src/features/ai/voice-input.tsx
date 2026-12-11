import { Mic01Icon, SparklesIcon, StopIcon } from '@hugeicons/core-free-icons';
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
import {
    downloadSearchModel,
    SEARCH_MODEL_MB,
    searchDownloadMb,
    useSearchModel,
} from '@/features/ai/semantic-search';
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

/** Bars in the live waveform, and how often a new one comes in. */
const BARS = 28;
const BAR_MS = 70;

/** The sound level as scrolling bars, newest on the right; still bars when motion is reduced. */
function VoiceMeter({ analyser, className }: { analyser: AnalyserNode; className?: string }) {
    const bars = useRef<(HTMLSpanElement | null)[]>([]);
    useEffect(() => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const samples = new Float32Array(analyser.fftSize);
        const levels: number[] = Array(BARS).fill(0);
        let frame = 0;
        let last = 0;
        const draw = (now: number) => {
            frame = requestAnimationFrame(draw);
            if (now - last < BAR_MS) return;
            last = now;
            analyser.getFloatTimeDomainData(samples);
            let power = 0;
            for (const v of samples) power += v * v;
            // Speech sits around 0.02–0.2 RMS: a square root spreads it over the bar height
            levels.push(Math.min(1, Math.sqrt(Math.sqrt(power / samples.length)) * 2.2));
            levels.shift();
            levels.forEach((level, i) => {
                const bar = bars.current[i];
                if (bar) bar.style.transform = `scaleY(${0.12 + level * 0.88})`;
            });
        };
        frame = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(frame);
    }, [analyser]);
    return (
        <span aria-hidden className={cn('flex h-6 items-center gap-[3px]', className)}>
            {Array.from({ length: BARS }, (_, i) => (
                <span
                    key={i}
                    ref={(el) => {
                        bars.current[i] = el;
                    }}
                    className="block h-full w-[3px] origin-center scale-y-50 rounded-full bg-brand-500 transition-transform duration-75 motion-reduce:scale-y-25 dark:bg-brand-400"
                />
            ))}
        </span>
    );
}

/** How often the words so far are read again while someone speaks. */
const LIVE_MS = 600;

/** Everything recorded so far as text: the recorder's slices together decode as one file. */
async function heard(chunks: Blob[], type: string, signal: AbortSignal) {
    const mono = (await decodeAudio(new Blob(chunks, { type }), SPEECH_RATE)).channels[0];
    // Pieces of at most 28 s, cut at pauses; a request is usually one piece
    let text = '';
    for (const [from, to] of speechPieces(mono, SPEECH_RATE)) {
        // Moonshine's own guard against repeating itself on cut-off audio: about 6.5 tokens a second
        const piece = await runModel<{ text: string }>('voice', mono.slice(from, to), {
            max_new_tokens: Math.max(8, Math.ceil(((to - from) / SPEECH_RATE) * 6.5)),
        });
        signal.throwIfAborted();
        text += ' ' + piece.text;
    }
    return text.replace(/\s+/g, ' ').trim();
}

interface VoiceHandlers {
    /** Listening starts: the moment to note what was typed before. */
    onStart?: () => void;
    /** The words so far while listening (`final` false), then once more when done ('' if none). */
    onText: (text: string, final: boolean) => void;
    /** Search: spoken searches are sentences, so offer the search-by-meaning model in the same download. */
    withSearch?: boolean;
}

/**
 * Speak a request instead of typing it. Moonshine base (English) turns it into text on this device
 * as the person speaks; the first click asks before downloading it. The words land in the message
 * box to check and send.
 */
export function useVoiceInput(
    { onStart, onText, withSearch = false }: VoiceHandlers,
    what = 'request',
) {
    const model = useModel('voice');
    const runtime = useModels((s) => s.runtime);
    const [voice, setVoice] = useState<Voice>('idle');
    // Why the download dialog is open: the mic (listen once it is here) or a typed search (just download)
    const [asking, setAsking] = useState<false | 'mic' | 'typed'>(false);
    const searchStatus = useSearchModel((m) => m.status);
    const [elapsed, setElapsed] = useState(0);
    const [problem, setProblem] = useState('');
    const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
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
        // The level meter listens to the same microphone
        const meterContext = new AudioContext();
        const meter = meterContext.createAnalyser();
        meter.fftSize = 512;
        meterContext.createMediaStreamSource(stream).connect(meter);
        setAnalyser(meter);
        const chunks: Blob[] = [];
        const rec = new MediaRecorder(stream);
        recorder.current = rec;
        const controller = new AbortController();
        work.current = controller;
        rec.ondataavailable = (event) => chunks.push(event.data);

        let live: Promise<void> = Promise.resolve();
        rec.onstop = async () => {
            for (const track of stream.getTracks()) track.stop();
            void meterContext.close();
            setAnalyser(null);
            recorder.current = null;
            setVoice('transcribing');
            try {
                await live;
                const text = await heard(chunks, rec.mimeType, controller.signal);
                onText(text, true);
                if (!text)
                    setProblem('No speech heard. Try again, a little closer to the microphone.');
            } catch (e) {
                if (!controller.signal.aborted) {
                    onText('', true);
                    setProblem(e instanceof Error ? e.message : 'Could not turn that into text.');
                }
            } finally {
                setVoice('idle');
            }
        };
        setElapsed(0);
        onStart?.();
        rec.start(LIVE_MS / 2);
        setVoice('recording');

        // While listening: read the words so far again, one pass at a time
        // shortcut: each pass reads the whole recording; fine for requests (Moonshine reads 1 s in ~0.13 s), keep only the last piece if long dictation is wanted
        live = (async () => {
            while (rec.state === 'recording') {
                await new Promise((wait) => setTimeout(wait, LIVE_MS));
                if (rec.state !== 'recording' || !chunks.length) continue;
                try {
                    const text = await heard(chunks, rec.mimeType, controller.signal);
                    if (rec.state === 'recording' && text) onText(text, false);
                } catch {
                    // A slice that doesn't decode yet: the next pass has more
                }
            }
        })();
    }

    function click() {
        if (voice === 'recording') return recorder.current?.stop();
        if (onDevice(model.status) && !needSearch) return void record();
        setAsking('mic');
    }

    async function download() {
        const listen = asking === 'mic';
        setAsking(false);
        setProblem('');
        if (needSearch) downloadSearchModel();
        try {
            await ensureModel('voice');
            if (listen) await record(); // they clicked the mic to speak: start as soon as it's here
        } catch {
            setProblem('The speech model download stopped. Try the microphone again.');
        }
    }

    const shown = canRecord() && model.status !== 'unsupported';
    const needSearch = withSearch && (searchStatus === 'absent' || searchStatus === 'error');
    const needVoice = shown && !onDevice(model.status);
    // One runtime serves both models: count it once
    const totalMb = needVoice
        ? downloadMb('voice', runtime) + (needSearch ? SEARCH_MODEL_MB : 0)
        : searchDownloadMb(runtime);
    const status =
        problem ||
        (model.status === 'downloading'
            ? `Downloading the speech model… ${Math.round(model.progress * 100)}%`
            : voice === 'recording'
              ? `Listening… ${clock(elapsed / 1000)} · click stop when you're done`
              : voice === 'transcribing'
                ? 'Finishing the text…'
                : '');

    const button = shown && (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
                'size-8 rounded-full',
                voice === 'recording' &&
                    'voice-live bg-rose-600 text-white hover:bg-rose-700 hover:text-white dark:bg-rose-500 dark:hover:bg-rose-400',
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

    const both = needSearch && needVoice;
    const dialog = (
        <Dialog open={!!asking} onOpenChange={(open) => !open && setAsking(false)}>
            <DialogContent className="w-[min(92vw,480px)]">
                <DialogHeader
                    icon={
                        <HugeiconsIcon
                            icon={both || !needSearch ? Mic01Icon : SparklesIcon}
                            size={20}
                        />
                    }
                >
                    <DialogTitle>
                        {both
                            ? 'Search by speaking, in your own words'
                            : needSearch
                              ? 'Search in your own words'
                              : 'Speak instead of typing'}
                    </DialogTitle>
                    <DialogDescription>
                        {both
                            ? 'Two small models make this work. They download once, together, and run on this device: what you say or type is never uploaded.'
                            : needSearch
                              ? 'A small search model finds tools from what you want to do. It downloads once and runs on this device: what you type is never uploaded.'
                              : 'Voice typing needs a speech model. It downloads once and runs on this device: your voice is never uploaded.'}
                    </DialogDescription>
                </DialogHeader>
                <ul className="grid gap-2">
                    {needVoice && (
                        <ModelRow
                            icon={Mic01Icon}
                            name="Voice typing"
                            mb={downloadMb('voice', true)}
                            why="Moonshine base (English) turns what you say into text, as you say it."
                        />
                    )}
                    {needSearch && (
                        <ModelRow
                            icon={SparklesIcon}
                            name="Search by meaning"
                            mb={SEARCH_MODEL_MB}
                            why={
                                both
                                    ? 'Finds the right tool from a whole sentence, like "make this photo smaller". Spoken searches are sentences, so voice search needs it.'
                                    : 'Finds the right tool from a whole sentence, like "make this photo smaller", not only from its name.'
                            }
                        />
                    )}
                </ul>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="ghost">
                            Not now
                        </Button>
                    </DialogClose>
                    <Button type="button" variant="primary" onClick={() => void download()}>
                        {both ? 'Download both' : 'Download'} ({totalMb} MB)
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );

    /** The live waveform while listening, placed by the page. */
    const meter = (className?: string) =>
        voice === 'recording' && analyser ? (
            <VoiceMeter analyser={analyser} className={className} />
        ) : null;

    return {
        /** A typed search asks for the search model: offer both models in one download. */
        offerSearch: () => (needVoice ? setAsking('typed') : downloadSearchModel()),
        /** What that one download weighs. */
        searchOfferMb: totalMb,
        meter,
        button,
        dialog,
        status,
        problem,
        listening: voice === 'recording' || voice === 'transcribing',
    };
}

/** One model in the download dialog: what it is, its size, and why it is needed. */
function ModelRow({
    icon,
    name,
    mb,
    why,
}: {
    icon: typeof Mic01Icon;
    name: string;
    mb: number;
    why: string;
}) {
    return (
        <li className="flex gap-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                <HugeiconsIcon icon={icon} size={16} />
            </span>
            <span className="min-w-0 text-sm">
                <span className="font-medium text-slate-800 dark:text-slate-100">{name}</span>{' '}
                <span className="text-slate-500 dark:text-slate-400">· {mb} MB</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {why}
                </span>
            </span>
        </li>
    );
}
