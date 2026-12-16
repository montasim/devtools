import type { ReactNode } from 'react';

type Children = { children: ReactNode };

function Prose({ children }: Children) {
    return (
        <article className="min-h-0 flex-1 overflow-auto bg-card px-[22px] py-[18px] text-foreground">
            {children}
        </article>
    );
}

function ProseTitle({ children }: Children) {
    return <h1 className="text-[20px] leading-[1.4] font-semibold">{children}</h1>;
}

function ProseHeading({ children }: Children) {
    return <h2 className="mt-2.5 mb-1 font-semibold">{children}</h2>;
}

function ProseList({ items }: { items: ReactNode[] }) {
    return (
        <ul className="m-0 list-disc pl-[18px]">
            {items.map((item, index) => (
                <li key={index}>{item}</li>
            ))}
        </ul>
    );
}

function ProseParagraph({ children }: Children) {
    return <p className="mt-2">{children}</p>;
}

function ProseStrong({ children }: Children) {
    return <strong className="font-semibold">{children}</strong>;
}

function ProseLink({ children }: Children) {
    return <a className="cursor-pointer text-primary">{children}</a>;
}

export { Prose, ProseHeading, ProseLink, ProseList, ProseParagraph, ProseStrong, ProseTitle };
