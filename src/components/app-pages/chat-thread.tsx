import { File01Icon, Image01Icon, LinkSquare02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { Fragment } from 'react';

import { Button } from '@/components/ui/button';
import {
    ChatBubble,
    ChatCard,
    ChatFileChip,
    ChatLayout,
    ChatScrollAnchor,
    ChatText,
    type ChatAttachment,
} from '@/components/ui/chat';
import { findTool, matchTools } from '@/lib/catalog';
import type { StoredMessage } from '@/stores/chats';

export function chatMessage(text: string, files: ChatAttachment[]): StoredMessage {
    return {
        id: crypto.randomUUID(),
        text,
        files,
        time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        hits: matchTools(text || files.map((file) => file.label).join(' ')).map(
            (hit) => hit.tool.id,
        ),
    };
}

export function ChatThread({ messages }: { messages: StoredMessage[] }) {
    const navigate = useNavigate();
    return messages.map((message) => {
        const hits = message.hits.flatMap((id) => findTool(id) ?? []);
        return (
            <Fragment key={message.id}>
                <ChatBubble text={message.text} time={message.time}>
                    {message.files.length ? (
                        <ChatLayout kind="actions">
                            {message.files.map((file) => (
                                <ChatFileChip
                                    key={file.id}
                                    icon={file.image ? Image01Icon : File01Icon}
                                >
                                    {file.label}
                                </ChatFileChip>
                            ))}
                        </ChatLayout>
                    ) : null}
                </ChatBubble>
                <ChatCard>
                    {hits.length ? (
                        <>
                            <ChatText kind="muted">Tools that fit this request:</ChatText>
                            <ChatLayout kind="actions">
                                {hits.map((hit) => (
                                    <Button
                                        key={hit.tool.id}
                                        size="sm"
                                        onClick={() =>
                                            void navigate({
                                                to: '/tools/$toolId',
                                                params: { toolId: hit.tool.id },
                                            })
                                        }
                                    >
                                        <HugeiconsIcon icon={LinkSquare02Icon} />
                                        {hit.tool.name}
                                    </Button>
                                ))}
                            </ChatLayout>
                        </>
                    ) : (
                        <ChatText kind="muted">
                            No tool matches that yet. Say what to do with it, such as compress,
                            merge or convert.
                        </ChatText>
                    )}
                </ChatCard>
                <ChatScrollAnchor />
            </Fragment>
        );
    });
}
