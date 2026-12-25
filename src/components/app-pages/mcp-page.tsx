import {
    Alert02Icon,
    CheckmarkCircle02Icon,
    CommandLineIcon,
    Copy01Icon,
    Download04Icon,
    File01Icon,
    InformationCircleIcon,
    LinkSquare02Icon,
    ListViewIcon,
    Loading03Icon,
    McpServerIcon,
    PlugSocketIcon,
    Search01Icon,
    SourceCodeIcon,
    SquareLock02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import {
    checkKey,
    checkServer,
    KEY_HINT,
    matchingGroups,
    type McpCheck,
    MCP_CLIENTS,
    mcpLook,
} from '@/components/app-pages/mcp-data';
import { MCP_GROUP_COUNT, MCP_GROUPS, MCP_TOTAL } from '@/components/app-pages/mcp-tools';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { ConnField } from '@/components/ui/conn';
import { Input } from '@/components/ui/input';
import { KeepField, KeepLayout } from '@/components/ui/keep';
import {
    ChipBar,
    FilterBox,
    FilterChip,
    GroupGlyph,
    GroupHeader,
    LauncherBody,
    NoMatch,
} from '@/components/ui/launcher';
import {
    McpCard,
    McpCatalog,
    McpClientGrid,
    McpClientTile,
    McpCodePanel,
    McpColumn,
    McpEndpoint,
    McpGroupList,
    McpGroupRow,
    McpGroupSection,
    McpHint,
    McpNav,
    McpNavItem,
    McpResult,
    McpRow,
    McpScroll,
    McpSections,
    McpSplit,
    McpStatus,
    McpStep,
    McpSteps,
    McpText,
    McpToolRow,
} from '@/components/ui/mcp';
import { useSiteOrigin } from '@/hooks/use-site-origin';
import { toolIdFor } from '@/lib/app-routes';
import { ArrowLeft02Icon, ArrowRight02Icon } from '@/lib/arrow-icons';
import { ART_HUES } from '@/lib/tool-art';
import { t } from '@/lib/language';

const HUE = ART_HUES.indigo;
const SAMPLE_KEY = 'dtk_live_7f3a9c21b4e8';
const BIGGEST = [...MCP_GROUPS].sort((a, b) => b[1].length - a[1].length);

const copy = (text: string) => void navigator.clipboard.writeText(text);

const downloadTools = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
        new Blob([JSON.stringify(Object.fromEntries(MCP_GROUPS), null, 2)], {
            type: 'application/json',
        }),
    );
    link.download = 'tools.json';
    link.click();
    URL.revokeObjectURL(link.href);
};

const STATUS: Record<McpCheck, { tone: 'idle' | 'busy' | 'ok' | 'error'; label: string }> = {
    idle: { tone: 'idle', label: 'Not connected yet' },
    checking: { tone: 'busy', label: 'Checking…' },
    ok: { tone: 'ok', label: 'Connected' },
    'no-key': { tone: 'error', label: 'Needs your key' },
    'bad-key': { tone: 'error', label: 'Key not accepted' },
    refused: { tone: 'error', label: 'Key not accepted' },
    down: { tone: 'error', label: 'No answer' },
};

