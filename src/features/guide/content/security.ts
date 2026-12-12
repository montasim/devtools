import type { TaskId, ToolId } from '@/features/json/tasks/registry';

import type { Guide } from '../guides';

export const tools: Partial<Record<ToolId, Guide>> = {
    redactor: {
        intro: 'Mask common credentials and email addresses in logs, JSON and text.',
        steps: [
            {
                title: 'Paste text',
                body: 'Paste sensitive material into Original text. Matching values are replaced with [REDACTED] as you type.',
            },
            {
                title: 'Choose how values are masked',
                target: 'redaction-options',
                body: 'Pick Mask for a generic replacement or Placeholders to assign consistent labels. Enable Phone and card numbers only when you need those patterns.',
            },
            {
                title: 'Review the result',
                body: 'Check Redacted text for credentials or personal data the patterns may have missed.',
            },
            {
                title: 'Copy, download or save',
                body: 'Copy and Download use the redacted output. Save and Share in the task bar keep that same output.',
            },
        ],
        settings: [
            {
                name: 'Mask style',
                about: 'Mask replaces each match with [REDACTED]. Placeholders number distinct values so repeated values get the same label.',
            },
            {
                name: 'Phone and card numbers',
                about: 'Also match common North American phone formats and numbers that pass a card checksum.',
            },
            {
                name: 'Names to mask',
                about: 'Enter names separated by commas. Whole names match regardless of capitalization.',
            },
            {
                name: 'Restore placeholders',
                about: 'Paste a reply containing the exact labels. Restored text and original values stay in this page’s memory.',
            },
        ],
        tips: [
            'The browser tool processes the original text locally. Patterns include common private keys, bearer tokens, API keys, passwords and email addresses.',
            'No sensitive values detected means no pattern matched. Review the original before sharing it.',
        ],
    },
    password: {
        intro: 'Make strong passwords, check how strong one is, hash and verify it, and look up the most common ones.',
        steps: [
            {
                title: 'Generate',
                body: 'A new value appears as soon as the page opens and whenever you change a setting. Pick Password, Passphrase or PIN above it, set the options on the right, and press New for another. Copy copies it; the strength meter shows its estimated bits.',
            },
            {
                title: 'Strength checker',
                body: 'Type a password in the bar. The verdict, a five-step meter, its length, unique characters, estimated entropy and nine checks update as you type.',
            },
            {
                title: 'Hash',
                body: 'Enter a password, pick bcrypt or one of the Argon2 types and its cost, then press Hash password. The result is an encoded hash you can store.',
            },
            {
                title: 'Verify',
                body: 'Enter the password and paste its encoded bcrypt or Argon2 hash; the detected algorithm shows under it. Press Verify password to see Match or No match.',
            },
            {
                title: 'Common passwords and the API',
                body: 'Common passwords lists 100,000 of the most used passwords by rank, to search, filter and export. API does all of this from your own code: generate, strength, leaked, hash, verify and common passwords.',
            },
        ],
        settings: [
            {
                name: 'Password · Passphrase · PIN (Generate)',
                about: 'Password makes random characters, Passphrase joins random words, PIN makes 4 to 12 digits.',
            },
            {
                name: 'Length (Generate)',
                about: 'Characters per password, 4 to 128 (16 to start).',
            },
            {
                name: 'Uppercase · Lowercase · Numbers · Symbols (Generate)',
                about: 'The kinds of characters used. Tick at least one.',
            },
            {
                name: 'Avoid look-alikes (Generate)',
                about: 'Leaves out characters that are easy to confuse: I, l, 1, O, 0 and o.',
            },
            {
                name: 'Words · Separator · Include a number (Generate, Memorable words)',
                about: '3 to 12 words, joined by a hyphen, dot, underscore or space; Include a number adds one digit to one of the words.',
            },
            {
                name: 'Algorithm (Hash)',
                about: 'bcrypt, or Argon2id (recommended for passwords), Argon2i or Argon2d.',
            },
            {
                name: 'Cost factor (Hash, bcrypt)',
                about: '4 to 12, 10 to start. Each step doubles the work, for you and for an attacker.',
            },
            {
                name: 'Iterations · Memory (KiB) (Hash, Argon2)',
                about: 'Passes over memory, 1 to 100 (3 to start), and memory used, 1,024 to 262,144 KiB (65,536 to start).',
            },
            {
                name: 'Length (Common passwords)',
                about: 'Only passwords of 5 characters or fewer, 6 to 8, or 9 or more. Each choice shows how many match.',
            },
            {
                name: 'Export as (Common passwords)',
                about: 'Text or JSON for the download, with every match: password, category, length and (in JSON) rank.',
            },
        ],
        tips: [
            'Generating, checking, hashing and verifying all happen in your browser. Save and Share from the strength checker keep the report only, never the password. The generators have no Save or Share: generated values are never saved, shared or added to Recent. This session keeps the last 5 in memory until you close the tab.',
            'bcrypt only uses the first 72 bytes, so longer passwords are refused: choose Argon2 for those.',
        ],
    },
    passphrase: {
        intro: 'Make passphrases from random words, and browse the word list they come from.',
        steps: [
            {
                title: 'Generate',
                body: 'A passphrase appears as soon as the page opens and whenever you change a setting, with its strength and entropy in bits. Press New for another; This session keeps the last 5 until you close the tab.',
            },
            {
                title: 'Adjust them',
                body: 'In Options, set how many words, the separator between them, the letter case and whether to add a number.',
            },
            {
                title: 'Word list',
                body: 'Search the words passphrases are picked from, filter by length or first letter, and click a word to copy it. Statistics shows how the list is made up.',
            },
        ],
        settings: [
            { name: 'Words (Generate)', about: 'Words per passphrase, 3 to 12 (4 to start).' },
            {
                name: 'Separator (Generate)',
                about: 'What goes between the words: Hyphen, Dot, Underscore or Space.',
            },
            {
                name: 'Case (Generate)',
                about: 'lowercase, UPPERCASE or Capitalize (each word starts with a capital).',
            },
            {
                name: 'Include a number (Generate)',
                about: 'Adds one random digit to the end of one random word.',
            },
            {
                name: 'Length (Word list)',
                about: 'Only words of a length group, from Short (1–3 letters) to Maximum (13+).',
            },
            { name: 'Starts with (Word list)', about: 'Only words starting with that letter.' },
            {
                name: 'Export as (Word list)',
                about: 'Text or JSON for the download of every matching word.',
            },
        ],
        tips: [
            'Words are picked in your browser with a secure random source; more words add more strength than a number does.',
            'Your settings are remembered on this device. Generated passphrases are not added to Recent.',
        ],
    },
    hash: {
        intro: 'Work out the MD5, SHA-1, SHA-256, SHA-384 and SHA-512 digests of a message, or keyed HMAC digests.',
        steps: [
            {
                title: 'Enter the message',
                body: 'Type or paste it on the left, or use Import or drop to open a UTF-8 text file up to 5 MB. Text files can have any extension.',
            },
            {
                title: 'Add a key for HMAC',
                body: 'On HMAC, also enter the secret key above the message. Both are needed before anything is worked out.',
            },
            {
                title: 'Read the digests',
                body: 'Generate shows MD5, SHA-1, SHA-256, SHA-384 and SHA-512. HMAC shows SHA-1, SHA-256, SHA-384 and SHA-512 with a key. The digests update as you type.',
            },
        ],
        settings: [],
        tips: [
            'MD5 and SHA-1 are fine for checksums but not for security; use SHA-256 or SHA-512.',
            'Do not use these to store passwords: use Password › Hash (bcrypt or Argon2) instead.',
            'The HMAC secret key is never part of the result, so it is not saved or shared.',
        ],
    },
    'rsa-key': {
        intro: 'Make a new RSA key pair, in your browser, as PEM or Base64 DER.',
        steps: [
            {
                title: 'Pick size and format',
                body: 'Choose the key size and the format in the bar.',
            },
            {
                title: 'Generate',
                body: 'Press Generate key pair. Larger keys take a few seconds; the bar then shows the size and how long it took.',
            },
            {
                title: 'Take the keys',
                body: 'The public key (SPKI) and the private key (PKCS#8) sit side by side, each with Copy and Download, and the public key’s SHA-256 fingerprint below. New key pair makes another; Clear removes them.',
            },
        ],
        settings: [
            {
                name: 'Key size',
                about: '2048-bit (standard), 3072-bit or 4096-bit. Bigger is stronger but slower to make and use.',
            },
            {
                name: 'Format',
                about: 'PEM (text with BEGIN and END lines) or DER (Base64). Switching it converts the keys you already have.',
            },
        ],
        tips: [
            'Keys are made in your browser and never uploaded.',
            'Save, Share and Recent only ever hold the public key. Download the private key and keep it to yourself.',
        ],
    },
    jwt: {
        intro: 'Read a JSON Web Token, check its signature, or sign a new one. Everything runs in your browser.',
        steps: [
            {
                title: 'Paste the token',
                body: 'Decode: paste the token on the left (a leading “Bearer ” is fine). Its three parts are coloured: header, payload, signature. The header, payload and times show on the right as you type.',
            },
            {
                title: 'Check the signature',
                body: 'Enter the secret (HS256/384/512) or the public key (a PEM, a JWK or a JWKS) in the field in the bar above both panes, next to Decode and Sign. The badge turns Verified or Not verified.',
            },
            {
                title: 'Sign a token',
                body: 'Sign: enter a JSON payload to reveal the signing settings. Pick the algorithm and enter the Secret or Private key above the editor. The signed token updates automatically.',
            },
        ],
        settings: [
            {
                name: 'Secret / Public key',
                about: 'HS* tokens need the shared secret; RS*, PS* and ES* need the public key: BEGIN PUBLIC KEY PEM, a JWK, or a JWKS (picked by the token’s kid).',
            },
            {
                name: 'Algorithm',
                about: 'Sign, beside Payload: HS256/384/512 (secret), RS256/384/512 and PS256/384/512 (RSA key), ES256/384/512 (EC key).',
            },
            {
                name: 'Expires',
                about: 'Never, 15 min, 1 hour, 1 day or 7 days: adds iat (now) and exp to the token when it is signed, over any in the payload. Your payload text is left as it is.',
            },
            {
                name: 'Extra header',
                about: 'Optional header fields as JSON, like { "kid": "key-1" }; alg and typ are set for you.',
            },
            {
                name: 'Private key',
                about: 'A PKCS#8 PEM (BEGIN PRIVATE KEY) or a private JWK. Convert older BEGIN RSA PRIVATE KEY files first.',
            },
        ],
        tips: [
            'Anyone with a token can read its payload: never put secrets in it.',
            'Save, Share and Email keep the token and what it says, never the secret or key.',
            'Tokens with alg “none” are flagged: they are never valid.',
        ],
    },
    encrypt: {
        intro: 'Encrypt text with a password (or a raw AES key) and read it back. Everything runs in your browser; nothing is sent anywhere.',
        steps: [
            {
                title: 'Write the text',
                body: 'Write or paste the text in Encrypt, then fill in the Password or Key field above the editor. The encrypted result updates automatically.',
            },
            {
                title: 'Pick the cipher',
                body: 'Below the text, Cipher picks how it is encrypted. Keep AES-GCM unless the text must be read by something else: OpenSSL writes what the openssl command line reads.',
            },
            {
                title: 'Read it back',
                body: 'Paste the encrypted text in Decrypt. The result tells you whether to fill in the Password or Key field. Use the same password or key used for encryption.',
            },
        ],
        settings: [
            {
                name: 'Password',
                about: 'Made into a 256-bit key with PBKDF2-SHA256 at 600,000 iterations and a random salt, so guessing it is slow.',
            },
            {
                name: 'Key',
                about: 'With Use set to Key: a raw AES key of 16, 24 or 32 bytes (AES-128, -192, -256), as 32, 48 or 64 hex characters or the same in base64.',
            },
            {
                name: 'Cipher',
                about: 'AES-GCM (recommended) also notices any change to the text. AES-CBC and AES-CTR don’t, so a changed text can come back wrong without an error. OpenSSL (AES-256-CBC) matches openssl enc -aes-256-cbc -pbkdf2 -a, password only.',
            },
            {
                name: 'Use',
                about: 'Password or Key (hex or base64). OpenSSL format always uses a password.',
            },
        ],
        tips: [
            'Each run gives different text, even for the same input: a new random salt and IV every time. All of them decrypt.',
            'OpenSSL format decrypts on the command line: openssl enc -d -aes-256-cbc -pbkdf2 -a -in encrypted.txt',
            'A wrong password says “Wrong password or damaged text”: GCM can’t tell which of the two.',
            'Save, Share and Email keep only the encrypted text, never the password or key. Decrypted text is never saved or shared.',
        ],
    },
    totp: {
        intro: 'The codes an authenticator app shows (TOTP, RFC 6238), and new 2FA secrets with their QR code.',
        steps: [
            {
                title: 'Paste the secret',
                body: 'Code: paste the base32 secret from a 2FA setup. The current code shows with a countdown, and the codes before and after.',
            },
            {
                title: 'Match the settings',
                body: 'Most services use 6 digits every 30 seconds with SHA-1. Change them only if the setup says so.',
            },
            {
                title: 'Make a new secret',
                body: 'Setup: type the issuer and account, then scan the QR code with an authenticator app. New secret makes another.',
            },
        ],
        settings: [
            {
                name: 'Secret',
                about: 'Base32 letters (A–Z, 2–7); spaces and dashes are ignored. At least 16 letters.',
            },
            { name: 'Digits', about: '6 or 8 digits per code.' },
            { name: 'Every', about: 'How long each code lasts: 30 or 60 seconds.' },
            {
                name: 'Algorithm',
                about: 'The HMAC hash: SHA-1 (what almost every app uses), SHA-256 or SHA-512.',
            },
            {
                name: 'Issuer and Account',
                about: 'Setup: the names an authenticator app shows for the code.',
            },
        ],
        tips: [
            'Nothing here is saved: a saved secret would be a working second factor. Setup saves only the issuer, account and settings.',
            'Codes depend on your clock: if they are rejected, check your device’s time.',
        ],
    },
    'cert-decoder': {
        intro: 'Read what is inside a PEM SSL/TLS certificate: who it is for, who issued it, when it expires, fingerprints and extensions.',
        steps: [
            {
                title: 'Add the certificate',
                body: 'Paste it on the left, from -----BEGIN CERTIFICATE----- to -----END CERTIFICATE-----, drop a file or use Import (.pem, .crt, .cer or .txt).',
            },
            {
                title: 'Read the report',
                body: 'It decodes as soon as the whole certificate is there. The header shows Valid, Expired or Not yet valid.',
            },
            {
                title: 'Look through the groups',
                body: 'Identity (subject and issuer), Details (validity, version, serial, signature and public key), Fingerprints (SHA-256 and SHA-1) and every extension with its OID.',
            },
        ],
        settings: [],
        tips: [
            'Only PEM text is read. Convert a binary DER file to PEM first.',
            'A certificate is public, so it is safe to paste. Never paste the private key that goes with it.',
        ],
    },
    ids: {
        intro: 'Generate UUIDs, ULIDs and Nano IDs, and check whether an ID you were given is valid.',
        steps: [
            {
                title: 'Pick the kind',
                body: 'UUID, ULID or Nano ID, from the tool navigation. A new batch appears straight away.',
            },
            {
                title: 'Set it up',
                body: 'Pick the UUID version, or the Nano ID length and alphabet, and how many to make. Press Generate for a fresh batch.',
            },
            {
                title: 'Read the times',
                body: 'ULIDs and UUID v7s carry the moment they were made; it shows next to each one.',
            },
            {
                title: 'Check an ID',
                body: 'Paste one into the Check box in the bar. A UUID shows its version, a ULID its time, a Nano ID whether it fits the current length and alphabet.',
            },
        ],
        settings: [
            {
                name: 'Version (UUID)',
                about: 'v4 is random; v7 starts with the time, so IDs sort by when they were made; v1 is time plus a node value.',
            },
            {
                name: 'Length (Nano ID)',
                about: '8, 10, 16, 21 (standard), 32 or 48 characters.',
            },
            {
                name: 'Alphabet (Nano ID)',
                about: 'Alphanumeric (default), Lowercase + Digits, Uppercase + Digits, Numbers Only, No Look-alikes or Hexadecimal.',
            },
            { name: 'How many', about: '1, 5, 10, 25 or 50 at a time.' },
        ],
        tips: [
            'Use v7 or a ULID for database keys you want in creation order.',
            'Shorter Nano IDs and smaller alphabets make clashes more likely.',
            'Your settings are remembered on this device.',
        ],
    },
    'qr-code': {
        intro: 'Make a QR code for a link, text, Wi-Fi network, contact, email or SMS and download it as PNG or SVG.',
        steps: [
            {
                title: 'Enter the content',
                body: 'Choose a content type and fill in its fields. Link or text also accepts prepared payloads such as tel:+44… or a vCard.',
            },
            {
                title: 'Adjust the look',
                body: 'After entering content, use the settings above the preview to adjust Error correction, PNG size, Margin, and the Code and Background colours. The preview updates as you go.',
            },
            {
                title: 'Download',
                body: 'Copy the encoded content or choose PNG or SVG in the QR code header.',
            },
        ],
        settings: [
            { name: 'Content type', about: 'Choose Link or text, Wi-Fi, Contact, Email, or SMS.' },
            {
                name: 'Network name (SSID) / Security / Network password / Hidden network',
                about: 'Enter the Wi-Fi connection details. Open networks use no password.',
            },
            { name: 'Name / Phone / Email', about: 'Add a named contact as a vCard.' },
            {
                name: 'Recipient / Subject / Message',
                about: 'Prepare an email. For SMS, fill in Phone and optionally Message.',
            },
            {
                name: 'Error correction',
                about: 'How much of the code can be damaged and still scan: Low 7%, Medium 15%, Quartile 25%, High 30%. Higher makes a denser code.',
            },
            {
                name: 'PNG size',
                about: 'Width of the PNG download, 64 to 2,048 px. The SVG scales to any size.',
            },
            { name: 'Margin', about: 'The quiet border around the code, 0 to 10 modules.' },
            {
                name: 'Code · Background',
                about: 'The two colours. Keep strong contrast, dark on light, so scanners can read it.',
            },
        ],
        tips: [
            'If the content is too long for one code, shorten it or lower the error correction.',
            'Test the code with a phone before you print it.',
            'Plain text and styling settings are remembered on this device. The Wi-Fi form does not save its password. Anyone who scans a downloaded Wi-Fi code can read the connection details.',
        ],
    },
    'temp-email': {
        intro: 'Find out whether email addresses or domains belong to a disposable (temporary) email provider.',
        steps: [
            {
                title: 'Paste addresses or domains',
                body: 'One per line on the left (commas, semicolons and spaces also separate them), or drop a .txt or .csv file.',
            },
            {
                title: 'Read the results',
                body: 'Each entry is sorted into Disposable, Real inbox or Not an address, with a count and a bar for each group. A single entry gets a plain answer instead.',
            },
            {
                title: 'Filter and keep',
                body: 'Click a group in the legend to show only it. Copy N real addresses copies just those, one per line; Download gives a CSV of everything.',
            },
            {
                title: 'From your own code',
                body: 'The API task does the same check over REST with your API key, up to 1,000 addresses at a time. Use Example language to choose a code sample, or use the form to try the call.',
            },
        ],
        settings: [],
        tips: [
            'The Check task runs in your browser against a list of over 53,000 disposable domains; subdomains count as their parent.',
            'The API stores nothing you send.',
        ],
    },
    'free-email': {
        intro: 'Find out whether email addresses use a free provider such as Gmail, Outlook or Yahoo, or a company domain.',
        steps: [
            {
                title: 'Paste addresses or domains',
                body: 'One per line on the left (commas, semicolons and spaces also separate them), or drop a .txt or .csv file.',
            },
            {
                title: 'Read the results',
                body: 'Each entry is sorted into Free provider, Company or other, or Not an address, with a count and a bar for each group. A single entry gets a plain answer instead.',
            },
            {
                title: 'Filter and keep',
                body: 'Click a group in the legend to show only it. Copy N company addresses copies just those, one per line; Download gives a CSV of everything.',
            },
        ],
        settings: [],
        tips: [
            'Checked in your browser against about 4,700 free provider domains; subdomains count as their parent.',
            'The list you paste is remembered on this device.',
        ],
    },
    'spam-words': {
        intro: 'Find the words in your email or ad copy that spam filters watch for, and browse the full list.',
        steps: [
            {
                title: 'Paste your copy',
                body: 'On Check, paste a subject line, an email, a newsletter or an ad on the left, or drop a text file.',
            },
            {
                title: 'Read the risk',
                body: 'The risk level (none, low, medium or high) comes from how many different triggers there are and how close together.',
            },
            {
                title: 'Fix the triggers',
                body: 'Each trigger is highlighted in your copy and listed with its category and how often it appears. Reword the ones you can.',
            },
            {
                title: 'Browse or use the API',
                body: 'Browse lists every phrase by category; click one to copy it. API does both, Check and the word list, from your own code.',
            },
        ],
        settings: [
            {
                name: 'Category (Browse)',
                about: 'Only the phrases of one category, such as Urgency, Financial or Health / Pharma. Each shows how many it has.',
            },
        ],
        tips: [
            'A clean result is not a guarantee: filters also weigh links, images and sender reputation.',
            'Check runs in your browser. The API takes up to 100,000 characters, answers up to 100 requests a minute and stores nothing.',
        ],
    },
};

