// Verbatim from prototype/json/privacy.html.
import { Shield01Icon } from '@hugeicons/core-free-icons';

import { LegalBox } from '../components/legal-box';
import type { LegalDocument } from '../types';

export const privacyPolicy: LegalDocument = {
    title: 'Privacy Policy',
    description: 'We built these tools so your data never has to leave your browser',
    icon: Shield01Icon,
    lastUpdated: 'November 30, 2026',
    sections: [
        {
            id: 'introduction',
            title: 'Introduction',
            summary:
                "We don't just respect your privacy — we designed the entire product around it.",
            body: (
                <>
                    <div>
                        <p>
                            Most online tools upload your data to a server you can&apos;t see. We
                            took a different approach: everything runs in your browser. This policy
                            explains what little information we do collect, and more importantly,
                            what we don&apos;t.
                        </p>
                        <LegalBox tone="info">
                            <p>
                                The bottom line: Your data stays on your device. We literally
                                can&apos;t see it, and we wouldn&apos;t want to even if we could.
                            </p>
                        </LegalBox>
                    </div>
                </>
            ),
        },
        {
            id: 'information-we-collect',
            title: 'Information We Collect',
            summary: 'Very little — and nothing you type into our tools.',
            body: (
                <>
                    <div>
                        <div>
                            <h3>Basic Device Info (Automatic)</h3>
                            <p>
                                Like most websites, we receive standard information your browser
                                sends automatically:
                            </p>
                            <ul>
                                <li>Browser type and version</li>
                                <li>Operating system</li>
                                <li>Screen resolution</li>
                                <li>Language and region settings</li>
                            </ul>
                            <p>
                                This helps us fix bugs and ensure the site works on your setup. It
                                tells us nothing about you personally.
                            </p>
                        </div>
                        <div>
                            <h3>Local Storage (On Your Device Only)</h3>
                            <p>
                                We save your preferences and recent inputs locally so you don&apos;t
                                have to re-enter them every visit:
                            </p>
                            <ul>
                                <li>Recent tool usage history</li>
                                <li>Preferences and settings</li>
                                <li>Input data for quick access</li>
                            </ul>
                            <p>
                                <strong>This data lives in your browser and nowhere else.</strong>{' '}
                                You can clear it anytime from your browser settings.
                            </p>
                        </div>
                        <div>
                            <h3>Cookies</h3>
                            <p>A small number of cookies keep the site working smoothly:</p>
                            <ul>
                                <li>
                                    <strong>Essential:</strong> Required for login and core
                                    functionality
                                </li>
                                <li>
                                    <strong>Preferences:</strong> Remember your settings between
                                    visits
                                </li>
                                <li>
                                    <strong>Analytics:</strong> Help us understand how the site is
                                    used so we can make it better
                                </li>
                            </ul>
                        </div>
                    </div>
                </>
            ),
        },
        {
            id: 'how-we-use-information',
            title: 'How We Use Your Information',
            summary: 'Only to keep things running and getting better — never to profile or sell.',
            body: (
                <>
                    <div>
                        <p>
                            The limited information we collect serves one purpose: making these
                            tools better for you. Here&apos;s exactly what we use it for:
                        </p>
                        <ul>
                            <li>
                                <strong>Fixing bugs:</strong> When something breaks, device info
                                helps us reproduce and fix it faster
                            </li>
                            <li>
                                <strong>Building what you need:</strong> Usage patterns tell us
                                which tools are most useful so we prioritize the right features
                            </li>
                            <li>
                                <strong>Performance:</strong> We monitor load times and errors to
                                keep things fast
                            </li>
                            <li>
                                <strong>Responding to you:</strong> If you reach out, we use your
                                message to help
                            </li>
                        </ul>
                        <p>
                            What we <strong>don&apos;t</strong> do: sell your data, serve targeted
                            ads, build user profiles, or share information with data brokers.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'data-processing',
            title: 'Data Processing and Location',
            summary: "Your data doesn't travel — it stays right where you are.",
            body: (
                <>
                    <div>
                        <div>
                            <h3>Everything Happens in Your Browser</h3>
                            <p>
                                When you paste JSON, generate a hash, or convert a file, that
                                processing happens on <strong>your device</strong>. The data you
                                input into any tool is never uploaded to our servers unless you
                                explicitly trigger an action that requires it (like shortening a
                                URL).
                            </p>
                        </div>
                        <LegalBox tone="ok">
                            <p>
                                Unlike most online tools, we can&apos;t see what you type, paste, or
                                upload — because it never reaches our servers. Your inputs and
                                outputs exist only on your machine.
                            </p>
                        </LegalBox>
                    </div>
                </>
            ),
        },
        {
            id: 'third-party-services',
            title: 'Third-Party Services',
            summary: 'A short list of services we rely on — and why.',
            body: (
                <>
                    <div>
                        <p>
                            We keep third-party dependencies to a minimum. Here are the only
                            external services involved:
                        </p>
                        <ul>
                            <li>
                                <strong>Analytics</strong> (e.g., Google Analytics) — to understand
                                general traffic patterns, not individual users
                            </li>
                            <li>
                                <strong>Content delivery network</strong> — to serve the site fast
                                regardless of your location
                            </li>
                            <li>
                                <strong>Error tracking</strong> — to catch and fix bugs before they
                                affect you
                            </li>
                        </ul>
                        <p>
                            These services only receive the minimum data needed to do their job.
                            They are contractually obligated not to use it for anything else.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'data-security',
            title: 'Data Security',
            summary: 'The best security is not having the data in the first place.',
            body: (
                <>
                    <div>
                        <p>
                            We can&apos;t lose what we don&apos;t have. Since your tool inputs never
                            reach our servers, they can&apos;t be leaked, hacked, or misused from
                            our end. For the limited data we do handle:
                        </p>
                        <ul>
                            <li>
                                All connections are encrypted with HTTPS — your traffic can&apos;t
                                be intercepted
                            </li>
                            <li>Our hosting infrastructure receives regular security updates</li>
                            <li>We monitor for vulnerabilities continuously</li>
                        </ul>
                        <p>
                            That said, no system is perfect. If you ever discover a security
                            concern, please let us know and we&apos;ll address it immediately.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'your-rights',
            title: 'Your Rights and Choices',
            summary: "It's your data — you decide what happens with it.",
            body: (
                <>
                    <div>
                        <p>
                            Depending on where you live, you may have legal rights over your
                            personal data. We support all of them:
                        </p>
                        <ul>
                            <li>
                                <strong>See what we have:</strong> Request a copy of any personal
                                data we hold about you
                            </li>
                            <li>
                                <strong>Fix what&apos;s wrong:</strong> Ask us to correct inaccurate
                                information
                            </li>
                            <li>
                                <strong>Delete it all:</strong> Request full deletion of your
                                personal data — no questions asked
                            </li>
                            <li>
                                <strong>Say no:</strong> Object to processing of your data for
                                specific purposes
                            </li>
                        </ul>
                        <p>
                            To exercise any of these rights, reach out using the contact details
                            below. We aim to respond within 30 days.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'contact',
            title: 'Contact Us',
            summary: "Questions? Concerns? We're here.",
            body: (
                <>
                    <div>
                        <p>
                            If anything in this policy is unclear, or you want to exercise your data
                            rights, don&apos;t hesitate to reach out:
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
