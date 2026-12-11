import wasmUrl from '@llamaindex/liteparse-wasm/liteparse_wasm_bg.wasm?url';

/**
 * OCRia-nano-1.5 (LlamaIndex) and LiteParse's WebAssembly engine, which runs it. The engine (23 MB,
 * Apache 2.0) is served from this site; the models (28 MB) come from Hugging Face at a pinned
 * revision. LayoutNet (27 MB, tables and layout) is left out: the PDF page writes plain text.
 */
const REPO =
    'https://huggingface.co/llamaindex/OCRia-nano/resolve/333fa66aa46147c2b87f00e68d2323e85c18a559/';
export const SCRIPTS = ['latin', 'cjk', 'rtl', 'world'] as const;
export const OCRIA_FILES = [
    wasmUrl,
    ...['det.onnx', 'det.meta.json', 'router.onnx'].map((f) => REPO + f),
    ...SCRIPTS.flatMap((s) =>
        [`rec_${s}.onnx`, `rec_${s}.charset.json`, `rec_${s}.meta.json`].map((f) => REPO + f),
    ),
];
export const OCRIA_CACHE = 'devtools-ocria-model';

export type OcriaIn = { pdf: Uint8Array; pages: string };
/** A piece of text read from a scan, with its box in page units (y grows downwards). */
export type ScanItem = { text: string; x: number; y: number; height: number };
/** A scanned page as read: its text, and the pieces with their boxes (for type size). */
export type ScanPage = { text: string; items: ScanItem[] };
export type OcriaOut =
    | { type: 'page'; done: number }
    | { type: 'done'; pages: ({ page: number } & ScanPage)[] }
    | { type: 'error'; message: string };
