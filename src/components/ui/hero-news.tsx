import { ArrowDown01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ArrowRight01Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';

type News = { title: string; detail: string; onOpen: () => void };

function HeroNews({ title, news, onSeen }: { title: string; news: News[]; onSeen: () => void }) {
    return (
        <span className="inline-flex h-7 max-w-full items-center rounded-full border border-[color:color-mix(in_oklab,var(--primary)_30%,transparent)] bg-[color:color-mix(in_oklab,var(--primary-soft)_85%,transparent)] text-xs font-medium text-primary-text backdrop-blur-[6px] phone:h-10">
            <DropdownMenu>
                <DropdownMenuTrigger className="group/news flex h-full min-w-0 cursor-pointer items-center gap-2 rounded-s-full ps-1 pe-1.5 outline-none focus-visible:outline-2 focus-visible:outline-primary phone:ps-2">
                    <span className="flex h-5 flex-none items-center rounded-full bg-primary px-2 font-semibold text-primary-foreground">
                        {t('What’s new')}
                    </span>
                    <span className="truncate">{t(news[0].title)}</span>
                    <HugeiconsIcon
                        icon={ArrowDown01Icon}
                        className="size-[15px] flex-none transition-transform group-data-[state=open]/news:rotate-180"
                    />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="center"
                    sideOffset={8}
                    className="w-[360px]"
                    onCloseAutoFocus={onSeen}
                >
                    <DropdownMenuLabel>{title}</DropdownMenuLabel>
                    {news.map((item) => (
                        <DropdownMenuItem
                            key={item.title}
                            onSelect={() => {
                                onSeen();
                                item.onOpen();
                            }}
                        >
                            <span className="grid min-w-0 flex-1 gap-0.5">
                                <b className="font-medium">{t(item.title)}</b>
                                <span className="text-xs text-muted-foreground">
                                    {t(item.detail)}
                                </span>
                            </span>
                            <HugeiconsIcon icon={ArrowRight01Icon} />
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            <Button
                variant="ghost"
                size="bare"
                aria-label={t('Dismiss')}
                onClick={onSeen}
                className="h-full w-7 rounded-s-none rounded-e-full border-s border-[color:color-mix(in_oklab,var(--primary)_30%,transparent)] text-primary-text phone:w-10"
            >
                <HugeiconsIcon icon={Cancel01Icon} className="size-[14px]" />
            </Button>
        </span>
    );
}

export { HeroNews };
