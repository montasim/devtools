import { Cancel01Icon, LockIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { InspectorSection } from '@/components/workspace/mode';
import { SecretField } from '@/features/security/components/security-ui';
import { usePreference } from '@/features/utilities/preferences';

/** A {{name}} for the request. A secret's value lives in this tab only: never saved or shared. */
interface Variable {
    name: string;
    value: string;
    secret: boolean;
}

const NAME = /\{\{\s*([\w.-]+)\s*\}\}/g;

/** Replace {{name}} with each variable's value; unknown names stay as written. */
export function fillVariables(text: string, values: Record<string, string>) {
    return text.replace(NAME, (match, name: string) => values[name] ?? match);
}

/** The API client's variables: plain ones are kept with the request settings, secrets in memory. */
export function useVariables() {
    const [list, setList] = usePreference<Variable[]>('api.vars', []);
    const [secrets, setSecrets] = useState<Record<string, string>>({});
    const values = Object.fromEntries(
        list
            .filter((v) => v.name.trim())
            .map((v) => [v.name.trim(), v.secret ? (secrets[v.name.trim()] ?? '') : v.value]),
    );
    return {
        list,
        secrets,
        values,
        fill: (text: string) => fillVariables(text, values),
        update: (index: number, next: Variable, secretValue?: string) => {
            // A secret never reaches the saved list: only its name and the flag do
            setList(
                list.map((v, i) =>
                    i === index ? { ...next, value: next.secret ? '' : next.value } : v,
                ),
            );
            if (next.secret && secretValue !== undefined)
                setSecrets({ ...secrets, [next.name.trim()]: secretValue });
        },
        add: () => setList([...list, { name: '', value: '', secret: false }]),
        remove: (index: number) => setList(list.filter((_, i) => i !== index)),
    };
}

/** Inspector section: name, value and Secret for each variable. */
export function VariablesSection({ vars }: { vars: ReturnType<typeof useVariables> }) {
    return (
        <InspectorSection title="Variables">
            {vars.list.map((v, index) => (
                <div key={index} className="grid gap-1.5 border-b border-line pb-2.5 last:border-0">
                    <div className="flex items-center gap-1.5">
                        <input
                            aria-label="Variable name"
                            placeholder="name"
                            value={v.name}
                            onChange={(e) => vars.update(index, { ...v, name: e.target.value })}
                            className="h-8 min-w-0 flex-1 rounded-md border border-line bg-surface px-2 font-mono text-xs outline-none focus-visible:border-brand"
                        />
                        <label
                            className="flex items-center gap-1 text-[11.5px]"
                            title="Kept in this tab only, never saved"
                        >
                            <Checkbox
                                checked={v.secret}
                                onCheckedChange={(c) =>
                                    vars.update(
                                        index,
                                        { ...v, secret: c === true },
                                        c === true ? v.value : undefined,
                                    )
                                }
                            />
                            <HugeiconsIcon icon={LockIcon} size={12} />
                            Secret
                        </label>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={'Remove ' + (v.name || 'variable')}
                            onClick={() => vars.remove(index)}
                        >
                            <HugeiconsIcon icon={Cancel01Icon} size={14} />
                        </Button>
                    </div>
                    {v.secret ? (
                        <SecretField
                            label="Value"
                            value={vars.secrets[v.name.trim()] ?? ''}
                            onChange={(value) => vars.update(index, v, value)}
                        />
                    ) : (
                        <input
                            aria-label={'Value of ' + (v.name || 'variable')}
                            placeholder="value"
                            value={v.value}
                            onChange={(e) => vars.update(index, { ...v, value: e.target.value })}
                            className="h-8 rounded-md border border-line bg-surface px-2 font-mono text-xs outline-none focus-visible:border-brand"
                        />
                    )}
                </div>
            ))}
            <p className="m-0 text-subtle">
                Write {'{{name}}'} in the URL, params, headers or body. Secrets stay in this tab and
                never go into Save, Share or the cURL copy.
            </p>
            <Button variant="outline" size="sm" className="justify-self-start" onClick={vars.add}>
                Add variable
            </Button>
        </InspectorSection>
    );
}
