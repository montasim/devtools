import { useState, type ReactNode } from 'react';

import { CodeInput, CodeSurface, Pane, PaneToolbar, Placeholder } from '@/components/ui/code';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Text } from '@/components/ui/typography';
import { BarSpacer, InspectorField, InspectorSettings } from '@/components/ui/workspace';
import type { useHttpRequest } from '@/hooks/use-http-request';
import { takesBody } from '@/tools/dev-net/http';

const AUTH_NAMES = { none: 'None', bearer: 'Bearer token', basic: 'User name and password' };
const BODY_NAMES = { json: 'JSON', text: 'Text', form: 'Form' };
const BODY_HINTS: Record<string, string> = {
    json: '{ "name": "value" }',
    text: 'Any text',
    form: 'name=value, one per line',
};

export function HttpRequestPane({
    request: { fields, counts, set },
    action,
}: {
    request: ReturnType<typeof useHttpRequest>;
    action: ReactNode;
}) {
    const [part, setPart] = useState('params');
    const count = (total: number) => (total ? ` · ${total}` : '');
    return (
        <Pane>
            <PaneToolbar>
                <ToggleGroup
                    type="single"
                    value={part}
                    onValueChange={(next) => next && setPart(next)}
                    aria-label="Request part"
                >
                    <ToggleGroupItem value="params">Params{count(counts.params)}</ToggleGroupItem>
                    <ToggleGroupItem value="headers">
                        Headers{count(counts.headers)}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="body">Body</ToggleGroupItem>
                    <ToggleGroupItem value="auth">Auth</ToggleGroupItem>
                </ToggleGroup>
                {part === 'body' && takesBody(fields.method) ? (
                    <Select value={fields.bodyType} onValueChange={(next) => set('bodyType', next)}>
                        <SelectTrigger aria-label="Body type">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.entries(BODY_NAMES).map(([value, name]) => (
                                <SelectItem key={value} value={value}>
                                    {name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                ) : null}
                <BarSpacer />
                {action}
            </PaneToolbar>
            {part === 'auth' ? (
                <InspectorSettings>
                    <InspectorField label="Sign in with">
                        <Select
                            value={fields.authType}
                            onValueChange={(next) => set('authType', next)}
                        >
                            <SelectTrigger aria-label="Sign in with">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {Object.entries(AUTH_NAMES).map(([value, name]) => (
                                    <SelectItem key={value} value={value}>
                                        {name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </InspectorField>
                    {fields.authType === 'none' ? null : (
                        <InspectorField
                            label={fields.authType === 'basic' ? 'user:password' : 'Token'}
                        >
                            <Input
                                type="password"
                                autoComplete="off"
                                placeholder={
                                    fields.authType === 'basic'
                                        ? 'name:password'
                                        : 'Paste the token'
                                }
                                aria-label={fields.authType === 'basic' ? 'user:password' : 'Token'}
                                value={fields.authToken}
                                onChange={(event) => set('authToken', event.target.value)}
                            />
                        </InspectorField>
                    )}
                    <Text size="sm" tone="muted">
                        Stays on this page: never saved or put in History, and shared only if you
                        turn on Include secrets.
                    </Text>
                </InspectorSettings>
            ) : part === 'body' && !takesBody(fields.method) ? (
                <Placeholder tone="muted">
                    A {fields.method} request sends no body. Pick another method to add one.
                </Placeholder>
            ) : part === 'body' ? (
                <CodeSurface key="body">
                    <CodeInput
                        label="Request body"
                        placeholder={BODY_HINTS[fields.bodyType]}
                        value={fields.body}
                        onChange={(next) => set('body', next)}
                    />
                </CodeSurface>
            ) : part === 'headers' ? (
                <CodeSurface key="headers">
                    <CodeInput
                        label="Request headers"
                        placeholder={'Accept: application/json\nOne header per line'}
                        value={fields.headers}
                        onChange={(next) => set('headers', next)}
                    />
                </CodeSurface>
            ) : (
                <CodeSurface key="params">
                    <CodeInput
                        label="Query parameters"
                        placeholder={'name=value\nOne parameter per line'}
                        value={fields.params}
                        onChange={(next) => set('params', next)}
                    />
                </CodeSurface>
            )}
        </Pane>
    );
}
