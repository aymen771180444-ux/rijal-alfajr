import { RotateCcw } from 'lucide-react';
import {
  BackButton,
  ContactLinks,
  Faq,
  ListGroup,
  ListRow,
  NavBar,
  TextBlock,
  type CoachStep,
} from '@rijal/ui';
import { useTranslation } from '../lib/useTranslation';

/** Device flag: the family tour was finished or skipped (C-15). */
export const FAMILY_TOUR_KEY = 'rijal.tour.family';

const FAQ_COUNT = 8;
const ABOUT_COUNT = 5;

/** First-use tour of the home screen: one sentence per main button (C-15). */
export function familyTourSteps(t: (k: string) => string): CoachStep[] {
  return [
    { target: 'streak', text: t('family.tour.streak') },
    { target: 'week', text: t('family.tour.week') },
    { target: 'scan-button', text: t('family.tour.scan') },
    { target: 'guardian-gear', text: t('family.tour.guardian') },
    { target: 'help-button', text: t('family.tour.help') },
  ];
}

/** Help / FAQ, About us and Contact links (C-15), for a parent. */
export function HelpScreen({
  onBack,
  onReplayTour,
}: {
  onBack: () => void;
  onReplayTour: () => void;
}) {
  const { t } = useTranslation();
  const faq = Array.from({ length: FAQ_COUNT }, (_, i) => ({
    q: t(`family.faq.q${i + 1}`),
    a: t(`family.faq.a${i + 1}`),
  }));
  const about = Array.from({ length: ABOUT_COUNT }, (_, i) => t(`info.about.p${i + 1}`));
  return (
    <main className="screen list-screen" data-testid="help-screen">
      <NavBar
        className="bleed"
        leading={<BackButton label={t('family.scan.back')} onClick={onBack} testId="help-back" />}
        title={t('info.title')}
      />
      <Faq header={t('info.faq')} items={faq} />
      <ContactLinks header={t('info.contact')} footer={t('info.contactFooter')} />
      <TextBlock header={t('info.about')} paragraphs={about} testId="about" />
      <ListGroup>
        <ListRow
          icon={<RotateCcw size={18} strokeWidth={2} />}
          title={t('info.replayTour')}
          tone="tint"
          onClick={onReplayTour}
          testId="replay-tour"
        />
      </ListGroup>
    </main>
  );
}
