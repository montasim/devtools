import { SentIcon, SquareLock02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo, useState } from 'react';

import { HttpRequestPane } from '@/components/page-types/http-request-pane';
import { HttpResponsePane } from '@/components/page-types/http-response-pane';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Pane, PaneRow, PhoneTabs, StatusNote } from '@/components/ui/code';
import { FormField, FormGroup, FormHeading } from '@/components/ui/form-fields';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ValidInput } from '@/components/ui/valid-input';
import { BarSpacer, InspectorField, InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useHttpRequest, withoutSecrets } from '@/hooks/use-http-request';
import { useNetRun } from '@/hooks/use-net-run';
import { runMessage } from '@/hooks/use-tool-run';
import { jsonDownload, textDownload } from '@/lib/net-downloads';
import { isDone } from '@/lib/field-rules';
import { snippet } from '@/lib/http-snippet';
import { historyTime } from '@/lib/tool-history';
import type { SettingField } from '@/lib/tool-settings';
import {
    buildRequest,
    HTTP_METHODS,
    httpClientTool,
    httpOptions,
    prettyBody,
    SEND_VIA,
    shownUrl,
    withoutEchoes,
    type HttpResult,
} from '@/tools/dev-net/http';
import { t } from '@/lib/language';

const GUIDE = {
    steps: [
        'Pick the Method and type the URL, or paste a whole cURL command into it',
        'Add Params, Headers, a Body or a sign-in in the request pane',
        'Press Send, then read the Body, Headers and Timing of the answer',
    ],
    tip: 'Server gets around CORS but only reaches public addresses. This browser can reach your own network, under CORS rules. Tokens, cookies and keys are never saved or shared.',
};

const URL_FIELD: SettingField = { key: 'url', l: 'URL', k: 'text', fmt: 'request' };
const NEEDS = { needs: ['url'] };

