import { createFileRoute, notFound } from '@tanstack/react-router';

import ReferenceTopicPage from '@/components/app-pages/reference-topic-page';
import { pageHead } from '@/lib/page-head';
import { findTopic } from '@/lib/reference';

export const Route = createFileRoute('/reference/$topicId')({
    beforeLoad: ({ params }) => {
        if (!findTopic(params.topicId)) throw notFound();
    },
    head: ({ params }) => {
        const topic = findTopic(params.topicId);
        return pageHead(topic?.label ?? 'Not found', `/reference/${params.topicId}`, topic?.detail);
    },
    component: ReferenceTopicRoute,
});

function ReferenceTopicRoute() {
    const { topicId } = Route.useParams();
    return <ReferenceTopicPage key={topicId} state="ready" topicId={topicId} />;
}
