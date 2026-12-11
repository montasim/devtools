// Writes the model bench's test set: node scripts/model-bench-tests.mjs
// Requests are written from the image and PDF guides and the tools' setting labels. Each test
// lists every acceptable answer: a sequence of calls ([] = the tools can't do it).
// The bench page checks every answer against the function schemas when it loads.
import { writeFileSync } from 'node:fs';

/** [text, function, args, ...alternatives as [function, args]] */
const single = [
    // ── Image: edit and inspect
    ['edit this photo', 'image_photo_editor', {}],
    ['increase the brightness of this photo to 130%', 'image_photo_editor', { brightness: 130 }],
    [
        'set contrast to 80% and saturation to 120% in the photo editor',
        'image_photo_editor',
        { contrast: 80, saturation: 120 },
    ],
    ['annotate my screenshot with boxes and text', 'image_screenshot_studio', {}],
    ['crop this image to a square', 'image_crop', { ratio: '1:1' }],
    ['crop it to 16:9', 'image_crop', { ratio: '16:9' }],
    ['crop the photo to 4:5 for instagram', 'image_crop', { ratio: '4:5' }],
    ['cut off the edges of this picture', 'image_crop', {}],
    ['crop to 3:2 keeping the left side', 'image_crop', { ratio: '3:2', anchorX: 0 }],
    ['rotate this image 90 degrees', 'image_rotate', { angle: 90 }],
    ['rotate the photo 180°', 'image_rotate', { angle: 180 }],
    ['turn this picture 90 degrees counterclockwise', 'image_rotate', { angle: -90 }],
    ['rotate it by 45 degrees', 'image_rotate', { angle: 45 }],
    ['this photo is sideways, rotate it', 'image_rotate', {}],
    ['flip this image horizontally', 'image_flip', { flipX: 'On' }],
    ['mirror the photo', 'image_flip', {}],
    ['flip it upside down', 'image_flip', { flipY: 'On', flipX: 'Off' }],
    ['flip this picture vertically', 'image_flip', { flipY: 'On', flipX: 'Off' }],
    ['what are the dimensions of this image?', 'image_dimensions', {}],
    ['how many pixels wide is this picture?', 'image_dimensions', {}],
    ['compare these two images', 'image_compare', {}],
    [
        'show the pixel difference between these two pictures',
        'image_compare',
        { mode: 'Difference' },
    ],
    ['pixelate the license plate in this photo', 'image_pixelate_region', {}],
    [
        'pixelate a face in this picture with big 24px blocks',
        'image_pixelate_region',
        { block: 24 },
    ],
    ['censor the name in this screenshot', 'image_pixelate_region', {}],
    ['add text to this image', 'image_add_text', {}],
    ["write 'Happy Birthday' on this photo", 'image_add_text', { text: 'Happy Birthday' }],
    [
        'add the caption "Sale 50% off" in a 64px font',
        'image_add_text',
        { text: 'Sale 50% off', fontSize: 64 },
    ],
    [
        'put the words Hello World on the picture in a serif font',
        'image_add_text',
        { text: 'Hello World', font: 'serif' },
    ],
    ['add a watermark to my photos', 'image_watermark', {}],
    ['watermark these images with © Jane Doe', 'image_watermark', { text: '© Jane Doe' }],
    [
        'add a repeating watermark saying CONFIDENTIAL at 30% opacity',
        'image_watermark',
        { text: 'CONFIDENTIAL', repeat: 'On', opacity: 30 },
    ],
    ['extract the text from this image', 'image_ocr', {}],
    ['read the words in this screenshot', 'image_ocr', {}],
    ['copy the text from this photo of a receipt', 'image_ocr', {}],
    ['upscale this image', 'image_upscale', {}],
    ['make this small picture bigger and sharper', 'image_upscale', {}],
    ['enlarge the photo 2x', 'image_upscale', {}],
    ['remove the background from this photo of a person', 'image_cutout', {}],
    ['cut out the person from this picture', 'image_cutout', {}],
    ['make a transparent PNG of me without the background', 'image_cutout', {}],
    ['remove the background', 'image_cutout', {}, ['image_remove_background', {}]],
    [
        'remove the solid blue background, color #0000ff',
        'image_remove_background',
        { key: '#0000ff' },
    ],
    ['remove the flat colour background from this product shot', 'image_remove_background', {}],
    [
        'remove the background color using the top-left pixel',
        'image_remove_background',
        { sample: 'On' },
    ],
    ['remove the white background from this logo', 'image_remove_white', {}],
    ['make the white parts transparent', 'image_remove_white', {}],
    ['extract my signature from this photo of paper', 'image_signature', {}],
    ['make my handwritten signature transparent', 'image_signature', {}],
    ['remove the green screen', 'image_green_screen', {}],
    ['remove the blue screen background', 'image_green_screen', { screen: 'Blue' }],
    ['open these images to look at them', 'image_viewer', {}],
    ['view this picture', 'image_viewer', {}],
    // ── Image: effects
    ['give this photo a vintage look', 'image_filters', { look: 'Vintage' }],
    ['apply the noir filter', 'image_filters', { look: 'Noir' }],
    ['make it look warm', 'image_filters', { look: 'Warm' }],
    ['apply a cool film look', 'image_filters', { look: 'Cool' }],
    ['apply an effect to this image', 'image_effects', {}],
    ['convert this image to grayscale', 'image_grayscale', {}],
    ['make this photo black and white', 'image_grayscale', {}, ['image_threshold', {}]],
    ['make it 50% grayscale', 'image_grayscale', { strength: 50 }],
    ['add a sepia tone', 'image_sepia', {}],
    ['sepia filter at 60%', 'image_sepia', { strength: 60 }],
    ['invert the colors of this image', 'image_invert', {}],
    ['make a negative of this photo', 'image_invert', {}],
    ['make a duotone of this image', 'image_duotone', {}],
    [
        'duotone with shadows #1e3a8a and highlights #fde68a',
        'image_duotone',
        { dark: '#1e3a8a', light: '#fde68a' },
    ],
    ['posterize this picture', 'image_posterize', {}],
    ['posterize with 6 color levels', 'image_posterize', { levels: 6 }],
    [
        'turn this scan into pure black and white with cutoff 150',
        'image_threshold',
        { cutoff: 150 },
    ],
    ['apply a black and white threshold', 'image_threshold', {}],
    ['emboss this image', 'image_emboss', {}],
    ['detect the edges in this picture', 'image_edges', {}],
    ['edge detection at 80% strength', 'image_edges', { strength: 80 }],
    ['turn this photo into a pencil sketch', 'image_sketch', {}],
    ['make it look hand drawn', 'image_sketch', {}],
    ['make a halftone version', 'image_halftone', {}],
    ['halftone with 8px dots', 'image_halftone', { block: 8 }],
    ['pixelate the whole image', 'image_pixelate', {}],
    ['pixelate this with 20 px blocks', 'image_pixelate', { block: 20 }],
    ['colorize this picture with #ff6600', 'image_colorize', { color: '#ff6600' }],
    ['colorize the photo', 'image_colorize', {}],
    ['add a vignette', 'image_vignette', {}],
    ['add a strong vignette, 90%', 'image_vignette', { strength: 90 }],
    ['add film grain to this photo', 'image_grain', {}],
    ['add a bit of grain, strength 30', 'image_grain', { strength: 30 }],
    ['blur this image', 'image_blur', {}],
    ['blur the picture by 10 pixels', 'image_blur', { blur: 10 }],
    ['make it a little blurry, radius 3', 'image_blur', { blur: 3 }],
    ['sharpen this blurry photo', 'image_sharpen', {}],
    ['sharpen it at 80%', 'image_sharpen', { strength: 80 }],
    ['blur the background behind the person', 'image_portrait_blur', {}],
    ['give this portrait a bokeh background, blur 20', 'image_portrait_blur', { blur: 20 }],
    ['apply gamma 2.2', 'image_gamma', { gamma: 2.2 }],
    ['brighten the midtones with a gamma correction', 'image_gamma', {}],
    ['shift the hue by 90 degrees', 'image_hue', { hue: 90 }],
    ['change the hue of this image', 'image_hue', {}],
    ['solarize this photo', 'image_solarize', {}],
    ['solarize with a cutoff of 100', 'image_solarize', { cutoff: 100 }],
    // ── Image: arrange and frame
    ['make my screenshot look nice with a frame and title bar', 'image_screenshot_studio', {}],
    ['split this image into a 3x3 grid', 'image_split', { columns: 3, rows: 3 }],
    ['cut this picture into 2 columns and 1 row', 'image_split', { columns: 2, rows: 1 }],
    ['split the image into 4 tiles side by side', 'image_split', { columns: 4, rows: 1 }],
    ['combine these images into one', 'image_combine', {}],
    [
        'combine these images in a column with a 20px gap',
        'image_combine',
        { direction: 'Vertical', gap: 20 },
        ['image_stitch_vertical', { gap: 20 }],
    ],
    ['add a border to this image', 'image_frame', {}],
    ['add a 10px border', 'image_frame', { border: 10 }],
    ['put a frame with 60px padding', 'image_frame', { padding: 60 }],
    ['add a frame with no shadow', 'image_frame', { shadow: 0 }],
    ['round the corners of this image', 'image_rounded', {}],
    ['give it rounded corners of 16px', 'image_rounded', { radius: 16 }],
    ['crop this photo into a circle', 'image_circle', {}],
    ['make a round profile picture', 'image_circle', {}],
    [
        'stitch these screenshots together vertically',
        'image_stitch_vertical',
        {},
        ['image_combine', { direction: 'Vertical' }],
    ],
    [
        'put these screenshots one under another',
        'image_stitch_vertical',
        {},
        ['image_combine', { direction: 'Vertical' }],
    ],
    ['put these images side by side', 'image_stitch_horizontal', {}, ['image_combine', {}]],
    [
        'stitch these horizontally with a 10px gap',
        'image_stitch_horizontal',
        { gap: 10 },
        ['image_combine', { gap: 10 }],
    ],
    ['put this screenshot in a browser window mockup', 'image_browser_frame', {}],
    [
        'browser mockup with the address mysite.com',
        'image_browser_frame',
        { address: 'mysite.com' },
    ],
    ['add a mac window frame around my screenshot', 'image_macos_frame', {}],
    ['macOS window frame titled Settings', 'image_macos_frame', { title: 'Settings' }],
    ['frame this screenshot like a Windows window', 'image_windows_frame', {}],
    ['put this screenshot in a phone mockup', 'image_phone_frame', {}],
    ['show it on a light colored phone', 'image_phone_frame', { device: 'Light' }],
    ['show this screenshot on a laptop', 'image_laptop_frame', {}],
    // ── Image: batch and convert
    ['optimize this image for the web', 'image_optimize', {}],
    ['make this image load faster on my website', 'image_optimize', {}],
    ['resize these images to 800 pixels wide', 'image_batch_resize', { width: 800 }],
    ['resize to 1920x1080', 'image_batch_resize', { width: 1920, height: 1080 }],
    ['make all these photos 500 px tall', 'image_batch_resize', { width: 0, height: 500 }],
    [
        'resize these images to 1024 wide and save as PNG',
        'image_batch_resize',
        { width: 1024, format: 'PNG' },
    ],
    [
        'scale these pictures down to 640 px width, jpeg quality 70',
        'image_batch_resize',
        { width: 640, format: 'JPEG', quality: 70 },
    ],
    [
        'resize to exactly 300x300 and stretch them',
        'image_batch_resize',
        { width: 300, height: 300, lock: 'Off' },
    ],
    ['convert these images to webp', 'image_batch_convert', { format: 'WebP' }],
    ['change these pictures to AVIF', 'image_batch_convert', { format: 'AVIF' }],
    [
        'convert all of these to jpeg at 90% quality',
        'image_batch_convert',
        { format: 'JPEG', quality: 90 },
    ],
    ['compress these images', 'image_batch_compress', {}],
    ['reduce the file size of these photos, quality 60', 'image_batch_compress', { quality: 60 }],
    [
        'compress these pics to webp at 75 quality',
        'image_batch_compress',
        { format: 'WebP', quality: 75 },
    ],
    ['compress these images as jpeg', 'image_batch_compress', { format: 'JPEG' }],
    ['rotate, flip and crop all these images at once', 'image_batch_transform', {}],
    ['rotate all these images 90 degrees', 'image_batch_rotate', { angle: 90 }],
    ['rotate every photo by 180', 'image_batch_rotate', { angle: 180 }],
    ['crop all these photos to square', 'image_batch_crop', { ratio: '1:1' }],
    ['crop every image to 9:16 for stories', 'image_batch_crop', { ratio: '9:16' }],
    ['convert this jpg to png', 'image_jpg_to_png', {}],
    ['jpeg to png', 'image_jpg_to_png', {}],
    ['convert png to jpg', 'image_png_to_jpg', {}],
    ['png to jpg at 80% quality', 'image_png_to_jpg', { quality: 80 }],
    ['convert this jpg to webp', 'image_jpg_to_webp', {}],
    ['convert png to webp, quality 90', 'image_png_to_webp', { quality: 90 }],
    ['turn this webp into a jpg', 'image_webp_to_jpg', {}],
    ['convert webp to png', 'image_webp_to_png', {}],
    ['convert avif to jpg', 'image_avif_to_jpg', {}],
    ['avif to png', 'image_avif_to_png', {}],
    ['convert this bmp to png', 'image_bmp_to_png', {}],
    ['convert gif to png', 'image_gif_to_png', {}],
    // ── Image: animation and icons
    ['make a gif from these images', 'image_gif_maker', {}],
    ['create an animated gif with 500 ms per frame', 'image_gif_maker', { delay: 500 }],
    ["make a gif 300px wide that doesn't loop", 'image_gif_maker', { width: 300, loop: 'Off' }],
    ['split this gif into frames', 'image_gif_frames', {}],
    ['extract the frames of this animated GIF', 'image_gif_frames', {}],
    ['make a favicon .ico from this logo', 'image_ico', {}],
    ['convert to ico', 'image_ico', {}],
    ['generate app icons for iOS and Android from this', 'image_app_icons', {}],
    ['take a picture with my webcam', 'image_webcam', {}],
    ['take a selfie with a 5 second countdown', 'image_webcam', { delay: 5 }],
    // ── PDF: convert
    ['turn these images into a PDF', 'pdf_images_to_pdf', {}],
    ['make a pdf from these photos on A4 paper', 'pdf_images_to_pdf', { paper: 'A4' }],
    [
        'combine these scans into a PDF, letter size, landscape',
        'pdf_images_to_pdf',
        { paper: 'Letter', orientation: 'Landscape' },
    ],
    ['convert these JPGs to PDF with 20pt margins', 'pdf_images_to_pdf', { margin: 20 }],
    ['convert this word document to PDF', 'pdf_word_to_pdf', {}],
    ['docx to pdf', 'pdf_word_to_pdf', {}],
    ['convert my powerpoint to pdf', 'pdf_powerpoint_to_pdf', {}],
    ['turn these slides (pptx) into a PDF', 'pdf_powerpoint_to_pdf', {}],
    ['convert this HTML page to PDF', 'pdf_html_to_pdf', {}],
    ['convert this excel sheet to pdf', 'pdf_excel_to_pdf', {}],
    ['xlsx to pdf in portrait', 'pdf_excel_to_pdf', { orientation: 'Portrait' }],
    ['convert this pdf to html', 'pdf_to_html', {}],
    ['convert this PDF to markdown', 'pdf_to_markdown', {}],
    ['pdf to md', 'pdf_to_markdown', {}],
    ['convert this docx to markdown', 'pdf_word_to_markdown', {}],
    ['convert the pdf pages to webp', 'pdf_to_webp', {}],
    ['export pages 1-3 as webp', 'pdf_to_webp', { range: '1-3' }],
    ['convert this PDF to JPG', 'pdf_to_jpg', {}],
    ['save page 2 as a jpeg image at 300 dpi', 'pdf_to_jpg', { range: '2', dpi: 300 }],
    ['export every page as jpg with quality 80', 'pdf_to_jpg', { quality: 80 }],
    ['convert this pdf to png images', 'pdf_to_png', {}],
    ['export page 1 to PNG at 200 DPI', 'pdf_to_png', { range: '1', dpi: 200 }],
    ['extract all the images from this PDF', 'pdf_extract_images', {}],
    ['get the pictures out of this pdf', 'pdf_extract_images', {}],
    // ── PDF: edit, read
    ['edit this PDF', 'pdf_editor', {}],
    ['fill in this PDF form', 'pdf_editor', {}],
    ['arrange pages from these PDFs and annotate them', 'pdf_studio', {}],
    ['open this PDF so I can read it', 'pdf_viewer', {}],
    ['present this PDF fullscreen like slides', 'pdf_presentation', {}],
    ['highlight text in this PDF', 'pdf_annotator', {}],
    ['add comments to this pdf', 'pdf_annotator', {}],
    ['sign this PDF', 'pdf_sign', {}],
    ['add my signature to the contract', 'pdf_sign', {}],
    ['compare these two PDFs', 'pdf_compare', {}],
    ['what changed between these two pdf versions?', 'pdf_compare', {}],
    ['take a screenshot of part of a PDF page', 'pdf_screenshot', {}],
    // ── PDF: organize
    ['merge these PDFs', 'pdf_merge', {}],
    ['combine these pdf files into one', 'pdf_merge', {}],
    ['join these two PDFs together', 'pdf_merge', {}],
    ['split this PDF into single pages', 'pdf_split', { mode: 'Every page' }],
    ['split the pdf every 5 pages', 'pdf_split', { mode: 'Every N pages', step: 5 }],
    ['split this PDF into pages 1-3 and 4-10', 'pdf_split', { mode: 'Ranges', range: '1-3,4-10' }],
    ['split this pdf', 'pdf_split', {}],
    ['extract pages 3 to 5', 'pdf_extract_pages', { range: '3-5' }],
    ['take pages 2, 4 and 9 out into a new PDF', 'pdf_extract_pages', { range: '2,4,9' }],
    ['save only page 1 as a new pdf', 'pdf_extract_pages', { range: '1' }],
    ['delete page 4', 'pdf_delete_pages', { range: '4' }, ['pdf_remove_range', { range: '4' }]],
    [
        'remove pages 2-3 from this PDF',
        'pdf_delete_pages',
        { range: '2-3' },
        ['pdf_remove_range', { range: '2-3' }],
    ],
    [
        'delete pages 1, 5 and 7',
        'pdf_delete_pages',
        { range: '1,5,7' },
        ['pdf_remove_range', { range: '1,5,7' }],
    ],
    [
        'remove pages 10 to 20',
        'pdf_remove_range',
        { range: '10-20' },
        ['pdf_delete_pages', { range: '10-20' }],
    ],
    ['duplicate page 2', 'pdf_duplicate_pages', { range: '2' }],
    ['make a copy of pages 1-2 in the pdf', 'pdf_duplicate_pages', { range: '1-2' }],
    ['reverse the page order', 'pdf_reverse_pages', {}],
    ['put the pages in reverse order', 'pdf_reverse_pages', {}],
    ['keep only the odd pages', 'pdf_odd_even', { parity: 'Odd' }],
    ['extract the even pages', 'pdf_odd_even', { parity: 'Even' }],
    ['merge my front and back scans', 'pdf_interleave', {}],
    [
        'combine the front and back scans, the backs are in reverse order',
        'pdf_interleave',
        { backs: 'Reverse' },
    ],
    ['print 4 pages per sheet', 'pdf_n_up', { per: '4' }],
    ['put 2 pages on each sheet in landscape', 'pdf_n_up', { per: '2', orientation: 'Landscape' }],
    ['make a 9-up pdf on A3', 'pdf_n_up', { per: '9', paper: 'A3' }],
    ['make a booklet from this pdf', 'pdf_booklet', {}],
    ['make a booklet for right-side binding', 'pdf_booklet', { binding: 'Right' }],
    ['create a printable booklet on Letter paper', 'pdf_booklet', { paper: 'Letter' }],
    ['crop the PDF pages', 'pdf_crop', {}],
    ['trim the white space around the pages', 'pdf_crop', { method: 'Detect white space' }],
    ['crop 36pt off the top and bottom of every page', 'pdf_crop', { top: 36, bottom: 36 }],
    ['resize the pdf pages to A4', 'pdf_resize', { paper: 'A4' }],
    ['change the page size to letter', 'pdf_resize', { paper: 'Letter' }],
    ['resize pages to A5 landscape', 'pdf_resize', { paper: 'A5', orientation: 'Landscape' }],
    ['add margins to this pdf', 'pdf_margins', {}],
    ['add a 50pt margin on the left for binding', 'pdf_margins', { left: 50 }],
    [
        'add 1 inch (72pt) margins all around',
        'pdf_margins',
        { top: 72, right: 72, bottom: 72, left: 72 },
    ],
    // ── PDF: inspect
    ['why is this PDF so big?', 'pdf_size_analyzer', {}],
    ["what's taking up space in this pdf", 'pdf_size_analyzer', {}],
    ['inspect the structure of this pdf', 'pdf_structure', {}],
    ['show the internal objects of the PDF', 'pdf_structure', {}],
    ['how many pages does this PDF have?', 'pdf_page_count', {}],
    ['count the pages', 'pdf_page_count', {}],
    ['what page size is this pdf?', 'pdf_page_size', {}],
    ['is this PDF landscape or portrait?', 'pdf_page_size', {}],
    ['which PDF version is this file?', 'pdf_version', {}],
    ['what fonts are used in this PDF?', 'pdf_fonts', {}],
    ['list the fonts in this pdf', 'pdf_fonts', {}],
    ['extract the attachments from this PDF', 'pdf_attachments', {}],
    ['are there any files attached to this pdf?', 'pdf_attachments', {}],
    ['check the color spaces in this PDF, is it CMYK?', 'pdf_color_spaces', {}],
    ['how many words are in this PDF?', 'pdf_word_count', {}],
    ['count the words in this pdf', 'pdf_word_count', {}],
    // ── PDF: stamp and optimize
    ['show the metadata of this PDF', 'pdf_metadata_info', {}],
    [
        'set the PDF title to Annual Report',
        'pdf_metadata_info',
        { metadataAction: 'Write', title: 'Annual Report' },
    ],
    [
        'change the author to John Smith',
        'pdf_metadata_info',
        { metadataAction: 'Write', author: 'John Smith' },
    ],
    ['add a watermark to this PDF', 'pdf_watermark', {}],
    ['watermark every page with CONFIDENTIAL', 'pdf_watermark', { text: 'CONFIDENTIAL' }],
    ['stamp DRAFT diagonally at 45 degrees', 'pdf_watermark', { text: 'DRAFT', angle: 45 }],
    ['add a pdf watermark with 50% opacity', 'pdf_watermark', { opacity: 50 }],
    ['add my logo as a watermark on the PDF', 'pdf_watermark', { kind: 'Image' }],
    ['add page numbers', 'pdf_page_numbers', {}],
    ['number the pages at the top right', 'pdf_page_numbers', { position: 'Top right' }],
    ['add page numbers starting at 5', 'pdf_page_numbers', { start: 5 }],
    [
        'add page numbers like Page {page} of {total}',
        'pdf_page_numbers',
        { text: 'Page {page} of {total}' },
    ],
    ['add a header and footer', 'pdf_header_footer', {}],
    ["put 'Acme Corp' in the header", 'pdf_header_footer', { header: 'Acme Corp' }],
    ['add the footer text Confidential', 'pdf_header_footer', { footer: 'Confidential' }],
    ["add today's date to the pdf", 'pdf_add_date', {}],
    ['stamp the date 2026-03-15 on every page', 'pdf_add_date', { date: '2026-03-15' }],
    ['add the date at the top left of each page', 'pdf_add_date', { position: 'Top left' }],
    ['add bates numbers', 'pdf_bates', {}],
    [
        'bates number with prefix CASE- starting at 100',
        'pdf_bates',
        { prefix: 'CASE-', start: 100 },
    ],
    ['bates numbering with 8 digits', 'pdf_bates', { digits: 8 }],
    ['flatten the form in this PDF', 'pdf_flatten_form', {}],
    ['make the form fields uneditable', 'pdf_flatten_form', {}],
    ['compress this PDF', 'pdf_compress', {}],
    ['make this pdf smaller than 2 MB', 'pdf_compress', { mode: 'Target size', target: '2 MB' }],
    [
        'shrink this PDF under 1 MB for email',
        'pdf_compress',
        { mode: 'Target size', target: '1 MB' },
    ],
    [
        'reduce the pdf size by lowering image quality to 60%',
        'pdf_compress',
        { mode: 'Smaller images', quality: 60 },
    ],
    ['compress the PDF without losing quality', 'pdf_compress', { mode: 'Lossless' }],
    [
        'compress the images in this pdf to 100 dpi',
        'pdf_compress',
        { mode: 'Smaller images', dpi: 100 },
    ],
    ['get this pdf below 500 KB', 'pdf_compress', { mode: 'Target size', target: '0.5 MB' }],
    ['flatten this pdf into images', 'pdf_rasterize', {}],
    ['rasterize the PDF at 300 dpi as PNG', 'pdf_rasterize', { format: 'PNG', dpi: 300 }],
    [
        'make this PDF black and white',
        'pdf_grayscale',
        {},
        ['pdf_grayscale', { tone: 'Black & white' }],
    ],
    ['convert the pdf to grayscale', 'pdf_grayscale', { tone: 'Grayscale' }],
    [
        'convert this scan to pure black & white with threshold 60%',
        'pdf_grayscale',
        { tone: 'Black & white', threshold: 60 },
    ],
];

