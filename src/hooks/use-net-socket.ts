import { useEffect, useRef, useState } from 'react';

import { problemOf } from '@/hooks/use-tool-run';
import { openSocket, socketReport, type SocketEntry } from '@/tools/dev-net/live';

type Session = {
    url: string;
    began: number;
    entries: SocketEntry[];
    problem?: ReturnType<typeof problemOf>;
};

const KEPT = 1000;

export function useNetSocket() {
    const socket = useRef<ReturnType<typeof openSocket> | undefined>(undefined);
    const [session, setSession] = useState<Session>();
    useEffect(() => () => socket.current?.close(), []);
    const connect = (url: string) => {
        socket.current?.close();
        const began = Date.now();
        const current = (last: Session | undefined): last is Session => last?.began === began;
        setSession({ url, began, entries: [] });
        try {
            socket.current = openSocket(
                url,
                (entry) =>
                    setSession((last) =>
                        current(last)
                            ? { ...last, entries: [...last.entries, entry].slice(-KEPT) }
                            : last,
                    ),
                (error) =>
                    setSession((last) =>
                        current(last) ? { ...last, problem: problemOf(error) } : last,
                    ),
            );
        } catch (error) {
            setSession({ url, began, entries: [], problem: problemOf(error) });
        }
    };
    const opened = session?.entries.some((entry) => entry.kind === 'open') ?? false;
    const closed = session?.entries.some((entry) => entry.kind === 'closed') ?? false;
    return {
        connect,
        send: (text: string) => socket.current?.send(text),
        close: () => socket.current?.close(),
        problem: session?.problem,
        report:
            session && opened
                ? socketReport(session.url, session.entries, session.began)
                : undefined,
        status: !session
            ? ('idle' as const)
            : session.problem
              ? ('failed' as const)
              : closed
                ? ('closed' as const)
                : opened
                  ? ('open' as const)
                  : ('connecting' as const),
    };
}
