import { SquareLock02Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SecToolResult } from '@/components/page-types/sec-tool-result';
import type { SecToolSetup } from '@/components/page-types/sec-tool-setups';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useTypedSecrets } from '@/hooks/use-typed-secrets';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { downloadText } from '@/lib/download';
import { fileNameFor } from '@/lib/shown-result';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};

const UTILITY_GENERATOR_IDS = new Set([
    'random-number-generator',
    'random-color-generator',
    'random-name-generator',
    'random-picker',
    'dice-roller',
]);

const periodOf = (value: ToolValue | undefined) => {
    const seconds = Number(value);
    return Number.isFinite(seconds) && seconds >= 1 && seconds <= 3600 ? seconds : 30;
};

export function SecToolPage({
    id,
    setup,
    title,
    tasks,
    state,
}: PageTypeProps & { id: string; setup: SecToolSetup }) {
    const tool = toolDefinition(id);
    const saved = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const [secrets, setSecrets] = useTypedSecrets(id);
    const [now, setNow] = useState(0);
    const totp = setup.kind === 'totp';
    const secret = typeof secrets.secret === 'string' ? secrets.secret.trim() : '';
    const urlPeriod = /[?&]period=(\d+)/.exec(secret)?.[1];
    const period = periodOf(urlPeriod ?? saved.period);
    const step = now ? Math.floor(now / 1000 / period) : 0;
    useEffect(() => {
        if (!totp || !secret) return;
        const tick = () => setNow(Date.now());
        const first = setTimeout(tick, 0);
        const timer = setInterval(tick, 1000);
        return () => {
            clearTimeout(first);
            clearInterval(timer);
        };
    }, [totp, secret]);
    const values = useMemo(
        () => ({ ...saved, ...secrets, ...(totp && step ? { time: step * period } : {}) }),
        [saved, secrets, totp, step, period],
    );
    const missing =
        totp && !secret
            ? {
                  title: 'The code will appear here',
                  hint: 'Paste the Base32 secret or the otpauth:// address in Secret',
              }
            : setup.needs?.(values);
    const waiting = missing !== undefined || (totp && !step);
    const run = useToolRun(waiting ? undefined : tool, null, values);
    const result = run.status === 'ready' ? run.result : undefined;
    const name = title ?? tool?.id ?? id;
    const states: ToolStates = {
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 1 }] },
        error: runMessage(run),
        warning: { title: 'Check the settings', detail: 'One of the settings can’t be used.' },
    };
    const downloads = (tool?.downloads ?? []).map((label) => ({
        label,
        onSelect: () => {
            if (result === undefined) return;
            const file = setup.files?.[label]?.(result);
            if (file) return downloadText(file.name, file.text, file.type);
            return label === 'JSON'
                ? downloadText(
                      fileNameFor(name, 'json'),
                      `${JSON.stringify(result, null, 2)}\n`,
                      'application/json',
                  )
                : downloadText(fileNameFor(name, 'txt'), `${String(result)}\n`);
        },
    }));
    const shownState =
        state && state !== 'ready'
            ? state
            : run.status === 'error'
              ? 'error'
              : run.status === 'work' &&
                  (run.previous === undefined || setup.kind === 'keys' || setup.lengthOf) &&
                  !totp
                ? 'work'
                : 'ready';
    return (
        <ToolWorkspace
            run={run}
            guide={setup.guide}
            secrets={secrets}
            onSecret={(key, value) => setSecrets((current) => ({ ...current, [key]: value }))}
            state={shownState}
            states={states}
            title={name}
            tasks={tasks ?? [{ label: name }]}
            optionsRight={id === 'uuid-generator' || UTILITY_GENERATOR_IDS.has(id)}
            mainAction={{ label: 'Download', menuLabel: 'Download options', items: downloads }}
            main={(size) => (
                <SecToolResult setup={setup} run={run} size={size} now={now} missing={missing} />
            )}
            status={
                <>
                    <StatusNote>
                        {totp || setup.isCheck?.(values)
                            ? t('Worked out on this device')
                            : t('Made on this device')}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote icon={SquareLock02Icon}>
                        {tool?.effects === 'secret'
                            ? t('Never saved; hidden when shared unless you include it')
                            : t('Save keeps the settings and the result')}
                    </StatusNote>
                </>
            }
        />
    );
}
