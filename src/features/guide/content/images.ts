import {
    AI_ACTIONS,
    AUTOMATIC_IMAGE_TASKS,
    effects,
    IMAGE_WORKFLOW_TASKS,
    imageEffect,
    imageFields,
    imageSpec,
    imageWorkflowSlug,
    usesRegion,
    type ImageWorkflow,
} from '@/features/image/image-workflows';
import type { TaskId, ToolId } from '@/features/json/tasks/registry';

import type { Guide } from '../guides';

const explanations: Record<string, string> = {
    ratio: 'Crop to these proportions. Original keeps the source proportions. A drawn area takes priority.',
    anchorX: 'Set the horizontal focus or text position as a percentage of the image.',
    anchorY: 'Set the vertical focus or text position as a percentage of the image.',
    angle: 'Rotate in degrees. Negative values turn counterclockwise.',
    flipX: 'Mirror along the vertical axis to swap left and right.',
    flipY: 'Mirror along the horizontal axis to swap top and bottom.',
    brightness: '100% keeps the original brightness.',
    contrast: 'Change the separation between light and dark areas.',
    saturation: 'Change the intensity of the colors.',
    look: 'Choose a film-style look. Original keeps the source color treatment.',
    layerSize: 'Set the second image width relative to the first image.',
    layerOpacity: 'Set how visible the second image is over the first.',
    layerX: 'Position the overlay horizontally, from left to right.',
    layerY: 'Position the overlay vertically, from top to bottom.',
    text: 'Enter the words drawn on the image. Leave empty to omit text.',
    font: 'Choose a built-in browser font family.',
    fontSize: 'Set the text size in pixels.',
    outline: 'Choose a contrasting outline color for legibility.',
    outlineWidth: 'Set the text outline width in pixels. Zero removes it.',
    opacity: 'Control the text opacity from transparent to fully opaque.',
    repeat: 'Repeat the watermark across the image.',
    padding: 'Set the distance from the frame to the edge of the output.',
    radius: 'Round the frame or image corners by this many pixels.',
    border: 'Set the border width, or zero to remove it.',
    borderColor: 'Choose the color behind the screenshot and along its border.',
    shadow: 'Set the blur and depth of the frame shadow.',
    background: 'Choose the canvas color behind the image or animation frames.',
    frame: 'Choose plain framing or a browser, macOS, or Windows title bar.',
    title: 'Set the text in the window title bar.',
    address: 'Set the address displayed in the browser mockup.',
    markerSize: 'Set the stroke width of drawn rectangles.',
    markerColor: 'Choose the stroke color of drawn rectangles.',
    width: 'Set the output width in pixels.',
    height: 'Set the output height in pixels. Zero calculates it automatically.',
    lock: 'Fit the source inside the requested size without stretching.',
    format: 'Choose the format for the processed images.',
    quality: 'Set the encoding quality for JPEG, WebP or AVIF. PNG stays lossless.',
    columns: 'Divide the image into this many columns.',
    rows: 'Divide the image into this many rows.',
    direction: 'Join the inputs in a row or a column.',
    gap: 'Set the space between the images.',
    mode: 'Use a movable split or compare per-pixel differences.',
    position: 'Move the split to reveal each source image.',
    effect: 'Choose an effect to see its controls and update the preview.',
    strength: 'Change how strongly the effect changes the photo.',
    dark: 'Choose the color mapped to the darkest pixels.',
    light: 'Choose the color mapped to the brightest pixels.',
    levels: 'Choose the number of brightness levels per color channel.',
    cutoff: 'Change the brightness where the effect switches behavior.',
    block: 'Change the pixel block or dot spacing.',
    ink: 'Choose the visible ink color.',
    seed: 'Use the same seed to reproduce the grain pattern.',
    blur: 'Set the blur radius in pixels.',
    focus: 'Set how much of the scene counts as the subject: higher keeps more of the background sharp.',
    gamma: 'Choose a gamma above 1 to brighten midtones or below 1 to darken them.',
    hue: 'Rotate the hue in degrees while retaining brightness and contrast.',
    device: 'Choose the light or dark device shell.',
    delay: 'Set the delay before the next frame or the camera capture.',
    loop: 'Repeat the animation in compatible viewers.',
    key: 'Choose the color to make transparent.',
    tolerance: 'Increase the range of pixels removed.',
    softness: 'Fade the transition at the edge of removed pixels.',
    sample: 'Use the top-left source pixel as the color to remove.',
    screen: 'Choose the backdrop color used in the photo.',
    spill: 'Reduce green or blue tint on the remaining pixels.',
    color: 'Choose the effect or overlay color.',
};

const moving = new Set<ImageWorkflow>([
    'viewer',
    'gif-maker',
    'combine',
    'stitch-vertical',
    'stitch-horizontal',
    'compare',
    'photo-editor',
]);

