import { SITE } from '@/lib/site';
import {
    ArrowTurnBackwardIcon,
    Copy01Icon,
    LockIcon,
    SentIcon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState, type ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/code';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { FieldProblem } from '@/components/ui/valid-input';
import {
    API_LANGUAGES,
    apiPath,
    bodyParameters,
    bodySchema,
    requestBody,
    responseOutput,
    sendApiRequest,
    snippet,
    type ApiAnswer,
    type ApiEndpoint,
} from '@/lib/api-docs';
import { formatProblem } from '@/lib/field-rules';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

const ORIGIN = SITE;

function ApiCard({
    title,
    actions,
    footer,
    children,
}: {
    title: ReactNode;
    actions?: ReactNode;
    footer?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex h-11 flex-none items-center gap-2 border-b border-border px-3">
                {t(title)}
                <span className="flex-1" />
                {actions}
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-auto p-3">
                {t(children)}
            </div>
            {footer ? (
                <div className="flex flex-none items-center gap-2 border-t border-border px-3 py-2">
                    {t(footer)}
                </div>
            ) : null}
        </section>
    );
}

function ApiCode({ grow, short, children }: { grow?: boolean; short?: boolean; children: string }) {
    return (
        <pre
            className={cn(
                'm-0 overflow-auto rounded-lg border border-border bg-muted px-3 py-2.5 font-mono text-xs leading-[1.6] whitespace-pre text-foreground',
                grow ? 'min-h-0 flex-1' : short ? 'max-h-[90px]' : 'max-h-[190px]',
            )}
        >
            {children}
        </pre>
    );
}

function ApiChoice({
    label,
    value,
    choices,
    onChange,
}: {
    label: string;
    value: string;
    choices: { value: string; label: string }[];
    onChange: (value: string) => void;
}) {
    return (
        <Select value={value} onValueChange={onChange}>
            <SelectTrigger aria-label={t(label)} className="min-w-[170px]">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {choices.map((choice) => (
                    <SelectItem key={choice.value} value={choice.value}>
                        {t(choice.label)}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function ApiView({
    tool,
    endpoints,
    first,
    phone,
}: {
    tool: string;
    endpoints: ApiEndpoint[];
    first: string;
    phone?: boolean;
}) {
    const [slug, setSlug] = useState(first);
    const endpoint = endpoints.find((item) => item.slug === slug) ?? endpoints[0];
    const [body, setBody] = useState(requestBody(endpoint));
    const [part, setPart] = useState('body');
    const [language, setLanguage] = useState('cURL');
    const [key, setKey] = useState('');
    const [answer, setAnswer] = useState<ApiAnswer | null>(null);
    const [sending, setSending] = useState(false);
    const [view, setView] = useState('response');
    const [pathCopied, setPathCopied] = useState(false);
    const path = apiPath(tool, endpoint.slug);
    const choose = (next: string) => {
        const chosen = endpoints.find((item) => item.slug === next) ?? endpoints[0];
        setSlug(chosen.slug);
        setBody(requestBody(chosen));
        setView('response');
        setAnswer(null);
    };
    const keyProblem = key.length > 4 ? formatProblem('apiKey', key) : undefined;
    const bodyProblem = formatProblem('json', body);
    const send = () => {
        if (bodyProblem) return;
        if (sending) return;
        setSending(true);
        void sendApiRequest(path, body, key).then((next) => {
            setAnswer(next);
            setSending(false);
        });
    };
    const reply = answer?.text ?? endpoint.res;
    const views = ['response', 'output', ...(endpoint.raws.length ? ['raw'] : []), 'schema'];
    const shownResponse =
        view === 'output'
            ? responseOutput(reply)
            : view === 'raw'
              ? endpoint.raws.join('\n')
              : view === 'schema'
                ? bodySchema(reply)
                : reply;
    return (
        <div
            className={cn(
                'flex min-h-0 flex-1 gap-3 overflow-auto bg-canvas p-5',
                phone ? 'flex-col' : 'grid grid-cols-2',
            )}
        >
            <ApiCard
                title={<b>{t('Request')}</b>}
                actions={
                    phone ? null : (
                        <CopyButton
                            label="Copy all"
                            text={`${snippet(language, ORIGIN + path)}\n\nrequest.json:\n${body}`}
                        />
                    )
                }
                footer={
                    <>
                        <span className="text-xs text-muted-foreground">{t('⌘ ↵ sends')}</span>
                        <span className="flex-1" />
                        <Button
                            variant="primary"
                            size="sm"
                            disabled={sending || Boolean(bodyProblem)}
                            onClick={send}
                        >
                            <HugeiconsIcon icon={SentIcon} />
                            {sending ? t('Sending…') : t('Send request')}
                        </Button>
                    </>
                }
            >
                <span className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
                    {t('Task')}
                    <ApiChoice
                        label="Task"
                        value={endpoint.slug}
                        choices={endpoints.map((item) => ({ value: item.slug, label: item.sum }))}
                        onChange={choose}
                    />
                </span>
                <span className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-muted px-2.5 py-[7px] font-mono text-[12.5px]">
                    <span className="rounded-[4px] bg-primary px-1.5 py-px text-[11px] font-bold text-primary-foreground">
                        {t('POST')}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{path}</span>
                    <Button
                        variant="ghost"
                        size="mini"
                        aria-label={t('Copy the address')}
                        onClick={() =>
                            void navigator.clipboard
                                .writeText(ORIGIN + path)
                                .then(() => setPathCopied(true))
                        }
                    >
                        <HugeiconsIcon icon={pathCopied ? Tick02Icon : Copy01Icon} />
                    </Button>
                </span>
                <span className="text-xs text-muted-foreground">{t(endpoint.d)}</span>
                <span className="grid gap-1.5">
                    <span className="text-xs font-semibold text-muted-foreground uppercase">
                        {t('API key')}
                    </span>
                    <Input
                        icon={LockIcon}
                        tone="secret"
                        type="password"
                        value={key}
                        placeholder={t('Your API key (dtk_…)')}
                        aria-label={t('API key')}
                        autoComplete="off"
                        aria-invalid={Boolean(keyProblem)}
                        onChange={(event) => setKey(event.target.value)}
                    />
                    {keyProblem ? <FieldProblem>{keyProblem}</FieldProblem> : null}
                    <span className="text-xs text-muted-foreground">
                        {t('Kept only in this tab, never saved or shared.')}
                    </span>
                </span>
                <span className="flex items-center gap-2">
                    <ToggleGroup
                        type="single"
                        value={part}
                        onValueChange={(next) => next && setPart(next)}
                        aria-label={t('Request part')}
                    >
                        <ToggleGroupItem value="body">{t('Body')}</ToggleGroupItem>
                        <ToggleGroupItem value="parameters">{t('Parameters')}</ToggleGroupItem>
                        <ToggleGroupItem value="schema">{t('Schema')}</ToggleGroupItem>
                    </ToggleGroup>
                    <span className="flex-1" />
                    {phone ? null : (
                        <Button
                            size="sm"
                            disabled={body === requestBody(endpoint)}
                            onClick={() => setBody(requestBody(endpoint))}
                        >
                            <HugeiconsIcon icon={ArrowTurnBackwardIcon} />
                            {t('Example')}
                        </Button>
                    )}
                </span>
                {part === 'body' ? (
                    <>
                        <Textarea
                            aria-label={t('Request body')}
                            placeholder={'{"input": "…"}'}
                            aria-invalid={Boolean(bodyProblem)}
                            spellCheck={false}
                            value={body}
                            onChange={(event) => setBody(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                                    event.preventDefault();
                                    send();
                                }
                            }}
                            className="max-h-[190px] min-h-[110px] font-mono text-xs"
                        />
                        {bodyProblem ? <FieldProblem>{bodyProblem}</FieldProblem> : null}
                    </>
                ) : (
                    <ApiCode>
                        {part === 'schema'
                            ? bodySchema(body)
                            : bodyParameters(body).join('\n') || t('No parameters')}
                    </ApiCode>
                )}
                <span className="flex items-center gap-2">
                    <ApiChoice
                        label="Language"
                        value={language}
                        choices={API_LANGUAGES.map((item) => ({ value: item, label: item }))}
                        onChange={setLanguage}
                    />
                    <span className="text-xs text-muted-foreground">
                        {phone
                            ? '10 languages'
                            : t('Also JavaScript, TypeScript, Python, Go and 5 more')}
                    </span>
                </span>
                <ApiCode short>{snippet(language, ORIGIN + path)}</ApiCode>
            </ApiCard>
            <ApiCard
                title={
                    <>
                        <b>{t('Response')}</b>
                        <Badge
                            tone={
                                !answer || answer.ok
                                    ? 'success'
                                    : answer.status >= 500 || !answer.status
                                      ? 'danger'
                                      : 'warning'
                            }
                        >
                            {answer
                                ? `${answer.status || 'No reply'} · ${answer.ms} ms`
                                : t('Example · 200 OK')}
                        </Badge>
                    </>
                }
                actions={<CopyButton text={shownResponse} />}
            >
                <ToggleGroup
                    type="single"
                    value={view}
                    onValueChange={(next) => next && setView(next)}
                    aria-label={t('Response view')}
                >
                    {views.map((item) => (
                        <ToggleGroupItem key={item} value={item}>
                            {item[0].toUpperCase() + item.slice(1)}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                {endpoint.sec ? (
                    <span className="flex items-start gap-2 rounded-[10px] bg-warning-soft px-2.5 py-2 text-[12.5px] text-warning">
                        <HugeiconsIcon icon={LockIcon} className="size-[17px] flex-none" />
                        {t(
                            'This reply holds a secret: it is shown here once and is left out of Copy all, Save and Share.',
                        )}
                    </span>
                ) : null}
                <ApiCode grow>{shownResponse}</ApiCode>
            </ApiCard>
        </div>
    );
}

export { ApiView };
