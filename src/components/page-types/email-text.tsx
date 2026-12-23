import { MissingMark } from '@/components/ui/pages';
import type { EmailPart } from '@/lib/email-templates';

export function EmailText({ parts }: { parts: EmailPart[] }) {
    return parts.map((part, index) =>
        part.kind === 'missing' ? <MissingMark key={index}>{part.text}</MissingMark> : part.text,
    );
}