/** Requests none of these actions can do. */
const none = [
    'translate this PDF into Spanish',
    'summarize this document',
    'email this PDF to my boss',
    'make a video from these photos',
    'convert this mp3 to wav',
    "what's the weather tomorrow?",
    'write me a poem about cats',
    'remove the watermark from this PDF',
    'make the person in this photo smile',
    'change her hair color to blond',
    'generate an image of a cat in space',
    'convert this PDF to an Excel spreadsheet',
    'convert this pdf to a word document',
    'fix the spelling mistakes in this document',
    'upload these photos to google drive',
    'who is in this photo?',
    'what breed is this dog?',
    'translate the text in this image to German',
    'add music to this gif',
    'make this photo look like a Van Gogh painting',
    'turn this PDF into an audiobook',
    'delete these files from my computer',
    'order more printer ink',
    'count the faces in this image',
    'change the font of the PDF text to Arial',
    'remove the red-eye from this photo',
    'send this to the printer',
    'schedule a meeting for monday',
    "what's 17 times 23?",
    'hello',
    'thanks, that was great!',
    'who made you?',
    'unzip this archive',
    'make my voice sound deeper',
    'open my last downloaded file',
    'restore this old torn photo',
    'add subtitles to this video',
    'edit the paragraph on page 2 to say something nicer',
    'sort these photos by date taken',
    'convert this pdf to an epub',
];

