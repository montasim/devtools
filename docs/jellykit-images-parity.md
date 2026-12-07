# JellyKit Images coverage

DevTools maps the 99 [JellyKit Images entries](https://jellykit.site/images/) to 97 distinct workflows. Two pairs share a workflow for image palettes and color blindness simulation. The Images collection also includes the native Edit image workflow.

| JellyKit entry                | DevTools route                   | Coverage                          |
| ----------------------------- | -------------------------------- | --------------------------------- |
| Photo Editor                  | `/tools/image/photo-editor`      | Added                             |
| Screenshot Studio             | `/tools/image/screenshot-studio` | Added                             |
| Image Compressor              | `/tools/image/compress`          | Existing                          |
| Image Converter               | `/tools/image/convert`           | Existing                          |
| Image Resizer                 | `/tools/image/resize`            | Expanded with percentage resizing |
| Image Cropper                 | `/tools/image/crop`              | Added                             |
| Image Rotator                 | `/tools/image/rotate`            | Added                             |
| Image Metadata                | `/tools/image/exif`              | Existing                          |
| Remove Metadata               | `/tools/image/metadata-cleaner`  | Existing                          |
| Image Optimizer               | `/tools/image/optimize`          | Added                             |
| Batch Resize                  | `/tools/image/batch-resize`      | Added                             |
| Batch Converter               | `/tools/image/batch-convert`     | Added                             |
| Batch Compressor              | `/tools/image/batch-compress`    | Added                             |
| Blur & Redact                 | `/tools/image/redact`            | Existing                          |
| Image Pixelate                | `/tools/image/pixelate-region`   | Added                             |
| Image Splitter                | `/tools/image/split`             | Added                             |
| Image Combiner                | `/tools/image/combine`           | Added                             |
| Contact Sheet                 | `/tools/image/contact-sheet`     | Existing                          |
| Color Extractor               | `/tools/image/palette`           | Existing                          |
| Palette from Image            | `/tools/image/palette`           | Existing                          |
| Image Dimensions              | `/tools/image/dimensions`        | Added                             |
| Image Compare                 | `/tools/image/compare`           | Added                             |
| Image Watermark               | `/tools/image/watermark`         | Added                             |
| Image Filters                 | `/tools/image/filters`           | Added                             |
| Image Effects                 | `/tools/image/effects`           | Added                             |
| Grayscale Image               | `/tools/image/grayscale`         | Added                             |
| Sepia Filter                  | `/tools/image/sepia`             | Added                             |
| Invert Colors                 | `/tools/image/invert`            | Added                             |
| Duotone Effect                | `/tools/image/duotone`           | Added                             |
| Posterize Image               | `/tools/image/posterize`         | Added                             |
| Black & White Threshold       | `/tools/image/threshold`         | Added                             |
| Emboss Effect                 | `/tools/image/emboss`            | Added                             |
| Edge Detection                | `/tools/image/edges`             | Added                             |
| Photo to Pencil Sketch        | `/tools/image/sketch`            | Added                             |
| Halftone Generator            | `/tools/image/halftone`          | Added                             |
| Pixelate Image                | `/tools/image/pixelate`          | Added                             |
| Colorize Image                | `/tools/image/colorize`          | Added                             |
| Vignette                      | `/tools/image/vignette`          | Added                             |
| Film Grain                    | `/tools/image/grain`             | Added                             |
| Blur Image                    | `/tools/image/blur`              | Added                             |
| Sharpen Image                 | `/tools/image/sharpen`           | Added                             |
| Gamma Correction              | `/tools/image/gamma`             | Added                             |
| Hue Shift                     | `/tools/image/hue`               | Added                             |
| Solarize                      | `/tools/image/solarize`          | Added                             |
| Color Blindness Check (Image) | `/tools/design/color-blindness`  | Existing                          |
| Image Viewer                  | `/tools/image/viewer`            | Added                             |
| Rotate, Flip & Crop (Batch)   | `/tools/image/batch-transform`   | Added                             |
| Image Flipper                 | `/tools/image/flip`              | Added                             |
| Batch Rotate                  | `/tools/image/batch-rotate`      | Added                             |
| Batch Crop to Ratio           | `/tools/image/batch-crop`        | Added                             |
| Add Border & Frame            | `/tools/image/frame`             | Added                             |
| Rounded Corners               | `/tools/image/rounded`           | Added                             |
| Circle Crop                   | `/tools/image/circle`            | Added                             |
| Stitch Screenshots (Vertical) | `/tools/image/stitch-vertical`   | Added                             |
| Stitch Images (Side by Side)  | `/tools/image/stitch-horizontal` | Added                             |
| Browser Mockup                | `/tools/image/browser-frame`     | Added                             |
| macOS Window Frame            | `/tools/image/macos-frame`       | Added                             |
| Windows Window Frame          | `/tools/image/windows-frame`     | Added                             |
| Phone Mockup                  | `/tools/image/phone-frame`       | Added                             |
| Laptop Mockup                 | `/tools/image/laptop-frame`      | Added                             |
| JPG to PNG                    | `/tools/image/jpg-to-png`        | Added                             |
| PNG to JPG                    | `/tools/image/png-to-jpg`        | Added                             |
| JPG to WebP                   | `/tools/image/jpg-to-webp`       | Added                             |
| PNG to WebP                   | `/tools/image/png-to-webp`       | Added                             |
| WebP to JPG                   | `/tools/image/webp-to-jpg`       | Added                             |
| WebP to PNG                   | `/tools/image/webp-to-png`       | Added                             |
| AVIF to JPG                   | `/tools/image/avif-to-jpg`       | Added                             |
| AVIF to PNG                   | `/tools/image/avif-to-png`       | Added                             |
| BMP to PNG                    | `/tools/image/bmp-to-png`        | Added                             |
| GIF to PNG                    | `/tools/image/gif-to-png`        | Added                             |
| GIF Maker                     | `/tools/image/gif-maker`         | Added                             |
| Favicon Generator             | `/tools/image/favicon`           | Existing                          |
| Letter / Emoji Favicon        | `/tools/design/letter-favicon`   | Existing                          |
| Image to ICO                  | `/tools/image/ico`               | Added                             |
| App Icon Generator            | `/tools/image/app-icons`         | Added                             |
| Remove Solid Background       | `/tools/image/remove-background` | Added                             |
| Remove White Background       | `/tools/image/remove-white`      | Added                             |
| Signature Extractor           | `/tools/image/signature`         | Added                             |
| Green Screen Remover          | `/tools/image/green-screen`      | Added                             |
| Meme Generator                | `/tools/social/meme`             | Existing                          |
| Add Caption to Image          | `/tools/social/caption-image`    | Existing                          |
| Add Text to Image             | `/tools/image/add-text`          | Added                             |
| Image to ASCII Art            | `/tools/image/to-ascii`          | Existing                          |
| Sprite Sheet Generator        | `/tools/design/sprite-sheet`     | Existing                          |
| Placeholder Image Generator   | `/tools/design/placeholder`      | Existing                          |
| Image to Base64               | `/tools/base64/from-file`        | Existing                          |
| Batch Image Processor         | `/tools/image/batch`             | Existing                          |
| Images to PDF                 | `/tools/pdf/images-to-pdf`       | Dedicated workflow                |
| PDF to Images                 | `/tools/pdf/pages`               | Existing                          |
| Extract PDF Images            | `/tools/pdf/extract-images`      | Added                             |
| SVG to PNG                    | `/tools/design/svg-to-png`       | Existing                          |
| Color Blindness Simulator     | `/tools/design/color-blindness`  | Existing                          |
| Background Generator          | `/tools/design/background`       | Existing                          |
| Mesh Gradient Generator       | `/tools/design/mesh-gradient`    | Existing                          |
| Pattern Generator             | `/tools/design/pattern`          | Existing                          |
| Noise Texture Generator       | `/tools/design/noise-texture`    | Existing                          |
| CSS Pattern Generator         | `/tools/design/css-pattern`      | Existing                          |
| GIF Frame Extractor           | `/tools/image/gif-frames`        | Added                             |
| Webcam Photo                  | `/tools/image/webcam`            | Added                             |

File inputs, previews, camera frames and downloads stay in the browser. Batch, GIF and PDF exports have browser memory limits shown when exceeded. PDF extraction exports supported embedded raster images as PNG. Use PDF to Images for vector artwork or a visual copy of a complete page.
