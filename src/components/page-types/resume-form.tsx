import { Add01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { ResumeFields } from '@/components/page-types/resume-fields';
import { ResumePhoto } from '@/components/page-types/resume-photo';
import { ResumeSection } from '@/components/page-types/resume-section';
import { Button } from '@/components/ui/button';
import { ChipRow } from '@/components/ui/design';
import { FormField, FormGroup, FormHeading, ItemHead } from '@/components/ui/form-fields';
import { SearchSelect } from '@/components/ui/search-select';
import { ValidInput } from '@/components/ui/valid-input';
import type { ResumeDraft } from '@/hooks/use-resume';
import {
    CONTACT_FIELDS,
    LINK_KINDS,
    MOST_LINKS,
    newPart,
    orderOf,
    SECTIONS,
    type SectionId,
} from '@/lib/resume/model';
import { templateOf } from '@/lib/resume/templates';
import { t } from '@/lib/language';

export type OpenPart = { id: SectionId | 'contact' | ''; asked?: object };

export function ResumeForm({
    draft,
    open,
    onOpen,
}: {
    draft: ResumeDraft;
    open: OpenPart;
    onOpen: (open: OpenPart) => void;
}) {
    const { resume, look, change } = draft;
    const template = templateOf(look.template);
    const order = orderOf(resume, template.first ?? []);
    const { links, contact } = resume;
    const done = CONTACT_FIELDS.filter(({ key }) => contact[key]?.trim()).length;
    const saveLink = (id: string, next: Record<string, string>) =>
        change({
            links: links.map((link) =>
                link.id === id ? { ...link, v: { ...link.v, ...next } } : link,
            ),
        });
    return (
        <>
            <FormGroup>
                <FormHeading
                    title="Contact details"
                    detail={t('{{a}} of {{b}} done', { a: done, b: CONTACT_FIELDS.length })}
                    progress={(done / CONTACT_FIELDS.length) * 100}
                />
                <ResumeFields
                    fields={CONTACT_FIELDS}
                    values={contact}
                    onChange={(next) => change({ contact: next })}
                />
                {links.map(({ id, v }) => (
                    <FormGroup key={id}>
                        <ItemHead>
                            {t('Link')}
                            <Button
                                variant="ghost"
                                size="mini"
                                aria-label={t('Remove {{a}}', { a: v.url || t('Link') })}
                                onClick={() =>
                                    change({ links: links.filter((link) => link.id !== id) })
                                }
                            >
                                <HugeiconsIcon icon={Cancel01Icon} />
                            </Button>
                        </ItemHead>
                        <FormField label="Kind" inline>
                            <SearchSelect
                                label="Kind"
                                value={v.kind ?? 'LinkedIn'}
                                options={LINK_KINDS.map((kind) => ({
                                    value: kind,
                                    label: t(kind),
                                }))}
                                onValueChange={(kind) => saveLink(id, { kind })}
                            />
                        </FormField>
                        <FormField label="Address" inline>
                            <ValidInput
                                field={{ key: 'url', l: 'Address', k: 'text', fmt: 'web' }}
                                value={v.url ?? ''}
                                placeholder="linkedin.com/in/you"
                                onSave={(url) => saveLink(id, { url: String(url).slice(0, 300) })}
                            />
                        </FormField>
                    </FormGroup>
                ))}
                {links.length < MOST_LINKS ? (
                    <ChipRow align="buttons">
                        <Button
                            variant="dashed"
                            size="field"
                            onClick={() => change({ links: [...links, newPart()] })}
                        >
                            <HugeiconsIcon icon={Add01Icon} />
                            {t('Add a link')}
                        </Button>
                    </ChipRow>
                ) : null}
            </FormGroup>
            {template.photo ? <ResumePhoto draft={draft} /> : null}
            {order
                .filter((id) => resume.on.includes(id))
                .map((id) => (
                    <ResumeSection
                        key={id}
                        id={id}
                        draft={draft}
                        order={order}
                        open={open.id === id}
                        {...(open.id === id && open.asked ? { asked: open.asked } : {})}
                        onOpen={(isOpen) => onOpen({ id: isOpen ? id : '' })}
                    />
                ))}
            <FormGroup>
                <FormHeading title="Add a section" detail="text is kept when you remove one" />
                <ChipRow align="buttons">
                    {order
                        .filter((id) => !resume.on.includes(id))
                        .map((id) => (
                            <Button
                                key={id}
                                variant="dashed"
                                size="field"
                                onClick={() => {
                                    change({ on: [...resume.on, id] });
                                    onOpen({ id, asked: {} });
                                }}
                            >
                                <HugeiconsIcon icon={Add01Icon} />
                                {t(SECTIONS[id].title)}
                            </Button>
                        ))}
                </ChipRow>
            </FormGroup>
        </>
    );
}
