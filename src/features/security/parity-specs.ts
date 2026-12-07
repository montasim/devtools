export const PRIVACY_TASKS = {
    'random-string': {
        tool: 'random-values',
        slug: 'string',
        label: 'Random string generator',
        description: 'Generate random strings from a custom character set',
    },
    'random-hex': {
        tool: 'random-values',
        slug: 'hex',
        label: 'Random hex generator',
        description: 'Generate cryptographically random bytes as hexadecimal',
    },
    'random-key': {
        tool: 'random-values',
        slug: 'key',
        label: 'Secret key generator',
        description: 'Generate random keys as hex, Base64 or Base64URL',
    },
    'random-pin': {
        tool: 'random-values',
        slug: 'pin',
        label: 'PIN generator',
        description: 'Generate numeric PINs with leading zeroes preserved',
    },
    'hash-file': {
        tool: 'hash',
        slug: 'file',
        label: 'File hash / checksum',
        description: 'Calculate and verify SHA digests for a local file',
    },
    'aes-file-encrypt': {
        tool: 'encrypt',
        slug: 'encrypt-file',
        label: 'Encrypt file',
        description: 'Encrypt a local file with a password and AES-256-GCM',
    },
    'aes-file-decrypt': {
        tool: 'encrypt',
        slug: 'decrypt-file',
        label: 'Decrypt file',
        description: 'Open a file encrypted by this tool with the original password',
    },
    'keys-generate': {
        tool: 'rsa-key',
        slug: 'key-pair',
        label: 'Key pair generator',
        description: 'Generate Ed25519, RSA and ECDSA keys as PEM, JWK and OpenSSH',
    },
    'inspect-file': {
        tool: 'file-inspector',
        slug: 'inspect',
        label: 'File inspector',
        description: 'Inspect the type, signature, size and opening bytes of a local file',
    },
    'image-redact': {
        tool: 'image',
        slug: 'redact',
        label: 'Image blur & redact',
        description: 'Blur or cover selected areas of an image and export a flattened copy',
    },
    'pdf-metadata': {
        tool: 'pdf',
        slug: 'remove-metadata',
        label: 'Remove PDF metadata',
        description: 'Remove document information and embedded XMP metadata',
    },
    'pdf-redact': {
        tool: 'pdf',
        slug: 'redact',
        label: 'Redact PDF',
        description:
            'Find words or draw regions and export flattened PDF pages with the marked content removed',
    },
    'pdf-unlock': {
        tool: 'pdf',
        slug: 'unlock',
        label: 'Unlock PDF',
        description: 'Remove encryption and permissions from a PDF you can open',
    },
    'pdf-protect': {
        tool: 'pdf',
        slug: 'protect',
        label: 'Protect PDF',
        description: 'Encrypt a PDF with an open password',
    },
    'pdf-change-password': {
        tool: 'pdf',
        slug: 'change-password',
        label: 'Change PDF password',
        description: 'Replace the password and permissions of a PDF',
    },
    'pdf-restrict': {
        tool: 'pdf',
        slug: 'restrict',
        label: 'Restrict PDF permissions',
        description: 'Set copying, editing and printing permissions with an owner password',
    },
} as const;
export type PrivacyTask = keyof typeof PRIVACY_TASKS;
export const PRIVACY_TASK_IDS = Object.keys(PRIVACY_TASKS) as PrivacyTask[];
export const isPrivacyTask = (task: string): task is PrivacyTask =>
    Object.hasOwn(PRIVACY_TASKS, task);
export const RANDOM_TASKS = ['random-string', 'random-hex', 'random-key', 'random-pin'] as const;
export type RandomTask = (typeof RANDOM_TASKS)[number];
export const isRandomTask = (task: PrivacyTask): task is RandomTask =>
    (RANDOM_TASKS as readonly string[]).includes(task);
export const isFileTask = (task: PrivacyTask) => !isRandomTask(task) && task !== 'keys-generate';
