export function withTone(emoji: string, tone: string) {
    if (!tone) return emoji;
    const [first = '', ...rest] = [...emoji];
    return first + tone + (rest[0] === '\uFE0F' ? rest.slice(1) : rest).join('');
}

console.assert(
    withTone('✌️', '\u{1F3FB}') === '✌\u{1F3FB}' &&
        withTone('🙅‍♂️', '\u{1F3FD}') === '🙅\u{1F3FD}‍♂️' &&
        withTone('👍', '') === '👍',
    'the skin tone follows the first character, replacing its variation selector',
);