export function DevNetHttp({ title = 'HTTP client', tasks, state }: PageTypeProps) {
    const request = useHttpRequest();
    const [phoneView, setPhoneView] = useState('request');
    const { fields, shared, hidden, set } = request;
    const { run, ready, start, ranAt, changed } = useNetRun('http-client', fields, {
        ...NEEDS,
        onStart: () => setPhoneView('response'),
    });
    const result = run.status === 'ready' ? (run.result as HttpResult) : undefined;
    const working = run.status === 'work';
    const safeResult = useMemo(
        () => result && withoutEchoes(result, httpOptions.parse(run.options)),
        [result, run.options],
    );
    const code = (language: string, label: string) => ({
        label,
        onSelect: () => {
            const sent = httpOptions.parse(run.options);
            const lines = (pairs: [string, string][]) =>
                pairs.map(([name, value]) => `${name}: ${value}`).join('\n');
            const built = buildRequest(
                httpOptions.parse(
                    withoutSecrets({
                        ...sent,
                        params: lines(sent.params),
                        headers: lines(sent.headers),
                    }),
                ),
            );
            textDownload(title, snippet(language, { body: '', ...built }).join('\n')).onSelect();
        },
    });
    const addressed = isDone(URL_FIELD, fields.url);
    const requestPane = (
        <HttpRequestPane
            request={request}
            action={
                <Button variant="primary" size="sm" disabled={!ready || working} onClick={start}>
                    <HugeiconsIcon icon={SentIcon} />
                    {t('Send')}
                </Button>
            }
        />
    );
    const responsePane = (
        <HttpResponsePane result={result} working={working} failed={run.status === 'error'} />
    );
    return (
        <ToolWorkspace
            history={[]}
            run={{ ...run, options: shared, ...(safeResult ? { result: safeResult } : {}) }}
            fullRun={hidden ? run : undefined}
            hiddenSecrets="Tokens and passwords"
            state={
                state && state !== 'ready'
                    ? state
                    : run.status === 'error'
                      ? 'error'
                      : working
                        ? 'work'
                        : 'ready'
            }
            states={{
                work: {
                    title: 'Waiting for the server',
                    steps: [{ label: 'Send the request', seconds: 2 }],
                },
                error: { ...runMessage(run), action: 'Try again', onAction: start },
                warning: {
                    title: 'Credentials in this request',
                    detail: 'Tokens and keys stay out of Save, Share and the AI chat.',
                },
            }}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            guide={GUIDE}
            exactFormats
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: result
                    ? [
                          textDownload(title, prettyBody(result), 'Response body'),
                          textDownload(title, httpClientTool.emailText(safeResult ?? result)),
                          jsonDownload(title, result),
                          code('curl', 'Request as cURL'),
                          code('fetch', 'Request as fetch'),
                      ]
                    : ['Response body', 'Text', 'JSON'].map((label) => ({ label, waiting: true })),
            }}
            sheetTitle="Settings"
            settingsFirst
            optionsRight
            options={
                <>
                    <FormHeading
                        title="Needed"
                        detail={t('{{a}} of 1 done', { a: addressed ? 1 : 0 })}
                        progress={addressed ? 100 : 0}
                    />
                    <InspectorField label="URL">
                        <ValidInput
                            field={URL_FIELD}
                            data-setting="url"
                            placeholder={t('Web address or cURL command')}
                            spellCheck={false}
                            autoComplete="off"
                            needed
                            value={fields.url}
                            onSave={(next) => set('url', String(next))}
                        />
                    </InspectorField>
                    <FormGroup>
                        <FormHeading title="Optional" detail="change only what you need" />
                        <FormField inline label="Method">
                            <Select
                                value={fields.method}
                                onValueChange={(next) => set('method', next)}
                            >
                                <SelectTrigger aria-label={t('Method')}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {HTTP_METHODS.map((method) => (
                                        <SelectItem key={method} value={method}>
                                            {method}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </FormField>
                        <FormField inline label="Send via">
                            <Select
                                value={fields.sendVia}
                                onValueChange={(next) => set('sendVia', next)}
                            >
                                <SelectTrigger aria-label={t('Send via')}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {SEND_VIA.map((via) => (
                                        <SelectItem key={via} value={via}>
                                            {via}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </FormField>
                    </FormGroup>
                </>
            }
            main={(size) =>
                size === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneView}
                                onValueChange={(next) => next && setPhoneView(next)}
                                aria-label={t('Show')}
                            >
                                <ToggleGroupItem value="request">{t('Request')}</ToggleGroupItem>
                                <ToggleGroupItem value="response">
                                    {t('Response')}
                                    {result ? ` · ${result.status}` : ''}
                                </ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneView === 'request' ? requestPane : responsePane}
                    </Pane>
                ) : (
                    <PaneRow>
                        {requestPane}
                        {responsePane}
                    </PaneRow>
                )
            }
            status={
                <>
                    <StatusNote>
                        {changed
                            ? t('Request changed. Press Send')
                            : ranAt && !working
                              ? t('Last sent {{a}}', { a: historyTime(ranAt) })
                              : t('Not sent yet')}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote icon={SquareLock02Icon}>
                        {hidden
                            ? t('Tokens and keys stay on this page, never saved')
                            : fields.sendVia === 'Server'
                              ? t('Sent from the DevTools server, public addresses only')
                              : t('Sent straight from this browser')}
                    </StatusNote>
                </>
            }
            inspectorLabel="Settings"
            inspector={
                result ? (
                    <InspectorSection title="Response">
                        <KeyValue label="Address">{shownUrl(result.url)}</KeyValue>
                        <KeyValue label="Sent via">{result.via}</KeyValue>
                        {result.address ? (
                            <KeyValue label="Server IP">{result.address}</KeyValue>
                        ) : null}
                        <KeyValue label="Redirects">
                            {result.redirects.length ? result.redirects.length : t('None')}
                        </KeyValue>
                        {result.dropped.length ? (
                            <KeyValue label="Not sent on">{result.dropped.join(', ')}</KeyValue>
                        ) : null}
                    </InspectorSection>
                ) : undefined
            }
        />
    );
}
