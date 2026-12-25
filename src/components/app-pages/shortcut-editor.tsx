import { useState } from 'react';
import type { Shortcut } from '@/components/app-pages/settings-data';
import { Button } from '@/components/ui/button';
import { ConnBox, ConnKeyRecorder, ConnText } from '@/components/ui/conn';
import { pressedKeys, resetShortcut, saveShortcut } from '@/hooks/use-shortcut-bindings';
import { t } from '@/lib/language';

export function ShortcutEditor({
    shortcut,
    rows,
    modified,
    close,
}: {
    shortcut: Shortcut;
    rows: Shortcut[];
    modified: boolean;
    close: () => void;
}) {
    const [draft, setDraft] = useState(shortcut.keys);
    const [touched, setTouched] = useState<number[]>([]);
    const bindingNames = draft.map((keys) => keys.join(' '));
    const conflict = rows.find(
        (row) =>
            row.label !== shortcut.label &&
            row.keys.some((keys) => bindingNames.includes(keys.join(' '))),
    );
    const error = conflict
        ? `${bindingNames.find((name) => conflict.keys.some((keys) => keys.join(' ') === name))} is already used by ${conflict.label}. Press other keys.`
        : new Set(bindingNames).size < draft.length
          ? 'Choose different keys for each action.'
          : '';
    const changed = draft.some((keys, index) => keys.join(' ') !== shortcut.keys[index]?.join(' '));
    return (
        <ConnBox kind="shortcut-editor">
            {draft.map((keys, index) => (
                <ConnKeyRecorder
                    key={index}
                    keys={keys}
                    label={
                        draft.length > 1
                            ? t('{{a}}, shortcut {{b}}', { a: shortcut.label, b: index + 1 })
                            : shortcut.label
                    }
                    waiting={!touched.includes(index)}
                    invalid={Boolean(error) && touched.includes(index)}
                    onKeyDown={(event) => {
                        if (event.key === 'Tab') return;
                        event.preventDefault();
                        event.stopPropagation();
                        if (event.key === 'Escape') {
                            close();
                            return;
                        }
                        const next = pressedKeys(event);
                        if (!next.length) return;
                        setTouched((all) => (all.includes(index) ? all : [...all, index]));
                        setDraft((previous) =>
                            previous.map((old, i) => (i === index ? next : old)),
                        );
                    }}
                />
            ))}
            {error ? <ConnText kind="danger">{error}</ConnText> : null}
            <ConnBox kind="editor-actions">
                {modified ? (
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            resetShortcut(shortcut.label);
                            close();
                        }}
                    >
                        {t('Reset to default')}
                    </Button>
                ) : null}
                <ConnText kind="spacer" />
                <Button size="sm" onClick={close}>
                    {t('Cancel')}
                </Button>
                <Button
                    variant="primary"
                    size="sm"
                    disabled={Boolean(error) || !changed}
                    onClick={() => {
                        saveShortcut(shortcut.label, draft);
                        close();
                    }}
                >
                    {t('Save')}
                </Button>
            </ConnBox>
        </ConnBox>
    );
}
