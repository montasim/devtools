import { Image01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ChipRow } from '@/components/ui/design';
import { FormGroup, FormHeading } from '@/components/ui/form-fields';
import { SettingControl } from '@/components/ui/tool-settings';
import { FieldProblem } from '@/components/ui/valid-input';
import type { ResumeDraft } from '@/hooks/use-resume';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { RESUME_TOOL } from '@/lib/resume/model';
import { ownFields } from '@/lib/tool-settings';
import { t } from '@/lib/language';

const PLACING = ['showPhoto', 'zoom', 'x', 'y'];

export function ResumePhoto({ draft }: { draft: ResumeDraft }) {
    const [problem, setProblem] = useState('');
    const { photo, put } = draft;
    const choose = () =>
        pickFile(
            ([file]) => {
                if (!file) return;
                setProblem('');
                import('@/lib/resume/photo')
                    .then(({ keptPhoto }) => keptPhoto(file))
                    .then((kept) => put({ photo: kept, showPhoto: true, zoom: 100, x: 50, y: 30 }))
                    .catch((error: Error) => setProblem(error.message));
            },
            false,
            'image/*',
        );
    return (
        <FormGroup>
            <FormHeading title="Photo" detail="stays in this browser" />
            <ChipRow align="buttons">
                <Button variant="dashed" size="field" onClick={choose}>
                    <HugeiconsIcon icon={Image01Icon} />
                    {t(photo ? 'Change the photo' : 'Add a photo')}
                </Button>
                {photo ? (
                    <Button
                        variant="ghost"
                        size="field"
                        onClick={() => put({ photo: '', showPhoto: false })}
                    >
                        {t('Remove the photo')}
                    </Button>
                ) : null}
            </ChipRow>
            {problem ? <FieldProblem>{problem}</FieldProblem> : null}
            {photo
                ? ownFields(RESUME_TOOL)
                      .filter(({ key }) => PLACING.includes(key))
                      .map((field) => (
                          <SettingControl key={field.key} field={field} place="panel" />
                      ))
                : null}
        </FormGroup>
    );
}
