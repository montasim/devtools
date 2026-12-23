import { useState } from 'react';

import { ImagePage } from '@/components/page-types/image-page';
import { Label } from '@/components/ui/label';
import { Panel, PreviewFrame, Row } from '@/components/ui/layout';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer } from '@/components/ui/workspace';

type FrameWidth = 'phone' | 'tablet' | 'desktop';

export function WorkspacePreview() {
    const [width, setWidth] = useState<FrameWidth>('desktop');
    return (
        <Panel>
            <Row>
                <Label kind="section">Tool workspace</Label>
                <BarSpacer />
                <ToggleGroup
                    type="single"
                    value={width}
                    onValueChange={(value) => value && setWidth(value as FrameWidth)}
                    aria-label="Frame width"
                >
                    <ToggleGroupItem value="phone">Phone 390</ToggleGroupItem>
                    <ToggleGroupItem value="tablet">Tablet 820</ToggleGroupItem>
                    <ToggleGroupItem value="desktop">Desktop</ToggleGroupItem>
                </ToggleGroup>
            </Row>
            <PreviewFrame label="Photo editor preview" width={width}>
                <ImagePage />
            </PreviewFrame>
        </Panel>
    );
}
