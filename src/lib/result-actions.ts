export type ResultActions = {
    toolId?: string;
    title: string;
    formats: { label: string; onSelect?: () => void }[];
    save?: () => void;
    share?: () => void;
    secret: boolean;
    text?: string;
};

let current: ResultActions | undefined;

export const setResultActions = (actions: ResultActions | undefined) => {
    current = actions;
};

export const resultActions = () => current;

export const resultTextOr = (shown: () => string) => current?.text ?? shown();

export const copyAs = (text: string, form: string) =>
    form === 'Markdown code block'
        ? `\`\`\`\n${text}\n\`\`\``
        : form === 'JSON string'
          ? JSON.stringify(text)
          : form === 'Quoted lines'
            ? text
                  .split('\n')
                  .map((line) => `> ${line}`)
                  .join('\n')
            : text;

export const COPY_FORMS = ['Plain text', 'Markdown code block', 'JSON string', 'Quoted lines'];

console.assert(copyAs('a\nb', 'Quoted lines') === '> a\n> b', 'lines are quoted');
console.assert(copyAs('say "hi"', 'JSON string') === '"say \\"hi\\""', 'JSON strings are escaped');
