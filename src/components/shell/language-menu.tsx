import { TranslateIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { chooseLanguage, currentLanguage, t } from '@/lib/language';
import { LANGUAGES, type Language } from '@/lib/language-forms';

export function LanguageMenu({ rail }: { rail: boolean }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={t('Language')}>
                    <HugeiconsIcon icon={TranslateIcon} />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent fit side={rail ? 'right' : 'top'} align="end">
                <DropdownMenuRadioGroup
                    value={currentLanguage()}
                    onValueChange={(next) => chooseLanguage(next as Language)}
                >
                    {Object.entries(LANGUAGES).map(([id, name]) => (
                        <DropdownMenuRadioItem key={id} value={id}>
                            <>{name}</>
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
