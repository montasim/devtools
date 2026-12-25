import { useId } from 'react';

import { AboutBlock, AboutCard, AboutCardBadge, AboutCards } from '@/components/ui/about-section';
import { FaqScene } from '@/components/ui/art-faq';
import { ArtRow, GroupGlyph, HomeSection, HomeSectionTitle } from '@/components/ui/launcher';
import { HOME_FAQ } from '@/lib/home-faq';
import { t } from '@/lib/language';

export function HomeFaqSection() {
    const id = useId().replace(/[^a-zA-Z0-9]/g, '');
    return (
        <AboutBlock>
            <HomeSection
                title={<HomeSectionTitle size="large">{t('Questions')}</HomeSectionTitle>}
            />
            <AboutCards>
                {HOME_FAQ.map((item, at) => (
                    <AboutCard
                        key={item.question}
                        art={
                            item.scene ? (
                                <FaqScene kind={item.scene} uid={id} />
                            ) : (
                                <ArtRow>
                                    {item.glyphs?.map((glyph) => (
                                        <GroupGlyph key={glyph.hue} {...glyph} size={48} />
                                    ))}
                                </ArtRow>
                            )
                        }
                        hue={item.hue}
                        badge={
                            <AboutCardBadge
                                icon={item.icon}
                                number={at + 1}
                                label={String(at + 1).padStart(2, '0')}
                            />
                        }
                        title={item.question}
                        span={at === 0 ? 'feature' : at === HOME_FAQ.length - 1 ? 'fill' : 'one'}
                    >
                        {t(item.answer)}
                    </AboutCard>
                ))}
            </AboutCards>
        </AboutBlock>
    );
}
