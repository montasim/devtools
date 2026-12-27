import { Add01Icon, ArrowDown01Icon, ArrowUp01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef } from 'react';

import { ResumeEntry } from '@/components/page-types/resume-entry';
import { ResumeFields } from '@/components/page-types/resume-fields';
import { ResumeOrderButtons } from '@/components/page-types/resume-order-buttons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ChipRow } from '@/components/ui/design';
import { Expand } from '@/components/ui/expand';
import { FormField, FormGroup, ItemHead } from '@/components/ui/form-fields';
import { ValidInput } from '@/components/ui/valid-input';
import type { ResumeDraft } from '@/hooks/use-resume';
import { moved } from '@/lib/resume/order';
import {
    hasContent,
    MOST_ENTRIES,
    newEntry,
    SECTIONS,
    type Entry,
    type SectionId,
} from '@/lib/resume/model';
import { t } from '@/lib/language';

export function ResumeSection({
    id,
    draft: { resume, change },
    order,
    open,
    asked,
    onOpen,
}: {
    id: SectionId;
    draft: ResumeDraft;
    order: SectionId[];
    open: boolean;
    asked?: object;
    onOpen: (open: boolean) => void;
}) {
    const head = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (!asked) return;
        head.current?.scrollIntoView({ block: 'start' });
        head.current?.focus({ preventScroll: true });
    }, [asked]);
    const info = SECTIONS[id];
    const shown = order.filter((one) => resume.on.includes(one));
    const at = shown.indexOf(id);
    const title = resume.titles[id]?.trim() || t(info.title);
    const entries = resume.entries[id] ?? [];
    const setEntries = (next: Entry[]) => change({ entries: { ...resume.entries, [id]: next } });
    const isAsked = id === 'references' && resume.onRequest;
    return (
        <FormGroup>
            <ItemHead>
                <Button
                    ref={head}
                    variant="fold"
                    size="field"
                    aria-expanded={open}
                    onClick={() => {
                        if (!open && info.kind !== 'text' && !entries.length && !isAsked)
                            setEntries([newEntry(id)]);
                        onOpen(!open);
                    }}
                >
                    <HugeiconsIcon icon={open ? ArrowUp01Icon : ArrowDown01Icon} />
                    {title}
                    {hasContent(resume, id) ? '' : ` · ${t('empty')}`}
                </Button>
                <ResumeOrderButtons
                    name={title}
                    at={at}
                    count={shown.length}
                    onMove={(to) => {
                        const target = shown[to];
                        if (target)
                            change({
                                order: moved(order, order.indexOf(id), order.indexOf(target)),
                            });
                    }}
                    onRemove={() => change({ on: resume.on.filter((one) => one !== id) })}
                />
            </ItemHead>
            <Expand open={open}>
                <FormGroup>
                    <FormField label="Heading" inline>
                        <ValidInput
                            field={{ key: id, l: 'Heading', k: 'text' }}
                            value={resume.titles[id] ?? ''}
                            placeholder={t(info.title)}
                            onSave={(next) =>
                                change({
                                    titles: { ...resume.titles, [id]: String(next).slice(0, 80) },
                                })
                            }
                        />
                    </FormField>
                    {id === 'references' ? (
                        <FormField label="Write “Available on request”" inline>
                            <Checkbox
                                aria-label={t('Write “Available on request”')}
                                checked={resume.onRequest}
                                onCheckedChange={(on) => change({ onRequest: on === true })}
                            />
                        </FormField>
                    ) : null}
                    {info.kind === 'text' ? (
                        <ResumeFields
                            fields={info.fields}
                            values={{ text: resume.texts[id] ?? '' }}
                            onChange={({ text = '' }) =>
                                change({ texts: { ...resume.texts, [id]: text } })
                            }
                        />
                    ) : null}
                    {isAsked
                        ? null
                        : entries.map((entry, index) => (
                              <ResumeEntry
                                  key={entry.id}
                                  section={id}
                                  entry={entry}
                                  at={index}
                                  count={entries.length}
                                  onChange={(next) =>
                                      setEntries(
                                          entries.map((one) => (one.id === entry.id ? next : one)),
                                      )
                                  }
                                  onMove={(to) => setEntries(moved(entries, index, to))}
                                  onRemove={() =>
                                      setEntries(entries.filter((one) => one.id !== entry.id))
                                  }
                              />
                          ))}
                    {info.kind === 'text' || isAsked || entries.length >= MOST_ENTRIES ? null : (
                        <ChipRow align="buttons">
                            <Button
                                variant="dashed"
                                size="field"
                                onClick={() => setEntries([...entries, newEntry(id)])}
                            >
                                <HugeiconsIcon icon={Add01Icon} />
                                {t(`Add ${info.one}`)}
                            </Button>
                        </ChipRow>
                    )}
                </FormGroup>
            </Expand>
        </FormGroup>
    );
}
