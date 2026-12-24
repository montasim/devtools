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
    mark('accent', custom ? '' : undefined);
    if (custom) root.style.setProperty('--accent-colour', accent);
    else root.style.removeProperty('--accent-colour');
    const size = String(get('Interface size') ?? '100%').replace('%', '');
    mark('size', ['90', '110', '125'].includes(size) ? size : undefined);
    mark('density', get('Density') === 'Compact' ? 'compact' : undefined);
    mark('contrast', get('Contrast') === 'More' ? 'more' : undefined);
    mark(
        'group-colours',
        (get('Group colors') ?? get('Group colours')) === false ? 'off' : undefined,
    );
    const motion = get('Motion');
    mark('motion', motion === 'Full' || (motion !== 'Reduced' && !deviceReduces) ? 'on' : 'off');
}

export const APPEARANCE_SCRIPT = `try{var c=JSON.parse(localStorage.getItem('devtools.settings')||'{}');(${paintAppearance.toString()})((c.state&&c.state.changes)||{},matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){}`;

export const motionAllowed = () =>
    typeof document !== 'undefined' && document.documentElement.dataset.motion === 'on';
