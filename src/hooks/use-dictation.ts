import { useEffect, useRef, useState } from 'react';

type Options = { langs: string[]; processLocally: boolean };

type Recognition = {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    processLocally: boolean;
    onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    onerror: ((event: { error: string }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
};

type RecognitionClass = {
    new (): Recognition;
    available?: (options: Options) => Promise<string>;
    install?: (options: Options) => Promise<boolean>;
};

const ERRORS: Record<string, string> = {
    'not-allowed': 'Microphone access is blocked for this site.',
    'service-not-allowed': 'Microphone access is blocked for this site.',
    'audio-capture': 'No microphone was found.',
    'no-speech': 'No speech was heard. Try again.',
    'language-not-supported': 'Speech in this language can’t be turned into text on this device.',
};

function recognitionClass() {
    const scope = window as unknown as Record<string, RecognitionClass | undefined>;
    return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

export function useDictation(onText: (text: string) => void) {
    const [listening, setListening] = useState(false);
    const [note, setNote] = useState('');
    const active = useRef<Recognition | null>(null);
    useEffect(() => () => active.current?.stop(), []);
    const start = async (before: string) => {
        const Speech = recognitionClass();
        if (!Speech?.available) {
            setNote('This browser can’t turn speech into text on this device.');
            return;
        }
        const options = { langs: [navigator.language || 'en-US'], processLocally: true };
        const status = await Speech.available(options);
        if (status === 'unavailable') {
            setNote('Speech in this language can’t be turned into text on this device.');
            return;
        }
        if (status !== 'available') {
            setNote('Getting speech ready on this device…');
            if (!(await Speech.install?.(options))) {
                setNote('Speech couldn’t be set up on this device. Try again later.');
                return;
            }
        }
        const recognition = new Speech();
        recognition.lang = options.langs[0] ?? 'en-US';
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.processLocally = true;
        const lead = before.trim() ? `${before.trim()} ` : '';
        recognition.onresult = (event) =>
            onText(
                lead +
                    Array.from(event.results, (result) => result[0]?.transcript ?? '')
                        .join('')
                        .trim(),
            );
        recognition.onerror = (event) =>
            setNote(ERRORS[event.error] ?? 'Speaking stopped. Try again.');
        recognition.onend = () => {
            active.current = null;
            setListening(false);
            setNote((shown) => (shown.startsWith('Listening') ? '' : shown));
        };
        active.current = recognition;
        setNote('Listening… press the microphone again to stop.');
        setListening(true);
        recognition.start();
    };
    const toggle = (before: string) => {
        if (active.current) {
            active.current.stop();
            setNote('');
            return;
        }
        void start(before);
    };
    return { listening, note, toggle };
}
