// Video-time seconds; phrase times measured on public/voiceover.mp3 (take 1) with silencedetect, shifted by VO_START.
export const FPS = 30;
export const VO_START = 0.3;
export const VO_LENGTH = 41.87;
export const TOTAL_SECONDS = VO_START + VO_LENGTH + 1.3;

const v = (t: number) => VO_START + t;

export type Phrase = { text: string; from: number; to: number };

export const PHRASES: Phrase[] = [
  { text: 'يصلّي من أجل الجائزة…', from: v(0), to: v(1.6) },
  { text: 'أليس هذا رياءً؟', from: v(1.96), to: v(3.12) },
  { text: 'سؤالٌ مهم…', from: v(3.5), to: v(4.58) },
  { text: 'فلنرجع إلى السنّة', from: v(4.88), to: v(6.14) },
  { text: 'قال النبيُّ ﷺ:', from: v(6.53), to: v(8.88) },
  { text: '«مُرُوا أولادَكم بالصلاةِ وهم أبناءُ سبعِ سنين»', from: v(9.1), to: v(12.54) },
  { text: 'فالطفلُ يُعلَّمُ ويُدرَّبُ قبل أن يُكلَّف', from: v(12.82), to: v(15.68) },
  { text: 'وكان الصحابةُ يُصوِّمون صغارَهم يومَ عاشوراء', from: v(15.94), to: v(19.15) },
  { text: 'ويصنعون لهم اللُّعبةَ من الصوف', from: v(19.38), to: v(21.5) },
  { text: 'ليصبروا حتى الإفطار', from: v(21.6), to: v(23.17) },
  { text: 'تشجيعٌ للصغير على العبادة', from: v(23.44), to: v(25.39) },
  { text: 'لا دعوةٌ إلى الرياء', from: v(25.48), to: v(26.95) },
  { text: 'نبني في الطفل العادة', from: v(27.16), to: v(28.58) },
  { text: 'والنيّةُ تكبرُ معه…', from: v(28.68), to: v(30.16) },
  { text: 'ونذكّرُه دائمًا أن الصلاةَ لله', from: v(30.35), to: v(33.06) },
  { text: 'ولهذا جعلنا الجوائز في تطبيق رجال الفجر اختيارية…', from: v(33.3), to: v(36.98) },
  { text: 'والأساسُ حبُّ الصلاة', from: v(37.12), to: v(38.81) },
  { text: 'ما رأيك؟', from: v(39.07), to: v(39.77) },
  { text: 'اكتب لنا…', from: v(40.0), to: v(40.69) },
  { text: 'وتابعنا', from: v(40.93), to: v(41.8) },
];

export const SCENES = {
  doubt: { from: 0, to: v(3.35) },
  book: { from: v(3.35), to: v(6.4) },
  hadith1: { from: v(6.4), to: v(12.7) },
  teach: { from: v(12.7), to: v(15.85) },
  hadith2: { from: v(15.85), to: v(23.3) },
  verdict: { from: v(23.3), to: v(27.07) },
  grow: { from: v(27.07), to: v(33.2) },
  app: { from: v(33.2), to: v(38.95) },
  ask: { from: v(38.95), to: TOTAL_SECONDS },
} as const;

export const BEATS = {
  riya: v(1.96),
  quote1: v(9.1),
  teach1: v(12.82),
  teach2: v(13.9),
  teach3: v(14.9),
  toy: v(19.38),
  iftar: v(21.6),
  noRiya: v(25.48),
  intention: v(28.68),
  forAllah: v(30.35),
  optional: v(35.2),
  love: v(37.12),
  comment: v(40.0),
  follow: v(40.93),
} as const;
