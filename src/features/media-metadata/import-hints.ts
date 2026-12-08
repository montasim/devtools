import { MAX_BYTES } from '@/features/image/image';
import { formatImportLimit } from '@/features/library/file-drop-zone';

import { MAX_VIDEO_BYTES } from './video-format';

export const VIDEO_METADATA_IMPORT_HINT = `MP4, MOV, M4V, 3GP, MKV or WebM · up to ${formatImportLimit(MAX_VIDEO_BYTES)}`;
export const IMAGE_METADATA_IMPORT_HINT = `JPEG, PNG or WebP for original-format export · up to ${formatImportLimit(MAX_BYTES)} per image`;
