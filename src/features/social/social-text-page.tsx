import { useDeferredValue, useEffect, useMemo } from 'react';
import { toast } from 'sonner';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { PaneClearButton } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { TokenList } from '@/features/json/components/result/token-list';
import { NoMatches } from '@/features/json/components/result/states';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    BarSelect,
    Empty,
    Motion,
    Panel,
    TextPane,
} from '@/features/security/components/security-ui';
import { FILE_WORKSPACE } from '@/features/security/components/layout';
import type { Operation } from '@/features/security/components/security-workspace';
import { NumberField, ValueRows } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';

import { SOCIAL_CAMPAIGN_FIELDS, SOCIAL_WRITING_LAYOUT } from './editor-layout';
import { SOCIAL_TEXT_SPECS, type SocialTextSlug } from './specs';
import {
    HASHTAG_CASE,
    NUMBERING,
    SOCIAL_MAX_TEXT,
    SOCIAL_TEXT_DEFAULTS,
    socialOutput,
    THREAD_PLATFORMS,
    UTM_FIELDS,
    type SocialTextOptions,
} from './text';

const collapse = [
    ['safeLines', 'Keep blank lines (Instagram-safe)'],
    ['trimLines', 'Trim lines'],
    ['collapseSpaces', 'Collapse extra spaces'],
    ['moveHashtags', 'Move hashtags to the end'],
] as const;
const requiredCampaignFields = UTM_FIELDS.filter((field) => 'required' in field);
const optionalCampaignFields = UTM_FIELDS.filter((field) => !('required' in field));
const caseLabels = ['#CamelCase', '#lowercase', '#AsTyped'];
const numberLabels = ['1/5', '(1/5)', 'None'];
const separatorLabels = [
    { value: 'dots', label: 'Dots' },
    { value: 'blank', label: 'Blank line' },
    { value: 'inline', label: 'Next line' },
] as const;

