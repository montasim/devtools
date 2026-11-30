// Verbatim from prototype/json/cookies.html.
import { CookieIcon } from '@hugeicons/core-free-icons';

import { LegalBox } from '../components/legal-box';
import type { LegalDocument } from '../types';

export const cookiePolicy: LegalDocument = {
    title: 'Cookie Policy',
    description: 'A no-surprises look at the few cookies we use and why',
    icon: CookieIcon,
    lastUpdated: 'November 30, 2026',
    sections: [
        {
            id: 'introduction',
            title: 'Introduction',
            summary: 'Most sites bury this page. We wrote it to be actually useful.',
            body: (
                <>
                    <div>
                        <p>
                            We use a small number of cookies to keep DevTools working smoothly and
                            remember your preferences between visits. No more, no less.
                        </p>
                        <LegalBox tone="info">
                            <p>
                                Zero advertising cookies. Zero cross-site tracking. We only use
                                cookies to make your experience better — not to follow you around
                                the internet.
                            </p>
                        </LegalBox>
                    </div>
                </>
            ),
        },
        {
            id: 'what-are-cookies',
            title: 'What Are Cookies',
            summary: 'A quick explainer — skip this if you already know.',
            body: (
                <>
                    <div>
                        <p>
                            Cookies are tiny text files your browser saves when you visit a website.
                            Think of them like a sticky note your browser leaves for itself — “this
                            user prefers dark mode” or “this session is still active.”
                        </p>
                        <p>
                            We also use <strong>local storage</strong> and{' '}
                            <strong>session storage</strong>, which work like cookies but can
                            remember more. That&apos;s how your tool inputs and history survive a
                            page refresh.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'how-we-use',
            title: 'How We Use Cookies',
            summary: 'Every cookie we set has a specific job — nothing sneaky.',
            body: (
                <>
                    <ul>
                        <li>
                            <strong>Keep you logged in</strong> — so you don&apos;t have to sign in
                            on every page
                        </li>
                        <li>
                            <strong>Remember your preferences</strong> — theme, layout, and tool
                            settings stay the way you left them
                        </li>
                        <li>
                            <strong>Save your work</strong> — tool inputs and history are stored
                            locally so nothing&apos;s lost if you accidentally close the tab
                        </li>
                        <li>
                            <strong>Make things faster</strong> — analytics (anonymized) help us
                            find bottlenecks and fix them
                        </li>
                    </ul>
                </>
            ),
        },
        {
            id: 'types-of-cookies',
            title: 'Types of Cookies We Use',
            summary: 'Just three categories — and not a single ad tracker among them.',
            body: (
                <>
                    <div>
                        <div>
                            <div>
                                <div>
                                    <span> E </span>
                                </div>
                                <h3>
                                    Essential Cookies <span> (can&apos;t turn these off) </span>
                                </h3>
                            </div>
                            <p>
                                These keep the site working — session tokens, login state, and
                                security features. Without them, DevTools can&apos;t remember
                                you&apos;re logged in from one page to the next.
                            </p>
                        </div>
                        <div>
                            <div>
                                <div>
                                    <span> F </span>
                                </div>
                                <h3>
                                    Functional Cookies <span> (nice to have) </span>
                                </h3>
                            </div>
                            <p>
                                Your theme preference, layout choices, and tool configurations. The
                                site works without them, but you&apos;d have to re-set everything
                                every visit.
                            </p>
                        </div>
                        <div>
                            <div>
                                <div>
                                    <span> A </span>
                                </div>
                                <h3>
                                    Analytics Cookies <span> (fully anonymized) </span>
                                </h3>
                            </div>
                            <p>
                                Anonymized data about which tools get used most and where things are
                                slow. We use this to decide what to improve — not to build a profile
                                on you.
                            </p>
                        </div>
                    </div>
                </>
            ),
        },
        {
            id: 'managing-cookies',
            title: 'Managing Your Cookie Preferences',
            summary: "It's your browser — you're in charge.",
            body: (
                <>
                    <div>
                        <p>
                            You can block, delete, or limit cookies anytime through your browser
                            settings. Here&apos;s how:
                        </p>
                        <ul>
                            <li>
                                <strong>Browser settings:</strong> Every major browser lets you
                                block or delete cookies in its preferences
                            </li>
                            <li>
                                <strong>Analytics opt-out:</strong> Use browser extensions to opt
                                out of analytics tracking if you prefer
                            </li>
                            <li>
                                <strong>Nuclear option:</strong> Clear all browser data to wipe
                                everything — cookies, local storage, the lot
                            </li>
                        </ul>
                        <LegalBox tone="warn">
                            <p>
                                Heads up: blocking essential cookies means DevTools won&apos;t be
                                able to keep you logged in or save your preferences. The tools will
                                still work, but you&apos;ll start fresh each visit.
                            </p>
                        </LegalBox>
                    </div>
                </>
            ),
        },
        {
            id: 'third-party',
            title: 'Third-Party Cookies',
            summary: 'The short list of external cookies — and nothing from ad companies.',
            body: (
                <>
                    <div>
                        <p>
                            We don&apos;t allow third-party advertising cookies. Period. The only
                            external cookies that may appear come from:
                        </p>
                        <ul>
                            <li>
                                <strong>Analytics</strong> — anonymized traffic data so we know
                                which tools to improve
                            </li>
                            <li>
                                <strong>CDN</strong> — delivers the site fast no matter where you
                                are
                            </li>
                        </ul>
                        <p>
                            These services may set their own cookies to function, but they
                            don&apos;t track you across other websites.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'updates',
            title: 'Policy Updates',
            summary: "If we change something, you'll see it here.",
            body: (
                <>
                    <div>
                        <p>
                            We may update this policy when our practices change. When we do,
                            we&apos;ll update the date at the bottom of this page so you can tell
                            what&apos;s new.
                        </p>
                        <p>
                            We won&apos;t silently add advertising cookies or cross-site trackers.
                            If we ever change the type of cookies we use, you&apos;ll know.
                        </p>
                    </div>
                </>
            ),
        },
        {
            id: 'contact',
            title: 'Contact Us',
            summary: "Still have questions? We're happy to explain.",
            body: (
                <>
                    <div>
                        <p>If anything about our cookie use is unclear, just ask:</p>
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