/** Two or three steps in order: [text, ...answers], each answer a list of [function, args]. */
const chains = [
    [
        'merge these PDFs and then compress the result under 5 MB',
        [
            ['pdf_merge', {}],
            ['pdf_compress', { mode: 'Target size', target: '5 MB' }],
        ],
    ],
    [
        'rotate these images 90 degrees and convert them to webp',
        [
            ['image_batch_rotate', { angle: 90 }],
            ['image_batch_convert', { format: 'WebP' }],
        ],
        [
            ['image_rotate', { angle: 90 }],
            ['image_batch_convert', { format: 'WebP' }],
        ],
    ],
    [
        'crop to a square then add rounded corners',
        [
            ['image_crop', { ratio: '1:1' }],
            ['image_rounded', {}],
        ],
    ],
    [
        'turn these photos into a pdf and add page numbers',
        [
            ['pdf_images_to_pdf', {}],
            ['pdf_page_numbers', {}],
        ],
    ],
    [
        'extract pages 1-5 and add a DRAFT watermark',
        [
            ['pdf_extract_pages', { range: '1-5' }],
            ['pdf_watermark', { text: 'DRAFT' }],
        ],
    ],
    [
        'cut out the person and then crop the picture into a circle',
        [
            ['image_cutout', {}],
            ['image_circle', {}],
        ],
    ],
    [
        'convert this word file to pdf and then compress it',
        [
            ['pdf_word_to_pdf', {}],
            ['pdf_compress', {}],
        ],
    ],
    [
        'delete page 2 then add page numbers at the bottom right',
        [
            ['pdf_delete_pages', { range: '2' }],
            ['pdf_page_numbers', { position: 'Bottom right' }],
        ],
        [
            ['pdf_remove_range', { range: '2' }],
            ['pdf_page_numbers', { position: 'Bottom right' }],
        ],
    ],
    [
        'make this photo grayscale and add a vignette',
        [
            ['image_grayscale', {}],
            ['image_vignette', {}],
        ],
    ],
    [
        'resize these to 1080 wide, then add a watermark @studio',
        [
            ['image_batch_resize', { width: 1080 }],
            ['image_watermark', { text: '@studio' }],
        ],
    ],
    [
        'merge the PDFs, add bates numbers, then flatten the forms',
        [
            ['pdf_merge', {}],
            ['pdf_bates', {}],
            ['pdf_flatten_form', {}],
        ],
    ],
    [
        'convert the pdf to grayscale and then compress it under 1 MB',
        [
            ['pdf_grayscale', {}],
            ['pdf_compress', { mode: 'Target size', target: '1 MB' }],
        ],
    ],
    [
        "blur the background of this portrait, then add the text 'Hello' on it",
        [
            ['image_portrait_blur', {}],
            ['image_add_text', { text: 'Hello' }],
        ],
    ],
    [
        'split the image into 3 columns and 1 row, then make a gif from the pieces',
        [
            ['image_split', { columns: 3, rows: 1 }],
            ['image_gif_maker', {}],
        ],
    ],
    [
        'reverse the page order and save the pages as png',
        [
            ['pdf_reverse_pages', {}],
            ['pdf_to_png', {}],
        ],
    ],
    [
        'trim the white space around the pdf pages and resize them to A4',
        [
            ['pdf_crop', { method: 'Detect white space' }],
            ['pdf_resize', { paper: 'A4' }],
        ],
    ],
    [
        'sharpen this photo, then upscale it',
        [
            ['image_sharpen', {}],
            ['image_upscale', {}],
        ],
    ],
    [
        'put 2 pages on each sheet and then make it grayscale',
        [
            ['pdf_n_up', { per: '2' }],
            ['pdf_grayscale', {}],
        ],
    ],
    [
        'convert these images to jpg then make a pdf from them',
        [
            ['image_batch_convert', { format: 'JPEG' }],
            ['pdf_images_to_pdf', {}],
        ],
    ],
    [
        'add a sepia tone, add film grain, then a vignette',
        [
            ['image_sepia', {}],
            ['image_grain', {}],
            ['image_vignette', {}],
        ],
    ],
];

