import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleHelp, FlaskConical, LifeBuoy, RotateCcw } from 'lucide-react';
import {
  ContactLinks,
  Faq,
  IconButton,
  ListGroup,
  ListRow,
  Sheet,
  TextBlock,
  useSheetClose,
  type CoachStep,
} from '@rijal/ui';

/** Device flag: the mosque tour was finished or skipped (C-15). */
export const MOSQUE_TOUR_KEY = 'rijal.tour.mosque';

const FAQ_COUNT = 8;
const ABOUT_COUNT = 5;

/** First-use tour of the home screen (C-15). Steps whose button is hidden (e.g. outside Fajr) are skipped. */
export function mosqueTourSteps(t: (k: string) => string): CoachStep[] {
  return [
    { target: 'code-card', text: t('mosque.tour.code') },
    { target: 'scan-btn', text: t('mosque.tour.scan') },
    { target: 'add-btn', text: t('mosque.tour.add') },
    { target: 'today', text: t('mosque.tour.today') },
    { target: 'print-cards-btn', text: t('mosque.tour.print') },
    { target: 'help-button', text: t('mosque.tour.help') },
  ];
}

function HelpBody({ onReplayTour, onDemo }: { onReplayTour?: () => void; onDemo?: () => void }) {
  const { t } = useTranslation();
  const close = useSheetClose();
  const faq = Array.from({ length: FAQ_COUNT }, (_, i) => ({
    q: t(`mosque.faq.q${i + 1}`),
    a: t(`mosque.faq.a${i + 1}`),
  }));
  const about = Array.from({ length: ABOUT_COUNT }, (_, i) => t(`info.about.p${i + 1}`));
  return (
    <div className="sheet-stack" data-testid="help-screen">
      <Faq header={t('info.faq')} items={faq} />
      {(onDemo || onReplayTour) && (
        <ListGroup>
          {onDemo && (
            <ListRow
              icon={<FlaskConical size={18} strokeWidth={2} />}
              title={t('mosque.demo.open')}
              subtitle={t('mosque.demo.openSub')}
              tone="tint"
              onClick={() => {
                onDemo();
                close();
              }}
              testId="demo-open"
            />
          )}
          {onReplayTour && (
            <ListRow
              icon={<RotateCcw size={18} strokeWidth={2} />}
              title={t('info.replayTour')}
              tone="tint"
              onClick={() => {
                onReplayTour();
                close();
              }}
              testId="replay-tour"
            />
          )}
        </ListGroup>
      )}
      <ContactLinks header={t('info.contact')} footer={t('info.contactFooter')} />
      <TextBlock header={t('info.about')} paragraphs={about} testId="about" />
    </div>
  );
}

/** "?" button in the top bar: Help / FAQ, demo mode, replay tour, contact, about (C-15). */
export function HelpButton({
  onReplayTour,
  onDemo,
}: {
  onReplayTour?: () => void;
  onDemo?: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton label={t('info.open')} testId="help-button" onClick={() => setOpen(true)}>
        <CircleHelp size={22} strokeWidth={1.9} aria-hidden="true" />
      </IconButton>
      {open && (
        <Sheet
          title={t('info.title')}
          onClose={() => setOpen(false)}
          size="large"
          closeLabel={t('ui.close')}
          testId="help-sheet"
        >
          <HelpBody onReplayTour={onReplayTour} onDemo={onDemo} />
        </Sheet>
      )}
    </>
  );
}

/** The imam's visible "Problem? Contact us" row (C-15): opens the three contact links. */
export function ContactProblem() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <ListGroup>
        <ListRow
          icon={<LifeBuoy size={18} strokeWidth={2} />}
          title={t('mosque.contact.problem')}
          subtitle={t('mosque.contact.problemSub')}
          chevron
          onClick={() => setOpen(true)}
          testId="contact-problem"
        />
      </ListGroup>
      {open && (
        <Sheet
          title={t('info.contact')}
          onClose={() => setOpen(false)}
          closeLabel={t('ui.close')}
          testId="contact-sheet"
        >
          <div className="sheet-stack">
            <ContactLinks footer={t('info.contactFooter')} />
          </div>
        </Sheet>
      )}
    </>
  );
}
