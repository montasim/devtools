import { Copy01Icon, Image01Icon, SparklesIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Chip, FileChip } from '@/components/ui/chip';
import { CodeBlock } from '@/components/ui/code-block';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuFooter,
    ContextMenuItem,
    ContextMenuLabel,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { EmptyState, Progress, Skeleton } from '@/components/ui/feedback';
import { Input } from '@/components/ui/input';
import { Kbd, Keys } from '@/components/ui/kbd';
import { NavCount, NavRow } from '@/components/ui/nav-row';
import { Segmented } from '@/components/ui/segmented';
import {
    Callout,
    Card,
    PageHeader,
    SectionLabel,
    VDivider,
    WorkspaceHeader,
} from '@/components/ui/surface';
import { Switch } from '@/components/ui/switch';

const icon = (i: typeof Copy01Icon) => <HugeiconsIcon icon={i} />;

/**
 * Each basic component, marked with the spec class it draws (`data-spec`). The spec check renders
 * the same class with the spec's own CSS and compares their computed styles.
 */
export function ComponentsPage() {
    const [seg, setSeg] = useState('a');
    const [on, setOn] = useState(true);
    return (
        <div className="grid content-start gap-6 p-6">
            <Row label="Buttons">
                <Button data-spec="mb">Run</Button>
                <Button data-spec="mb pr" variant="solid">
                    Run
                </Button>
                <Button data-spec="mb ai" variant="ai">
                    Run
                </Button>
                <Button data-spec="mb on" variant="selected">
                    Run
                </Button>
                <Button data-spec="mb gh" variant="ghost">
                    Run
                </Button>
                <Button data-spec="mb sm" size="sm">
                    Run
                </Button>
                <Button size="icon" aria-label="Copy">
                    {icon(Copy01Icon)}
                </Button>
                <Button size="lg" variant="solid">
                    Play
                </Button>
                <span className="rounded-lg bg-[#254039] p-2">
                    <Button variant="glass">Watch the trailer</Button>
                </span>
            </Row>
            <Row label="Badges and chips">
                <Badge data-spec="badge">New</Badge>
                <Badge data-spec="badge ai" tone="ai">
                    AI
                </Badge>
                <Badge data-spec="badge ok" tone="brand">
                    Ready
                </Badge>
                <Chip data-spec="pill">Image</Chip>
                <Chip data-spec="pill on" tone="on">
                    Image
                </Chip>
                <Chip data-spec="pill ai" tone="ai">
                    {icon(SparklesIcon)} Ask
                </Chip>
                <FileChip data-spec="fchip">{icon(Image01Icon)} team.jpg</FileChip>
                <Kbd data-spec="k">K</Kbd>
                <Keys keys={['⌘', '⇧', 'C']} />
            </Row>
            <Row label="Fields">
                <Input data-spec="in" defaultValue="orders.json" className="w-40" />
                <Input secret defaultValue="dtk_live_8f2c" className="w-40" />
                <div data-spec="seg" data-spec-first>
                    <Segmented
                        variant="spec"
                        ariaLabel="Indent"
                        value={seg}
                        onChange={setSeg}
                        items={[
                            { value: 'a', label: '2 spaces' },
                            { value: 'b', label: '4 spaces' },
                            { value: 'c', label: 'Tab' },
                        ]}
                    />
                </div>
                <Switch checked={on} onCheckedChange={setOn} aria-label="Group colours" />
            </Row>
            <div className="grid max-w-3xl gap-3">
                <WorkspaceHeader data-spec="wh">
                    <b>JSON formatter</b>
                    <VDivider />
                    <span className="flex-1" />
                    <Button>Save</Button>
                    <Button>Share</Button>
                </WorkspaceHeader>
                <PageHeader title="Library" sub="Stored in this browser" />
                <SectionLabel data-spec="slab">Today</SectionLabel>
                <SectionLabel data-spec="gds" panel>
                    Your play
                </SectionLabel>
                <div className="grid w-60 gap-px">
                    <NavRow data-spec="hrow on" active>
                        {icon(Image01Icon)} Images <NavCount>102</NavCount>
                    </NavRow>
                    <NavRow data-spec="hrow">
                        {icon(Image01Icon)} PDF <NavCount>65</NavCount>
                    </NavRow>
                </div>
                <Card data-spec="lcard" data-spec-skip="height">
                    <b>1 · Your API key</b>
                    <span className="text-xs text-subtle">Fills in the setup; not saved</span>
                </Card>
                <Card data-spec="rcard" data-spec-skip="height" result>
                    <b>Done: 3 images</b>
                </Card>
                <Callout data-spec="callout" data-spec-skip="height" icon={icon(SparklesIcon)}>
                    <b>What leaves this device</b>
                    <span className="text-subtle">Only what you send on purpose.</span>
                </Callout>
                <div data-spec="bar" data-spec-first>
                    <Progress value={0.45} />
                </div>
                <Skeleton data-spec="skb" data-spec-skip="height" width="40%" />
                <div data-spec="codeb" data-spec-first data-spec-skip="height">
                    <CodeBlock code={'{\n  "a": 1\n}'} />
                </div>
                <CodeBlock numbered code={'{\n  "a": 1\n}'} />
                <div className="relative flex h-40 rounded-[10px] border border-line">
                    <EmptyState icon={icon(Image01Icon)} title="Nothing saved yet">
                        Use Save on any result to keep it here.
                    </EmptyState>
                </div>
                <ContextMenu>
                    <ContextMenuTrigger className="grid h-20 place-items-center rounded-[10px] border border-dashed border-line-strong text-subtle">
                        Right-click here
                    </ContextMenuTrigger>
                    <ContextMenuContent>
                        <ContextMenuLabel>JSON formatter</ContextMenuLabel>
                        <ContextMenuItem icon={icon(Copy01Icon)} shortcut="⌘ ⇧ C">
                            Copy
                        </ContextMenuItem>
                        <ContextMenuSeparator />
                        <ContextMenuItem icon={icon(SparklesIcon)}>Work with AI</ContextMenuItem>
                        <ContextMenuFooter>
                            Shift + right-click for the browser’s menu
                        </ContextMenuFooter>
                    </ContextMenuContent>
                </ContextMenu>
            </div>
        </div>
    );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <section className="grid gap-2">
            <SectionLabel panel>{label}</SectionLabel>
            <div className="flex flex-wrap items-center gap-2">{children}</div>
        </section>
    );
}
