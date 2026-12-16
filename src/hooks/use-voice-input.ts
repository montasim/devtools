import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

type Recognition = {
    lang: string;
    interimResults: boolean;
    onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
};

type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | undefined {
    const scope = window as unknown as {
        SpeechRecognition?: RecognitionClass;
        webkitSpeechRecognition?: RecognitionClass;
    };
    return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

export function useVoiceSupported() {
    return useSyncExternalStore(
        () => () => undefined,
        () => recognitionClass() !== undefined,
        () => false,
    );
}

export function useVoiceInput(onText: (text: string) => void) {
    const supported = useVoiceSupported();
    const [listening, setListening] = useState(false);
    const current = useRef<Recognition | null>(null);
    useEffect(() => () => current.current?.stop(), []);
    const toggle = () => {
        if (listening) {
            current.current?.stop();
            return;
        }
        const Speech = recognitionClass();
        if (!Speech) return;
        const recognition = new Speech();
        recognition.lang = navigator.language;
        recognition.interimResults = true;
        recognition.onresult = (event) =>
            onText(
                Array.from(event.results)
                    .map((result) => result[0]?.transcript ?? '')
                    .join(''),
            );
        recognition.onend = () => setListening(false);
        current.current = recognition;
        recognition.start();
        setListening(true);
    };
    return { supported, listening, toggle };
}
