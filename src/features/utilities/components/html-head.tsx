import { useEffect, useMemo } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { CodeView } from '@/features/json/components/result/code-view';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import {
    BarSelect,
    Empty,
    Motion,
    Panel,
    SPLIT,
    TextField,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import {
    generateHead,
    HEAD_LIMITS,
    HEAD_ROBOTS,
    headOptions,
    type HeadOptions,
} from '../html-head';
import { usePreference } from '../preferences';

const defaults: HeadOptions = {
    title: '',
    description: '',
    canonical: '',
    favicon: '',
    robots: 'default',
    social: false,
    image: '',
    imageAlt: '',
};
const filename = 'head.html';

export default function HtmlHead({ operation }: { operation: Operation }) {
    const [settings, setSettings] = usePreference<HeadOptions>('html-head.settings', defaults);
    const set = <K extends keyof HeadOptions>(key: K, value: HeadOptions[K]) => {
        setSettings({ ...settings, [key]: value });
    };
    const { title, description, canonical, favicon, robots, social, image, imageAlt } = settings;
    const started = Boolean(
        title.trim() || description || canonical || favicon || social || robots !== 'default',
    );
    const result = useMemo(() => headOptions.safeParse(settings), [settings]);
    const html = result.success ? generateHead(result.data) : '';
    const error = !result.success && started ? result.error.issues[0]?.message : undefined;

    const { publish } = operation;
    useEffect(() => {
        publish(
            html
                ? {
                      text: html,
                      file: filename,
                      title: title.trim().slice(0, 80),
                      cards: [{ label: 'HTML head', text: html }],
                  }
                : undefined,
        );
    }, [html, publish, title]);

    return (
        <div data-enter-group className={SPLIT}>
            <Panel title="Page details" fill guide="head-details">
                <div className="grid gap-4 p-4">
                    <TextField
                        label="Page title"
                        value={title}
                        onChange={(e) => set('title', e.target.value)}
                        maxLength={HEAD_LIMITS.title}
                    />
                    <TextField
                        label="Description"
                        value={description}
                        onChange={(e) => set('description', e.target.value)}
                        maxLength={HEAD_LIMITS.description}
                    />
                    <TextField
                        label="Canonical URL"
                        type="url"
                        value={canonical}
                        onChange={(e) => set('canonical', e.target.value)}
                        placeholder="https://example.com/page"
                        maxLength={HEAD_LIMITS.url}
                    />
                    <TextField
                        label="Favicon URL"
                        value={favicon}
                        onChange={(e) => set('favicon', e.target.value)}
                        placeholder="/favicon.ico"
                        maxLength={HEAD_LIMITS.url}
                    />
                    <BarSelect
                        label="Robots"
                        value={robots}
                        onChange={(value) => set('robots', value)}
                        options={HEAD_ROBOTS}
                    />
                    <div data-guide="head-social" className="grid gap-4">
                        <label className="flex items-center gap-2 text-sm font-medium">
                            <Checkbox
                                checked={social}
                                onCheckedChange={(value) => set('social', value)}
                            />
                            Open Graph tags
                        </label>
                        {social && (
                            <>
                                <TextField
                                    label="Social image URL"
                                    type="url"
                                    value={image}
                                    onChange={(e) => set('image', e.target.value)}
                                    placeholder="https://example.com/preview.png"
                                    maxLength={HEAD_LIMITS.url}
                                />
                                <TextField
                                    label="Social image alt text"
                                    value={imageAlt}
                                    onChange={(e) => set('imageAlt', e.target.value)}
                                    maxLength={HEAD_LIMITS.imageAlt}
                                />
                            </>
                        )}
                    </div>
                    <a
                        className="w-fit text-sm text-brand-700 underline underline-offset-2 dark:text-brand-300"
                        href="https://github.com/joshbuchea/HEAD"
                        target="_blank"
                        rel="noreferrer"
                    >
                        HEAD reference
                    </a>
                </div>
            </Panel>
            <Panel
                title="HTML"
                fill
                guide="head-output"
                actions={
                    <ResultActions operation={operation} filename={filename} copyLabel="HTML" />
                }
            >
                <Motion motionKey={html || error || ''} className="flex min-h-0 flex-1 flex-col">
                    {html ? (
                        <CodeView text={html} language="html" wrap />
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : (
                        <Empty task="html-head-generate" title="Your HTML head will appear here">
                            Enter a page title to start. Add a description, links or social tags as
                            needed.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
