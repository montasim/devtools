import { useState } from 'react';

import { ShareTextResult } from '@/components/page-types/share-text-result';
import type { SocialPostSetup } from '@/components/page-types/social-post-tools';
import { CopyButton, Pane, PaneRow, PhoneTabs } from '@/components/ui/code';
import { ResultEmpty } from '@/components/ui/result-empty';
import { PostCard, PostList } from '@/components/ui/social';
import { TextSource } from '@/components/ui/text-source';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { useShareLink } from '@/hooks/use-share-link';
import type { ToolRun } from '@/hooks/use-tool-run';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import {
    codePoints,
    detectFormat,
    FORMAT_NAMES,
    platformCounts,
    threadPlatform,
} from '@/tools/social/post';

const PREVIEW_LINES = 40;

export function SocialPostView({
    setup,
    size,
    typed,
    onChange,
    pasted,
    onPaste,
    run,
    share,
    onCreate,
}: {
    setup: SocialPostSetup;
    size: WorkspaceSize;
    typed: string;
    onChange: (text: string) => void;
    pasted: boolean;
    onPaste: () => void;
    run: ToolRun;
    share: ReturnType<typeof useShareLink>;
    onCreate: () => void;
}) {
    const [side, setSide] = useState('input');
    const options = run.options;
    const settled = run.status === 'ready' ? run.result : run.previous;
    const result = typeof settled === 'string' && typed.trim() ? settled : '';
    const empty =
        !typed.trim() || run.status === 'error' ? (
            <ResultEmpty tone="canvas" title={setup.waiting} hint={setup.hint} />
        ) : null;
    const cards =
        setup.kind === 'counter'
            ? platformCounts(typed).map((count) => (
                  <PostCard
                      key={count.name}
                      author={count.name}
                      count={count.used}
                      limit={count.limit}
                      over={!count.fits}
                  >
                      {count.note}
                  </PostCard>
              ))
            : setup.kind === 'thread'
              ? result.split('\n\n').map((post, index, posts) => {
                    const platform = threadPlatform(String(options.platform ?? 'x'));
                    const used = platform.measure(post);
                    return (
                        <PostCard
                            key={`${index}-${post.slice(0, 12)}`}
                            author={`Post ${index + 1} of ${posts.length}`}
                            count={used}
                            limit={platform.limit}
                            over={used > platform.limit}
                        >
                            {post}
                        </PostCard>
                    );
                })
              : setup.kind === 'hashtags'
                ? [
                      <PostCard
                          key="tags"
                          author="Hashtags"
                          count={result.split(' ').filter(Boolean).length}
                          limit={Number(options.maximum) || 30}
                      >
                          {result}
                      </PostCard>,
                  ]
                : [
                      <PostCard
                          key="caption"
                          author="Instagram caption"
                          count={codePoints(result)}
                          limit={2200}
                          over={codePoints(result) > 2200}
                      >
                          {result}
                      </PostCard>,
                  ];
    const format = String(options.format ?? 'auto');
    const shown =
        empty ??
        (setup.kind === 'share' ? (
            <ShareTextResult
                title={String(options.title ?? '')}
                preview={typed.split('\n').slice(0, PREVIEW_LINES).join('\n')}
                characters={codePoints(typed)}
                format={`${FORMAT_NAMES[format === 'auto' ? detectFormat(typed) : format] ?? format}${format === 'auto' ? ', detected' : ''}`}
                made={share.made}
                busy={share.busy}
                problem={share.problem}
                ready={run.status === 'ready'}
                onCreate={onCreate}
                onCopy={() => void navigator.clipboard?.writeText(share.made?.url ?? '')}
                onStop={() => void share.stop()}
            />
        ) : (
            <PostList>{result ? cards : null}</PostList>
        ));
    const copy =
        setup.kind === 'share' ? (
            share.made ? (
                <CopyButton label="Copy link" text={share.made.url} />
            ) : null
        ) : result ? (
            <CopyButton label={setup.kind === 'thread' ? 'Copy all' : 'Copy'} text={result} />
        ) : null;
    const source = (bare: boolean) => (
        <TextSource
            title={setup.input}
            bare={bare}
            value={typed}
            onChange={onChange}
            pasted={pasted}
            onPaste={onPaste}
        />
    );
    if (size === 'phone')
        return (
            <Pane>
                <PhoneTabs>
                    <ToggleGroup
                        type="single"
                        width="full"
                        value={side}
                        onValueChange={(next) => (next ? setSide(next) : undefined)}
                        aria-label="Show"
                    >
                        <ToggleGroupItem value="input">{setup.input}</ToggleGroupItem>
                        <ToggleGroupItem value="result">{setup.resultTitle}</ToggleGroupItem>
                    </ToggleGroup>
                </PhoneTabs>
                {side === 'input' ? source(true) : shown}
            </Pane>
        );
    return (
        <PaneRow>
            {source(false)}
            <Pane title={setup.resultTitle} actions={copy}>
                {shown}
            </Pane>
        </PaneRow>
    );
}
