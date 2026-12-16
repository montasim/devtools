import { EXPLORE_GROUPS, wideGroups } from '@/components/app-pages/home-data';
import {
    Bento,
    GroupCardLoading,
    HomeColumn,
    HomeHero,
    HomeSplit,
    LoadingSection,
    RecentCardLoading,
    RecentRow,
    Shimmer,
    ShimmerRow,
} from '@/components/ui/launcher';

const CARDS = ['a', 'b', 'c', 'd', 'e'];

export function HomeLoading({ phone, large }: { phone: boolean; large: boolean }) {
    const wide = wideGroups(large);
    return (
        <HomeColumn large={large}>
            <HomeHero>
                <Shimmer width="240px" height={28} />
                <Shimmer width={phone ? '70%' : '40%'} height={phone ? 34 : 52} />
                <Shimmer width={phone ? '100%' : '680px'} height={56} />
                <ShimmerRow>
                    <Shimmer width="130px" height={28} />
                    <Shimmer width="110px" height={28} />
                    <Shimmer width="110px" height={28} />
                </ShimmerRow>
                {phone ? null : <Shimmer width="340px" height={28} />}
            </HomeHero>
            <LoadingSection>
                <Shimmer width="180px" height={16} />
            </LoadingSection>
            <RecentRow layout={large ? 'five' : 'grid'}>
                {CARDS.slice(0, phone ? 2 : large ? 5 : 4).map((card) => (
                    <RecentCardLoading key={card} />
                ))}
            </RecentRow>
            <LoadingSection>
                <Shimmer width="120px" height={16} />
            </LoadingSection>
            <HomeSplit columns={phone ? 'one' : 'two'}>
                <Shimmer width="100%" height={74} />
                {phone ? null : <Shimmer width="100%" height={74} />}
            </HomeSplit>
            <LoadingSection>
                <Shimmer width="160px" height={16} />
            </LoadingSection>
            <Bento columns={phone ? 'two' : large ? 'five' : 'four'}>
                {EXPLORE_GROUPS.map((tile) => (
                    <GroupCardLoading
                        key={tile}
                        wide={wide.includes(tile)}
                        compact={phone && !wide.includes(tile)}
                    />
                ))}
            </Bento>
        </HomeColumn>
    );
}
