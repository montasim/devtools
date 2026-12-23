const NS =
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PART = 'application/vnd.openxmlformats-officedocument.presentationml';
const TREE =
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

export const relations = (list: [string, string, string][]) =>
    `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list
        .map(
            ([id, type, target]) =>
                `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`,
        )
        .join('')}</Relationships>`;

const color = (name: string, hex: string) => `<a:${name}><a:srgbClr val="${hex}"/></a:${name}>`;
const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
const stroke = (width: number) =>
    `<a:ln w="${width}" cap="flat" cmpd="sng" algn="ctr">${fill}<a:prstDash val="solid"/></a:ln>`;
const effect = '<a:effectStyle><a:effectLst/></a:effectStyle>';
const font = '<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>';

const THEME = `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Plain"><a:themeElements><a:clrScheme name="Plain">${[
    ['dk1', '000000'],
    ['lt1', 'FFFFFF'],
    ['dk2', '1F2937'],
    ['lt2', 'E5E7EB'],
    ['accent1', '2563EB'],
    ['accent2', 'EA580C'],
    ['accent3', '64748B'],
    ['accent4', 'D97706'],
    ['accent5', '0EA5E9'],
    ['accent6', '16A34A'],
    ['hlink', '2563EB'],
    ['folHlink', '7C3AED'],
]
    .map(([name, hex]) => color(name, hex))
    .join(
        '',
    )}</a:clrScheme><a:fontScheme name="Plain"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme><a:fmtScheme name="Plain"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${stroke(6350)}${stroke(12700)}${stroke(19050)}</a:lnStyleLst><a:effectStyleLst>${effect.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;

const MASTER = `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree>${TREE}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`;

const LAYOUT = `${HEAD}<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>${TREE}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;

export const slideXml = (shapes: string) =>
    `${HEAD}<p:sld ${NS}><p:cSld><p:spTree>${TREE}${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;

export function deckParts(
    slides: { xml: string; picture?: { name: string; blob: Blob } }[],
    size: { width: number; height: number },
    title: string,
) {
    const text = (path: string, data: string) => ({ path, data: new Blob([data]) });
    const numbers = slides.map((_, index) => index + 1);
    const types = `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/ppt/presentation.xml" ContentType="${PART}.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${PART}.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${PART}.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${numbers
        .map(
            (n) =>
                `<Override PartName="/ppt/slides/slide${n}.xml" ContentType="${PART}.slide+xml"/>`,
        )
        .join('')}</Types>`;
    const deck = `${HEAD}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${numbers
        .map((n) => `<p:sldId id="${255 + n}" r:id="rId${n + 2}"/>`)
        .join(
            '',
        )}</p:sldIdLst><p:sldSz cx="${size.width}" cy="${size.height}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;
    const core = `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${title}</dc:title></cp:coreProperties>`;
    const base = relations([['rId1', 'officeDocument', 'ppt/presentation.xml']]).replace(
        '</Relationships>',
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>',
    );
    return [
        text('[Content_Types].xml', types),
        text('_rels/.rels', base),
        text('docProps/core.xml', core),
        text('ppt/presentation.xml', deck),
        text(
            'ppt/_rels/presentation.xml.rels',
            relations([
                ['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'],
                ['rId2', 'theme', 'theme/theme1.xml'],
                ...numbers.map((n): [string, string, string] => [
                    `rId${n + 2}`,
                    'slide',
                    `slides/slide${n}.xml`,
                ]),
            ]),
        ),
        text('ppt/theme/theme1.xml', THEME),
        text('ppt/slideMasters/slideMaster1.xml', MASTER),
        text(
            'ppt/slideMasters/_rels/slideMaster1.xml.rels',
            relations([
                ['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'],
                ['rId2', 'theme', '../theme/theme1.xml'],
            ]),
        ),
        text('ppt/slideLayouts/slideLayout1.xml', LAYOUT),
        text(
            'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
            relations([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]),
        ),
        ...slides.flatMap(({ xml, picture }, index) => [
            text(`ppt/slides/slide${index + 1}.xml`, xml),
            text(
                `ppt/slides/_rels/slide${index + 1}.xml.rels`,
                relations([
                    ['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'],
                    ...(picture
                        ? [
                              ['rId2', 'image', `../media/${picture.name}`] as [
                                  string,
                                  string,
                                  string,
                              ],
                          ]
                        : []),
                ]),
            ),
            ...(picture ? [{ path: `ppt/media/${picture.name}`, data: picture.blob }] : []),
        ]),
    ];
}