export default function SocialTextPage({
    slug,
    operation,
}: {
    slug: SocialTextSlug;
    operation: Operation;
}) {
    const task = `social-${slug}` as const;
    const [value, setValue] = usePreference(
        'social.' + slug + '.input',
        operation.initialInput ?? '',
    );
    const [storedOptions, setOptions] = usePreference<Partial<SocialTextOptions>>(
        'social.' + slug + '.options',
        {},
    );
    const options = useMemo(() => ({ ...SOCIAL_TEXT_DEFAULTS, ...storedOptions }), [storedOptions]);
    const input = useDeferredValue(value);
    const settings = useDeferredValue(options);
    const update = <K extends keyof SocialTextOptions>(key: K, next: SocialTextOptions[K]) =>
        setOptions({ ...storedOptions, [key]: next });
    const linkTool = slug === 'utm' || slug === 'url-cleaner';
    const result = useMemo(() => {
        if (
            !input.trim() ||
            (slug === 'utm' && requiredCampaignFields.some(({ key }) => !settings[key].trim()))
        )
            return {};
        try {
            return { data: socialOutput(slug, input, settings) };
        } catch (error) {
            return { error: (error as Error).message };
        }
    }, [input, settings, slug]);
    const { data, error } = result;
    const { publish } = operation;
    const output = data?.output ?? '';
    useEffect(() => {
        publish(
            output
                ? {
                      text: output,
                      cards: [{ label: SOCIAL_TEXT_SPECS[slug].label, text: output }],
                      title: SOCIAL_TEXT_SPECS[slug].label,
                  }
                : undefined,
        );
    }, [output, publish, slug]);

    const toggle = <K extends keyof SocialTextOptions>(key: K, label: string) => (
        <label key={key} className="flex items-center gap-1.5 text-xs">
            <Checkbox
                checked={Boolean(options[key])}
                onCheckedChange={(next) => update(key, (next === true) as SocialTextOptions[K])}
            />
            {label}
        </label>
    );
    let controls;
    if (slug === 'caption' || slug === 'line-breaks')
        controls = (
            <>
                {collapse.map(([key, label]) => toggle(key, label))}
                <BarSelect
                    label="Hashtag separator"
                    value={options.separator}
                    options={separatorLabels}
                    onChange={(next) => update('separator', next)}
                    disabled={!options.moveHashtags}
                />
            </>
        );
    else if (slug === 'hashtags')
        controls = (
            <>
                <BarSelect
                    label="Case"
                    value={options.hashtagCase}
                    options={HASHTAG_CASE.map((item, index) => ({
                        value: item,
                        label: caseLabels[index],
                    }))}
                    onChange={(next) => update('hashtagCase', next)}
                />
                <NumberField
                    label="Maximum"
                    value={options.maximum}
                    min={1}
                    max={200}
                    onChange={(next) => {
                        if (Number.isInteger(next) && next > 0 && next <= 200)
                            update('maximum', next);
                    }}
                />
                {toggle('sort', 'Sort A–Z')}
            </>
        );
    else if (slug === 'thread')
        controls = (
            <>
                <BarSelect
                    label="Platform"
                    value={options.platform}
                    options={THREAD_PLATFORMS}
                    onChange={(next) => update('platform', next)}
                />
                <BarSelect
                    label="Numbering"
                    value={options.numbering}
                    options={NUMBERING.map((item, index) => ({
                        value: item,
                        label: numberLabels[index],
                    }))}
                    onChange={(next) => update('numbering', next)}
                />
            </>
        );
    else if (slug === 'url-cleaner')
        controls = (
            <>
                {toggle('allParams', 'Remove all parameters')}
                {toggle('removeFragment', 'Remove fragment')}
            </>
        );

    const inputTitle =
        slug === 'hashtags'
            ? 'Words or phrases'
            : slug === 'thread'
              ? 'Long text'
              : slug === 'url-cleaner'
                ? 'URL'
                : slug === 'character-counter'
                  ? 'Your post'
                  : 'Caption';
    const readTextFile = async (file: File) => {
        if (file.size > SOCIAL_MAX_TEXT * 4) {
            toast.error('Choose a file with at most 120,000 characters.');
            return;
        }
        try {
            setValue(await file.text());
        } catch {
            toast.error('Could not read the text file.');
        }
    };
    const campaignField = (field: (typeof UTM_FIELDS)[number]) => (
        <label key={field.key} className="grid gap-1.5 text-sm">
            {field.label}
            <Input
                value={options[field.key]}
                placeholder={field.placeholder}
                maxLength={250}
                required={'required' in field}
                onChange={(event) => update(field.key, event.target.value)}
            />
        </label>
    );
    return (
        <div className={linkTool ? FILE_WORKSPACE : SOCIAL_WRITING_LAYOUT} data-enter-group>
            {!linkTool && (
                <TextPane
                    title={inputTitle}
                    placeholder={
                        slug === 'thread'
                            ? 'Paste text to split into posts'
                            : slug === 'hashtags'
                              ? 'Enter words or phrases'
                              : slug === 'character-counter'
                                ? 'Write or paste your post'
                                : 'Write or paste a caption'
                    }
                    text={value}
                    setText={setValue}
                    wrap
                    onFileDrop={readTextFile}
                />
            )}
            <Panel
                fill
                title={
                    slug === 'url-cleaner'
                        ? 'Clean link'
                        : slug === 'utm'
                          ? 'Tracked link'
                          : slug === 'thread'
                            ? 'Posts'
                            : slug === 'character-counter'
                              ? 'Platform limits'
                              : slug === 'hashtags'
                                ? 'Hashtags'
                                : 'Formatted caption'
                }
                actions={
                    <>
                        {linkTool && (
                            <PaneClearButton
                                label="Clear URL"
                                onClick={() => setValue('')}
                                disabled={!value}
                            />
                        )}
                        {operation.result && (
                            <ResultActions
                                operation={operation}
                                copyLabel="result"
                                filename={slug + '.txt'}
                            />
                        )}
                    </>
                }
            >
                {linkTool && (
                    <div
                        className="shrink-0 border-b border-slate-200 dark:border-white/10"
                        data-guide={slug === 'utm' ? 'social-campaign' : undefined}
                    >
                        <div className={SOCIAL_CAMPAIGN_FIELDS}>
                            <label
                                className="col-span-full grid gap-1.5 text-sm"
                                onDragOver={(event) => {
                                    if (event.dataTransfer.types.includes('Files'))
                                        event.preventDefault();
                                }}
                                onDrop={(event) => {
                                    const file = event.dataTransfer.files[0];
                                    if (!file) return;
                                    event.preventDefault();
                                    void readTextFile(file);
                                }}
                            >
                                {slug === 'utm' ? 'Website URL' : 'Original URL'}
                                <Input
                                    type="url"
                                    inputMode="url"
                                    value={value}
                                    placeholder="https://example.com/pricing"
                                    required
                                    onChange={(event) => setValue(event.target.value)}
                                />
                            </label>
                            {slug === 'utm' && requiredCampaignFields.map(campaignField)}
                        </div>
                        {slug === 'utm' && (
                            <details className="mx-4 mb-4 rounded-lg border border-slate-200 dark:border-white/10">
                                <summary className="cursor-pointer px-3 py-2.5 text-sm font-medium">
                                    Optional campaign fields
                                </summary>
                                <div className={SOCIAL_CAMPAIGN_FIELDS}>
                                    {optionalCampaignFields.map(campaignField)}
                                </div>
                            </details>
                        )}
                        {controls && <Bar>{controls}</Bar>}
                    </div>
                )}
                {!linkTool && controls && <Bar>{controls}</Bar>}
                <Motion motionKey={error ?? output} className="flex min-h-0 flex-1 flex-col">
                    {error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : !data ? (
                        <Empty task={task} title="The result will appear here">
                            {slug === 'utm'
                                ? 'Enter the website URL, source, medium and campaign.'
                                : slug === 'url-cleaner'
                                  ? 'Enter an HTTP or HTTPS URL to see the cleaned link.'
                                  : 'Type or paste your input to see the result.'}
                        </Empty>
                    ) : !output ? (
                        <NoMatches>Try entering words or phrases.</NoMatches>
                    ) : 'limits' in data ? (
                        <div className="grid gap-3 p-4">
                            <p className="text-sm text-slate-600 dark:text-slate-300">
                                {data.characters} characters · {data.words} words · {data.reading}{' '}
                                read
                            </p>
                            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(14rem,100%),1fr))] gap-2">
                                {data.limits.map(({ label, used, limit, note }) => (
                                    <div
                                        key={label}
                                        className="rounded-lg border border-slate-200 p-3 dark:border-white/10"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                            <span>{label}</span>
                                            <span
                                                className={
                                                    used > limit
                                                        ? 'font-mono text-rose-700 dark:text-rose-300'
                                                        : 'font-mono text-slate-500'
                                                }
                                            >
                                                {used.toLocaleString()} / {limit.toLocaleString()}
                                            </span>
                                        </div>
                                        <progress
                                            aria-label={label}
                                            value={Math.min(used, limit)}
                                            max={limit}
                                            className="mt-2 h-1.5 w-full accent-brand-600"
                                        />
                                        {(note || used > limit) && (
                                            <p className="text-xs text-slate-500">
                                                {used > limit
                                                    ? (used - limit).toLocaleString() +
                                                      ' over the limit'
                                                    : note}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : 'posts' in data && data.posts ? (
                        <>
                            <p className="px-4 pt-4 text-sm font-medium" role="status">
                                {data.posts.length} {data.posts.length === 1 ? 'post' : 'posts'}
                            </p>
                            <ol className="sec-cascade grid gap-3 p-4">
                                {data.posts.map((post, index) => (
                                    <li
                                        key={index}
                                        className="rounded-lg border border-slate-200 p-3 dark:border-white/10"
                                    >
                                        <div className="flex items-center justify-between gap-2 text-xs">
                                            <p className="font-medium">Post {index + 1}</p>
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                                    {post.used} / {post.limit}
                                                </span>
                                                <CopyChip
                                                    text={post.text}
                                                    what={'post ' + (index + 1)}
                                                />
                                            </div>
                                        </div>
                                        <p className="mt-2 text-sm break-words whitespace-pre-wrap">
                                            {post.text}
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        </>
                    ) : 'removed' in data ? (
                        <div className="grid gap-3 p-4">
                            <p className="rounded-lg bg-brand-50 p-3 font-mono text-sm break-all text-brand-900 dark:bg-brand-500/10 dark:text-brand-100">
                                {output}
                            </p>
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                                {data.removed.length
                                    ? 'Removed: ' + data.removed.join(', ')
                                    : 'No tracking parameters found.'}
                            </p>
                            <details className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
                                <summary className="cursor-pointer px-2 py-1 text-sm font-medium">
                                    URL parts
                                </summary>
                                <ValueRows
                                    rows={Object.entries(data.parts).map(([label, part]) => ({
                                        label,
                                        value: Array.isArray(part) ? part.join(' / ') : part || '—',
                                    }))}
                                />
                            </details>
                            {data.query.length > 0 && (
                                <details className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
                                    <summary className="cursor-pointer px-2 py-1 text-sm font-medium">
                                        Query parameters
                                    </summary>
                                    <ValueRows
                                        rows={data.query.map((entry, index) => ({
                                            label: index + 1 + ' · ' + entry.name,
                                            value: entry.value,
                                            detail: entry.tracking ? 'Tracking' : undefined,
                                        }))}
                                    />
                                </details>
                            )}
                        </div>
                    ) : slug === 'utm' ? (
                        <p className="m-4 rounded-lg bg-brand-50 p-3 font-mono text-sm wrap-anywhere text-brand-900 dark:bg-brand-500/10 dark:text-brand-100">
                            {output}
                        </p>
                    ) : slug === 'hashtags' ? (
                        <TokenList items={output.split(/\s+/)} label="Formatted hashtags" />
                    ) : (
                        <pre className="m-4 rounded-lg border border-slate-200 bg-slate-50 p-4 font-sans text-sm/6 wrap-anywhere whitespace-pre-wrap dark:border-white/10 dark:bg-white/5">
                            {output}
                        </pre>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
