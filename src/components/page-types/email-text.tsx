import { EmailFilled } from '@/components/ui/email-sheet';
import { MissingMark } from '@/components/ui/pages';
import type { EmailPart } from '@/lib/email-templates';

export function EmailText({ parts }: { parts: EmailPart[] }) {
    return parts.map((part, index) =>
        part.kind === 'missing' ? (
            <MissingMark key={`${index}-missing`}>{part.text}</MissingMark>
        ) : part.kind === 'filled' ? (
            <EmailFilled key={`${index}-filled`}>{part.text}</EmailFilled>
        ) : (
            part.text
        ),
    );
}
