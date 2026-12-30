import { ChatGptIcon, ClaudeIcon, GoogleGeminiIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { ShareDrive } from '@/components/shell/share-drive';
import { Button } from '@/components/ui/button';
import {
    OverlayDialog,
    OverlayField,
    OverlayInput,
    OverlayLayout,
    OverlayPills,
    OverlaySegments,
    OverlaySwitch,
    OverlayText,
    ShareLinkPreview,
} from '@/components/ui/overlays';
import type { ToolRun } from '@/hooks/use-tool-run';
import { driveChoices, type FileChoice } from '@/lib/drive-files';
import { formatProblem } from '@/lib/field-rules';
import { canUseDrive, type DriveFile } from '@/lib/google-drive';
import { SECRET_MASK } from '@/lib/secret-mask';
import { openAssistant, openEmail } from '@/lib/share-actions';
import { shareCopy } from '@/lib/share-secrets';
import { createShare, revokeShare } from '@/server/share.functions';
import { EXPIRIES, type Expiry } from '@/server/share-inputs';
import { ASSISTANT_NAMES, useSetting, WORK_WITH_KEY } from '@/stores/settings';
import { useSharedLinks } from '@/stores/shared-links';
import { t } from '@/lib/language';

const DRIVE = 'Google Drive';
const WAYS = ['Link', 'Email', 'Work with AI'];
const WAYS_WITH_DRIVE = ['Link', 'Email', DRIVE, 'Work with AI'];
const NOTHING_TO_SAVE = 'Add something to work on first';
const NOTHING_YET = 'Paste or type something first. There’s nothing to share yet.';
const ASKS: Record<string, string> = {
    'Explain this': 'Explain this result step by step',
    'Find problems': 'Find problems or mistakes in this result',
    'Summarize it': 'Summarize this result in a few lines',
    'Suggest improvements': 'Suggest how to improve this result',
};
const ASSISTANTS = [
    { name: 'ChatGPT', icon: ChatGptIcon },
    { name: 'Claude', icon: ClaudeIcon },
    { name: 'Gemini', icon: GoogleGeminiIcon },
];

type Made = {
    url: string;
    code: string;
    ownerToken: string;
    note: string;
    secrets: boolean;
};

const lasts = (expiry: Expiry) => (expiry === 'Never' ? 'never expires' : `expires in ${expiry}`);

export function ToolShareDialog({
    title,
    phone,
    open,
    onClose,
    run,
    fullRun,
    hiddenSecrets,
    files,
    saving = false,
}: {
    title: string;
    phone: boolean;
    open: boolean;
    onClose: () => void;
    run?: ToolRun;
    fullRun?: ToolRun;
    hiddenSecrets?: string;
    files?: FileChoice[];
    saving?: boolean;
}) {
    const [way, setWay] = useState(saving ? DRIVE : 'Link');
    const [prompt, setPrompt] = useState(ASKS['Explain this'] ?? '');
    const [locked, setLocked] = useState(false);
    const [password, setPassword] = useState('');
    const [withSecrets, setWithSecrets] = useState(false);
    const [expiry, setExpiry] = useState<Expiry>('7 days');
    const [to, setTo] = useState('');
    const [message, setMessage] = useState('');
    const [made, setMade] = useState<Made | null>(null);
    const [inDrive, setInDrive] = useState<DriveFile | null>(null);
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    const [copied, setCopied] = useState(false);
    const navigate = useNavigate();
    const addLink = useSharedLinks((state) => state.add);
    const endLink = useSharedLinks((state) => state.end);
    const workWith = useSetting<string[]>(WORK_WITH_KEY, ASSISTANT_NAMES);
    const offered = ASSISTANTS.filter((assistant) => workWith.includes(assistant.name));
    const tool = run?.tool;
    const ready = Boolean(tool && run?.status === 'ready');
    const copyOf = (from: ToolRun | undefined, include: boolean) =>
        open && ready && tool && from
            ? shareCopy(
                  tool,
                  {
                      content:
                          typeof from.input === 'string'
                              ? from.input
                              : JSON.stringify(from.input ?? null),
                      options: from.options,
                      result: from.result,
                  },
                  include,
                  fullRun ? hiddenSecrets : undefined,
              )
            : undefined;
    const forDrive = driveChoices(files ?? []);
    const close = () => {
        setInDrive(null);
        onClose();
    };
    const safe = copyOf(run, false);
    const shared = withSecrets && safe?.has ? copyOf(fullRun ?? run, true) : safe;
    const emailed =
        shared?.secrets?.shown && shared.secrets.items.length
            ? [
                  shared.text,
                  '',
                  ...shared.secrets.items.map(({ label, value }) => `${label}: ${value}`),
              ].join('\n')
            : (shared?.text ?? '');
    const carried = made?.url ?? emailed;
    const forAssistant = made && !made.secrets ? made.url : (safe?.text ?? '');
    const secretNames = shared?.names.join(', ') ?? '';
    const why = !run
        ? 'What this tool makes stays on this device, so there’s no link to share. Download it and send the file.'
        : NOTHING_YET;

    const copy = (url: string) =>
        void navigator.clipboard.writeText(url).then(
            () => setCopied(true),
            () => setProblem('Copy failed. Select the link and copy it.'),
        );

    const create = async () => {
        if (!tool || !shared) return;
        setBusy(true);
        setProblem('');
        try {
            const link = await createShare({
                data: {
                    tool: tool.id,
                    title,
                    content: shared.content,
                    options: shared.options,
                    expiry,
                    password: locked ? password : undefined,
                    secrets: shared.secrets,
                },
            });
            const note = `${locked ? 'needs the password' : 'anyone with the link'} · ${lasts(expiry)}${shared.has ? (withSecrets ? ' · secrets included' : ' · secrets hidden') : ''}`;
            setMade({ ...link, note, secrets: withSecrets && shared.has });
            addLink({
                id: link.code,
                url: link.url,
                ownerToken: link.ownerToken,
                title,
                tool: title,
                password: locked,
                expiry: expiry === 'Never' ? 'Always' : expiry,
                views: 0,
                created: 'Today',
                ended: false,
            });
            copy(link.url);
        } catch (error) {
            setProblem(error instanceof Error ? error.message : 'The link couldn’t be made.');
        } finally {
            setBusy(false);
        }
    };

    const stop = async () => {
        if (!made) return;
        setBusy(true);
        try {
            await revokeShare({ data: { code: made.code, ownerToken: made.ownerToken } });
            endLink(made.code);
            setMade(null);
            setCopied(false);
        } catch (error) {
            setProblem(error instanceof Error ? error.message : 'The link couldn’t be stopped.');
        } finally {
            setBusy(false);
        }
    };

    const secretsChoice = safe?.has ? (
        <>
            <OverlaySwitch
                label="Include secrets"
                checked={withSecrets}
                onChange={setWithSecrets}
            />
            <OverlayText kind="muted-xs">
                {saving
                    ? withSecrets
                        ? t('The file includes: {{a}}.', { a: secretNames || 'the secret values' })
                        : t('Hidden: {{a}}. The file shows {{b}} instead.', {
                              a: secretNames || 'the secret values',
                              b: SECRET_MASK,
                          })
                    : withSecrets
                      ? t('Everyone who gets this can see: {{a}}.{{b}}', {
                            a: secretNames || 'the secret values',
                            b: way === 'Link' && !locked ? ' Require a password to be safer.' : '',
                        })
                      : t('Hidden: {{a}}. People see {{b}} instead.', {
                            a: secretNames || 'the secret values',
                            b: SECRET_MASK,
                        })}
            </OverlayText>
        </>
    ) : null;

    const linkTab = !ready ? (
        <OverlayText kind="muted-xs">{why}</OverlayText>
    ) : made ? (
        <ShareLinkPreview
            url={made.url}
            note={`${copied ? 'Copied · ' : ''}${made.note}`}
            change="Stop link"
            onCopy={() => copy(made.url)}
            onChange={() => void stop()}
        />
    ) : (
        <>
            <OverlayPills
                label="Expires"
                options={EXPIRIES}
                value={expiry}
                onChange={(next) => setExpiry(next as Expiry)}
            />
            {secretsChoice}
            <OverlaySwitch label="Require a password" checked={locked} onChange={setLocked} />
            {locked ? (
                <OverlayInput
                    label="Password"
                    type="password"
                    placeholder={t('At least 4 characters')}
                    value={password}
                    onChange={setPassword}
                    problem={formatProblem('linkPassword', password)}
                />
            ) : null}
        </>
    );

    return (
        <OverlayDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) close();
            }}
            placement={phone ? 'sheet' : 'center'}
            width={520}
            title={saving ? t('Save to Google Drive') : t('Share {{a}}', { a: title })}
        >
            {saving ? null : (
                <OverlaySegments
                    label="How to share"
                    options={canUseDrive && files ? WAYS_WITH_DRIVE : WAYS}
                    value={way}
                    onChange={setWay}
                />
            )}
            {problem ? <OverlayText kind="muted-xs">{problem}</OverlayText> : null}
            {way === 'Work with AI' ? (
                <>
                    <OverlayInput
                        label="What should the AI do?"
                        placeholder={t('Explain this and point out problems')}
                        value={prompt}
                        onChange={setPrompt}
                    />
                    <OverlayPills
                        label="Suggestions"
                        options={Object.keys(ASKS)}
                        value="Explain this"
                        onChange={(ask) => setPrompt(ASKS[ask] ?? ask)}
                    />
                    <OverlayText kind="strong">{t('Open in')}</OverlayText>
                    <OverlayLayout kind="grow">
                        {offered.map((assistant) => (
                            <Button
                                key={assistant.name}
                                disabled={!prompt.trim() || !forAssistant}
                                onClick={() => {
                                    openAssistant(assistant.name, prompt, forAssistant);
                                    onClose();
                                }}
                            >
                                <HugeiconsIcon icon={assistant.icon} />
                                {assistant.name}
                            </Button>
                        ))}
                    </OverlayLayout>
                    {offered.length ? null : (
                        <OverlayText kind="muted-xs">
                            {t('No assistant is ticked in Settings → AI workspace → Work with.')}
                        </OverlayText>
                    )}
                    {!ready ? <OverlayText kind="muted-xs">{why}</OverlayText> : null}
                    {safe?.has ? (
                        <OverlayText kind="muted-xs">
                            {t('Secrets are always hidden from AI assistants.')}
                        </OverlayText>
                    ) : null}
                </>
            ) : way === 'Email' ? (
                <>
                    <OverlayField label="To">
                        <OverlayInput
                            label="Email address"
                            type="email"
                            placeholder="name@example.com"
                            value={to}
                            onChange={setTo}
                            problem={formatProblem('email', to)}
                        />
                    </OverlayField>
                    <OverlayField label="Message (optional)">
                        <OverlayInput
                            kind="area"
                            label="Message"
                            placeholder={t('Here is the {{a}} result.', { a: title })}
                            value={message}
                            onChange={setMessage}
                        />
                    </OverlayField>
                    {made ? null : secretsChoice}
                    <OverlayLayout>
                        <OverlayText kind="muted-xs">
                            {made ? t('Sends the link') : t('Sends the result as text')}
                        </OverlayText>
                        <OverlayText kind="spacer" />
                        <Button
                            variant="primary"
                            disabled={!to.trim() || Boolean(formatProblem('email', to)) || !carried}
                            onClick={() => {
                                openEmail(
                                    to,
                                    `${title} result`,
                                    `${message.trim() || `Here is the ${title} result.`}\n\n${carried}`,
                                );
                                onClose();
                            }}
                        >
                            {t('Send')}
                        </Button>
                    </OverlayLayout>
                </>
            ) : way === DRIVE && (run ? ready : forDrive.length) ? (
                <ShareDrive
                    onlyYou={saving}
                    title={title}
                    choices={forDrive}
                    text={safe?.has || !forDrive.length ? emailed : undefined}
                    secretsChoice={secretsChoice}
                    made={inDrive}
                    onMade={setInDrive}
                    onClose={close}
                />
            ) : way === DRIVE ? (
                <OverlayText kind="muted-xs">{saving ? NOTHING_TO_SAVE : NOTHING_YET}</OverlayText>
            ) : (
                <>
                    {linkTab}
                    <OverlayLayout>
                        <Button
                            variant="ghost"
                            onClick={() => {
                                onClose();
                                void navigate({ to: '/library' });
                            }}
                        >
                            {t('View in Library')}
                        </Button>
                        <OverlayText kind="spacer" />
                        {ready && !made ? (
                            <Button
                                variant="primary"
                                disabled={busy || (locked && password.length < 4)}
                                onClick={() => void create()}
                            >
                                {busy ? t('Creating…') : t('Create link')}
                            </Button>
                        ) : (
                            <Button variant="primary" onClick={onClose}>
                                {t('Done')}
                            </Button>
                        )}
                    </OverlayLayout>
                </>
            )}
        </OverlayDialog>
    );
}
