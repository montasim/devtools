import { Coffee02Icon, GithubIcon } from '@hugeicons/core-free-icons';

import { GROUP_HUES } from '@/components/app-pages/home-data';
import {
    FooterAnchor,
    FooterButton,
    FooterColumn,
    FooterColumns,
    FooterFrame,
    FooterLead,
    FooterLink,
} from '@/components/ui/footer-parts';
import { Logo } from '@/components/ui/sidebar';
import { AI_COLLECTION, AI_ID, GROUPS, TOOL_TOTAL } from '@/lib/catalog';
import { t } from '@/lib/language';

export function HomeFooterSection() {
    return (
        <FooterFrame wordmark="DevTools">
            <FooterLead
                brand={<Logo showName />}
                title="Small jobs, done in your browser"
                detail={t(
                    '{{a}} free tools, no account needed. Files you open stay on your device.',
                    { a: TOOL_TOTAL },
                )}
                actions={
                    <>
                        <FooterButton
                            main
                            href="https://www.supportkori.com/montasim"
                            icon={Coffee02Icon}
                        >
                            {t('Support DevTools')}
                        </FooterButton>
                        <FooterButton href="https://github.com/montasim/devtools" icon={GithubIcon}>
                            {t('GitHub')}
                        </FooterButton>
                    </>
                }
                credit="Made by Montasim"
            />
            <FooterColumns>
                <FooterColumn title="Tools" wide>
                    <FooterLink to="/on-device-ai" hue={GROUP_HUES[AI_ID]}>
                        {t(AI_COLLECTION.label)}
                    </FooterLink>
                    {GROUPS.map((group) => (
                        <FooterLink
                            key={group.id}
                            to="/browse/$groupId"
                            params={{ groupId: group.id }}
                            hue={GROUP_HUES[group.id]}
                        >
                            {t(group.label)}
                        </FooterLink>
                    ))}
                </FooterColumn>
                <FooterColumn title="DevTools">
                    <FooterLink to="/ai">{t('AI workspace')}</FooterLink>
                    <FooterLink to="/library">{t('Library')}</FooterLink>
                    <FooterLink to="/mcp">{t('MCP')}</FooterLink>
                    <FooterLink to="/games">{t('Games')}</FooterLink>
                    <FooterLink to="/reference">{t('Reference')}</FooterLink>
                </FooterColumn>
                <FooterColumn title="Help">
                    <FooterAnchor
                        href="https://montasim.dev/projects/devtools/contact"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        {t('Contact')}
                    </FooterAnchor>
                    <FooterLink to="/legal" search={{ document: 'privacy' }}>
                        {t('Privacy')}
                    </FooterLink>
                    <FooterLink to="/legal" search={{ document: 'terms' }}>
                        {t('Terms')}
                    </FooterLink>
                </FooterColumn>
            </FooterColumns>
        </FooterFrame>
    );
}
