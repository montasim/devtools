const BOXES = [
    'input[data-slot=command-search]',
    'main input[data-slot=search-box]',
    'input[data-slot=search-box]',
];

export function focusSearchBox() {
    if (document.querySelector('[data-slot=dialog-content],[data-slot=sheet-content]'))
        return false;
    const box = BOXES.flatMap((boxes) => [
        ...document.querySelectorAll<HTMLInputElement>(boxes),
    ]).find((input) => input.checkVisibility());
    if (!box) return false;
    box.focus();
    box.select();
    return true;
}
