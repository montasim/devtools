import { SiteFooter } from '@/components/layout/site-footer';
import { useScrollReveal } from '@/hooks/use-scroll-reveal';

import { Categories, Closing, Features, FormatStrip, LandingHero, Steps } from './landing';

/**
 * The landing page: what this is and why it's good, then the ways in. The tools themselves live
 * on /tools. Only this area scrolls, so the scrollbar starts below the header.
 */
export function HomePage() {
    const ref = useScrollReveal<HTMLElement>();
    return (
        <main
            ref={ref}
            id="main"
            data-motion
            className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
        >
            <LandingHero />
            <FormatStrip />
            <Features />
            <Categories />
            <Steps />
            <Closing />
            <SiteFooter />
        </main>
    );
}