// ── Variants: deterministic, so the set is the same every run
let seed = 7;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
const pick = (xs) => xs[Math.floor(rand() * xs.length)];
const polite = [
    'can you {t}?',
    'please {t}',
    'could you {t} for me?',
    'I want to {t}',
    'I need to {t}',
    'help me {t}',
    '{t} pls',
];
const question = ['how do I {t}?', 'is it possible to {t}?', 'how can I {t}?'];
function typo(text) {
    const words = text.split(' ');
    const at = words.map((w, i) => (/^[a-z]{5,}$/i.test(w) ? i : -1)).filter((i) => i >= 0);
    if (!at.length) return text.toLowerCase().replace(/[?.!]$/, '');
    const i = pick(at);
    const w = words[i];
    const k = 1 + Math.floor(rand() * (w.length - 2));
    words[i] = pick([
        w.slice(0, k) + w[k + 1] + w[k] + w.slice(k + 2), // swap
        w.slice(0, k) + w.slice(k + 1), // drop
        w.slice(0, k) + w[k] + w.slice(k), // double
    ]);
    return words.join(' ').toLowerCase();
}
const fill = (pattern, t) => pattern.replace('{t}', t.replace(/[?.!]$/, ''));
function variant(text) {
    const asked = text.endsWith('?') || /^(what|how|which|why|is|are|who)\b/i.test(text);
    const r = rand();
    if (r < 0.4) return { style: 'typo', text: typo(text) };
    if (asked) return { style: 'lower', text: text.toLowerCase() };
    if (r < 0.75) return { style: 'polite', text: fill(pick(polite), text) };
    return { style: 'question', text: fill(pick(question), text) };
}

