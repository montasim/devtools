# JellyKit design tools in DevTools

All 45 entries in the [JellyKit Design catalog](https://jellykit.site/design/) map to DevTools routes. The new tasks live in Design tools and use the shared DevTools workspace, search, Guide, Copy and Download controls.

| JellyKit entry              | DevTools route                      | Coverage                                                                          |
| --------------------------- | ----------------------------------- | --------------------------------------------------------------------------------- |
| Color Picker                | `/tools/color/picker`               | Extended existing picker with HSV input and output                                |
| Palette Generator           | `/tools/color/palette`              | Extended existing harmonies and full scale with dedicated tints and darker shades |
| Gradient Generator          | `/tools/design/gradient`            | Added                                                                             |
| Shadow Generator            | `/tools/design/shadow`              | Added                                                                             |
| Border Radius               | `/tools/design/border-radius`       | Added                                                                             |
| Contrast Checker            | `/tools/design/contrast`            | Added                                                                             |
| Type Scale                  | `/tools/design/type-scale`          | Added                                                                             |
| Font Pairing                | `/tools/design/font-pairing`        | Added with local system font stacks                                               |
| Font Preview                | `/tools/design/font-preview`        | Added for local font files                                                        |
| SVG Viewer                  | `/tools/svg-optimizer/preview`      | Existing                                                                          |
| SVG Optimizer               | `/tools/svg-optimizer/optimize`     | Existing                                                                          |
| SVG to PNG                  | `/tools/design/svg-to-png`          | Added exact-size PNG export                                                       |
| SVG Inspector               | `/tools/design/svg-inspector`       | Added                                                                             |
| Spacing Calculator          | `/tools/design/spacing`             | Added                                                                             |
| Text Shadow Generator       | `/tools/design/text-shadow`         | Added                                                                             |
| Glassmorphism Generator     | `/tools/design/glassmorphism`       | Added                                                                             |
| Neumorphism Generator       | `/tools/design/neumorphism`         | Added                                                                             |
| Neo-Brutalism Generator     | `/tools/design/neo-brutalism`       | Added                                                                             |
| CSS Button Generator        | `/tools/design/button`              | Added                                                                             |
| CSS Blob Generator          | `/tools/design/blob`                | Added                                                                             |
| CSS Noise Generator         | `/tools/design/css-noise`           | Added                                                                             |
| CSS clamp() Generator       | `/tools/design/clamp`               | Added                                                                             |
| Responsive Font Calculator  | `/tools/design/responsive-font`     | Added                                                                             |
| Color Blindness Simulator   | `/tools/design/color-blindness`     | Added palette and image simulation                                                |
| Background Generator        | `/tools/design/background`          | Added                                                                             |
| Mesh Gradient Generator     | `/tools/design/mesh-gradient`       | Added                                                                             |
| Pattern Generator           | `/tools/design/pattern`             | Added                                                                             |
| Noise Texture Generator     | `/tools/design/noise-texture`       | Added                                                                             |
| CSS Pattern Generator       | `/tools/design/css-pattern`         | Added                                                                             |
| px ⇄ rem / em Converter     | `/tools/css-units/convert`          | Existing                                                                          |
| Viewport Unit Calculator    | `/tools/css-units/convert`          | Existing vw, vh, vmin and vmax conversion                                         |
| 8px Grid Calculator         | `/tools/design/grid`                | Added                                                                             |
| Golden Ratio Calculator     | `/tools/design/golden-ratio`        | Added                                                                             |
| Image Color Extractor       | `/tools/image/palette`              | Existing dominant-color display                                                   |
| Palette from Image          | `/tools/image/palette`              | Existing CSS, Tailwind and JSON palette                                           |
| Favicon Generator           | `/tools/image/favicon`              | Existing logo-to-favicon workflow                                                 |
| Letter / Emoji Favicon      | `/tools/design/letter-favicon`      | Added                                                                             |
| Sprite Sheet Generator      | `/tools/design/sprite-sheet`        | Added PNG, CSS, JSON and ZIP exports                                              |
| Placeholder Image Generator | `/tools/design/placeholder`         | Added PNG, JPEG, WebP and SVG exports                                             |
| CSS Formatter               | `/tools/css/format`                 | Existing                                                                          |
| CSS Playground              | `/tools/web-playground/live-editor` | Existing HTML and CSS live preview                                                |
| Code to Image               | `/tools/design/code-image`          | Added PNG and SVG exports                                                         |
| Lorem Ipsum                 | `/tools/lorem/generate`             | Existing                                                                          |
| Aspect Ratio Calculator     | `/tools/design/aspect-ratio`        | Added                                                                             |
| DPI & Print Size            | `/tools/design/dpi`                 | Added                                                                             |

Font previews and image inputs stay in the browser. The Design API exposes CSS, calculations and generated SVG, with raster and archive exports built by the browser. Font Pairing previews browser-available system fonts. The SVG Inspector reports features to review and displays markup in image mode.
