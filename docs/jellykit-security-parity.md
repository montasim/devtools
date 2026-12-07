# JellyKit Security coverage

DevTools covers 36 Security entries through 16 new workflows and 19 existing entries. Secret Key Generator and Random Base64 / Key Generator share one task.

| JellyKit entry                | DevTools route                  | Coverage                                                      |
| ----------------------------- | ------------------------------- | ------------------------------------------------------------- |
| Password Generator            | `/tools/password/generate`      | Existing                                                      |
| Passphrase Generator          | `/tools/passphrase/generate`    | Existing                                                      |
| Random String Generator       | `/tools/random-values/string`   | Added                                                         |
| Secret Key Generator          | `/tools/random-values/key`      | Added, 32 bytes by default                                    |
| Image EXIF Viewer             | `/tools/image/exif`             | Existing                                                      |
| Image EXIF Remover            | `/tools/image/metadata-cleaner` | Existing                                                      |
| Text Redactor                 | `/tools/redactor/redact`        | Existing                                                      |
| Token Inspector               | `/tools/jwt/decode`             | Existing claims and expiry view                               |
| Random Hex Generator          | `/tools/random-values/hex`      | Added                                                         |
| Random Base64 / Key Generator | `/tools/random-values/key`      | Added                                                         |
| PIN Generator                 | `/tools/random-values/pin`      | Added                                                         |
| File Hash / Checksum          | `/tools/hash/file`              | Added SHA digests and verification                            |
| Encrypt File                  | `/tools/encrypt/encrypt-file`   | Added AES-256-GCM                                             |
| Decrypt File                  | `/tools/encrypt/decrypt-file`   | Added for DevTools .enc files                                 |
| Encrypt Text                  | `/tools/encrypt/encrypt`        | Existing                                                      |
| Decrypt Text                  | `/tools/encrypt/decrypt`        | Existing                                                      |
| 2FA Code Generator (TOTP)     | `/tools/totp/code`              | Existing, with setup and QR in the TOTP workspace             |
| Key Pair Generator            | `/tools/rsa-key/key-pair`       | Added PEM, JWK and OpenSSH                                    |
| SSH Key Generator             | `/tools/rsa-key/ssh`            | Existing                                                      |
| RSA Key Generator             | `/tools/rsa-key/generate`       | Existing                                                      |
| Image Metadata                | `/tools/image/exif`             | Existing                                                      |
| Remove Metadata               | `/tools/image/metadata-cleaner` | Existing                                                      |
| Image Blur & Redact           | `/tools/image/redact`           | Added blur and solid cover                                    |
| Remove PDF Metadata           | `/tools/pdf/remove-metadata`    | Added document information and XMP removal                    |
| Redact PDF (secure)           | `/tools/pdf/redact`             | Added drawn and text-search marks, with rasterized PDF export |
| Unlock PDF                    | `/tools/pdf/unlock`             | Added with current password when required                     |
| Protect PDF                   | `/tools/pdf/protect`            | Added AES-256 protection                                      |
| Change PDF Password           | `/tools/pdf/change-password`    | Added with new password and permissions                       |
| Restrict PDF Permissions      | `/tools/pdf/restrict`           | Added owner-password permissions                              |
| JWT Decoder                   | `/tools/jwt/decode`             | Existing verification, extended with EdDSA                    |
| Base64 Encoder                | `/tools/base64/encode`          | Existing, with a separate From file task                      |
| Hash Generator                | `/tools/hash/generate`          | Existing, expanded with SHA-384 and HMAC-SHA384               |
| UUID Generator                | `/tools/ids/uuid`               | Existing v4 and v7                                            |
| URL Cleaner                   | `/tools/social/url-cleaner`     | Existing                                                      |
| JWT Generator / Signer        | `/tools/jwt/sign`               | Existing, expanded with EdDSA                                 |
| File Inspector                | `/tools/file-inspector`         | Added                                                         |

Local files are processed in your browser. File encryption uses the DevTools `.enc` format. PDF text search works within selectable text runs and manual rectangles can cover scanned pages or text that spans several runs. Redacted PDFs are rebuilt from page images.

[JellyKit Security catalogue](https://jellykit.site/security/)
