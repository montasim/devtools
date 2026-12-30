import { expect, test } from '@playwright/test';

import { matchTools } from '../src/lib/catalog';
import imagesRequests from './requests/images.json' with { type: 'json' };
import pdfFilesRequests from './requests/pdf-files.json' with { type: 'json' };
import devARequests from './requests/dev-a.json' with { type: 'json' };
import devBRequests from './requests/dev-b.json' with { type: 'json' };
import utilitiesRequests from './requests/utilities.json' with { type: 'json' };
import dataSecurityAiRequests from './requests/data-security-ai.json' with { type: 'json' };
import designSocialBusinessRequests from './requests/design-social-business.json' with { type: 'json' };
import textRequests from './requests/text.json' with { type: 'json' };
import mediaRequests from './requests/media.json' with { type: 'json' };

const SLICES: Record<string, [string, string][]> = {
    images: imagesRequests as [string, string][],
    'pdf-files': pdfFilesRequests as [string, string][],
    'dev-a': devARequests as [string, string][],
    'dev-b': devBRequests as [string, string][],
    utilities: utilitiesRequests as [string, string][],
    'data-security-ai': dataSecurityAiRequests as [string, string][],
    'design-social-business': designSocialBusinessRequests as [string, string][],
    text: textRequests as [string, string][],
    media: mediaRequests as [string, string][],
};

for (const [slice, requests] of Object.entries(SLICES)) {
    test(`plain requests find their tool: ${slice}`, () => {
        const wrong = requests
            .map(([id, ask]) => [id, ask, matchTools(ask)[0]?.tool.id ?? 'nothing'])
            .filter(([id, , found]) => id !== found);
        expect(
            wrong,
            wrong.map(([id, ask, found]) => `${ask} → ${found}, not ${id}`).join('\n'),
        ).toEqual([]);
    });
}
