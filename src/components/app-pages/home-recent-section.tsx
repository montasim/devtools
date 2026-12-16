import { ArrowRight01Icon, ArrowRight02Icon } from '@hugeicons/core-free-icons';

import { useNavigate } from '@tanstack/react-router';

import { GROUP_HUES, RECENT_TOOLS, STARTERS, artFor } from '@/components/app-pages/home-data';
import { Token } from '@/components/ui/code';
import {
    HomeSection,
    HomeSectionTitle,
    RecentCard,
    RecentCode,
    RecentInvoice,
    RecentPages,
    RecentPalette,
    RecentPhoto,
    RecentRow,
    StarterCard,
} from '@/components/ui/launcher';
import { ToolArt } from '@/components/ui/tool-art';
import { groupArt } from '@/lib/tool-art';

const JSON_LINES = [
    '{',
    <>
        {' '}
        <Token kind="string">"orders"</Token>: [
    </>,
    <>
        {'  { '}
        <Token kind="string">"id"</Token>: <Token kind="name">"A1"</Token>,
    </>,
    <>
        {'   '}
        <Token kind="string">"total"</Token>: <Token kind="keyword">120</Token> {'},'}
    </>,
];

const PALETTE = ['#1f3a5f', '#3e63dd', '#8fb8ff', '#f5b83d', '#f76b15'];

const hueOf = (toolId: string) => artFor(toolId)?.hue ?? GROUP_HUES.images;

export function HomeRecentSection({
    phone,
    large,
    first,
}: {
    phone: boolean;
    large: boolean;
    first: boolean;
}) {
    const navigate = useNavigate();
    const open = (toolId: string) => void navigate({ to: '/tools/$toolId', params: { toolId } });
    if (first) {
        return (
            <>
                <HomeSection
                    title={<HomeSectionTitle>Start with one of these</HomeSectionTitle>}
                    aside="Each opens the tool, ready for your file"
                />
                <RecentRow layout={phone ? 'two' : 'three'}>
                    {STARTERS.slice(0, phone ? 2 : 3).map((item) => (
                        <StarterCard
                            key={item.title}
                            art={
                                <ToolArt
                                    recipe={
                                        artFor(item.tool) ??
                                        groupArt(item.group, GROUP_HUES[item.group])
                                    }
                                />
                            }
                            title={item.title}
                            detail={item.detail}
                            action="Open"
                            icon={ArrowRight02Icon}
                            onClick={() => open(item.tool)}
                        />
                    ))}
                </RecentRow>
            </>
        );
    }
    return (
        <>
            <HomeSection
                title={<HomeSectionTitle>Pick up where you left off</HomeSectionTitle>}
                aside="Library"
                icon={ArrowRight01Icon}
                onAside={() => void navigate({ to: '/library', search: { view: 'recent' } })}
            />
            <RecentRow layout={phone ? 'scroll' : large ? 'five' : 'grid'}>
                <RecentCard
                    preview={<RecentPhoto />}
                    title="IMG_0160 · blurred and cropped"
                    detail="Photo editor · 2 h ago"
                    hue={hueOf(RECENT_TOOLS.photo)}
                    onClick={() => open(RECENT_TOOLS.photo)}
                />
                <RecentCard
                    preview={<RecentCode lines={JSON_LINES} />}
                    title="Checkout API response"
                    detail="JSON formatter · yesterday"
                    hue={hueOf(RECENT_TOOLS.json)}
                    onClick={() => open(RECENT_TOOLS.json)}
                />
                <RecentCard
                    preview={<RecentInvoice title="Invoice" total="USD 1,587.00" />}
                    title="INV-0042 · Acme Ltd"
                    detail="Invoice generator · draft"
                    hue={hueOf(RECENT_TOOLS.invoice)}
                    onClick={() => open(RECENT_TOOLS.invoice)}
                />
                <RecentCard
                    preview={<RecentPages />}
                    title="Contract, signed"
                    detail="PDF editor · Mon"
                    hue={hueOf(RECENT_TOOLS.pdf)}
                    onClick={() => open(RECENT_TOOLS.pdf)}
                />
                {large ? (
                    <RecentCard
                        preview={<RecentPalette colors={PALETTE} />}
                        title="Spring launch palette"
                        detail="Palette generator · last week"
                        hue={hueOf(RECENT_TOOLS.palette)}
                        onClick={() => open(RECENT_TOOLS.palette)}
                    />
                ) : null}
            </RecentRow>
        </>
    );
}
