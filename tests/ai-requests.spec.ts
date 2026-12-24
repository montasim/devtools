import { expect, test } from '@playwright/test';

import { z } from 'zod';

import { matchTools } from '../src/lib/catalog';
import { splitRequest } from '../src/lib/chat-request';
import { requestValues } from '../src/lib/settings-from-words';

const REQUESTS: [string, string][] = [
    ['text-cleaner', 'Clean up this text'],
    ['text-analyzer', 'Analyze this text'],
    ['group-lines-by-meaning', 'Group these lines by topic'],
    ['find-similar-lines', 'Find lines that mean the same thing'],
    ['key-phrase-extractor', 'What are the key phrases in this?'],
    ['translator', 'Translate this to Spanish'],
    ['word-counter', 'How many words is this?'],
    ['character-counter', 'Count the characters'],
    ['reading-time', 'How long does this take to read?'],
    ['remove-duplicate-lines', 'Remove duplicate lines'],
    ['sort-lines', 'Sort these lines alphabetically'],
    ['reverse-lines', 'Reverse the order of these lines'],
    ['remove-empty-lines', 'Delete the blank lines'],
    ['extract-urls', 'Pull out all the links'],
    ['extract-emails', 'Get the email addresses from this'],
    ['extract-hashtags', 'List the hashtags'],
    ['extract-mentions', 'Find the @mentions'],
    ['case-converter', 'Change the case of this text'],
    ['camel-case', 'Convert to camelCase'],
    ['pascal-case', 'Make this PascalCase'],
    ['snake-case', 'convert to snake case'],
    ['kebab-case', 'turn this into kebab case'],
    ['slug-generator', 'Make a URL slug from this title'],
    ['line-numbers', 'Add line numbers'],
    ['whitespace-visualizer', 'Show me the hidden spaces and tabs'],
    ['markdown-link-extractor', 'Extract the links from this markdown'],
    ['duplicate-word-finder', 'Find repeated words'],
    ['repeated-phrase-finder', 'Which phrases are repeated?'],
    ['shuffle-lines', 'Shuffle these lines randomly'],
    ['trim-whitespace', 'Trim the spaces at the start and end of each line'],
    ['remove-extra-spaces', 'Remove double spaces'],
    ['strip-html-tags', 'Remove the HTML tags'],
    ['smart-quotes-to-straight', 'Replace curly quotes with straight quotes'],
    ['extract-numbers', 'Get all the numbers'],
    ['extract-phone-numbers', 'Find phone numbers in this'],
    ['constant-case', 'Convert to CONSTANT_CASE'],
    ['dot-case', 'convert to dot case'],
    ['path-case', 'convert to path case'],
    ['lowercase', 'make this lowercase'],
    ['uppercase', 'Make this all caps'],
    ['title-case', 'Capitalize this like a title'],
    ['sentence-case', 'Convert to sentence case'],
    ['sentence-counter', 'How many sentences are there?'],
    ['paragraph-counter', 'Count the paragraphs'],
    ['line-counter', 'How many lines?'],
    ['fancy-text-generator', 'Make this fancy text for Instagram'],
    ['fancy-text-to-plain-text', 'Convert this fancy font back to normal text'],
    ['text-redactor', 'Hide the emails and phone numbers in this'],
    ['leet-text', 'Write this in leetspeak'],
    ['text-art', 'Make big ASCII letters from this word'],
    ['token-counter', 'How many tokens is this for ChatGPT?'],
    ['markdown-editor', 'Edit this markdown'],
    ['latex-editor', 'Compile this LaTeX'],
    ['markdown-to-html', 'Convert this markdown to HTML'],
    ['html-to-markdown', 'Convert this HTML to markdown'],
    ['markdown-toc-generator', 'Make a table of contents for this markdown'],
    ['markdown-formatter', 'Format this markdown'],
    ['text-to-pdf', 'Save this text as a PDF'],
    ['markdown-to-pdf', 'Convert markdown to PDF'],
    ['markdown-to-word', 'Turn this markdown into a Word document'],
    ['image-to-ascii-art', 'Turn my image into ASCII art'],
    ['unicode-inspector', 'What unicode characters are in this?'],
    ['encrypt-text', 'Encrypt this message with a password'],
    ['decrypt-text', 'Decrypt this'],
    ['text-diff', 'Compare these two texts'],
    ['markdown-diff', 'Diff these two markdown files'],
    ['lorem-ipsum', 'Give me some placeholder text'],
    ['find-and-replace', "Replace 'world' with 'there'"],
    ['pdf-to-text', 'Get the text out of my PDF'],
    ['emoji', 'Find a thumbs up emoji'],
    ['uppercase', 'make this text to uppercase'],
    ['translator', 'Translate this into French please'],
    ['extract-urls', 'Get the URLs'],
    ['image-resizer', 'resize my image'],
    ['image-compressor', 'compress this photo'],
    ['qr-code-generator', 'make a QR code'],
    ['image-rotator', 'rotate this picture'],
];

test('plain requests in the AI workspace pick the right tool first', () => {
    const missed = REQUESTS.filter(([id, ask]) => matchTools(ask)[0]?.tool.id !== id).map(
        ([id, ask]) => `${ask} => ${matchTools(ask)[0]?.tool.id ?? 'nothing'} (wanted ${id})`,
    );
    expect(missed).toEqual([]);
});

test('the AI workspace reads the text and the languages from a request', () => {
    expect(splitRequest('make this text to uppercase "hello there"')).toEqual({
        ask: 'make this text to uppercase',
        text: 'hello there',
    });
    expect(
        requestValues(
            {
                id: 'translator',
                options: z.object({
                    from: z.enum(['French', 'German']).default('German'),
                    to: z.enum(['French', 'German']).default('French'),
                }),
            },
            'Translate this from German into French',
        ),
    ).toEqual({ from: 'German', to: 'French' });
});
