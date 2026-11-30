import { SiteFooter } from '@/components/layout/site-footer';
import { useScrollReveal } from '@/hooks/use-scroll-reveal';

import { ContinueSection } from './continue-section';
import { Hero } from './hero';
import { HowItWorks, WhySection } from './info-sections';
import { ToolsSection } from './tools-section';

/** The landing page (prototype json/home.html). Only this area scrolls, so the scrollbar starts below the header. */
export function HomePage() {
    const ref = useScrollReveal<HTMLElement>();
    return (
        <main
            ref={ref}
            id="main"
            data-motion
            className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
        >
            <Hero />
            <ContinueSection />
            <ToolsSection />
            <HowItWorks />
            <WhySection />
            <SiteFooter />
        </main>
    );
}
