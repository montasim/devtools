import { createFileRoute } from '@tanstack/react-router';

import { PrimitiveGallery } from '@/components/design/primitive-gallery';

export const Route = createFileRoute('/design/')({ component: PrimitiveGallery });
