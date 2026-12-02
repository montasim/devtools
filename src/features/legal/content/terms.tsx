// Verbatim from prototype/json/terms.html.
import { LegalDocument01Icon } from '@hugeicons/core-free-icons';

import { LegalBox } from '../components/legal-box';
import type { LegalDocument } from '../types';

export const termsOfService: LegalDocument = {
    title: 'Terms of Service',
    description:
        'The straightforward rules for using our free tools — written for humans, not lawyers',
    icon: LegalDocument01Icon,
    lastUpdated: 'November 30, 2026',
    sections: [
        {
            id: 'agreement',
            title: 'Agreement to Terms',
            summary: "Using our tools means you're okay with these straightforward rules.",
            body: (
                <>
                    <div>
                        <p>
                            By using DevTools, you&apos;re agreeing to a simple deal: we provide
                            free tools that respect your privacy, and you use them responsibly.
                            That&apos;s it.
                        </p>
                        <p>
                            These terms exist to protect both of us. If any part doesn&apos;t work
                            for you, you&apos;re free to stop using the service at any time.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'service',
            title: 'What We Provide',
            summary: 'Free, browser-based developer tools — no installs, no accounts, no catch.',
            body: (
                <>
                    <div>
                        <p>
                            DevTools is a free suite of 56 browser-based utilities for developers.
                            Everything runs locally in your browser:
                        </p>
                        <ul>
                            <li>JSON formatting, validation, diffing, and transformation</li>
                            <li>Text comparison, cleaning, and case conversion</li>
                            <li>Base64, URL, and HTML entity encoding/decoding</li>
                            <li>Hashing, password generation, and cryptography</li>
                            <li>Network tools, reference tables, and more</li>
                        </ul>
                        <p>
                            We do our best to keep things running smoothly, but like any free
                            service, we can&apos;t promise 100% uptime. We may occasionally update,
                            pause, or change features as we improve things.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'responsibilities',
            title: 'Your Responsibilities',
            summary: 'A short, reasonable list — mostly common sense.',
            body: (
                <>
                    <div>
                        <p>
                            We keep the rules simple because we trust you to use good judgment.
                            Just:
                        </p>
                        <ul>
                            <li>
                                <strong>Use the tools lawfully</strong> — don&apos;t do anything
                                illegal with them
                            </li>
                            <li>
                                <strong>Play fair</strong> — don&apos;t try to break, overload, or
                                hack the service
                            </li>
                            <li>
                                <strong>Be respectful</strong> — these tools are shared by everyone
                            </li>
                        </ul>
                        <p>
                            In short: use DevTools the way you&apos;d want others to use a service
                            you built.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'intellectual-property',
            title: 'Intellectual Property',
            summary: 'Your data is yours. Our code is ours. Simple.',
            body: (
                <>
                    <div>
                        <p>
                            The DevTools platform, its design, and its source code belong to
                            DevTools and are protected by copyright and intellectual property laws.
                        </p>
                        <LegalBox tone="info">
                            <p>
                                What you put in, stays yours. Any text, JSON, files, or other data
                                you input into our tools remains 100% your property. We process it
                                only to give you the result you asked for — nothing more.
                            </p>
                        </LegalBox>
                    </div>
                </>
            ),
        },
        {
            id: 'disclaimer',
            title: 'Disclaimer of Warranties',
            summary:
                'We built these tools carefully, but use professional judgment for critical work.',
            body: (
                <>
                    <div>
                        <p>
                            We build these tools with care and test them thoroughly, but
                            they&apos;re provided &quot;as is&quot; and &quot;as available&quot; —
                            without formal warranties. Specifically:
                        </p>
                        <ul>
                            <li>Results are not guaranteed to be error-free</li>
                            <li>Tools may not fit every specific use case</li>
                            <li>Service may occasionally be unavailable</li>
                        </ul>
                        <p>
                            <strong>Practical advice:</strong> For production code,
                            security-sensitive operations, or legal/compliance work, always
                            double-check results with your own verification. These tools are a fast
                            starting point, not a substitute for professional review.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'liability',
            title: 'Limitation of Liability',
            summary: 'Free tools come with reasonable limits on our liability.',
            body: (
                <>
                    <div>
                        <p>
                            Since DevTools is free and all processing happens in your browser, our
                            liability is limited to the maximum extent permitted by law. We&apos;re
                            not liable for indirect, incidental, or consequential damages.
                        </p>
                        <p>
                            In plain terms: we give you free tools that run on your machine. If
                            something goes wrong, we&apos;ll do our best to help — but we can&apos;t
                            be held responsible for losses beyond our control.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'termination',
            title: 'Termination',
            summary: 'You can stop anytime. We can too, if the rules are broken.',
            body: (
                <>
                    <div>
                        <p>
                            You can stop using DevTools at any time — no notice needed, no strings
                            attached.
                        </p>
                        <p>
                            On our end, we may restrict access if these terms are violated, but
                            that&apos;s a last resort we&apos;ve never needed to use.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'contact',
            title: 'Contact Us',
            summary: "Questions about these terms? We're happy to clarify.",
            body: (
                <>
                    <div>
                        <p>
                            If anything in these terms is unclear or you want to discuss them, reach
                            out:
                        </p>
                        <LegalBox>
                            <p className="font-medium">
                                <a
                                    href="https://montasim.dev/projects/devtools/contact"
                                    target="_blank"
                                    rel="noopener"
                                >
                                    Contact us
                                </a>
                            </p>
                            <p>We respond to every inquiry within 30 days.</p>
                        </LegalBox>
                    </div>
                </>
            ),
        },
    ],
};
