import { ChatGptIcon, ClaudeIcon, GoogleGeminiIcon } from '@hugeicons/core-free-icons';
import { toast } from 'sonner';

/**
 * "Work with AI": the current result, with what the person wants done, opened in an AI assistant.
 * ChatGPT and Claude take the prompt in their address; Gemini has no such address, so the prompt is
 * copied and pasted there. Nothing goes through DevTools: the browser opens the provider directly.
 */

export type AiProvider = 'chatgpt' | 'claude' | 'gemini';

export const AI_PROVIDERS = [
    { id: 'chatgpt', label: 'ChatGPT', icon: ChatGptIcon },
    { id: 'claude', label: 'Claude', icon: ClaudeIcon },
    { id: 'gemini', label: 'Gemini', icon: GoogleGeminiIcon },
] as const;

/** The longest address a provider reliably opens with the prompt in it. */
const PREFILL_LIMIT = 8000;

/** Request + where it came from + the content, fenced so the AI reads it as data. */
export function aiPrompt(
    request: string,
    source: string,
    text: string,
    kind: 'input' | 'result' = 'result',
): string {
    const ask = request.trim() || 'Explain this.';
    return `${ask}\n\nHere is the ${source} ${kind} from DevTools:\n\n\`\`\`\n${text}\n\`\`\`\n`;
}

/**
 * Where to send the prompt. `url` already holds the prompt when the provider can take it there;
 * otherwise `paste` is true and the prompt has to be copied and pasted.
 */
export function aiLaunch(provider: AiProvider, prompt: string): { url: string; paste: boolean } {
    const q = new URLSearchParams({ q: prompt }).toString().slice(2);
    const fits = q.length <= PREFILL_LIMIT;
    switch (provider) {
        case 'chatgpt':
            return fits
                ? { url: `https://chatgpt.com/?q=${q}`, paste: false }
                : { url: 'https://chatgpt.com/', paste: true };
        case 'claude':
            return fits
                ? { url: `https://claude.ai/new?q=${q}`, paste: false }
                : { url: 'https://claude.ai/new', paste: true };
        case 'gemini':
            return { url: 'https://gemini.google.com/app', paste: true };
    }
}
export function openAiPrompt(provider: (typeof AI_PROVIDERS)[number], prompt: string) {
    const { url, paste } = aiLaunch(provider.id, prompt);
    // Start the clipboard write before the new tab takes focus.
    const copied = paste ? navigator.clipboard?.writeText(prompt) : undefined;
    window.open(url, '_blank', 'noopener,noreferrer');
    if (!paste) return;
    const failed = () => toast.error('Could not copy the prompt. Copy the text from DevTools.');
    if (!copied) {
        failed();
        return;
    }
    void copied.then(
        () => toast.success(`Prompt copied. Paste it into ${provider.label}.`),
        failed,
    );
}
