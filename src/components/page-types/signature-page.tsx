import { useDeferredValue, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SignatureForm } from '@/components/page-types/signature-form';
import { SignatureGallery } from '@/components/page-types/signature-gallery';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { CopyButton, Pane, PaneToolbar, PhoneTabs, StatusNote } from '@/components/ui/code';
import { EmailSheet, SignatureDrawing } from '@/components/ui/email-sheet';
import { ControlRow, FormPanel } from '@/components/ui/figures';
import { ResultEmpty } from '@/components/ui/result-empty';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SettingControl } from '@/components/ui/tool-settings';
import { BarSpacer, Canvas, InspectorSettings } from '@/components/ui/workspace';
import { useChatLink } from '@/hooks/use-chat-link';
import { useHydrated } from '@/hooks/use-hydrated';
import { downloadText } from '@/lib/download';
import { buildPlainText, buildSignature } from '@/lib/signature/build';
import {
    forThumbnail,
    GMAIL_SIGNATURE_LIMIT,
    isStarted,
    isStyled,
    readSignature,
    SIGNATURE_ORIGIN,
    SIGNATURE_TOOL,
    SOCIALS,
    TEMPLATES,
    type SignatureValues,
} from '@/lib/signature/config';
import { ownFields } from '@/lib/tool-settings';
import { useToolValuesStore } from '@/stores/tool-values';
import { t } from '@/lib/language';

const NO_VALUES: SignatureValues = {};
const IN_BAR = ['template', 'color', 'font', 'fontSize'];
const HINTS: Record<string, string> = {
    companyUrl: 'example.com',
    pronouns: 'she/her, they/them',
    slogan: 'Up to 120 characters',
    office: '+1 555 0100',
    mobile: '+1 555 0100',
    email: 'you@example.com',
    web: 'example.com',
    address: '12 Main Street, Springfield',
    photo: 'https://example.com/photo.jpg',
    ctaText: 'Book a call',
    ctaUrl: 'example.com/call',
    ...Object.fromEntries(SOCIALS.map((social) => [social.key, social.placeholder])),
};
const GUIDE = {
    steps: [
        'Type your details in the form',
        'Pick one of 37 templates under Templates',
        'Press Copy signature',
        'In Gmail, open Settings → See all settings → General → Signature and paste it',
    ],
    tip: 'Outlook on Windows shows round photos and icons as squares.',
};