const call = ([name, args]) => ({ name, args });
const bases = [
    ...single.map(([text, name, args, ...alts]) => ({
        kind: 'single',
        text,
        answers: [[{ name, args }], ...alts.map((a) => [call(a)])],
    })),
    ...none.map((text) => ({ kind: 'none', text, answers: [[]] })),
    ...chains.map(([text, ...answers]) => ({
        kind: 'chain',
        text,
        answers: answers.map((a) => a.map(call)),
    })),
];
const tests = [];
for (const base of bases) {
    const { kind, answers } = base;
    const values = answers.some((a) => a.some((c) => Object.keys(c.args).length > 0));
    tests.push({ kind, style: 'plain', values, text: base.text, answers });
    // Nearly half of the requests get a second wording: ~500 in all
    if (rand() < 0.45) tests.push({ kind, ...variant(base.text), values, answers });
}
const out = tests.map((t, i) => ({ id: i + 1, ...t }));
writeFileSync(
    new URL('../src/dev/model-bench/tests.json', import.meta.url),
    JSON.stringify(out, null, 1) + '\n',
);
const count = (key) =>
    Object.entries(Object.groupBy(out, (t) => t[key]))
        .map(([k, v]) => `${k} ${v.length}`)
        .join(', ');
console.log(`${out.length} tests — ${count('kind')} — ${count('style')}`);
