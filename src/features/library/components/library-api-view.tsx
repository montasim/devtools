import {
    Activity01Icon,
    ApiIcon,
    Clock01Icon,
    DashboardSpeed01Icon,
    Key01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ToolError } from '@/features/security/components/security-results';
import { SecretBox } from '@/features/security/components/security-ui';
import { FieldError } from '@/features/utilities/components/kit';
import { apiKeyError } from '@/lib/validate';

import { ago } from '../format';
import { Stat } from './library-stats-view';

interface Details {
    name: string;
    prefix: string | null;
    requests: number;
    lastUsedAt: string | null;
    createdAt: string;
    revokedAt: string | null;
    limitPerMinute: number;
}

const DAY = 86_400_000;
const date = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });

/**
 * The API tab: paste a key to see its name, calls and limit. The key is never saved: it lives in
 * this component's state and is sent only to /api/v1/keys/current.
 */
export function LibraryApiView({ now }: { now: number }) {
    const [key, setKey] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [details, setDetails] = useState<Details | null>(null);
    const problem = key.trim() ? apiKeyError(key) : '';

    const look = async (e: FormEvent) => {
        e.preventDefault();
        if (!key.trim() || problem) return;
        setBusy(true);
        setError('');
        try {
            const response = await fetch('/api/v1/keys/current', {
                headers: { Authorization: `Bearer ${key.trim()}` },
            });
            const data = (await response.json().catch(() => ({}))) as Details & {
                error?: { message?: string };
            };
            if (!response.ok) throw new Error(data.error?.message ?? `HTTP ${response.status}`);
            setDetails(data);
        } catch (err) {
            setDetails(null);
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    };

    const days = details ? Math.max(1, Math.ceil((now - Date.parse(details.createdAt)) / DAY)) : 1;
    return (
        <div className="lib-stats space-y-4 p-4">
            <form onSubmit={(e) => void look(e)} className="grid gap-1">
                <div className="flex flex-wrap items-center gap-2">
                    <SecretBox
                        label="API key"
                        value={key}
                        onChange={setKey}
                        placeholder="dtk_… (not saved)"
                        className="min-w-0 flex-1"
                    />
                    <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        className="px-3"
                        disabled={busy || !key.trim() || !!problem}
                    >
                        <HugeiconsIcon icon={Activity01Icon} size={14} />
                        {busy ? 'Looking…' : 'Show stats'}
                    </Button>
                </div>
                <FieldError message={problem || undefined} />
            </form>
            <ToolError message={error} />
            {details ? (
                <dl
                    key={details.createdAt}
                    className="sec-swap grid grid-cols-2 gap-4 lg:grid-cols-4"
                    aria-label="Key at a glance"
                >
                    <Stat
                        icon={Key01Icon}
                        label={details.name}
                        value={
                            details.revokedAt ? (
                                <span className="text-rose-700 dark:text-rose-400">Revoked</span>
                            ) : (
                                <span className="text-brand-700 dark:text-brand-400">Active</span>
                            )
                        }
                        sub={`${details.prefix ?? 'dtk_'}… · made ${date(details.createdAt)}`}
                    />
                    <Stat
                        icon={ApiIcon}
                        label="Calls made"
                        value={details.requests.toLocaleString()}
                        sub={`About ${Math.round(details.requests / days).toLocaleString()} a day`}
                    />
                    <Stat
                        icon={Clock01Icon}
                        label="Last used"
                        value={
                            details.lastUsedAt ? ago(Date.parse(details.lastUsedAt), now) : 'Never'
                        }
                        sub={details.lastUsedAt ? date(details.lastUsedAt) : 'No calls yet'}
                    />
                    <Stat
                        icon={DashboardSpeed01Icon}
                        label="Rate limit"
                        value={details.limitPerMinute}
                        sub="Calls a minute, API and MCP"
                    />
                </dl>
            ) : (
                <div className="px-6 py-12 text-center">
                    <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
                        <HugeiconsIcon icon={ApiIcon} size={20} />
                    </span>
                    <p className="mt-3 font-semibold text-slate-900 dark:text-white">
                        Your key’s stats will appear here
                    </p>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Paste a key to see its calls, when it was last used and its limit. The key
                        isn’t saved.
                    </p>
                    <Button asChild variant="outline" className="mt-5 h-9 gap-2 px-4 text-sm">
                        <Link to="/api-keys">
                            <HugeiconsIcon icon={Key01Icon} size={14} />
                            Get a key
                        </Link>
                    </Button>
                </div>
            )}
        </div>
    );
}
