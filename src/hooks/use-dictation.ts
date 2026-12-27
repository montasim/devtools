import { useEffect, useRef, useState } from 'react';

import { askBeforeDownload, useSettingsStore } from '@/stores/settings';
import { downloadLine, type ModelDownload } from '@/components/ui/model-consent-dialog';
import { plainReason } from '@/lib/plain-reason';
import { allowModels, forgetModels, missingModels, type ModelNeed } from '@/lib/model-consent';
import { hear, loadVoiceModel, toSpeech, VOICE_NEED } from '@/lib/voice-model';

const LIVE_MS = 600;
const SETTING = 'AI workspace: Voice typing';

export const useVoiceTyping = () => useSettingsStore((state) => state.changes[SETTING] !== false);
const MAX_MS = 120_000;

const canRecord = () =>
    typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

async function heard(chunks: Blob[], type: string, place: string) {
    return hear(await toSpeech(new Blob(chunks, { type })), place);
}

export function useDictation(onText: (text: string) => void, place = 'Search') {
    const [listening, setListening] = useState(false);
    const [note, setNote] = useState('');
    const [asking, setAsking] = useState<{ need: ModelNeed; before: string } | null>(null);
    const [progress, setProgress] = useState<ModelDownload | null>(null);
    const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
    const [finishing, setFinishing] = useState(false);
    const [startedAt, setStartedAt] = useState(0);
    const [now, setNow] = useState(0);
    const recording = listening && !finishing;
    useEffect(() => {
        if (!recording) return;
        const tick = setInterval(() => setNow(Date.now()), 250);
        return () => clearInterval(tick);
    }, [recording]);
    const recorder = useRef<MediaRecorder | null>(null);
    const busy = useRef(false);
    useEffect(
        () => () => {
            if (recorder.current?.state === 'recording') recorder.current.stop();
        },
        [],
    );

    const record = async (before: string) => {
        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
            setNote('Microphone access is blocked for this site.');
            return;
        }
        const lead = before.trim() ? `${before.trim()} ` : '';
        const level = new AudioContext();
        const meter = level.createAnalyser();
        meter.fftSize = 512;
        level.createMediaStreamSource(stream).connect(meter);
        setAnalyser(meter);
        const chunks: Blob[] = [];
        const rec = new MediaRecorder(stream);
        recorder.current = rec;
        rec.ondataavailable = (event) => chunks.push(event.data);
        let live: Promise<void> = Promise.resolve();
        const limit = setTimeout(() => rec.state === 'recording' && rec.stop(), MAX_MS);
        rec.onstop = async () => {
            clearTimeout(limit);
            for (const track of stream.getTracks()) track.stop();
            void level.close();
            setAnalyser(null);
            recorder.current = null;
            setFinishing(true);
            setNote('Finishing the text…');
            try {
                await live;
                const text = chunks.length ? await heard(chunks, rec.mimeType, place) : '';
                if (text) onText(lead + text);
                setNote(text ? '' : 'No speech was heard. Try again, a little closer.');
            } catch {
                setNote('That couldn’t be turned into text. Try again.');
            } finally {
                setListening(false);
                setFinishing(false);
                busy.current = false;
            }
        };
        rec.start(LIVE_MS / 2);
        setStartedAt(Date.now());
        setNow(Date.now());
        setListening(true);
        setNote('');
        live = (async () => {
            while (rec.state === 'recording') {
                await new Promise((wait) => setTimeout(wait, LIVE_MS));
                if (rec.state !== 'recording' || !chunks.length) continue;
                try {
                    const text = await heard(chunks, rec.mimeType, place);
                    if (rec.state === 'recording' && text) onText(lead + text);
                } catch {
                    continue;
                }
            }
        })();
    };

    const start = async (before: string) => {
        if (!canRecord()) {
            setNote('This browser can’t record from the microphone.');
            return;
        }
        if ((await missingModels([VOICE_NEED])).length) {
            setAsking({ need: VOICE_NEED, before });
            if (!askBeforeDownload()) await fetchModel(before);
            return;
        }
        busy.current = true;
        setNote('Getting voice typing ready…');
        try {
            await loadVoiceModel(() => undefined);
        } catch {
            busy.current = false;
            setNote('Voice typing couldn’t start on this device. Try again later.');
            return;
        }
        await record(before);
        if (!recorder.current) busy.current = false;
    };

    const download = async () => {
        if (asking) await fetchModel(asking.before);
    };

    const fetchModel = async (before: string) => {
        allowModels([VOICE_NEED.id]);
        busy.current = true;
        setProgress({ done: 0, total: 0 });
        setNote('Downloading the voice typing model…');
        try {
            await loadVoiceModel((done, total) => {
                const stage = total > 0 && done >= total ? 'Getting voice typing ready' : undefined;
                setProgress({ done, total, ...(stage ? { stage } : {}) });
                setNote(
                    stage
                        ? 'Getting voice typing ready…'
                        : `Downloading the voice typing model… ${downloadLine({ done, total })}`,
                );
            });
        } catch (cause) {
            busy.current = false;
            forgetModels([VOICE_NEED.id]);
            const failed =
                cause instanceof Error && cause.message
                    ? `The voice typing model couldn’t be downloaded (${plainReason(cause.message)}).`
                    : 'The voice typing model couldn’t be downloaded.';
            setProgress({ done: 0, total: 0, failed });
            setNote(failed);
            return;
        }
        setAsking(null);
        setProgress(null);
        await record(before);
        if (!recorder.current) busy.current = false;
    };

    const toggle = (before: string) => {
        if (recorder.current?.state === 'recording') {
            recorder.current.stop();
            return;
        }
        if (!busy.current) void start(before);
    };
    const cancel = () => {
        setAsking(null);
        setProgress(null);
        if (!busy.current) setNote('');
    };
    const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
    return {
        listening,
        finishing,
        analyser,
        note: recording
            ? `Listening… ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} · press stop when you’re done`
            : note,
        toggle,
        asking: asking?.need ?? null,
        progress,
        download,
        cancel,
    };
}
