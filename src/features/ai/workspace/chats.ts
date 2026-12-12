import type { Decision } from './decision';
import type { Args } from '@/features/ai/file-commands/settings';
import type { TaskId } from '@/features/json/tasks/registry';
import type { ResultView } from '@/features/json/tasks/run-task';

/** One proposed step: its request text, MiniLM's closest actions by name, and the one picked. */
export interface PlannedStep {
    text: string;
    options: { name: string; settings: Args }[];
    fits: boolean;
    /** Index into options, or -1 for none of these. */
    chosen: number;
    /** "choose": the closest ones, none of them clearly it. */
    choose?: boolean;
}

/** How long a reply took, and the tokens the on-device model read for it. */
export interface ReplyStats {
    ms: number;
    tokens?: number;
}

/** Every message: when it was added (older chats have none); replies: what they took. */
export type Message = { at?: number; stats?: ReplyStats } & (
    | { id: string; role: 'user'; text: string; files: File[] }
    | {
          id: string;
          role: 'assistant';
          kind: 'plan';
          steps: PlannedStep[];
          /** How it decided (one-step plans). */
          decided?: Decision;
          /** The files the plan runs on (attached, or the last result). */
          files: File[];
          /** Tool tasks: the text input(s), from the message, a text file or the last result. */
          inputs?: string[];
          /** The input was found in the message's words, so it is shown to check and change. */
          inputTyped?: boolean;
          /** …and only guessed (it followed the words with nothing marking it). */
          guessed?: boolean;
          /** replaced: a newer request came first; opened: handed to its tool's page. */
          state: 'proposed' | 'ran' | 'cancelled' | 'failed' | 'replaced' | 'opened';
      }
    | {
          id: string;
          role: 'assistant';
          kind: 'result';
          /** The action names that ran, in order. */
          ran: string[];
          summary: string;
          files: File[];
          text?: string;
          empty?: boolean;
          /** Scanned PDF pages left unread (the OCR model isn't on this device). */
          scans?: number;
          /** The text's code language (tool results). */
          language?: string;
          /** It holds a secret (a password, a key). */
          secret?: boolean;
          /** Tool results: the tool page's own view of it (compare, table, tree, report…). */
          view?: ResultView;
          /** Tool results: the task and its structured result, for its own chat view. */
          task?: TaskId;
          data?: unknown;
          /** A page to print as PDF, as Markdown and Text to PDF print it. */
          print?: string;
      }
    | {
          id: string;
          role: 'assistant';
          kind: 'note';
          text: string;
          /** How it decided, for answers that came from the ranking. */
          decided?: Decision;
          error?: boolean;
          /** A request that came before any file: it runs once one is attached. */
          awaiting?: string;
          /** Tasks that do it on their own page, to open. */
          pages?: string[];
          /** Offer to browse the tools. */
          browse?: boolean;
      }
);

export interface Chat {
    id: string;
    title: string;
    created: number;
    updated: number;
    messages: Message[];
    /** Kept at the top of the history. */
    pinned?: boolean;
}

/** Every chat, files included, stays in this browser's IndexedDB: nothing is uploaded. */
async function chatRequest<T>(
    mode: IDBTransactionMode,
    request: (store: IDBObjectStore) => IDBRequest<T>,
) {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const opening = indexedDB.open('devtools-ai-workspace', 1);
        opening.onupgradeneeded = () =>
            opening.result.createObjectStore('chats', { keyPath: 'id' });
        opening.onsuccess = () => resolve(opening.result);
        opening.onerror = () => reject(opening.error);
    });
    try {
        return await new Promise<T>((resolve, reject) => {
            const transaction = database.transaction('chats', mode);
            const operation = request(transaction.objectStore('chats'));
            transaction.oncomplete = () => resolve(operation.result);
            transaction.onabort = () => reject(transaction.error);
            transaction.onerror = () => reject(transaction.error);
        });
    } finally {
        database.close();
    }
}

/** Newest first. */
export const listChats = async (): Promise<Chat[]> =>
    (await chatRequest<Chat[]>('readonly', (store) => store.getAll())).sort(
        (a, b) => b.updated - a.updated,
    );

/** Settings → Keep chats for: removes chats not touched for that many days (pinned ones stay). */
export async function pruneChats(days: number) {
    if (!days) return;
    const cutoff = Date.now() - days * 86_400_000;
    const old = (await listChats()).filter((c) => !c.pinned && c.updated < cutoff);
    await Promise.all(old.map((c) => removeChat(c.id)));
}

export const saveChat = (chat: Chat) => chatRequest('readwrite', (store) => store.put(chat));

export const HIDDEN = '[hidden]';

export const removeChat = (id: string) => chatRequest('readwrite', (store) => store.delete(id));

export const newId = () => crypto.randomUUID();

export function newChat(title: string): Chat {
    const now = Date.now();
    return { id: newId(), title: title.slice(0, 80), created: now, updated: now, messages: [] };
}

/** The chat with messages added, moved to the top of the history. */
export const withMessages = (chat: Chat, added: Message[]): Chat => ({
    ...chat,
    updated: Date.now(),
    messages: [...chat.messages, ...added.map((m) => ({ at: Date.now(), ...m }))],
});

/**
 * A chat as Markdown, for Share: the requests, what was proposed and the answers. Files are named,
 * never included; results that hold a secret, and step settings (passwords), are left out.
 */
/** @param nameOf a step's chosen tool as the page names it (defaults to its stored name) */
export function chatTranscript(
    chat: Chat,
    nameOf: (step: PlannedStep) => string = (s) => s.options[s.chosen]?.name ?? s.text,
): string {
    const lines = [`# ${chat.title}`, ''];
    for (const m of chat.messages) {
        if (m.role === 'user') {
            const files = m.files.length ? ` _(${m.files.map((f) => f.name).join(', ')})_` : '';
            lines.push(`**You:** ${m.text}${files}`, '');
        } else if (m.kind === 'plan') {
            const names = m.steps.map(nameOf);
            lines.push(`**DevTools proposed:** ${names.join(' → ')}`, '');
        } else if (m.kind === 'result') {
            lines.push(`**Result:** ${m.summary}`, '');
            if (m.text && !m.secret) lines.push('```' + (m.language ?? ''), m.text, '```', '');
        } else if (m.kind === 'note') lines.push(m.text, '');
    }
    return lines.join('\n').trim();
}
