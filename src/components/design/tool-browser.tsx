import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Page, Panel, Row, Stack } from '@/components/ui/layout';
import { TextLink } from '@/components/ui/link';
import { Heading, Text } from '@/components/ui/typography';
import { GROUPS, PAGE_TYPE_NAMES } from '@/lib/catalog';
import { PAGE_TYPES } from '@/components/page-types/registry';
import { t } from '@/lib/language';

const groups = GROUPS.filter((group) => group.id !== 'ai');
const built = Object.keys(PAGE_TYPES).length;
const total = Object.keys(PAGE_TYPE_NAMES).length;

export function ToolBrowser() {
    return (
        <Page>
            <Stack gap={2}>
                <Heading>{t('Tools')}</Heading>
                <Text tone="muted">
                    {t('Every tool opens in its page type.')} {built} {t('of')} {total}{' '}
                    {t('page types are built.')}
                </Text>
            </Stack>
            {groups.map((group) => (
                <Panel key={group.id}>
                    <Stack gap={4}>
                        <Heading level={2}>{t(group.label)}</Heading>
                        {group.sections.map((section) => (
                            <Stack key={section.pageType} gap={2}>
                                <Row gap={2}>
                                    <Label kind="section">
                                        {t(section.name)} · {section.tools.length}
                                    </Label>
                                    <Badge
                                        size="sm"
                                        tone={PAGE_TYPES[section.pageType] ? 'success' : 'neutral'}
                                    >
                                        {PAGE_TYPES[section.pageType] ? t('Built') : t('Not built')}
                                    </Badge>
                                </Row>
                                <Row gap={3}>
                                    {section.tools.map((tool) => (
                                        <TextLink
                                            key={tool.id}
                                            to="/design/tools/$toolId"
                                            params={{ toolId: tool.id }}
                                            search={{ state: 'ready' }}
                                        >
                                            {t(tool.name)}
                                        </TextLink>
                                    ))}
                                </Row>
                            </Stack>
                        ))}
                    </Stack>
                </Panel>
            ))}
        </Page>
    );
}
