export type SecGenTool = {
    kind: 'list' | 'single' | 'otp' | 'keypair';
    label: string;
    values: string[][];
    detail: string;
    meter?: number;
    shareable?: boolean;
    numbers?: boolean;
};

export const SEC_GEN_TOOLS: Record<string, SecGenTool> = {
    'password-generator': {
        kind: 'single',
        label: 'Password',
        values: [['k7#Rv9qT!m2&Lp4x']],
        detail: '16 characters',
    },
    'uuid-generator': {
        kind: 'list',
        label: 'UUID v4',
        values: [
            [
                '407236bb-ec09-4f0e-a6ff-6bab966f0e88',
                '8d9d4a5b-5146-45b3-a16c-5b4334b50153',
                '641650a6-d287-4750-ad48-aec6c672fcbe',
                '94d4fd3d-a6ff-48f9-95a3-ab1cfcbd6eb6',
                '975d2ec3-3843-4b42-b08d-4cf027279edb',
            ],
            [
                '9b3aefce-11a5-4d4e-a351-70be61458fe4',
                'ce069078-e712-46b6-8d7b-4df98ef2911c',
                '8d5e0bc7-f676-4bb5-b30f-332437f74294',
                'd1a072c4-0a7c-4278-96a3-dfc67b308cea',
                '897bb597-807b-4e14-97ca-7c7eada3540a',
            ],
        ],
        detail: '5 values · version 4 (random)',
    },
    'nano-id-generator': {
        kind: 'list',
        label: 'Nano ID',
        values: [
            [
                'MkxQKnXReLqCnbik9xCyC',
                '2b7mTS0FAhbBySSXJYh-g',
                '40e2HOWYj19QMtLrq2vCq',
                'ZBgCl2xMqzpCuEuynmpDQ',
                'NtcC0esONbTRoqr2McjX7',
            ],
            [
                '-CFSlSoutXUWrIbrs_dN4',
                'dPyD20mjl2CLmAmE4N1hn',
                'cgA3iRW9tPzJWTxX3i4Gg',
                'SROkkJe-FRFk1y37qJQc0',
                'qmkX0ebEwY5RazKNmzH16',
            ],
        ],
        detail: '5 values · 21 characters · ~126 bits each',
    },
    'random-string-generator': {
        kind: 'single',
        label: 'Random string',
        values: [['4OSG8MrDIsS37TUX'], ['ikVLuq9djBjfRPTb']],
        detail: '16 characters from A–Z, a–z, 0–9 · 95 bits',
        meter: 76,
    },
    'secret-key-generator': {
        kind: 'single',
        label: 'Secret key',
        values: [
            ['-DuQ26QiU8xuhdQSFkFaEslm9pg5BVJNBrteW7z7O6s'],
            ['IIcdLH4NAUHpNit1zqap7nY9Jx3NRrSXGroclFJkY0I'],
        ],
        detail: '32 bytes · base64url · 256 bits',
        meter: 100,
    },
    'totp-generator': {
        kind: 'otp',
        label: 'Current code',
        values: [['481 096'], ['730 512']],
        detail: '6 digits · SHA1 · new code every 30 s',
    },
    'key-pair-generator': {
        kind: 'keypair',
        label: 'Ed25519 key pair',
        values: [
            [
                '-----BEGIN PUBLIC KEY-----',
                'MCowBQYDK2VwAyEAbEQ5pIG9QhCN3zfbZYzkTn0JbCMuNcpDOyg3EnTZJ0A=',
                '-----END PUBLIC KEY-----',
            ],
            [
                '-----BEGIN PUBLIC KEY-----',
                'MCowBQYDK2VwAyEAP4aIYwuHDk21WKQ/elGlNIjBOMU0HbtdUN4OZBTDSL8=',
                '-----END PUBLIC KEY-----',
            ],
        ],
        detail: 'Ed25519 · PEM (SPKI and PKCS #8)',
    },
    'ssh-key-generator': {
        kind: 'keypair',
        label: 'SSH key pair',
        values: [
            ['ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFN5drWxEIJPzOiBv5fdgAyphcE7QqgSXkyCxfTHwzJq'],
            ['ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAILX1FC1GK8upy2y2OCVmzFVO7FglZiB8roINcoBRiKfa'],
        ],
        detail: 'ed25519 · OpenSSH format · comment',
    },
    'rsa-key-generator': {
        kind: 'keypair',
        label: 'RSA key pair',
        values: [
            [
                '-----BEGIN PUBLIC KEY-----',
                'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwLcWu5LTaJxn6V6s9wsW',
                'V00V5/VXd3xmeMUeFagC0TdYvHszZYPi3sB8TioEQJKdKrod66iETVYUz/8WTK8r',
                'LGHPKYcdxIjbWRozmSl0Wib7pZfSwiHSoxFRI8oLmBR3zfdrc3A1na4lSyGYHoQR',
                'TwDDLXrBGScYnKL6QWPKpUtbKKswvmFPp6xpgTcgXL/NlhWpMDGri2g1JU82bBHw',
                'PqW2J21tjoH8mmFkhT0eostAZA9B8wv6w3sJ3sV+wcj/Ks9Bau9bFS4lxiSQdR92',
                'TBJtfd7sopLYZ3W/RQiw5bTLxZQzvHRkgRY5gIglqAo7+dszTp3ZvViLrNqcVHRf',
                'FQIDAQAB',
                '-----END PUBLIC KEY-----',
            ],
            [
                '-----BEGIN PUBLIC KEY-----',
                'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsa2YKJ/V+DVRf/K3u0A9',
                'CTSkgW+mjKRpiopxeYd4B620bJ0u2EQ7zAA8MhXEKPbMVydAY9SPxzweij0dPH8D',
                '09tlzP7RM2rV/tjhuH1eH58ubQGT0Bs34376GSBisokD2N/M8w7nvhEhZmxInKmV',
                '44OhEPDaHcPuf4vrDWIXunxHnzcH32zqR62w41plQxdp/QFTfp3ru5/RVz5PyRy7',
                'Aq/DypeihLx3wg1Lo8qnIoIPWW6REsj1+RxJqv6ZW5nUJD97U0W2YktXbtVv+eks',
                'Zs/eEpzmJNfJ+HG5IdC4TfmxK2wx6jhzgr3KIwa6yUJ62uYbRAoFnlXCx/6Es+UE',
                '3QIDAQAB',
                '-----END PUBLIC KEY-----',
            ],
        ],
        detail: '2048 bits · PEM',
    },
    'random-number-generator': {
        shareable: true,
        numbers: true,
        kind: 'list',
        label: '5 numbers from 1 to 100',
        values: [
            ['42', '7', '88', '19', '63'],
            ['3', '71', '56', '24', '95'],
        ],
        detail: 'Duplicates allowed · in the order drawn',
    },
    'random-color-generator': {
        shareable: true,
        kind: 'list',
        label: '5 colors',
        values: [
            ['#3E8E7E', '#F2A65A', '#6C5B7B', '#E84A5F', '#2A9D8F'],
            ['#264653', '#E9C46A', '#F4A261', '#8AB17D', '#B56576'],
        ],
        detail: 'HEX · any hue',
    },
    'random-name-generator': {
        shareable: true,
        kind: 'list',
        label: '5 full names',
        values: [
            ['Maya Okafor', 'Lukas Brenner', 'Sofia Marchetti', 'Daniel Whitaker', 'Aiko Tanaka'],
            ['Priya Raman', 'Jonas Lindqvist', 'Elena Vasquez', 'Tom Hargreaves', 'Nadia Haddad'],
        ],
        detail: 'Made-up names for test data',
    },
    'random-picker': {
        shareable: true,
        kind: 'list',
        label: '1 winner from 6 entries',
        values: [['Priya'], ['Jonas'], ['Elena']],
        detail: 'Picked fairly with crypto.getRandomValues',
    },
    'dice-roller': {
        shareable: true,
        kind: 'single',
        label: '2 × d6',
        values: [['⚂ 3 + ⚄ 5 = 8'], ['⚀ 1 + ⚅ 6 = 7'], ['⚃ 4 + ⚃ 4 = 8']],
        detail: 'Each roll is independent',
    },
    'passphrase-generator': {
        kind: 'list',
        label: 'Passphrase',
        values: [['maple-orbit-quiet-lantern-fjord'], ['copper-violet-harbor-mint-glide']],
        detail: '5 words from 7,776 · 64 bits',
        meter: 70,
    },
    'random-hex-generator': {
        kind: 'single',
        label: '16 random bytes · hex',
        values: [['9f3c1a7e04b2d85c6e1f0a93b7d4c215'], ['2e8b0c47f19a6d35c0b4e7a1f5d9328c']],
        detail: '16 bytes · 128 bits',
        meter: 84,
    },
    'pin-generator': {
        kind: 'single',
        label: '6-digit PIN',
        values: [['482 917'], ['305 618']],
        detail: '6 digits · 20 bits · fine behind a lockout',
        meter: 30,
    },
};
