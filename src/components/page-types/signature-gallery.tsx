import { StyleGrid } from '@/components/ui/code';
import { SignatureTile } from '@/components/ui/email-sheet';
import { buildSignature } from '@/lib/signature/build';
import {
    forThumbnail,
    TEMPLATE_IDS,
    TEMPLATES,
    type SignatureState,
    type TemplateId,
} from '@/lib/signature/config';

export function SignatureGallery({
    signature,
    onPick,
}: {
    signature: SignatureState;
    onPick: (template: TemplateId) => void;
}) {
    return (
        <StyleGrid>
            {TEMPLATE_IDS.map((template, order) => (
                <SignatureTile
                    key={template}
                    name={TEMPLATES[template].name}
                    detail={TEMPLATES[template].style}
                    html={buildSignature(forThumbnail(signature, template), '')}
                    order={order}
                    selected={template === signature.template}
                    onClick={() => onPick(template)}
                />
            ))}
        </StyleGrid>
    );
}
