export function paintAppearance(changes: Record<string, unknown>, deviceReduces: boolean) {
    const root = document.documentElement;
    const get = (name: string) => changes[`Appearance: ${name}`];
    const mark = (name: string, value: string | undefined) => {
        if (value === undefined) root.removeAttribute(`data-${name}`);
        else root.setAttribute(`data-${name}`, value);
    };
    const accent = get('Accent color') ?? get('Accent colour');
    const custom =
        typeof accent === 'string' && /^#[0-9a-f]{6}$/i.test(accent) && accent !== '#21804f';
    const ours = ['#3e63dd', '#8e4ec6', '#d6409f', '#e54d2e', '#ab6400'];
    mark('accent', custom ? (ours.includes(accent) ? '' : 'any') : undefined);
    if (custom) root.style.setProperty('--accent-colour', accent);
    else root.style.removeProperty('--accent-colour');
    const tint = get('Background color');
    const tinted = typeof tint === 'string' && /^#[0-9a-f]{6}$/i.test(tint) && tint !== '#ffffff';
    mark('tint', tinted ? '' : undefined);
    if (tinted) root.style.setProperty('--tint', tint);
    else root.style.removeProperty('--tint');
    const size = String(get('Interface size') ?? '100%').replace('%', '');
    mark('size', ['90', '110', '125'].includes(size) ? size : undefined);
    const appFont = String(get('Interface font') ?? '').toLowerCase();
    mark('app-font', ['system', 'serif', 'monospace'].includes(appFont) ? appFont : undefined);
    mark('density', get('Density') === 'Compact' ? 'compact' : undefined);
    mark('contrast', get('Contrast') === 'More' ? 'more' : undefined);
    mark(
        'group-colours',
        (get('Group colors') ?? get('Group colours')) === false ? 'off' : undefined,
    );
    const editor = (name: string) => changes[`Editors: ${name}`];
    const vary = (name: string, value: string | undefined) => {
        if (value === undefined) root.style.removeProperty(`--code-${name}`);
        else root.style.setProperty(`--code-${name}`, value);
    };
    const font = editor('Font');
    mark(
        'code-font',
        font === 'Fira Code' ? 'fira' : font === 'System mono' ? 'system' : undefined,
    );
    mark('code-numbers', editor('Line numbers') === false ? 'off' : undefined);
    const codeSize = parseInt(String(editor('Font size') ?? ''), 10);
    vary('size', codeSize ? `${Math.max(11, codeSize - 2)}px` : undefined);
    const leading = editor('Line height');
    vary('leading', leading === 'Tight' ? '1.45' : leading === 'Roomy' ? '2.05' : undefined);
    vary('ligatures', editor('Ligatures') === true ? 'normal' : undefined);
    const tab = String(editor('Tab size') ?? '');
    vary('tab', ['4', '8'].includes(tab) ? tab : undefined);
    const motion = get('Motion');
    mark('motion', motion === 'Full' || (motion !== 'Reduced' && !deviceReduces) ? 'on' : 'off');
}

export const APPEARANCE_SCRIPT = `try{var c=JSON.parse(localStorage.getItem('devtools.settings')||'{}');(${paintAppearance.toString()})((c.state&&c.state.changes)||{},matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){}`;

export const uiZoom = () =>
    typeof document === 'undefined'
        ? 1
        : Number(document.documentElement.dataset.size ?? 100) / 100;

export const motionAllowed = () =>
    typeof document !== 'undefined' && document.documentElement.dataset.motion === 'on';
