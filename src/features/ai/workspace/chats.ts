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
          /** The text's code language (tool results). */
          language?: string;
          /** It held a secret: shown once, never saved. */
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

export const saveChat = (chat: Chat) => chatRequest('readwrite', (store) => store.put(chat));

export const HIDDEN = '[hidden]';

/**
 * The chat as it may be saved: secret results emptied, and every secret value (a password in a
 * request, a key setting, a password checked) replaced wherever it appears. The page keeps the
 * real values in memory only, so they are shown once and never stored (AGENTS.md: no secrets in a
 * save). secretKeys names an option's password settings, hidden whatever they hold (one being
 * typed in the card is saved at every key).
 */
export function withoutSecrets(
    chat: Chat,
    secrets: ReadonlySet<string>,
    secretKeys: (name: string) => readonly string[] = () => [],
): Chat {
    const values = [...secrets].filter((v) => v.length >= 3).sort((a, b) => b.length - a.length);
    if (
        !values.length &&
        !chat.messages.some(
            (m) =>
                m.role === 'assistant' &&
                ((m.kind === 'result' && m.secret) ||
                    (m.kind === 'plan' &&
                        m.steps.some((s) => s.options.some((o) => secretKeys(o.name).length)))),
        )
    )
        return chat;
    const hide = (text: string) => values.reduce((out, v) => out.split(v).join(HIDDEN), text);
    return {
        ...chat,
        title: hide(chat.title),
        messages: chat.messages.map((m): Message => {
            if (m.role === 'user') return { ...m, text: hide(m.text) };
            if (m.kind === 'note')
                return { ...m, text: hide(m.text), awaiting: m.awaiting && hide(m.awaiting) };
            if (m.kind === 'plan')
                return {
                    ...m,
                    inputs: m.inputs?.map(hide),
                    steps: m.steps.map((step) => ({
                        ...step,
                        text: hide(step.text),
                        options: step.options.map((o) => ({
                            ...o,
                            settings: Object.fromEntries(
                                Object.entries(o.settings).map(([k, v]) => [
                                    k,
                                    typeof v !== 'string'
                                        ? v
                                        : v && secretKeys(o.name).includes(k)
                                          ? HIDDEN
                                          : hide(v),
                                ]),
                            ),
                        })),
                    })),
                };
            return m.secret
                ? { ...m, text: HIDDEN, files: [], view: undefined, data: undefined }
                : {
                      ...m,
                      text: m.text && hide(m.text),
                      // A view can't be partly hidden: one showing a secret isn't kept
                      view: values.some((v) => JSON.stringify(m.view ?? '').includes(v))
                          ? undefined
                          : m.view,
                      data: values.some((v) => JSON.stringify(m.data ?? '').includes(v))
                          ? undefined
                          : m.data,
                  };
        }),
    };
}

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
