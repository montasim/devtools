export type LegalText = string | { label: string; href: string };

export type LegalBlock =
    | { kind: 'p'; text: LegalText[] }
    | { kind: 'h'; text: string }
    | { kind: 'list'; items: LegalText[][] };

export type LegalDoc = {
    title: string;
    updated: string;
    sections: { id: string; title: string; summary: string; blocks: LegalBlock[] }[];
};

const CONTACT = {
    label: 'DevTools contact form',
    href: 'https://montasim.dev/projects/devtools/contact',
};

const p = (...text: LegalText[]): LegalBlock => ({ kind: 'p', text });
const h = (text: string): LegalBlock => ({ kind: 'h', text });
const list = (...items: (string | LegalText[])[]): LegalBlock => ({
    kind: 'list',
    items: items.map((item) => (typeof item === 'string' ? [item] : item)),
});

export const PRIVACY: LegalDoc = {
    title: 'Privacy Policy',
    updated: '29 Dec 2026',
    sections: [
        {
            id: 'local-tools',
            title: 'Local Tools',
            summary: 'tools that work on files run in your browser; the files are never uploaded.',
            blocks: [
                p(
                    'Images, PDFs, audio, video, email files, archives and other files you open are read and written on your device. The same goes for the text and data you paste into the formatters, converters, editors and generators that work in the browser.',
                ),
                p(
                    'Screen, camera and voice recordings stay in the open tab until you download them or close it. The on-device AI tools, such as background removal, upscaling, text recognition and speech to text, download their models once and then run in your browser; your files and text are not sent with that download.',
                ),
                p(
                    'On your first visit DevTools downloads one small AI model (about 23 MB) from Hugging Face, which finds tools from what you describe. It is kept in this browser and used again on later visits, and what you type is not sent with it. Hugging Face sees the normal data of a download, such as your IP address. You can turn this off or remove the model in Settings → AI models, and it waits while your browser is set to save data.',
                ),
                p(
                    'Your data only leaves the device when you choose an action that sends it somewhere: a share link, a short link, an email, the API, a network lookup or an integration. Those are described below.',
                ),
                p(
                    'There is one exception, which you can turn off in Settings → AI workspace: when search by meaning isn’t on this device or can’t read your language, and online AI is available, search and the AI workspace send the request you type to OpenRouter, which passes it to an AI model that finds the right tool. Attached files, the text under or in quotes after a request, and what looks like a password, key, email address or long number are left out. DevTools asks for providers that don’t store or train on requests, and keeps recent requests only in memory to answer the same one faster.',
                ),
            ],
        },
        {
            id: 'browser-storage',
            title: 'Browser Storage and Request Data',
            summary:
                'this browser keeps your Library, settings and recent work; our server sees normal request data.',
            blocks: [
                p(
                    'DevTools keeps Library items, favorites, settings, drafts, recent activity and the records you need to manage your links in this browser’s storage. It sets no cookies of its own and runs no advertising trackers.',
                ),
                p(
                    'To show which tools are used most, the server counts how many times each tool is opened: the tool’s name, the day and a total. The count holds no IP address, account or identifier, and nothing you type or open. This browser remembers which tools it has counted until you close the tab. If Do Not Track or Global Privacy Control is on, your visits aren’t counted.',
                ),
                p(
                    'When a page loads, our hosting provider and server receive ordinary request data: your IP address, browser headers and the address you asked for. Some features use the IP address to enforce request limits.',
                ),
                p(
                    'Some pages load resources from other services: on-device AI models from Hugging Face, jsDelivr and Google’s model storage, and fonts from Google Fonts in the design tools. Those services receive your IP address and browser headers when they deliver the file.',
                ),
            ],
        },
        {
            id: 'shared-results',
            title: 'Shared Results, Short Links, and Webhooks',
            summary: 'what you share is stored on our server until you stop it.',
            blocks: [
                h('Shared results and short links'),
                p(
                    'When you create a share link, DevTools stores the content, its title and the tool settings needed to show it. When you shorten a URL, it stores the destination. The server counts views and clicks in total, not per person. Anyone with a live link can open it.',
                ),
                p(
                    'For a password-protected share, the server keeps a hash of the password and checks it before returning the content. Passwords, private keys and other secrets typed into the tools are never included in a save. When you share or email a result, they are replaced with dots unless you turn on Include secrets. If you do, the server stores them with that link, and anyone who opens it can read them; they are deleted when you stop the link, or when it is opened after it has expired.',
                ),
                p(
                    'Expiring or stopping a link ends access through DevTools; its record may stay in the database. Clearing this browser’s data also removes what you need to stop your links, so stop them in My Library first.',
                ),
                h('Webhook inboxes'),
                p(
                    'A webhook inbox captures the requests sent to it: method, query, headers, body, source IP and time. Captures are stored in our database and can be cleared from the inbox. An inbox works for 24 hours; its captures are deleted after that, when the next inbox is made.',
                ),
            ],
        },
        {
            id: 'api-mcp-network',
            title: 'API, MCP, and Network Tools',
            summary: 'requests you send to these features are processed on our server.',
            blocks: [
                p(
                    'When you request an API key, DevTools stores your name and email address and sends a confirmation link. The server keeps a hash and a short prefix of the key, plus usage such as request counts and when it was last used.',
                ),
                p(
                    'The REST API and the MCP server receive the inputs you send and use them only to run the tool you called. Network tools, such as DNS, IP, CORS and HTTP checks, send the domain, address, URL or request you enter to that destination or to a lookup provider. Server checks such as the common-password lookup receive the value you submit.',
                ),
            ],
        },
        {
            id: 'services',
            title: 'Hosting, Email, and Integrations',
            summary: 'other services receive data only when they help deliver a feature.',
            blocks: [
                list(
                    'Vercel hosts DevTools. A PostgreSQL database stores share links, short links with their clicks per day, API key records, webhook captures, short-lived request counts kept under a scrambled form of the address, and daily totals of how often each tool is opened.',
                    'Resend delivers the emails DevTools sends. It receives the recipient’s address and the message, which can be a confirmation link, a share link, a result or a note.',
                    'Work with AI opens ChatGPT, Claude or another assistant you pick with the text you chose to send. Opening an email draft hands the text to your own mail app. Those services handle it under their own privacy policies.',
                    'Saving or sharing through Google Drive signs you in with Google in its own window, and only when you choose it. The file goes from your browser straight to your Google Drive. It’s kept in one DevTools folder, and DevTools can reach only the files it put there. The DevTools server never receives the file or your Google account. This browser remembers your Google name, email and the folder’s address until you disconnect in Settings, Connected apps. The sign-in itself is forgotten when you close or reload the page.',
                ),
            ],
        },
        {
            id: 'managing',
            title: 'Managing Links, Keys, and Local Data',
            summary: 'you can stop links, revoke API keys and clear this browser’s data.',
            blocks: [
                p(
                    'Stop or expire share and short links in My Library. Revoke API keys on the API keys page. Remove local data by deleting items in My Library or by clearing this site’s data in your browser settings.',
                ),
                p(
                    'People who opened a share before you stopped it may have kept a copy of what it showed.',
                ),
            ],
        },
        {
            id: 'rights',
            title: 'Your Privacy Rights',
            summary: 'you can ask to see, correct or delete what we hold about you.',
            blocks: [
                p(
                    'Depending on the laws that apply to you, you may have the right to access, correct or delete personal data we hold, such as an API key request, or to object to or restrict how we process it. Most of your data never reaches us; it stays in your browser, where you control it.',
                ),
                p('To make a request, use the ', CONTACT, '.'),
            ],
        },
        {
            id: 'contact',
            title: 'Contact Us',
            summary: 'ask how your data is handled or send a privacy request.',
            blocks: [
                p(
                    'Use the ',
                    CONTACT,
                    ' to reach the project maintainer. We update this policy when the app changes what it collects, and the date at the top shows the latest version.',
                ),
            ],
        },
    ],
};

