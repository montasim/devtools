import { CopyButton } from '@/components/ui/code';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/typography';
import { InspectorSection } from '@/components/ui/workspace';
import type { ImageMarks } from '@/hooks/use-image-marks';
import { t } from '@/lib/language';
import { pickedOf, pickKind } from '@/tools/images/object-edits';
import { altText, sureText, type Found } from '@/tools/images/report';

export function ImageToolFound({
    found,
    action,
    marks,
}: {
    found: Found;
    action?: string;
    marks?: ImageMarks;
}) {
    const kind = pickKind(action);
    const picked = pickedOf(found, action, marks?.picks);
    const things = found[kind];
    const draft = altText(found);
    if (action && marks)
        return (
            <InspectorSection title={kind === 'words' ? 'Words found' : 'Objects found'}>
                {things.map((thing, index) => (
                    <Label key={index} kind="inline">
                        <Checkbox
                            checked={picked.includes(index)}
                            onCheckedChange={(next) =>
                                marks.setPicks({
                                    ...marks.picks,
                                    [kind]:
                                        next === true
                                            ? [...picked, index]
                                            : picked.filter((one) => one !== index),
                                })
                            }
                        />
                        {'score' in thing ? `${thing.name} · ${t(sureText(thing))}` : thing.name}
                    </Label>
                ))}
                <Text size="xs" tone="muted">
                    {kind === 'words'
                        ? t(
                              'Some words can be missed. Check the whole picture before you share it.',
                          )
                        : things.length
                          ? t('Names can be wrong, so go by the outlines.')
                          : t('No objects found. Try a clearer picture.')}
                </Text>
            </InspectorSection>
        );
    return (
        <>
            {draft ? (
                <InspectorSection
                    title="Alt text draft"
                    action={<CopyButton text={draft} label="Copy" />}
                >
                    <Text size="xs">{draft}</Text>
                </InspectorSection>
            ) : null}
            <InspectorSection title="Check">
                <Text size="xs" tone="muted">
                    {t('Names can be wrong, so read them before you use them.')}
                </Text>
            </InspectorSection>
        </>
    );
}
