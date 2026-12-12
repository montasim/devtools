import { Coffee02Icon, GithubIcon, Message01Icon } from '@hugeicons/core-free-icons';
import { SUPPORT_URL } from './support-link';

/** The legal pages and the project links: in the sidebar’s Support menu and Settings → About. */
export const PAGE_LINKS = [
    { label: 'Privacy', to: '/privacy' },
    { label: 'Terms', to: '/terms' },
    { label: 'Cookies', to: '/cookies' },
    { label: 'Disclaimer', to: '/disclaimer' },
] as const;

export const PROJECT_LINKS = [
    {
        label: 'Support',
        title: 'Support DevTools (opens in a new tab)',
        href: SUPPORT_URL,
        icon: Coffee02Icon,
    },
    {
        label: 'GitHub',
        title: 'Source on GitHub',
        href: 'https://github.com/montasim/devtools',
        icon: GithubIcon,
    },
    {
        label: 'Feedback',
        title: 'Send feedback',
        href: 'https://montasim.dev/projects/devtools/contact',
        icon: Message01Icon,
    },
];