export const tasks: Partial<Record<TaskId, Guide>> = {
    'ssh-generate': {
        intro: 'Make a new SSH key pair in your browser: Ed25519 or RSA, written the way ssh-keygen writes them.',
        steps: [
            {
                title: 'Pick the type',
                body: 'Ed25519 is short, fast and what ssh-keygen makes by default. Pick RSA 3072 or 4096 only for servers that don’t take Ed25519.',
            },
            {
                title: 'Add a comment',
                body: 'The comment ends the public key line, so you can tell your keys apart on a server (you@laptop). You can change it after generating: the key stays the same.',
            },
            {
                title: 'Generate and save the files',
                body: 'Press Generate key pair. Download the private key as ~/.ssh/id_ed25519 (or id_rsa) and the public key as the same name with .pub, then add the public key line to the server’s ~/.ssh/authorized_keys.',
            },
        ],
        settings: [
            { name: 'Type', about: 'Ed25519 (recommended), RSA 3072 or RSA 4096.' },
            {
                name: 'Comment',
                about: 'Text at the end of the public key, and inside the OpenSSH private key. Optional.',
            },
            {
                name: 'Private key',
                about: 'OpenSSH (BEGIN OPENSSH PRIVATE KEY), what ssh and ssh-keygen use; or PKCS#8 PEM (BEGIN PRIVATE KEY) for other tools. Switching it rewrites the same key.',
            },
        ],
        tips: [
            'The private key has no passphrase. To add one, run: ssh-keygen -p -f ~/.ssh/id_ed25519',
            'On macOS and Linux the private key file must be private: chmod 600 ~/.ssh/id_ed25519',
            'The fingerprint is the one ssh-keygen -l and servers show (SHA256:…).',
            'Keys are made in your browser and never uploaded. Save, Share and Recent keep only the public key and fingerprint.',
        ],
    },
    'qr-read': {
        intro: 'Read a QR code from an image, screenshot, or your camera.',
        steps: [
            {
                title: 'Open the picture',
                body: 'Drop an image into the workspace, select Import, or paste a screenshot. You can also select Scan with camera and point the camera at the code. The scanner runs locally.',
            },
            {
                title: 'Read the result',
                body: 'The code’s text, and what it is: a link, a Wi-Fi network, a contact card, a 2FA setup, an email or a phone number, with its details in rows.',
            },
            {
                title: 'Use it',
                body: 'Copy the text or any row. A link is shown, never opened for you. A 2FA setup has Open in Authenticator, which takes the secret straight to the code page.',
            },
        ],
        settings: [],
        tips: [
            'Wi-Fi passwords and 2FA secrets show as dots until you press the eye.',
            'Nothing here is saved or shared: the picture and what it holds stay in your browser.',
            'No code found? Crop closer to it, or use a sharper, straighter photo.',
        ],
    },
    'password-cost': {
        intro: 'Find the bcrypt cost or Argon2id setting that takes a sensible time on this device.',
        steps: [
            {
                title: 'Pick an algorithm',
                body: 'Choose bcrypt or Argon2id in Algorithm.',
            },
            {
                title: 'Run the test',
                body: 'Press Run the test. Each setting hashes a dummy password once, in the background, and its time fills in. Press Stop to end it early.',
            },
            {
                title: 'Read the recommendation',
                body: 'The heaviest setting that still takes at most 1 s is marked Recommended. Bars are grey under 250 ms, green from 250 ms to 1 s, and red above.',
            },
        ],
        settings: [
            {
                name: 'Algorithm',
                about: 'bcrypt tries cost 8 to 14. Argon2id tries 19, 46, 64, 128 and 256 MiB of memory with 1, 2 and 3 passes (parallelism 1).',
            },
        ],
        tips: [
            'Your server’s speed is what counts: this page times your device. Run the same timing on the server before you choose.',
            'Once a setting takes more than 3 s, the heavier ones are skipped.',
            'Nothing you type is hashed here, and there is no API for this page: timing the shared server says nothing about yours.',
        ],
    },
};
