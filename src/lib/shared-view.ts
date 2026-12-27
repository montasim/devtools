import { dateLocale, t } from '@/lib/language';
import { findTool } from '@/lib/catalog';
import type { SharedView } from '@/server/share.functions';
import { chartGenerator, type ChartConfig } from '@/tools/data/chart-generator';
import { isTableSet, TABLE_KEYS } from '@/tools/data/combine';
import { idleContext, optionsOf } from '@/tools/define';
import { currentToolId } from '@/lib/tool-renames';
import { isPrivateKey } from '@/lib/private-key';
import { SECRET_MASK } from '@/lib/secret-mask';
import { secretOptions, sharedText } from '@/lib/share-secrets';
import { TOOLS, type AnyTool } from '@/tools/index';

type OpenView = Extract<SharedView, { status: 'open' }>;

const DAY = 86_400_000;

export function ago(from: Date, now: Date) {
    const minutes = Math.round((now.getTime() - from.getTime()) / 60_000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    const days = Math.round(hours / 24);
    return `${days} day${days === 1 ? '' : 's'} ago`;
}

export function expiresIn(at: string | null, now: Date) {
    if (!at) return 'never expires';
    const left = new Date(at).getTime() - now.getTime();
    if (left < DAY) return `expires in ${Math.max(1, Math.round(left / 3_600_000))} h`;
    const days = Math.round(left / DAY);
    return `expires in ${days} day${days === 1 ? '' : 's'}`;
}

console.assert(ago(new Date(0), new Date(2 * 3_600_000)) === '2 hours ago', 'hours ago');
console.assert(expiresIn(null, new Date()) === 'never expires', 'no expiry');

function runEither<T>(content: string, run: (input: unknown) => T): T {
    try {
        return run(content);
    } catch (error) {
        if (!/^[[{]/.test(content.trim())) throw error;
        return run(JSON.parse(content));
    }
}

console.assert(
    runEither('{"a":1}', (input) => {
        if (typeof input === 'string') throw new Error('needs an object');
        return input;
    }) !== '{"a":1}',
    'a shared object input is read back from its JSON',
);

export function sharedChart(view: OpenView | undefined) {
    if (!view || view.secrets || currentToolId(view.tool) !== chartGenerator.id) return undefined;
    try {
        const options = chartGenerator.options.parse(
            optionsOf(chartGenerator.options, view.options),
        );
        return chartGenerator.run(view.content, options, idleContext()) as ChartConfig;
    } catch {
        return undefined;
    }
}

export function sharedResult(view: OpenView): string | Promise<string> {
    const tool = TOOLS[currentToolId(view.tool)];
    if (!tool || tool.input === 'files') return view.content;
    if (view.secrets?.result !== undefined) return view.secrets.result;
    const options = optionsOf(tool.options, view.options);
    const textOf = (result: unknown) =>
        sharedText(tool, result, view.secrets?.shown === true, tool.effects === 'secret');
    try {
        const ran = runEither(view.content, (input) => tool.run(input, options, idleContext()));
        return ran instanceof Promise ? ran.then(textOf, () => view.content) : textOf(ran);
    } catch {
        return view.content;
    }
}

function sharedTexts(
    tool: AnyTool | undefined,
    content: string,
): Record<string, string> | undefined {
    if (tool?.input !== 'json' || !content.startsWith('{')) return undefined;
    try {
        const texts = JSON.parse(content) as Record<string, unknown>;
        if (tool.id === 'combine-tables') return isTableSet(texts) ? { ...texts } : undefined;
        const { a, b, ...rest } = texts;
        return typeof a === 'string' && typeof b === 'string' && !Object.keys(rest).length
            ? { a, b }
            : undefined;
    } catch {
        return undefined;
    }
}

export function sharedContent(view: OpenView, result: string, now = new Date()) {
    const toolId = currentToolId(view.tool);
    const tool = TOOLS[toolId];
    const name = findTool(toolId)?.tool.name ?? view.title ?? 'DevTools';
    const options = tool ? optionsOf(tool.options, view.options) : {};
    const given =
        tool?.input === 'none' ||
        tool?.input === 'files' ||
        view.content === 'null' ||
        result === view.content
            ? ''
            : view.content;
    const openable = given === SECRET_MASK ? '' : given;
    const texts = sharedTexts(tool, openable);
    const opened: Record<string, unknown> = { ...(texts ?? { text: openable }), ...options };
    const typed: Record<string, string> = Object.fromEntries([
        ...secretOptions(toolId, options).map(({ key, value }) => [key, value]),
        ...Object.entries(opened).filter(
            ([, value]) => typeof value === 'string' && isPrivateKey(value),
        ),
    ]);
    return {
        toolId,
        name,
        title: view.title ?? name,
        input: texts
            ? Object.entries(texts).flatMap(([key, text], at) => [
                  ...(at ? [''] : []),
                  toolId === 'combine-tables'
                      ? t('Table {{a}}', { a: TABLE_KEYS.findIndex((known) => known === key) + 1 })
                      : t(key === 'a' ? 'Original' : 'Changed'),
                  ...text.split('\n'),
              ])
            : given
              ? given.split('\n')
              : [],
        result: result.split('\n'),
        resultText: result,
        meta: `Shared ${ago(new Date(view.createdAt), now)} · ${view.views} view${view.views === 1 ? '' : 's'} · ${expiresIn(view.expiresAt, now)}`,
        expires: view.expiresAt
            ? `Expires ${new Date(view.expiresAt).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })}`
            : 'Never expires',
        values: Object.fromEntries(
            Object.entries(opened).filter(([key]) => !(key in typed)),
        ) as Record<string, string | number | boolean>,
        typed,
        secrets: view.secrets,
    };
}

export function goneText(status: 'not-found' | 'expired' | 'revoked') {
    return status === 'expired'
        ? {
              title: 'This link has expired',
              detail: 'The sender set it to stop working after a while. Only they can share it again.',
          }
        : status === 'revoked'
          ? {
                title: 'This link was stopped',
                detail: 'The sender stopped sharing it. Only they can share it again.',
            }
          : {
                title: 'This link doesn’t exist',
                detail: 'Check that the address was copied in full, or ask the sender for it again.',
            };
}
