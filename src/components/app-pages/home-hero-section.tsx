import { useVoiceSupported } from '@/hooks/use-voice-input';
import { Button } from '@/components/ui/button';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    BracesIcon,
    Image01Icon,
    Invoice01Icon,
    MagicWand01Icon,
    Mic01Icon,
    Pdf01Icon,
    Search01Icon,
    Shield01Icon,
    Upload04Icon,
} from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';
import { useOpenSearch } from '@/hooks/use-open-search';
import { TOOL_TOTAL } from '@/lib/catalog';

import { GROUP_HUES } from '@/components/app-pages/home-data';
import {
    CommandBar,
    DropHint,
    HeroBadge,
    HeroTitle,
    HomeHero,
    SuggestionChip,
    HeroSuggestions,
} from '@/components/ui/launcher';

const SUGGESTIONS = [
    { icon: Image01Icon, label: 'Compress images', group: 'images', tool: 'image-compress' },
    { icon: BracesIcon, label: 'Format JSON', group: 'data', tool: 'format' },
    { icon: Pdf01Icon, label: 'Merge PDFs', group: 'pdf', tool: 'pdf-workflow-merge' },
    { icon: Invoice01Icon, label: 'Make an invoice', group: 'business', tool: 'business-invoice' },
    {
        icon: MagicWand01Icon,
        label: 'Remove a background',
        group: 'ai',
        tool: 'image-workflow-cutout',
    },
];

export function HomeHeroSection({ phone, first }: { phone: boolean; first: boolean }) {
    const supported = useVoiceSupported();
    const openSearch = useOpenSearch();
    const navigate = useNavigate();
    return (
        <HomeHero>
            <HeroBadge icon={Shield01Icon}>
                {TOOL_TOTAL} tools · everything runs on your device
            </HeroBadge>
            <HeroTitle size={phone ? 'compact' : 'default'}>
                {first ? 'Welcome. What are we making today?' : 'Good evening. What’s next?'}
            </HeroTitle>
            <CommandBar
                icon={Search01Icon}
                microphone={
                    supported && (
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Search by voice"
                            title="Search by voice"
                            onClick={() => openSearch(undefined, true)}
                        >
                            <HugeiconsIcon icon={Mic01Icon} />
                        </Button>
                    )
                }
                placeholder={`Search ${TOOL_TOTAL} tools, or describe what you need`}
                shortcut={phone ? undefined : '⌘K'}
                onClick={() => openSearch()}
                onAsk={phone ? undefined : () => void navigate({ to: '/ai' })}
            />
            <HeroSuggestions>
                {SUGGESTIONS.slice(0, phone ? 3 : 5).map((item) => (
                    <SuggestionChip
                        key={item.label}
                        icon={item.icon}
                        hue={GROUP_HUES[item.group]}
                        onClick={() =>
                            void navigate({ to: '/tools/$toolId', params: { toolId: item.tool } })
                        }
                    >
                        {item.label}
                    </SuggestionChip>
                ))}
            </HeroSuggestions>
            {phone ? null : (
                <DropHint icon={Upload04Icon}>
                    Drop a file anywhere on this page and we’ll suggest a tool
                </DropHint>
            )}
        </HomeHero>
    );
}