function checkResult(check: McpCheck) {
    if (check === 'checking')
        return (
            <McpResult tone="busy" icon={Loading03Icon} title="Checking the server…">
                {t('Calling it with your key and asking for its tool list.')}
            </McpResult>
        );
    if (check === 'ok')
        return (
            <McpResult
                tone="ok"
                icon={CheckmarkCircle02Icon}
                title={t('Connected · {{a}} tools ready', { a: MCP_TOTAL })}
            >
                {t('Try asking your assistant: “Check the contrast of #21804f on white”.')}
            </McpResult>
        );
    if (check === 'no-key')
        return (
            <McpResult tone="error" icon={Alert02Icon} title="Add your API key first">
                {t('The server only answers with a key. Paste it in step 1, or get a free one.')}
            </McpResult>
        );
    if (check === 'bad-key')
        return (
            <McpResult tone="error" icon={Alert02Icon} title="That isn’t a DevTools key">
                {t('Keys start with dtk_ and come from Settings → API keys.')}
            </McpResult>
        );
    if (check === 'refused')
        return (
            <McpResult tone="error" icon={Alert02Icon} title="The server doesn’t know this key">
                {t('It may be revoked or mistyped. Get a new one in Settings → API keys.')}
            </McpResult>
        );
    if (check === 'down')
        return (
            <McpResult tone="error" icon={Alert02Icon} title="The server didn’t answer">
                {t('Try again in a moment.')}
            </McpResult>
        );
    return (
        <McpResult tone="idle" icon={InformationCircleIcon} title="Not checked yet">
            {t('Paste the setup, restart your assistant, then test it here.')}
        </McpResult>
    );
}

