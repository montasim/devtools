import { Add01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { ResumeFields } from '@/components/page-types/resume-fields';
import { ResumeOrderButtons } from '@/components/page-types/resume-order-buttons';
import { Button } from '@/components/ui/button';
import { ChipRow } from '@/components/ui/design';
import { FormGroup, ItemCard, ItemHead } from '@/components/ui/form-fields';
import { moved } from '@/lib/resume/order';
import { newPart, ROLE_FIELDS, SECTIONS, type Entry, type SectionId } from '@/lib/resume/model';
import { t } from '@/lib/language';

export function ResumeEntry({
    section,
    entry,
    at,
    count,
    onChange,
    onMove,
    onRemove,
}: {
    section: SectionId;
    entry: Entry;
    at: number;
    count: number;
    onChange: (entry: Entry) => void;
    onMove: (to: number) => void;
    onRemove: () => void;
}) {
    const info = SECTIONS[section];
    const { roles } = entry;
    const name = entry.v[info.main]?.trim() || t('Item {{a}}', { a: at + 1 });
    const setRoles = (next: Entry['roles']) => onChange({ ...entry, roles: next });
    return (
        <ItemCard>
            <ItemHead>
                {name.length > 28 ? `${name.slice(0, 28)}…` : name}
                <ResumeOrderButtons
                    name={name}
                    at={at}
                    count={count}
                    onMove={onMove}
                    onRemove={onRemove}
                />
            </ItemHead>
            <ResumeFields
                fields={info.fields}
                values={entry.v}
                onChange={(v) => onChange({ ...entry, v })}
            />
            {roles?.map((role, index) => {
                const title = role.v.title?.trim() || t('Role {{a}}', { a: index + 1 });
                return (
                    <FormGroup key={role.id}>
                        {roles.length > 1 ? (
                            <ItemHead>
                                {title.length > 28 ? `${title.slice(0, 28)}…` : title}
                                <ResumeOrderButtons
                                    name={title}
                                    at={index}
                                    count={roles.length}
                                    onMove={(to) => setRoles(moved(roles, index, to))}
                                    onRemove={() =>
                                        setRoles(roles.filter((one) => one.id !== role.id))
                                    }
                                />
                            </ItemHead>
                        ) : null}
                        <ResumeFields
                            fields={ROLE_FIELDS}
                            values={role.v}
                            onChange={(v) =>
                                setRoles(
                                    roles.map((one) => (one.id === role.id ? { ...one, v } : one)),
                                )
                            }
                        />
                    </FormGroup>
                );
            })}
            {roles ? (
                <ChipRow align="buttons">
                    <Button
                        variant="dashed"
                        size="field"
                        onClick={() => setRoles([...roles, newPart()])}
                    >
                        <HugeiconsIcon icon={Add01Icon} />
                        {t('Add another role here')}
                    </Button>
                </ChipRow>
            ) : null}
        </ItemCard>
    );
}
