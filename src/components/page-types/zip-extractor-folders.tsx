import { Folder01Icon, FolderOpenIcon } from '@hugeicons/core-free-icons';

import { FormPanel } from '@/components/ui/figures';
import { HistoryItem, HistoryList } from '@/components/ui/workspace';

const SHOWN = 300;

export function ZipExtractorFolders({
    name,
    folders,
    current,
    onPick,
}: {
    name: string;
    folders: string[];
    current: string;
    onPick: (folder: string) => void;
}) {
    return (
        <FormPanel pad="tree">
            <HistoryList label="Folders">
                <HistoryItem
                    icon={current ? Folder01Icon : FolderOpenIcon}
                    current={!current}
                    onSelect={() => onPick('')}
                >
                    {name}
                </HistoryItem>
                {folders.slice(0, SHOWN).map((folder) => (
                    <HistoryItem
                        key={folder}
                        icon={current === folder ? FolderOpenIcon : Folder01Icon}
                        current={current === folder}
                        nested
                        onSelect={() => onPick(folder)}
                    >
                        {folder}
                    </HistoryItem>
                ))}
            </HistoryList>
        </FormPanel>
    );
}
