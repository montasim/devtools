import { Settings02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { WorkspacePreview } from '@/components/design/workspace-preview';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Page, Panel, Row, Stack } from '@/components/ui/layout';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Heading, Text } from '@/components/ui/typography';
import { t } from '@/lib/language';

export function PrimitiveGallery() {
    return (
        <Page>
            <Stack gap={2}>
                <Heading>{t('Primitives')}</Heading>
                <Text tone="muted">
                    {t('Every base control in each variant, at the mockup’s sizes.')}
                </Text>
            </Stack>
            <Panel>
                <Label kind="section">{t('Buttons')}</Label>
                <Row>
                    <Button>{t('Outline')}</Button>
                    <Button variant="primary">{t('Primary')}</Button>
                    <Button variant="ai">{t('AI')}</Button>
                    <Button variant="ghost">{t('Ghost')}</Button>
                    <Button aria-pressed>{t('Pressed')}</Button>
                    <Button variant="destructive">{t('Delete')}</Button>
                    <Button disabled>{t('Disabled')}</Button>
                    <Button size="sm">{t('Small text')}</Button>
                    <Button size="icon" aria-label={t('Settings')}>
                        <HugeiconsIcon icon={Settings02Icon} />
                    </Button>
                    <Button variant="link">{t('Link')}</Button>
                </Row>
            </Panel>
            <Panel>
                <Label kind="section">{t('Fields')}</Label>
                <Row gap={4}>
                    <Stack gap={1}>
                        <Label htmlFor="g-name">{t('Name')}</Label>
                        <Input id="g-name" placeholder={t('Alex Morgan')} />
                    </Stack>
                    <Stack gap={1}>
                        <Label htmlFor="g-secret">{t('Secret')}</Label>
                        <Input id="g-secret" tone="secret" type="password" defaultValue="example" />
                    </Stack>
                    <Stack gap={1}>
                        <Label>{t('Indent')}</Label>
                        <Select defaultValue="2">
                            <SelectTrigger aria-label={t('Indent')}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="2">{t('2 spaces')}</SelectItem>
                                <SelectItem value="4">{t('4 spaces')}</SelectItem>
                                <SelectItem value="tab">{t('Tab')}</SelectItem>
                            </SelectContent>
                        </Select>
                    </Stack>
                </Row>
                <Stack gap={1}>
                    <Label htmlFor="g-notes">{t('Notes')}</Label>
                    <Textarea id="g-notes" placeholder={t('Longer text')} />
                </Stack>
            </Panel>
            <Panel>
                <Label kind="section">{t('Choices')}</Label>
                <Row gap={6}>
                    <ToggleGroup type="single" defaultValue="tree" aria-label={t('View')}>
                        <ToggleGroupItem value="tree">{t('Tree')}</ToggleGroupItem>
                        <ToggleGroupItem value="raw">{t('Raw')}</ToggleGroupItem>
                        <ToggleGroupItem value="table">{t('Table')}</ToggleGroupItem>
                    </ToggleGroup>
                    <Label kind="inline">
                        <Checkbox defaultChecked />
                        {t('Sort keys')}
                    </Label>
                    <Label kind="inline">
                        <Checkbox />
                        {t('Minify')}
                    </Label>
                    <Slider defaultValue={[60]} aria-label={t('Quality')} />
                </Row>
            </Panel>
            <Panel>
                <Label kind="section">{t('Badges')}</Label>
                <Row>
                    <Badge>{t('Neutral')}</Badge>
                    <Badge tone="success">{t('Valid')}</Badge>
                    <Badge tone="ai">{t('AI')}</Badge>
                    <Badge tone="warning">{t('Warning')}</Badge>
                    <Badge tone="danger">{t('Error')}</Badge>
                    <Badge size="sm">{t('Small')}</Badge>
                </Row>
            </Panel>
            <WorkspacePreview />
        </Page>
    );
}