export const TERMS: LegalDoc = {
    title: 'Terms of Service',
    updated: '17 Dec 2026',
    sections: [
        {
            id: 'agreement',
            title: 'Agreement to Terms',
            summary: 'these terms cover the website, the REST API and the MCP server.',
            blocks: [
                p(
                    'By using the DevTools website, its REST API or its MCP server, you agree to these terms. If you don’t agree, please don’t use the hosted service.',
                ),
            ],
        },
        {
            id: 'service',
            title: 'What We Provide',
            summary: 'free browser tools and a few hosted features for everyday developer work.',
            blocks: [
                p(
                    'DevTools offers free tools for data, text, files, images, PDFs, media, design, security and development. Most run in your browser. Sharing, URL shortening, webhook capture, emails and network checks use our server. The REST API and the MCP server need an API key.',
                ),
                p(
                    'We may change, pause or remove features. Keep your own copy of important work. The ',
                    { label: 'Privacy Policy', href: '/legal?document=privacy' },
                    ' explains what your browser and our server store.',
                ),
            ],
        },
        {
            id: 'responsibilities',
            title: 'Your Responsibilities',
            summary: 'use the service lawfully and share only what you may share.',
            blocks: [
                list(
                    'Use DevTools lawfully, and only with data you have permission to use.',
                    'Keep API keys private. Share links and webhook inbox addresses only with people you mean to give access to.',
                    'Keep credentials and confidential data out of shared results, links and webhook tests unless you are allowed to disclose them.',
                    'Don’t use DevTools to spread malware, impersonate others, send spam, scan systems you don’t own, or disrupt the service. Respect the request limits.',
                ),
            ],
        },
        {
            id: 'content',
            title: 'Your Content and the Source Code',
            summary: 'what you make is yours; the code is open source under the MIT License.',
            blocks: [
                p(
                    'You keep your rights to what you put into DevTools and what you make with it. You let DevTools process it to carry out the actions you ask for, such as storing and showing a shared result or sending an email.',
                ),
                p(
                    'The DevTools source code is available under the ',
                    {
                        label: 'MIT License',
                        href: 'https://github.com/montasim/devtools/blob/main/LICENSE',
                    },
                    '. Fonts, icons and AI models used by the tools keep their own licenses.',
                ),
            ],
        },
        {
            id: 'disclaimer',
            title: 'Warranties and Accuracy',
            summary:
                'results are worked out carefully but not guaranteed; check anything important.',
            blocks: [
                p(
                    'DevTools is provided as it is and as available. As far as the law allows, we give no warranties, including that it is fit for a particular purpose or free of errors.',
                ),
                p(
                    'Calculations, conversions, checks and AI results can be wrong for unusual input. Verify them before using them in production, for security decisions, or for legal, financial or medical matters, and ask a qualified professional when the task calls for it.',
                ),
                p(
                    'Short links, network results and integrations can lead to other services. Those services are responsible for their own content and availability; check where a link goes before entering anything sensitive.',
                ),
            ],
        },
        {
            id: 'liability',
            title: 'Limitation of Liability',
            summary: 'we aren’t liable for indirect losses, within the limits the law sets.',
            blocks: [
                p(
                    'As far as the law allows, DevTools is not liable for indirect, incidental or consequential losses from using the service, from errors in results, or from interruptions. Rights you have by law that can’t be limited stay in effect.',
                ),
            ],
        },
        {
            id: 'stopping',
            title: 'Stopping Use and Restricted Access',
            summary: 'you can stop at any time; we may block misuse.',
            blocks: [
                p(
                    'You can stop using DevTools at any time; remove your links in My Library and clear this browser’s data if you want nothing left behind. We may limit or block access to the hosted service, revoke API keys or remove shared content that breaks these terms.',
                ),
            ],
        },
        {
            id: 'contact',
            title: 'Contact Us',
            summary: 'questions about these terms, or abuse to report.',
            blocks: [
                p(
                    'Use the ',
                    CONTACT,
                    ' for questions about these terms or to report abuse. We update the terms when the service changes, and the date at the top shows the latest version.',
                ),
            ],
        },
    ],
};

export function readMinutes(doc: LegalDoc) {
    const words = doc.sections
        .flatMap((section) => [
            section.summary,
            ...section.blocks.flatMap((block) =>
                block.kind === 'h'
                    ? [block.text]
                    : block.kind === 'p'
                      ? block.text
                      : block.items.flat(),
            ),
        ])
        .map((text) => (typeof text === 'string' ? text : text.label))
        .join(' ')
        .split(/\s+/).length;
    return Math.max(1, Math.round(words / 220));
}

console.assert(PRIVACY.sections.length === 8 && TERMS.sections.length === 8, 'eight sections each');
console.assert(readMinutes(PRIVACY) >= 3, 'the policy takes a few minutes to read');
