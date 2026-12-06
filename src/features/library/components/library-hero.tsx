import { LibraryArt, PageHero } from '@/features/api/components/page-art';

export function LibraryHero() {
    return (
        <PageHero
            title="Library"
            lede="Your saved work, shared links and recent activity are kept in this browser."
            art={<LibraryArt />}
        />
    );
}
