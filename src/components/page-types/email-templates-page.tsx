import { useState } from 'react';

import { EmailText } from '@/components/page-types/email-text';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { CopyButton, Pane, PaneToolbar, PhoneTabs, StatusNote } from '@/components/ui/code';
import { EmailLine, EmailLines, EmailSheet } from '@/components/ui/email-sheet';
import { ControlRow, FormPanel } from '@/components/ui/figures';
import { FormHeading } from '@/components/ui/form-fields';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SettingControl } from '@/components/ui/tool-settings';
import { BarSpacer, Canvas, InspectorSettings } from '@/components/ui/workspace';
import { useChatLink } from '@/hooks/use-chat-link';
import { useHydrated } from '@/hooks/use-hydrated';
import { downloadText, openGmailDraft } from '@/lib/download';
import { EMAIL_TOOL, fillEmail } from '@/lib/email-templates';
import { ownFields } from '@/lib/tool-settings';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};
const HINTS: Record<string, string> = {
    recipient: 'Their first name',
    experience: 'five years in customer support',
    'result-1': 'Cut reply times by a third',
    'result-2': 'Trained four new colleagues',
    website: 'example.com',
    'application-date': '3 March',
    interest: 'the focus on small teams',
    discussed: 'your plans for next year',
    challenge: 'moving to a new system',
    similar: 'planning a move for 40 people',
    'job-link': 'example.com/jobs/1',
    need: 'a booking page for your clinic',
    'first-day': 'Tuesday',
    'first-time': '10:00',
    'second-day': 'Thursday',
    'second-time': '14:30',
    zone: 'London time',
};

export function EmailTemplatesPage({ title = 'Email templates', tasks, state }: PageTypeProps) {
    const hydrated = useHydrated();
    const saved = useToolValuesStore((store) => store.tools[EMAIL_TOOL]);
    const chat = useChatLink();
    const [phoneView, setPhoneView] = useState(chat ? 'preview' : 'edit');
    const fields = ownFields(EMAIL_TOOL);
    const email = fillEmail((hydrated ? saved : undefined) ?? NO_VALUES);
    const needs = email.fields.length;
    const done = needs - email.missing.length;
    const whole = `Subject: ${email.subject}\n\n${email.body}`;
    const form = (place: 'form' | 'panel') => (
        <>
            <FormHeading
                title="Blanks"
                detail={t('{{a}} of {{b}} filled', { a: done, b: needs })}
                progress={(done / needs) * 100}
            />
            {fields
                .filter((field) => email.fields.includes(field.key))
                .map((field) => (
                    <SettingControl key={field.key} field={field} place={place} />
                ))}
        </>
    );
    const preview = (
        <>
            <PaneToolbar>
                <StatusNote>{t(email.template.when)}</StatusNote>
                <BarSpacer />
                <ControlRow>
                    <CopyButton label="Copy subject" text={email.subject} />
                    <CopyButton label="Copy body" text={email.body} />
                </ControlRow>
            </PaneToolbar>
            <Canvas align="sheet">
                <EmailSheet key={email.template.name}>
                    <EmailLine kind="subject">
                        <EmailText parts={email.subjectParts} />
                    </EmailLine>
                    <EmailLines>
                        {email.bodyLines.map((parts, index) => (
                            <EmailLine key={index}>
                                <EmailText parts={parts} />
                            </EmailLine>
                        ))}
                    </EmailLines>
                </EmailSheet>
            </Canvas>
        </>
    );
    return (
        <ToolWorkspace
            history={[{ label: 'Fill in the form', kind: 'edit', minutesAgo: 3 }]}
            state={state}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            exactFormats
            fields={fields}
            hints={HINTS}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    {
                        label: 'Text (.txt)',
                        onSelect: () => downloadText(`${email.template.name}.txt`, `${whole}\n`),
                    },
                    {
                        label: 'Open in Gmail',
                        onSelect: () => openGmailDraft(email.subject, email.body),
                    },
                ],
            }}
            options={fields
                .filter((field) => field.key === 'template')
                .map((field) => (
                    <SettingControl key={field.key} field={field} place="panel" />
                ))}
            main={(at) =>
                at === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneView}
                                onValueChange={(next) => next && setPhoneView(next)}
                                aria-label={t('Show')}
                            >
                                <ToggleGroupItem value="edit">
                                    {email.missing.length
                                        ? t('Edit · {{a}} empty', { a: email.missing.length })
                                        : t('Edit')}
                                </ToggleGroupItem>
                                <ToggleGroupItem value="preview">{t('Preview')}</ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneView === 'edit' ? (
                            <FormPanel pad="document">{form('form')}</FormPanel>
                        ) : (
                            preview
                        )}
                    </Pane>
                ) : (
                    <Pane>{preview}</Pane>
                )
            }
            settingsFirst
            optionsRight
            inspectorLabel="Settings"
            inspector={(at) =>
                at === 'phone' ? undefined : (
                    <>
                        <Separator />
                        <InspectorSettings>{form('panel')}</InspectorSettings>
                    </>
                )
            }
            status={
                <>
                    <StatusNote tone={email.missing.length ? 'warning' : undefined}>
                        {email.missing.length
                            ? t('Still empty: {{a}}', {
                                  a: email.missing.map((one) => t(one)).join(', '),
                              })
                            : t('Ready to send')}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote>{t('Draft kept in this browser')}</StatusNote>
                </>
            }
        />
    );
}
