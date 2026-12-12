import { Link } from '@tanstack/react-router';

import type { LegalDocument } from '../types';

export const termsOfService: LegalDocument = {
    kind: 'terms',
    changes: [
        'The Disclaimer is now part of this page, in its own section.',
        'The terms now cover the REST API and MCP server as well as the website.',
        'Your Content and the Source Code: your content stays yours, and the code is open source.',
    ],
    title: 'Terms of Service',
    description: 'Rules for using DevTools and its hosted features',
    lastUpdated: 'December 6, 2026',
    sections: [
        {
            id: 'agreement',
            title: 'Agreement to Terms',
            summary: 'These terms cover the website and its programmatic interfaces.',
            body: (
                <p>
                    By using the DevTools website, REST API, or MCP server, you agree to these
                    terms.
                </p>
            ),
        },
        {
            id: 'service',
            title: 'What We Provide',
            summary: 'Free browser tools and hosted services for developer tasks.',
            body: (
                <>
                    <p>
                        DevTools provides free tools for formatting data, working with files, and
                        other development tasks. Many tools run in your browser. Sharing, URL
                        shortening, webhook capture, and certain network checks use our server. The
                        REST API and MCP server require an API key.
                    </p>
                    <p>
                        We may change, pause, or discontinue features. Keep your own copy of
                        important work and outputs. The <Link to="/privacy">Privacy Policy</Link>{' '}
                        explains what the browser and server store.
                    </p>
                </>
            ),
        },
        {
            id: 'responsibilities',
            title: 'Your Responsibilities',
            summary: 'Use the service lawfully and share data only with permission.',
            body: (
                <ul>
                    <li>Use the service lawfully and only with data you have permission to use.</li>
                    <li>
                        Keep API keys private. Share links and webhook inbox URLs only with people
                        you intend to give access to.
                    </li>
                    <li>
                        Keep credentials and confidential data out of shared results, links, and
                        webhook tests unless you are authorized to disclose them.
                    </li>
                    <li>
                        Do not use DevTools to distribute malware, impersonate others, send spam, or
                        interfere with the service. Follow request limits.
                    </li>
                </ul>
            ),
        },
        {
            id: 'intellectual-property',
            title: 'Your Content and the Source Code',
            summary: 'Your content stays yours. The source code is open source.',
            body: (
                <>
                    <p>
                        You retain your rights to the content you provide. You authorize DevTools to
                        process it to carry out the actions you request, including storing and
                        displaying shared results and sending emails.
                    </p>
                    <p>
                        The DevTools source code is available under the{' '}
                        <a href="https://github.com/montasim/devtools/blob/main/LICENSE">
                            MIT License
                        </a>
                        .
                    </p>
                </>
            ),
        },
        {
            id: 'disclaimer',
            title: 'Warranties and Accuracy',
            summary: 'Verify results before relying on them for important work.',
            body: (
                <>
                    <p>
                        DevTools is provided as is and as available. To the extent permitted by law,
                        we disclaim warranties, including warranties of merchantability, fitness for
                        a particular purpose, and noninfringement.
                    </p>
                    <p>
                        Verify tool outputs independently before deploying them to production or
                        relying on them for security-sensitive, legal, or other important work. Seek
                        qualified professional advice when the task calls for it.
                    </p>
                    <p>
                        Short links and integrations can take you to third-party services. Those
                        services are responsible for their own content and availability. Review the
                        destination before entering sensitive information.
                    </p>
                </>
            ),
        },
        {
            id: 'liability',
            title: 'Limitation of Liability',
            summary: 'Applicable law determines which limits apply.',
            body: (
                <p>
                    To the extent permitted by law, DevTools is not liable for indirect, incidental,
                    or consequential losses arising from use of the service, errors in tool outputs,
                    or service interruptions. Your mandatory rights under applicable law remain in
                    effect.
                </p>
            ),
        },
        {
            id: 'termination',
            title: 'Stopping Use and Restricted Access',
            summary: 'You can stop using DevTools at any time.',
            body: (
                <p>We may restrict access to the hosted service for violations of these terms.</p>
            ),
        },
        {
            id: 'contact',
            title: 'Contact Us',
            summary: 'Reach the project maintainer.',
            body: (
                <p>
                    Use the{' '}
                    <a href="https://montasim.dev/projects/devtools/contact">
                        DevTools contact form
                    </a>{' '}
                    for questions about these terms or to report abuse.
                </p>
            ),
        },
    ],
};
