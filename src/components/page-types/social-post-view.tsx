import { useState } from 'react';

import type { SocialPostTool } from '@/components/page-types/social-post-tools';
import {
    CodeBlock,
    CodeSurface,
    CopyButton,
    Pane,
    PaneRow,
    PhoneTabs,
    StatusNote,
} from '@/components/ui/code';
import { PostCard, PostList } from '@/components/ui/social';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { socialPost } from '@/lib/social-post';

const RESULT_TITLE = {
    thread: 'Posts',
    counter: 'Platforms',
    caption: 'Preview',
    hashtags: 'Preview',
    share: 'Share link',
};

export function SocialPostView({
    part,
    size,
    tool,
}: {
    part: 'main' | 'status';
    size: WorkspaceSize;
    tool: SocialPostTool;
}) {
    const ctx = useToolValues();
    const [tab, setTab] = useState('preview');
    const values = Object.fromEntries(
        (ctx?.fields ?? []).map((field) => [
            field.key,
            field.key in (ctx?.values ?? {}) ? ctx?.values[field.key] : field.i,
        ]),
    );
    const result = socialPost(tool.kind, tool.input, values);
    if (part === 'status')
        return (
            <>
                <StatusNote>{result.status}</StatusNote>
                <BarSpacer />
                <CopyButton
                    label={tool.kind === 'share' ? 'Copy link' : 'Copy'}
                    text={result.copy}
                />
            </>
        );
    const shown =
        tool.kind === 'share' ? (
            <Pane title={RESULT_TITLE.share}>
                <CodeSurface>
                    <CodeBlock
                        wrap
                        numbered={false}
                        lines={result.posts[0]?.text.split('\n') ?? []}
                    />
                </CodeSurface>
            </Pane>
        ) : (
            <PostList>
                {result.posts.map((post, index) => (
                    <PostCard
                        key={`${post.position}-${index}`}
                        author="Your name"
                        count={post.count}
                        limit={post.limit}
                        position={post.position}
                    >
                        {post.text}
                    </PostCard>
                ))}
            </PostList>
        );
    const input = (
        <CodeSurface>
            <CodeBlock wrap lines={tool.input.split('\n')} />
        </CodeSurface>
    );
    if (size === 'phone')
        return (
            <Pane>
                <PhoneTabs>
                    <ToggleGroup
                        type="single"
                        width="full"
                        value={tab}
                        onValueChange={(next) => (next ? setTab(next) : undefined)}
                        aria-label="Show"
                    >
                        <ToggleGroupItem value="write">Write</ToggleGroupItem>
                        <ToggleGroupItem value="preview">{RESULT_TITLE[tool.kind]}</ToggleGroupItem>
                    </ToggleGroup>
                </PhoneTabs>
                {tab === 'write' ? input : shown}
            </Pane>
        );
    return (
        <PaneRow>
            <Pane title="Text">{input}</Pane>
            {shown}
        </PaneRow>
    );
}