export function SignaturePage({
    title = 'Email signature generator',
    tasks,
    state,
}: PageTypeProps) {
    const hydrated = useHydrated();
    const saved = useToolValuesStore((store) => store.tools[SIGNATURE_TOOL]);
    const set = useToolValuesStore((store) => store.set);
    const [view, setView] = useState('preview');
    const chat = useChatLink();
    const [phoneView, setPhoneView] = useState(
        chat && isStarted(readSignature(saved ?? NO_VALUES)) ? 'preview' : 'edit',
    );
    const values = (hydrated ? saved : undefined) ?? NO_VALUES;
    const signature = readSignature(values);
    const drawn = useDeferredValue(signature);
    const started = isStarted(signature);
    const html = started ? buildSignature(signature, SIGNATURE_ORIGIN) : '';
    const text = started ? buildPlainText(signature) : '';
    const { first, last, ctaText, ctaUrl, web } = signature.fields;
    const name = [first, last].filter(Boolean).join(' ') || 'signature';
    const issue = !started
        ? undefined
        : html.length > GMAIL_SIGNATURE_LIMIT
          ? `Too long for Gmail by ${(html.length - GMAIL_SIGNATURE_LIMIT).toLocaleString('en')} characters`
          : ctaText && !ctaUrl && !web
            ? 'The button needs a link'
            : undefined;
    const finished = (save: () => void) => () =>
        started ? save() : Promise.reject(new Error('Type your details first'));
    const gallery = (
        <SignatureGallery
            signature={drawn}
            onPick={(template) => {
                set(SIGNATURE_TOOL, 'template', TEMPLATES[template].name);
                setView('preview');
                setPhoneView('preview');
            }}
        />
    );
    const shown = started ? signature : forThumbnail(signature, signature.template);
    const styled = !started && isStyled(values);
    const preview =
        started || styled ? (
            <Canvas align="sheet">
                <EmailSheet key={signature.template}>
                    <SignatureDrawing html={buildSignature(shown, '')} />
                </EmailSheet>
            </Canvas>
        ) : (
            <ResultEmpty
                title="Your signature will appear here"
                hint="Type your name or any contact detail"
            />
        );
    const copies = (
        <ControlRow>
            <CopyButton label="Copy signature" html={html} text={text} />
            <CopyButton label="HTML" text={html} />
            <CopyButton label="Text" text={text} />
        </ControlRow>
    );
    return (
        <ToolWorkspace
            history={[{ label: 'Fill in the form', kind: 'edit', minutesAgo: 3 }]}
            state={state}
            idle={!started}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            exactFormats
            fields={ownFields(SIGNATURE_TOOL)}
            hints={HINTS}
            guide={GUIDE}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    {
                        label: 'Web page (.html)',
                        onSelect: finished(() =>
                            downloadText(
                                `${name}.html`,
                                `<!doctype html><meta charset="utf-8"><title>Email signature</title>${html}`,
                                'text/html',
                            ),
                        ),
                    },
                    {
                        label: 'Plain text (.txt)',
                        onSelect: finished(() => downloadText(`${name}.txt`, `${text}\n`)),
                    },
                ],
            }}
            options={ownFields(SIGNATURE_TOOL)
                .filter((field) => IN_BAR.includes(field.key))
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
                                <ToggleGroupItem value="edit">{t('Edit')}</ToggleGroupItem>
                                <ToggleGroupItem value="preview">{t('Preview')}</ToggleGroupItem>
                                <ToggleGroupItem value="templates">
                                    {t('Templates')}
                                </ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneView === 'preview' && started ? (
                            <PaneToolbar size="compact">{copies}</PaneToolbar>
                        ) : null}
                        {phoneView === 'edit' ? (
                            <FormPanel pad="document">
                                <SignatureForm values={values} place="form" />
                            </FormPanel>
                        ) : phoneView === 'preview' ? (
                            preview
                        ) : (
                            gallery
                        )}
                    </Pane>
                ) : (
                    <Pane>
                        <PaneToolbar>
                            <ToggleGroup
                                type="single"
                                value={view}
                                onValueChange={(next) => next && setView(next)}
                                aria-label={t('Show')}
                            >
                                <ToggleGroupItem value="preview">{t('Preview')}</ToggleGroupItem>
                                <ToggleGroupItem value="templates">
                                    {t('Templates')}
                                </ToggleGroupItem>
                            </ToggleGroup>
                            <BarSpacer />
                            {copies}
                        </PaneToolbar>
                        {view === 'preview' ? preview : gallery}
                    </Pane>
                )
            }
            settingsFirst
            optionsRight
            inspectorLabel="Settings"
            inspector={(at) =>
                at === 'phone' ? undefined : (
                    <>
                        <Separator />
                        <InspectorSettings>
                            <SignatureForm values={values} place="panel" />
                        </InspectorSettings>
                    </>
                )
            }
            status={
                <>
                    <StatusNote tone={issue ? 'warning' : undefined}>
                        {issue ??
                            (started
                                ? t('{{a}} of {{b}} characters Gmail accepts', {
                                      a: html.length.toLocaleString('en'),
                                      b: GMAIL_SIGNATURE_LIMIT.toLocaleString('en'),
                                  })
                                : styled
                                  ? t('Example text · type your details to replace it')
                                  : t('Updates as you type'))}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote>{t('Draft kept in this browser')}</StatusNote>
                </>
            }
        />
    );
}