export const tools: Partial<Record<ToolId, Guide>> = {};
export const tasks: Partial<Record<TaskId, Guide>> = Object.fromEntries(
    IMAGE_WORKFLOW_TASKS.map((task) => {
        const slug = imageWorkflowSlug(task);
        const spec = imageSpec(slug);
        const auto = Boolean(imageEffect(slug)) || AUTOMATIC_IMAGE_TASKS.includes(slug);
        const fields =
            slug === 'effects'
                ? Array.from(
                      new Map(
                          effects.flatMap((effect) =>
                              imageFields(slug, effect).map(
                                  (field) => [field.label, field] as const,
                              ),
                          ),
                      ).values(),
                  )
                : imageFields(slug);
        const settings = fields.map((field) => ({
            name: field.label,
            about:
                slug === 'webcam' && field.key === 'flipX'
                    ? 'Mirror the camera preview and saved photo.'
                    : (explanations[field.key] ?? 'Set the value used for the preview and export.'),
        }));
        const draw = usesRegion(slug);
        if (draw)
            settings.push(
                {
                    name: 'Mark area',
                    about: 'Switch between the original image for marking and the processed preview.',
                },
                {
                    name: 'Area controls',
                    about: 'Draw a rectangle on the source or use the percentage controls and Apply area. Undo area removes the last mark.',
                },
            );
        if (slug === 'extract-images')
            settings.push({
                name: 'PDF password',
                about: 'Enter the open password if the PDF is encrypted.',
            });
        if (slug === 'viewer')
            settings.push({
                name: 'Zoom (%)',
                about: 'Enlarge the preview and drag to pan. Fit restores the original view.',
            });
        const tour = [
            'photo-editor',
            'screenshot-studio',
            'batch-transform',
            'gif-maker',
            'webcam',
            'green-screen',
            'extract-images',
            'compare',
            'add-text',
            'app-icons',
        ].includes(slug);
        const useStep =
            slug === 'viewer'
                ? 'Use Previous and Next or focus the preview and press the arrow keys.'
                : slug === 'webcam'
                  ? 'Set the countdown and use Take photo. Stop camera turns the stream off.'
                  : slug === 'photo-editor'
                    ? 'Pick a tool in the column on the left: Crop, Rotate, Adjust, Overlay and Text change this photo; Redact, Frame and AI open their own tools with the same image, and History in the right column keeps each step. Select Mark area to draw a crop, or choose Exact size in Crop → Aspect ratio and enter Left, Top, Width and Height in pixels (0 reaches the edge). Select it again to return to the result.'
                    : slug === 'screenshot-studio'
                      ? 'Use Frame, Window, Text, and Markers in the strip above the image. Select Mark area and draw rectangles to add markers. Select it again to review the result.'
                      : draw
                        ? 'Adjust the settings above the image or select Mark area to draw a rectangle. Select Mark area again to return to the result.'
                        : auto
                          ? 'Adjust the settings above the image to update the preview. Tools that edit one photo share the column on the left, which carries the image to the next tool.'
                          : AI_ACTIONS[slug]
                            ? `Select ${AI_ACTIONS[slug]}. The first time, the button shows the model's download size.`
                            : slug === 'extract-images'
                              ? 'Enter the optional password above the canvas and select Extract images.'
                              : slug === 'gif-maker'
                                ? 'Set the frame delay and choose Build GIF.'
                                : 'Set any options in the strip above the image, then select Process images.';
        const notes = ['Source files and results stay on your device.'];
        if (slug === 'extract-images')
            notes.push(
                'Embedded raster images export as PNG. To export vector content or entire pages, use the page image export in PDF tools.',
            );
        if (AI_ACTIONS[slug])
            notes.push(
                'The AI model downloads once and is kept on this device; Settings → AI models shows it and removes it.',
                ...(slug === 'upscale'
                    ? [
                          'Upscaling works in parts and shows how many are done. Images over 0.5 megapixels, such as 700 × 700, are reduced to that size first, so the result is about 1 megapixel. Expect a few minutes at full size.',
                      ]
                    : []),
                ...(slug === 'ocr'
                    ? [
                          'Text recognition reads English. Copy the text or download it as a .txt file.',
                      ]
                    : []),
            );
        if (slug === 'pixelate-region')
            notes.push('For sensitive material, use a solid cover in Blur & Redact.');
        if (slug === 'photo-editor')
            notes.push(
                'The first image is the base photo. Add a second image to position and blend it over the first.',
            );
        const guide: Guide = {
            intro: spec.description + '.',
            steps: [
                {
                    title: slug === 'webcam' ? 'Enable camera' : 'Choose the source',
                    body:
                        slug === 'webcam'
                            ? 'Select Enable camera and grant the browser access.'
                            : slug === 'extract-images'
                              ? 'Choose or drop a local PDF.'
                              : moving.has(slug)
                                ? 'Choose or drop your images. Use the arrow buttons in the source file list to arrange them.'
                                : 'Choose or drop the image files you want to work with.',
                    target: tour ? 'image-source' : undefined,
                },
                {
                    title: 'Set up the result',
                    body: useStep,
                    target: tour
                        ? slug === 'app-icons' || slug === 'extract-images'
                            ? 'image-result'
                            : slug === 'webcam'
                              ? 'image-settings'
                              : 'image-result'
                        : undefined,
                },
                {
                    title: 'Review and download',
                    body:
                        slug === 'dimensions'
                            ? 'Read the measurements above the image. Use Copy or Download in the strip above the image to keep a text report.'
                            : 'Review the result and use Download to save it on your device.',
                    target: tour ? 'image-result' : undefined,
                },
            ],
            settings,
            tips: notes,
        };
        return [task, guide];
    }),
);
