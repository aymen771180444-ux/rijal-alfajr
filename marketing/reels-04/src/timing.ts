// Video-time seconds. Word times from ElevenLabs Scribe on public/voiceover.mp3 (take 2), shifted by VO_START.
export const FPS = 30;
export const VO_START = 0.3;
export const VO_LENGTH = 38.27;
export const TOTAL_SECONDS = VO_START + VO_LENGTH + 1.2;

const v = (t: number) => VO_START + t;

export type Phrase = { text: string; from: number; to: number };

export const PHRASES: Phrase[] = [
  { text: 'طفلك لا يستيقظ لصلاة الفجر؟', from: v(0.14), to: v(2.14) },
  { text: 'جرّب هذه النصائح الخمس', from: v(2.3), to: v(4.14) },
  { text: 'أولًا: النوم مبكرًا', from: v(4.39), to: v(6.58) },
  { text: 'أطفئوا الشاشات قبل النوم بساعة', from: v(6.7), to: v(8.98) },
  { text: 'ثانيًا: قبل أن ينام', from: v(9.2), to: v(11.06) },
  { text: 'ذكّره بأجر الفجر', from: v(11.1), to: v(12.74) },
  { text: 'واقرأ معه أذكار النوم', from: v(12.78), to: v(14.82) },
  { text: 'ثالثًا: أيقظه بلطف…', from: v(15.0), to: v(17.05) },
  { text: 'بصوتٍ هادئ، وضوءٍ خافت', from: v(17.06), to: v(19.38) },
  { text: 'وناده باسمه', from: v(19.42), to: v(20.74) },
  { text: 'رابعًا: اذهبا معًا', from: v(20.8), to: v(22.74) },
  { text: 'خذه بيدك إلى المسجد', from: v(22.78), to: v(24.42) },
  { text: 'فالقدوة أقوى من الكلام', from: v(24.54), to: v(26.82) },
  { text: 'خامسًا: شجّعه بعد الصلاة…', from: v(26.88), to: v(29.3) },
  { text: 'كلمة ثناء، وإفطار يحبّه', from: v(29.38), to: v(31.7) },
  { text: 'ويومٌ جديد في سلسلة أيامه', from: v(31.74), to: v(34.34) },
  { text: 'احفظ المقطع', from: v(34.4), to: v(35.38) },
  { text: 'وشاركه مع أبٍ يحتاجه…', from: v(35.42), to: v(37.38) },
  { text: 'وتابعنا', from: v(37.42), to: v(38.3) },
];

export const SCENES = {
  intro: { from: 0, to: v(4.3) },
  t1: { from: v(4.3), to: v(9.1) },
  t2: { from: v(9.1), to: v(14.92) },
  t3: { from: v(14.92), to: v(20.77) },
  t4: { from: v(20.77), to: v(26.85) },
  t5: { from: v(26.85), to: v(34.37) },
  outro: { from: v(34.37), to: TOTAL_SECONDS },
} as const;

export const BEATS = {
  five: v(2.3),
  screensOff: v(6.7),
  reward: v(11.1),
  adhkar: v(12.78),
  softVoice: v(17.06),
  name: v(19.42),
  hand: v(22.78),
  example: v(24.54),
  praise: v(29.38),
  newDay: v(31.74),
  save: v(34.4),
  share: v(35.42),
  follow: v(37.42),
} as const;
