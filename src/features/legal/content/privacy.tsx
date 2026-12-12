import { Link } from '@tanstack/react-router';

import type { LegalDocument } from '../types';

export const privacyPolicy: LegalDocument = {
    kind: 'privacy',
    title: 'Privacy Policy',
    changes: [
        'The Cookie Policy is now part of this page: Browser Storage and Request Data covers it.',
        'New sections on what the server keeps: shared results, short links and webhooks; the API, MCP and network tools; hosting, email and integrations.',
        'How to stop links, revoke API keys and clear what this browser keeps.',
    ],
    glance: [
        {
            title: 'Your files stay here',
            text: 'Local tools work on your device; nothing leaves it unless you share, email or send it.',
            section: 'introduction',
        },
        {
            title: 'What reaches our server',
            text: 'What you choose to share or shorten, and ordinary request data such as your IP address.',
            section: 'how-we-use-information',
        },
        {
            title: 'No app cookies',
            text: 'Library, settings and drafts live in your browser’s storage, not in cookies.',
            section: 'information-we-collect',
        },
        {
            title: 'You can remove it all',
            text: 'Stop your links, revoke keys and clear what this browser keeps.',
            section: 'data-security',
        },
    ],
    description: 'What stays in your browser and what DevTools receives',
    lastUpdated: 'December 6, 2026',
    sections: [
        {
            id: 'introduction',
            title: 'Local Tools',
            summary: 'Tools such as the JSON formatter and PDF editor work on your device.',
            body: (
                <p>
                    Inputs to local browser tools stay on your device during processing. If you
                    choose to create a share link, email a result through DevTools, or send data to
                    an integration, that action can transfer the selected data off your device.
                </p>
            ),
        },
        {
            id: 'information-we-collect',
            title: 'Browser Storage and Request Data',
            summary: 'Library entries, preferences, and routine web requests.',
            body: (
                <>
                    <p>
                        DevTools stores Library items, recent activity, draft inputs, favorites,
                        settings, and the information used to manage links you create in your
                        browser. DevTools uses browser storage for these features and does not set
                        application cookies.
                    </p>
                    <p>
                        Our hosting service and server receive ordinary web request information,
                        such as your IP address, browser headers, and the URL you request. Some
                        features use IP addresses to enforce request limits.
                    </p>
                </>
            ),
        },
        {
            id: 'how-we-use-information',
            title: 'Shared Results, Short Links, and Webhooks',
            summary: 'What the server keeps and when access ends.',
            body: (
                <>
                    <h3>Shared results and short links</h3>
                    <p>
                        DevTools stores the content, title, and relevant tool settings you share or
                        the destination URL you shorten. The server records aggregate view or click
                        counts. Anyone with the URL can use a live link. For a password-protected
                        share, the server checks the password before returning the content and
                        stores a hash of the password.
                    </p>
                    <p>
                        Expiring or stopping a link blocks access through DevTools. Its record may
                        remain in the database. Clearing browser data also clears the information
                        you need to stop your links, so stop them first in Library.
                    </p>
                    <h3>Webhook inboxes</h3>
                    <p>
                        The server temporarily captures request details, which can include the
                        method, query parameters, headers, body, source IP, and time. Captures are
                        held in server memory and can be cleared from the inbox. Inactive inboxes
                        are eligible for cleanup after 24 hours and may be lost sooner when the
                        server restarts.
                    </p>
                </>
            ),
        },
        {
            id: 'data-processing',
            title: 'API, MCP, and Network Tools',
            summary: 'Requests sent to these features are processed on the server.',
            body: (
                <>
                    <p>
                        When you request an API key, DevTools stores your name and email address and
                        sends a confirmation link. The server stores a hash and a short prefix of
                        the issued key, plus usage information such as request counts and when the
                        key was last used.
                    </p>
                    <p>
                        The REST API and MCP server receive the inputs you send and use them to run
                        the requested tool. Network tools may send a domain, IP address, URL, or
                        request details to the destination or a lookup provider. Server endpoints
                        for checks such as the common-password lookup receive the submitted input.
                    </p>
                </>
            ),
        },
        {
            id: 'third-party-services',
            title: 'Hosting, Email, and Integrations',
            summary: 'Other services receive data when they help deliver a feature.',
            body: (
                <ul>
                    <li>
                        Vercel hosts DevTools. A PostgreSQL database stores links and API key
                        records.
                    </li>
                    <li>
                        Resend delivers emails sent by DevTools and receives the recipient address
                        and message content. This can include a confirmation link, shared link,
                        result, or note, depending on what you send.
                    </li>
                    <li>
                        If you open an email draft in your own mail app or send a prompt to an AI
                        provider, that service handles what you pass to it under its own privacy
                        policy.
                    </li>
                </ul>
            ),
        },
        {
            id: 'data-security',
            title: 'Managing Links, Keys, and Local Data',
            summary: 'You can stop links, revoke API keys, and clear browser storage.',
            body: (
                <p>
                    Use the <Link to="/api-keys">API keys page</Link> to revoke a key and your
                    browser settings to clear local data. People who already opened a share may have
                    copied its contents.
                </p>
            ),
        },
        {
            id: 'your-rights',
            title: 'Your Privacy Rights',
            summary: 'Your rights depend on the laws that apply to you.',
            body: (
                <p>
                    Depending on applicable law, you may have rights to access, correct, or delete
                    personal data we hold about you, or to object to or restrict its processing. To
                    make a request, use the contact form below.
                </p>
            ),
        },
        {
            id: 'contact',
            title: 'Contact Us',
            summary: 'Ask how your data is handled or submit a privacy request.',
            body: (
                <p>
                    Use the{' '}
                    <a href="https://montasim.dev/projects/devtools/contact">
                        DevTools contact form
                    </a>{' '}
                    to reach the project maintainer.
                </p>
            ),
        },
    ],
};
