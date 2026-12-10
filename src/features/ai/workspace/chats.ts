import type { Args } from '@/features/ai/file-commands/settings';

/** One proposed step: its request text, MiniLM's closest actions by name, and the one picked. */
export interface PlannedStep {
    text: string;
    options: { name: string; settings: Args }[];
    fits: boolean;
    /** Index into options, or -1 for none of these. */
    chosen: number;
}

export type Message =
    | { id: string; role: 'user'; text: string; files: File[] }
    | {
          id: string;
          role: 'assistant';
          kind: 'plan';
          steps: PlannedStep[];
          /** The files the plan runs on (attached, or the last result). */
          files: File[];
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
      }
    | {
          id: string;
          role: 'assistant';
          kind: 'note';
          text: string;
          error?: boolean;
          /** A request that came before any file: it runs once one is attached. */
          awaiting?: string;
      };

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
    messages: [...chat.messages, ...added],
});
