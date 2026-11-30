// Verbatim from prototype/json/disclaimer.html.
import { AlertCircleIcon } from '@hugeicons/core-free-icons';

import { LegalBox } from '../components/legal-box';
import type { LegalDocument } from '../types';

export const disclaimer: LegalDocument = {
    title: 'Disclaimer',
    description: 'What you should know before relying on these tools for important work',
    icon: AlertCircleIcon,
    lastUpdated: 'November 30, 2026',
    sections: [
        {
            id: 'general',
            title: 'General Disclaimer',
            summary: 'Free tools built to help — but not to replace your professional judgment.',
            body: (
                <>
                    <div>
                        <p>
                            DevTools is a free suite of browser-based utilities designed to speed up
                            common developer tasks — formatting JSON, hashing passwords, testing
                            regex, converting units, and more. Think of us as a fast first step, not
                            the final word.
                        </p>
                        <LegalBox tone="info">
                            <p>
                                These tools are built with care and tested thoroughly, but
                                they&apos;re not a substitute for professional review. Always verify
                                results before using them in production.
                            </p>
                        </LegalBox>
                    </div>
                </>
            ),
        },
        {
            id: 'no-warranty',
            title: 'No Warranty',
            summary: 'We stand behind our work, but the law requires us to say this.',
            body: (
                <>
                    <div>
                        <p>
                            DevTools is provided &quot;as is&quot; and &quot;as available.&quot;
                            While we work hard to make every tool reliable, we can&apos;t guarantee:
                        </p>
                        <ul>
                            <li>The service will never have bugs or downtime</li>
                            <li>Results will be perfect in every edge case</li>
                            <li>The tools will fit every specific requirement you have</li>
                        </ul>
                        <p>
                            What we <em>can</em> promise: when something breaks, we fix it fast. And
                            since everything runs in your browser, your data is never at risk from a
                            server-side bug.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'accuracy',
            title: 'Accuracy of Results',
            summary: 'Double-check before you ship — your future self will thank you.',
            body: (
                <>
                    <div>
                        <p>
                            We test every tool against known inputs and outputs. But real-world data
                            can be unpredictable — unusual characters, massive files, or edge cases
                            we haven&apos;t encountered yet can produce unexpected results.
                        </p>
                        <LegalBox tone="warn">
                            <p>
                                Golden rule: Verify before you trust. A 5-second sanity check on the
                                output can save you hours of debugging later. This is good practice
                                with <em>any</em> tool, not just ours.
                            </p>
                        </LegalBox>
                    </div>
                </>
            ),
        },
        {
            id: 'use-at-risk',
            title: 'Use at Your Own Risk',
            summary: 'Great for everyday tasks. Use extra caution with sensitive data.',
            body: (
                <>
                    <div>
                        <p>
                            DevTools is perfect for everyday developer tasks — formatting,
                            converting, generating, and debugging. But use your judgment when the
                            stakes are high.
                        </p>
                        <p>
                            Although all processing happens <strong>locally in your browser</strong>{' '}
                            and nothing is sent to our servers, we still recommend caution with
                            highly sensitive or classified information. Your browser, your device
                            security, and your environment are factors only you can assess.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'third-party-links',
            title: 'Third-Party Links and Services',
            summary: "We link to helpful things — but we don't control what's on the other side.",
            body: (
                <>
                    <div>
                        <p>
                            From time to time, DevTools may link to external websites or services.
                            We&apos;re not responsible for what happens on those sites — their
                            content, privacy practices, or uptime is outside our control.
                        </p>
                        <p>
                            A link doesn&apos;t mean we endorse everything on that site. Apply the
                            same scrutiny you&apos;d use anywhere else on the internet.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'availability',
            title: 'Service Availability',
            summary: 'We aim for always-on, but real life happens.',
            body: (
                <>
                    <div>
                        <p>
                            We keep DevTools running around the clock, but occasional downtime is
                            unavoidable. The site may be briefly unavailable for:
                        </p>
                        <ul>
                            <li>Updates that make the tools better</li>
                            <li>Unexpected technical issues (we fix these fast)</li>
                            <li>External dependencies outside our control</li>
                        </ul>
                        <p>
                            Here&apos;s the good news: since everything runs in your browser, an
                            outage mainly affects loading the page. If you already have a tool open,
                            it keeps working even if the server goes down.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'limitation',
            title: 'Limitation of Liability',
            summary: "Free tools mean reasonable limits on what we're liable for.",
            body: (
                <>
                    <div>
                        <p>
                            DevTools is a free service. Because we don&apos;t charge you anything,
                            our liability is limited to the maximum extent allowed by law.
                            We&apos;re not liable for:
                        </p>
                        <ul>
                            <li>Losses from using (or not being able to use) the tools</li>
                            <li>
                                Errors in tool outputs — which is why we keep reminding you to
                                verify
                            </li>
                            <li>Issues caused by your browser, device, or network</li>
                        </ul>
                        <p>
                            In plain terms: we give you free, carefully built tools that run on your
                            machine. If something goes sideways, we&apos;ll help however we can —
                            but we can&apos;t take on risk that exceeds the price you paid (which is
                            zero).
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'contact',
            title: 'Contact Us',
            summary: "Found an issue? Have a question? We're here.",
            body: (
                <>
                    <div>
                        <p>
                            If you spot an inaccuracy, run into an edge case, or just want to ask
                            about something in this disclaimer:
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
