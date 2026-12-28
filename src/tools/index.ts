import type { z } from 'zod';

import type { ToolDefinition } from '@/tools/define';
import { calcTools } from '@/tools/calc';
import { dataTools } from '@/tools/data/index';
import { designTools } from '@/tools/design/pictures';
import { devTools } from '@/tools/dev/index';
import { devNetTools } from '@/tools/dev-net/index';
import { devRefTools } from '@/tools/dev-ref/index';
import * as filesTools from '@/tools/files/index';
import { imageTools } from '@/tools/images/index';
import { personFinder } from '@/tools/images/person-finder';
import { diagramTools } from '@/tools/diagram/index';
import { mediaTools } from '@/tools/media/index';
import { pdfTools } from '@/tools/pdf/index';
import * as caseTools from '@/tools/text/case';
import { caseConverter } from '@/tools/text/case-converter';
import * as countTools from '@/tools/text/count';
import * as extractTools from '@/tools/text/extract';
import * as lineTools from '@/tools/text/lines';
import * as compareTools from '@/tools/text/compare';
import { decryptTextTool, encryptTextTool } from '@/tools/text/encrypt';
import { findAndReplaceTool } from '@/tools/text/find-replace';
import { loremIpsum } from '@/tools/text/lorem';
import { markdownToPdf, markdownToWord, textToPdf } from '@/tools/text/documents';
import { emojiBrowser } from '@/tools/text/emoji';
import { findSimilarLines, groupLinesByMeaning, keyPhraseExtractor } from '@/tools/text/meaning';
import { unicodeInspector } from '@/tools/text/unicode';
import * as markdownTools from '@/tools/text/markdown';
import * as styleTools from '@/tools/text/styles';
import { tokenCounter } from '@/tools/text/token-counter';
import { translator } from '@/tools/text/translate';
import { TEXT_INPUT_TOOLS } from '@/tools/text-inputs';
import { asn1Inspector, certificateDecoder, checksumTool } from '@/tools/security/decoders';
import * as generatorTools from '@/tools/security/generators';
import { keyPairGenerator, rsaKeyGenerator, sshKeyGenerator } from '@/tools/security/keys';
import { passwordHash } from '@/tools/security/password-hash';
import { totpGenerator } from '@/tools/security/totp';
import * as socialPostTools from '@/tools/social/post';

export type AnyTool = ToolDefinition<z.ZodObject, unknown, unknown>;

const DEFINED = [
    caseConverter,
    ...Object.values(caseTools),
    ...Object.values(lineTools),
    ...Object.values(extractTools),
    ...Object.values(countTools),
    ...Object.values(styleTools),
    ...Object.values(markdownTools),
    compareTools.textDiff,
    compareTools.jsonDiff,
    compareTools.markdownDiff,
    loremIpsum,
    findAndReplaceTool,
    encryptTextTool,
    decryptTextTool,
    unicodeInspector,
    emojiBrowser,
    textToPdf,
    markdownToPdf,
    markdownToWord,
    groupLinesByMeaning,
    findSimilarLines,
    keyPhraseExtractor,
    translator,
    tokenCounter,
    generatorTools.passwordGenerator,
    generatorTools.passphraseGenerator,
    generatorTools.randomStringGenerator,
    generatorTools.secretKeyGenerator,
    generatorTools.randomHexGenerator,
    generatorTools.randomBase64Generator,
    generatorTools.pinGenerator,
    generatorTools.uuidGenerator,
    totpGenerator,
    passwordHash,
    keyPairGenerator,
    sshKeyGenerator,
    rsaKeyGenerator,
    checksumTool,
    asn1Inspector,
    certificateDecoder,
    ...Object.values(filesTools),
    ...imageTools,
    personFinder,
    ...diagramTools,
    ...mediaTools,
    ...pdfTools,
    ...designTools,
    socialPostTools.socialCharacterCounter,
    socialPostTools.threadSplitter,
    socialPostTools.captionFormatter,
    socialPostTools.lineBreakFormatter,
    socialPostTools.hashtagFormatter,
    socialPostTools.shareText,
    ...devTools,
    ...dataTools,
    ...calcTools,
    ...devNetTools,
    ...devRefTools,
];

export const TOOLS: Record<string, AnyTool> = Object.fromEntries(
    DEFINED.map((tool) => [tool.id, tool as unknown as AnyTool]),
);

export const toolDefinition = (id: string | undefined): AnyTool | undefined =>
    id ? TOOLS[id] : undefined;

export const apiTool = (group: string, slug: string) =>
    Object.values(TOOLS).find((tool) => tool.api?.group === group && tool.api.slug === slug);

console.assert(Object.keys(TOOLS).length === DEFINED.length, 'every tool has its own id');
console.assert(
    DEFINED.filter((tool) => tool.input === 'text')
        .map((tool) => tool.id)
        .sort()
        .join() === [...TEXT_INPUT_TOOLS].sort().join(),
    'TEXT_INPUT_TOOLS lists every tool that takes text',
);
