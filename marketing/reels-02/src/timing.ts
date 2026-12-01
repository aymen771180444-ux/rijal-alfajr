// Video-time seconds. Phrase times measured on public/voiceover.mp3 (silencedetect), shifted by VO_START.
// Must match T in blender/build_scene.py (same VO_START).
export const FPS = 30;
export const VO_START = 0.3;
export const VO_LENGTH = 29.0;
export const TOTAL_SECONDS = VO_START + VO_LENGTH + 1.5;
export const FRAME_COUNT = 925; // frames rendered by Blender into public/frames

const v = (t: number) => VO_START + t;

export type Phrase = { text: string; from: number; to: number };

export const PHRASES: Phrase[] = [
  { text: 'سؤالٌ يختلف عليه الآباء', from: v(0.05), to: v(1.95) },
  { text: 'هل تكافئ طفلك على صلاة الفجر؟', from: v(2.3), to: v(4.45) },
  { text: 'فريقٌ يقول: نعم.', from: v(4.75), to: v(6.5) },
  { text: 'الجائزة تشجّعه في البداية', from: v(6.68), to: v(8.72) },
  { text: 'حتى تصبح الصلاة عادةً يحبّها', from: v(8.9), to: v(11.3) },
  { text: 'وفريقٌ يقول: لا.', from: v(11.62), to: v(12.75) },
  { text: 'نخاف أن يصلّي من أجل الجائزة', from: v(12.98), to: v(15.68) },
  { text: 'فإذا توقّفت الجائزة…', from: v(15.86), to: v(17.3) },
  { text: 'توقّف.', from: v(17.66), to: v(18.25) },
  { text: 'وبين الرأيين…', from: v(18.63), to: v(19.7) },
  { text: 'أطفالٌ يحتاجون من يعينهم على الفجر', from: v(19.96), to: v(22.5) },
  { text: 'وأنت، مع أيّ فريق؟', from: v(22.94), to: v(24.67) },
  { text: 'اكتب رأيك في التعليقات…', from: v(24.84), to: v(26.36) },
  { text: 'وتابعنا لنعرض الرأي الآخر', from: v(26.5), to: v(28.95) },
];

export const BEATS = {
  question: v(0.05),
  yes: v(4.75), // gift lands (Blender: gift_drop = VO + 4.9)
  giftLand: v(4.9),
  no: v(11.62),
  lanternLand: v(11.7),
  giftGone: v(16.9),
  stop: v(17.7),
  between: v(18.63),
  relight: v(18.9),
  ask: v(22.94),
  comment: v(24.84),
  follow: v(26.5),
} as const;
