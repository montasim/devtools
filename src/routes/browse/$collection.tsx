import { createFileRoute, notFound } from '@tanstack/react-router';

import { CollectionPage } from '@/features/catalog/collection-page';
import { COLLECTIONS, collectionCount, isCollectionId } from '@/features/catalog/collections';

export const Route = createFileRoute('/browse/$collection')({
    loader: ({ params }) => {
        if (!isCollectionId(params.collection)) throw notFound();
        return params.collection;
    },
    head: ({ loaderData }) =>
        loaderData
            ? {
                  meta: [
                      { title: COLLECTIONS[loaderData].title + ' · DevTools' },
                      {
                          name: 'description',
                          content:
                              'Browse ' +
                              collectionCount(loaderData) +
                              ' DevTools workflows. ' +
                              COLLECTIONS[loaderData].description,
                      },
                  ],
              }
            : {},
    component: BrowseRoute,
});

function BrowseRoute() {
    const id = Route.useLoaderData();
    return <CollectionPage key={id} id={id} />;
}