export default function McpPage({ state, group: startGroup }: { state: string; group?: string }) {
    const navigate = useNavigate();
    const origin = useSiteOrigin();
    const catalogue = state === 'tools' || state === 'empty';
    const connected = state === 'connected';
    const [query, setQuery] = useState(state === 'empty' ? 'zzz' : '');
    const [selected, setSelected] = useState<string | null>(null);
    const [showApi, setShowApi] = useState(false);
    const [group, setGroup] = useState<string | null>(startGroup ?? null);
    const [sideQuery, setSideQuery] = useState('');
    const [apiKey, setApiKey] = useState(connected ? SAMPLE_KEY : '');
    const [clientId, setClientId] = useState('claude-desktop');
    const [copied, setCopied] = useState<string | null>(connected ? 'setup' : null);
    const [check, setCheck] = useState<McpCheck>(connected ? 'ok' : 'idle');
    useEffect(() => {
        if (check !== 'checking') return;
        let current = true;
        void checkServer(apiKey).then((found) => {
            if (current) setCheck(found);
        });
        return () => {
            current = false;
        };
    }, [check, apiKey]);
    const client = MCP_CLIENTS.find((one) => one.id === clientId) ?? MCP_CLIENTS[0];
    const snippet = client.snippet(apiKey.trim() || KEY_HINT, `${origin}/api/mcp`);
    const found = matchingGroups(catalogue ? query : sideQuery).filter(
        ([name]) => !catalogue || !group || name === group,
    );
    const status = STATUS[check];
    const seeAll = (name?: string) =>
        void navigate({
            to: '/mcp',
            search: name ? { view: 'tools', group: name } : { view: 'tools' },
        });
    const copyOnce = (id: string, text: string) => {
        copy(text);
        setCopied(id);
    };
    return (
        <AppShell toolName="MCP server" page="MCP">
            {(size) => {
                const phone = size === 'phone';
                const desktop = size === 'desktop';
                if (catalogue) {
                    const sections = found.map(([name, tools]) => {
                        const look = mcpLook(name);
                        return (
                            <McpGroupSection
                                key={name}
                                icon={look.icon}
                                hue={look.hue}
                                name={name}
                                count={tools.length}
                            >
                                {tools.map(([tool, detail, description, endpoint]) => {
                                    const expanded = selected === tool;
                                    const pageId = expanded ? toolIdFor(detail) : undefined;
                                    return (
                                        <McpToolRow
                                            key={tool}
                                            name={tool}
                                            detail={detail}
                                            expanded={expanded}
                                            onSelect={() => {
                                                setSelected(expanded ? null : tool);
                                                setShowApi(false);
                                            }}
                                        >
                                            <McpText tone="plain">{description}</McpText>
                                            {tool === 'design_contrast' ? (
                                                <McpHint>
                                                    {t(
                                                        'Try asking: “Check the contrast of #21804f on white”',
                                                    )}
                                                </McpHint>
                                            ) : null}
                                            <McpRow>
                                                <Button
                                                    size="sm"
                                                    onClick={() => copyOnce(tool, tool)}
                                                >
                                                    <HugeiconsIcon icon={Copy01Icon} />
                                                    {copied === tool ? t('Copied') : t('Copy name')}
                                                </Button>
                                                {pageId && (
                                                    <Button
                                                        size="sm"
                                                        onClick={() =>
                                                            void navigate({
                                                                to: '/tools/$toolId',
                                                                params: { toolId: pageId },
                                                            })
                                                        }
                                                    >
                                                        <HugeiconsIcon icon={LinkSquare02Icon} />
                                                        {t('Open the page')}
                                                    </Button>
                                                )}
                                                <Button
                                                    size="sm"
                                                    aria-expanded={showApi}
                                                    onClick={() => setShowApi(!showApi)}
                                                >
                                                    <HugeiconsIcon icon={SourceCodeIcon} />
                                                    {t('Its REST API')}
                                                </Button>
                                            </McpRow>
                                            {showApi ? (
                                                <McpEndpoint method="POST" path={endpoint} />
                                            ) : null}
                                        </McpToolRow>
                                    );
                                })}
                            </McpGroupSection>
                        );
                    });
                    return (
                        <LauncherBody>
                            <GroupHeader
                                glyph={
                                    <>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            aria-label={t('Back to MCP setup')}
                                            onClick={() => void navigate({ to: '/mcp' })}
                                        >
                                            <HugeiconsIcon icon={ArrowLeft02Icon} />
                                        </Button>
                                        <GroupGlyph icon={McpServerIcon} hue={HUE} size={36} />
                                    </>
                                }
                                title="MCP tools"
                                detail={
                                    phone
                                        ? t('{{a}} tools in {{b}} groups', {
                                              a: MCP_TOTAL,
                                              b: MCP_GROUP_COUNT,
                                          })
                                        : t(
                                              '{{a}} tools in {{b}} groups · each one is also a REST endpoint',
                                              { a: MCP_TOTAL, b: MCP_GROUP_COUNT },
                                          )
                                }
                            >
                                {phone ? null : (
                                    <FilterBox>
                                        <Input
                                            icon={Search01Icon}
                                            type="search"
                                            placeholder={t('Search {{a}} tools', { a: MCP_TOTAL })}
                                            aria-label={t('Search MCP tools')}
                                            value={query}
                                            onChange={(event) => {
                                                setGroup(null);
                                                setQuery(event.target.value);
                                            }}
                                        />
                                    </FilterBox>
                                )}
                                {phone ? null : (
                                    <Button onClick={downloadTools}>
                                        <HugeiconsIcon icon={Download04Icon} />
                                        {t('tools.json')}
                                    </Button>
                                )}
                            </GroupHeader>
                            {phone ? (
                                <KeepLayout kind="toolbar">
                                    <KeepField
                                        icon={Search01Icon}
                                        width="search"
                                        label="Search MCP tools"
                                        value={query}
                                        onValueChange={(value) => {
                                            setGroup(null);
                                            setQuery(value);
                                        }}
                                    >
                                        {t('Search {{a}} tools', { a: MCP_TOTAL })}
                                    </KeepField>
                                </KeepLayout>
                            ) : null}
                            {desktop ? null : (
                                <ChipBar>
                                    <FilterChip on={!group} onClick={() => setGroup(null)}>
                                        {`All · ${MCP_TOTAL}`}
                                    </FilterChip>
                                    {MCP_GROUPS.map(([name, tools]) => (
                                        <FilterChip
                                            key={name}
                                            on={group === name}
                                            onClick={() => {
                                                setGroup(name);
                                                setQuery('');
                                            }}
                                        >
                                            {`${name} · ${tools.length}`}
                                        </FilterChip>
                                    ))}
                                </ChipBar>
                            )}
                            <McpCatalog>
                                {desktop ? (
                                    <McpNav>
                                        <McpNavItem
                                            label="All groups"
                                            count={MCP_TOTAL}
                                            current={!group}
                                            onSelect={() => setGroup(null)}
                                        />
                                        {MCP_GROUPS.map(([name, tools]) => (
                                            <McpNavItem
                                                key={name}
                                                hue={mcpLook(name).hue}
                                                label={name}
                                                count={tools.length}
                                                current={group === name}
                                                onSelect={() => {
                                                    setGroup(group === name ? null : name);
                                                    setQuery('');
                                                }}
                                            />
                                        ))}
                                    </McpNav>
                                ) : null}
                                {found.length === 0 ? (
                                    <NoMatch
                                        icon={Search01Icon}
                                        title={t('No MCP tool matches “{{a}}”', {
                                            a: query.trim(),
                                        })}
                                        detail="Try a tool name or an action, such as JSON, format or checksum."
                                    >
                                        <Button onClick={() => setQuery('')}>
                                            {t('Clear the search')}
                                        </Button>
                                    </NoMatch>
                                ) : (
                                    <McpSections columns={phone ? 1 : 2}>{sections}</McpSections>
                                )}
                            </McpCatalog>
                        </LauncherBody>
                    );
                }
                const listed = sideQuery.trim() ? found : BIGGEST;
                return (
                    <LauncherBody>
                        <GroupHeader
                            glyph={<GroupGlyph icon={McpServerIcon} hue={HUE} size={36} />}
                            title="MCP server"
                            detail={
                                phone
                                    ? t('{{a}} tools for your assistant', { a: MCP_TOTAL })
                                    : t(
                                          'Let Claude, Cursor or VS Code call {{a}} DevTools tools with your API key',
                                          { a: MCP_TOTAL },
                                      )
                            }
                        >
                            <McpStatus tone={status.tone}>{t(status.label)}</McpStatus>
                            {phone ? null : (
                                <Button onClick={() => seeAll()}>
                                    <HugeiconsIcon icon={ListViewIcon} />
                                    {t('Browse the tools')}
                                </Button>
                            )}
                        </GroupHeader>
                        <McpScroll>
                            <McpColumn size={phone ? 'phone' : 'wide'}>
                                <McpSplit stack={!desktop}>
                                    <McpSteps>
                                        <McpStep
                                            number={1}
                                            title="Add your API key"
                                            detail="It fills in the setup below. It stays on this page and isn’t saved."
                                            done={checkKey(apiKey) === 'ok'}
                                        >
                                            <McpRow>
                                                <ConnField
                                                    icon={SquareLock02Icon}
                                                    grow
                                                    secret
                                                    input={{
                                                        value: apiKey,
                                                        onChange: (value) => {
                                                            setApiKey(value);
                                                            setCopied(null);
                                                            setCheck('idle');
                                                        },
                                                        placeholder: `${KEY_HINT} ${t('paste your key')}`,
                                                        label: 'Your API key',
                                                        type: 'password',
                                                    }}
                                                />
                                                <Button
                                                    onClick={() =>
                                                        void navigate({ to: '/settings/keys' })
                                                    }
                                                >
                                                    {t('Get a free key')}
                                                </Button>
                                            </McpRow>
                                        </McpStep>
                                        <McpStep
                                            number={2}
                                            title="Choose your assistant"
                                            detail="The setup below changes to match it."
                                            done
                                        >
                                            <McpClientGrid>
                                                {MCP_CLIENTS.map((one) => (
                                                    <McpClientTile
                                                        key={one.id}
                                                        icon={one.icon}
                                                        hue={one.hue}
                                                        name={one.name}
                                                        detail={one.kind}
                                                        selected={one.id === client.id}
                                                        onSelect={() => {
                                                            setClientId(one.id);
                                                            setCopied(null);
                                                        }}
                                                    />
                                                ))}
                                            </McpClientGrid>
                                        </McpStep>
                                        <McpStep
                                            number={3}
                                            title={t('Add DevTools to {{a}}', { a: client.name })}
                                            detail={client.where}
                                            done={copied === 'setup'}
                                        >
                                            <McpCodePanel
                                                icon={client.file ? File01Icon : CommandLineIcon}
                                                label={
                                                    client.file ??
                                                    (client.id === 'claude-code'
                                                        ? 'Terminal'
                                                        : 'Connection details')
                                                }
                                                lines={snippet}
                                                action={
                                                    <Button
                                                        variant="primary"
                                                        size="sm"
                                                        onClick={() =>
                                                            copyOnce('setup', snippet.join('\n'))
                                                        }
                                                    >
                                                        <HugeiconsIcon
                                                            icon={
                                                                copied === 'setup'
                                                                    ? CheckmarkCircle02Icon
                                                                    : Copy01Icon
                                                            }
                                                        />
                                                        {copied === 'setup'
                                                            ? t('Copied')
                                                            : t('Copy')}
                                                    </Button>
                                                }
                                            />
                                            {apiKey.trim() ? null : (
                                                <McpText>
                                                    {t('Without a key the setup shows')} {KEY_HINT}
                                                    {t('; replace it with yours after pasting.')}
                                                </McpText>
                                            )}
                                        </McpStep>
                                        <McpStep
                                            number={4}
                                            title="Check the connection"
                                            detail="Asks the server for its tools with your key."
                                            done={check === 'ok'}
                                        >
                                            <McpRow>
                                                <Button
                                                    disabled={check === 'checking'}
                                                    onClick={() => setCheck('checking')}
                                                >
                                                    <HugeiconsIcon icon={PlugSocketIcon} />
                                                    {check === 'ok'
                                                        ? t('Test again')
                                                        : t('Test the connection')}
                                                </Button>
                                            </McpRow>
                                            {checkResult(check)}
                                        </McpStep>
                                    </McpSteps>
                                    <McpCard
                                        title="Tools it exposes"
                                        detail={t('{{a}} in {{b}} groups', {
                                            a: MCP_TOTAL,
                                            b: MCP_GROUP_COUNT,
                                        })}
                                        action={
                                            <Button size="sm" onClick={() => seeAll()}>
                                                {t('See all')}
                                                <HugeiconsIcon icon={ArrowRight02Icon} />
                                            </Button>
                                        }
                                    >
                                        <ConnField
                                            icon={Search01Icon}
                                            wide
                                            input={{
                                                value: sideQuery,
                                                onChange: setSideQuery,
                                                placeholder: 'Search MCP tools',
                                                label: 'Search MCP tools',
                                                type: 'search',
                                            }}
                                        />
                                        {listed.length === 0 ? (
                                            <NoMatch
                                                icon={Search01Icon}
                                                title={t('No MCP tool matches “{{a}}”', {
                                                    a: sideQuery.trim(),
                                                })}
                                                detail="Try a tool name or an action, such as JSON or hash."
                                            >
                                                <Button onClick={() => setSideQuery('')}>
                                                    {t('Clear the search')}
                                                </Button>
                                            </NoMatch>
                                        ) : (
                                            <McpGroupList>
                                                {listed
                                                    .slice(0, phone ? 4 : desktop ? 8 : 6)
                                                    .map(([name, tools]) => {
                                                        const look = mcpLook(name);
                                                        return (
                                                            <McpGroupRow
                                                                key={name}
                                                                icon={look.icon}
                                                                hue={look.hue}
                                                                name={name}
                                                                count={tools.length}
                                                                detail={tools
                                                                    .slice(0, 3)
                                                                    .map(([tool]) => tool)
                                                                    .join(' · ')}
                                                                onSelect={() => seeAll(name)}
                                                            />
                                                        );
                                                    })}
                                            </McpGroupList>
                                        )}
                                    </McpCard>
                                </McpSplit>
                            </McpColumn>
                        </McpScroll>
                    </LauncherBody>
                );
            }}
        </AppShell>
    );
}
