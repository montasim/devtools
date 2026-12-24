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

export function PrimitiveGallery() {
    return (
        <Page>
            <Stack gap={2}>
                <Heading>Primitives</Heading>
                <Text tone="muted">Every base control in each variant, at the mockup’s sizes.</Text>
            </Stack>
            <Panel>
                <Label kind="section">Buttons</Label>
                <Row>
                    <Button>Outline</Button>
                    <Button variant="primary">Primary</Button>
                    <Button variant="ai">AI</Button>
                    <Button variant="ghost">Ghost</Button>
                    <Button aria-pressed>Pressed</Button>
                    <Button variant="destructive">Delete</Button>
                    <Button disabled>Disabled</Button>
                    <Button size="sm">Small text</Button>
                    <Button size="icon" aria-label="Settings">
                        <HugeiconsIcon icon={Settings02Icon} />
                    </Button>
                    <Button variant="link">Link</Button>
                </Row>
            </Panel>
            <Panel>
                <Label kind="section">Fields</Label>
                <Row gap={4}>
                    <Stack gap={1}>
                        <Label htmlFor="g-name">Name</Label>
                        <Input id="g-name" placeholder="Alex Morgan" />
                    </Stack>
                    <Stack gap={1}>
                        <Label htmlFor="g-secret">Secret</Label>
                        <Input id="g-secret" tone="secret" type="password" defaultValue="example" />
                    </Stack>
                    <Stack gap={1}>
                        <Label>Indent</Label>
                        <Select defaultValue="2">
                            <SelectTrigger aria-label="Indent">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="2">2 spaces</SelectItem>
                                <SelectItem value="4">4 spaces</SelectItem>
                                <SelectItem value="tab">Tab</SelectItem>
                            </SelectContent>
                        </Select>
                    </Stack>
                </Row>
                <Stack gap={1}>
                    <Label htmlFor="g-notes">Notes</Label>
                    <Textarea id="g-notes" placeholder="Longer text" />
                </Stack>
            </Panel>
            <Panel>
                <Label kind="section">Choices</Label>
                <Row gap={6}>
                    <ToggleGroup type="single" defaultValue="tree" aria-label="View">
                        <ToggleGroupItem value="tree">Tree</ToggleGroupItem>
                        <ToggleGroupItem value="raw">Raw</ToggleGroupItem>
                        <ToggleGroupItem value="table">Table</ToggleGroupItem>
                    </ToggleGroup>
                    <Label kind="inline">
                        <Checkbox defaultChecked />
                        Sort keys
                    </Label>
                    <Label kind="inline">
                        <Checkbox />
                        Minify
                    </Label>
                    <Slider defaultValue={[60]} aria-label="Quality" />
                </Row>
            </Panel>
            <Panel>
                <Label kind="section">Badges</Label>
                <Row>
                    <Badge>Neutral</Badge>
                    <Badge tone="success">Valid</Badge>
                    <Badge tone="ai">AI</Badge>
                    <Badge tone="warning">Warning</Badge>
                    <Badge tone="danger">Error</Badge>
                    <Badge size="sm">Small</Badge>
                </Row>
            </Panel>
            <WorkspacePreview />
        </Page>
    );
}
