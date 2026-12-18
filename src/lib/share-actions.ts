const ASSISTANT_URLS: Record<string, (text: string) => string> = {
    ChatGPT: (text) => `https://chatgpt.com/?q=${encodeURIComponent(text)}`,
    Claude: (text) => `https://claude.ai/new?q=${encodeURIComponent(text)}`,
    Gemini: () => 'https://gemini.google.com/app',
};

export function assistantRequest(prompt: string, link: string) {
    return link ? `${prompt.trim()}\n\n${link}` : prompt.trim();
}

export function openAssistant(name: string, prompt: string, link: string) {
    const text = assistantRequest(prompt, link);
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    const url = ASSISTANT_URLS[name]?.(text);
    if (url) window.open(url, '_blank', 'noopener');
}

export function emailHref(to: string, subject: string, body: string) {
    return `mailto:${encodeURIComponent(to.trim()).replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function openEmail(to: string, subject: string, body: string) {
    const link = document.createElement('a');
    link.href = emailHref(to, subject, body);
    link.click();
}

console.assert(
    emailHref(' a@b.c ', 'Hi there', 'x&y') === 'mailto:a@b.c?subject=Hi%20there&body=x%26y',
    'emailHref encodes every part',
);
