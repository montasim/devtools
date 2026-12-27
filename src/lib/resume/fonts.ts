import type { FontName } from '@/lib/resume/templates';

type Style = 'normal' | 'bold' | 'italic';
type Url = () => Promise<{ default: string }>;
export type Face = { family: string; style: Style; bytes: ArrayBuffer };

const FILES: Record<FontName, Record<Style, Url>> = {
    'Source Serif': {
        normal: () =>
            import('@expo-google-fonts/source-serif-4/400Regular/SourceSerif4_400Regular.ttf?url'),
        bold: () =>
            import('@expo-google-fonts/source-serif-4/700Bold/SourceSerif4_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/source-serif-4/400Regular_Italic/SourceSerif4_400Regular_Italic.ttf?url'),
    },
    'EB Garamond': {
        normal: () =>
            import('@expo-google-fonts/eb-garamond/400Regular/EBGaramond_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/eb-garamond/700Bold/EBGaramond_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/eb-garamond/400Regular_Italic/EBGaramond_400Regular_Italic.ttf?url'),
    },
    Merriweather: {
        normal: () =>
            import('@expo-google-fonts/merriweather/400Regular/Merriweather_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/merriweather/700Bold/Merriweather_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/merriweather/400Regular_Italic/Merriweather_400Regular_Italic.ttf?url'),
    },
    Lora: {
        normal: () => import('@expo-google-fonts/lora/400Regular/Lora_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/lora/700Bold/Lora_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/lora/400Regular_Italic/Lora_400Regular_Italic.ttf?url'),
    },
    'Crimson Pro': {
        normal: () =>
            import('@expo-google-fonts/crimson-pro/400Regular/CrimsonPro_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/crimson-pro/700Bold/CrimsonPro_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/crimson-pro/400Regular_Italic/CrimsonPro_400Regular_Italic.ttf?url'),
    },
    'Cormorant Garamond': {
        normal: () =>
            import('@expo-google-fonts/cormorant-garamond/400Regular/CormorantGaramond_400Regular.ttf?url'),
        bold: () =>
            import('@expo-google-fonts/cormorant-garamond/700Bold/CormorantGaramond_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/cormorant-garamond/400Regular_Italic/CormorantGaramond_400Regular_Italic.ttf?url'),
    },
    'Liberation Serif': {
        normal: () => import('@expo-google-fonts/tinos/400Regular/Tinos_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/tinos/700Bold/Tinos_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/tinos/400Regular_Italic/Tinos_400Regular_Italic.ttf?url'),
    },
    'Source Sans': {
        normal: () =>
            import('@expo-google-fonts/source-sans-3/400Regular/SourceSans3_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/source-sans-3/700Bold/SourceSans3_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/source-sans-3/400Regular_Italic/SourceSans3_400Regular_Italic.ttf?url'),
    },
    Inter: {
        normal: () => import('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/inter/400Regular_Italic/Inter_400Regular_Italic.ttf?url'),
    },
    Roboto: {
        normal: () => import('@expo-google-fonts/roboto/400Regular/Roboto_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/roboto/700Bold/Roboto_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/roboto/400Regular_Italic/Roboto_400Regular_Italic.ttf?url'),
    },
    'Open Sans': {
        normal: () => import('@expo-google-fonts/open-sans/400Regular/OpenSans_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/open-sans/700Bold/OpenSans_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/open-sans/400Regular_Italic/OpenSans_400Regular_Italic.ttf?url'),
    },
    Montserrat: {
        normal: () =>
            import('@expo-google-fonts/montserrat/400Regular/Montserrat_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/montserrat/700Bold/Montserrat_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/montserrat/400Regular_Italic/Montserrat_400Regular_Italic.ttf?url'),
    },
    'IBM Plex Sans': {
        normal: () =>
            import('@expo-google-fonts/ibm-plex-sans/400Regular/IBMPlexSans_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/ibm-plex-sans/700Bold/IBMPlexSans_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/ibm-plex-sans/400Regular_Italic/IBMPlexSans_400Regular_Italic.ttf?url'),
    },
    'Liberation Sans': {
        normal: () => import('@expo-google-fonts/arimo/400Regular/Arimo_400Regular.ttf?url'),
        bold: () => import('@expo-google-fonts/arimo/700Bold/Arimo_700Bold.ttf?url'),
        italic: () =>
            import('@expo-google-fonts/arimo/400Regular_Italic/Arimo_400Regular_Italic.ttf?url'),
    },
};

const STYLES = ['normal', 'bold', 'italic'] as const;

const kept = new Map<string, Promise<ArrayBuffer>>();

function bytesOf(name: FontName, style: Style) {
    const key = `${name} ${style}`;
    const known = kept.get(key);
    if (known) return known;
    const found = FILES[name][style]()
        .then(({ default: url }) => fetch(url))
        .then((answer) => {
            if (!answer.ok) throw new Error('A font didn’t load. Check the connection.');
            return answer.arrayBuffer();
        });
    found.catch(() => kept.delete(key));
    kept.set(key, found);
    return found;
}

const isFont = (name: string): name is FontName => Object.hasOwn(FILES, name);

export async function loadFonts(doc: Document, vars: string): Promise<Face[]> {
    const names = [...new Set([...vars.matchAll(/'Resume ([^']+)'/g)].map((found) => found[1]))]
        .filter((name) => name !== undefined)
        .filter(isFont);
    const faces = await Promise.all(
        names.flatMap((name) =>
            STYLES.map(async (style) => ({
                family: `Resume ${name}`,
                style,
                bytes: await bytesOf(name, style),
            })),
        ),
    );
    const view = doc.defaultView as (Window & typeof globalThis) | null;
    if (!view) return faces;
    const loaded = new Set([...doc.fonts].map((one) => `${one.family} ${one.weight} ${one.style}`));
    await Promise.all(
        faces.map(async ({ family, style, bytes }) => {
            const weight = style === 'bold' ? '700' : '400';
            const slant = style === 'italic' ? 'italic' : 'normal';
            const names = [family, `"${family}"`].map((one) => `${one} ${weight} ${slant}`);
            if (names.some((one) => loaded.has(one))) return;
            const face = new view.FontFace(family, bytes, { weight, style: slant });
            doc.fonts.add(await face.load());
        }),
    );
    return faces;
}
