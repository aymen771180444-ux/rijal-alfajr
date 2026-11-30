// All times in seconds on the final video timeline. Phrase times come from the narration
// (marketing/reels-01/public/voiceover.mp3, measured with silencedetect), shifted by VO_START.
export const FPS = 30;
export const VO_START = 0.4; // a short breath before the voice starts
export const VO_LENGTH = 37.96;
export const TOTAL_SECONDS = VO_START + VO_LENGTH + 1.6;

const v = (t: number) => VO_START + t; // narration time -> video time

export type Phrase = { text: string; from: number; to: number };

export const PHRASES: Phrase[] = [
  { text: 'انتشرت حملة «رجال الفجر»', from: v(0.25), to: v(2.1) },
  { text: 'وامتلأت المساجد بالأطفال في صلاة الفجر', from: v(2.3), to: v(5.2) },
  { text: 'ما أجمله من مشهد!', from: v(5.5), to: v(7.2) },
  { text: 'لكنّ الترند يأتي ويذهب…', from: v(7.55), to: v(9.65) },
  { text: 'وحين يهدأ الحماس', from: v(9.85), to: v(11.3) },
  { text: 'قد يعود كل شيء كما كان', from: v(11.45), to: v(13.5) },
  { text: 'لذلك صنعنا تطبيق «رجال الفجر»', from: v(13.95), to: v(16.7) },
  { text: 'لكل طفل رمز QR خاص به', from: v(16.9), to: v(19.4) },
  { text: 'يسجّل به حضوره بعد الصلاة', from: v(19.55), to: v(21.7) },
  { text: 'فتكبر سلسلة أيامه يومًا بعد يوم', from: v(21.85), to: v(24.8) },
  { text: 'والإمام يعرف بنظرة واحدة', from: v(24.95), to: v(27.75) },
  { text: 'من التزم، وكم يومًا حضر', from: v(27.95), to: v(29.1) },
  { text: 'ليكرّمهم بالجوائز', from: v(29.25), to: v(30.85) },
  { text: 'تطبيق مجاني وخيري', from: v(31.1), to: v(32.95) },
  { text: 'إن كنت مهتمًا', from: v(33.2), to: v(34.25) },
  { text: 'أرسل لنا رسالة للتفاصيل…', from: v(34.35), to: v(36.4) },
  { text: 'ولا تنسَ المتابعة', from: v(36.5), to: v(37.95) },
];

// Scene boundaries (video time).
export const SCENES = {
  dawn: { from: 0, to: v(7.35) },
  trend: { from: v(7.35), to: v(13.85) },
  app: { from: v(13.85), to: v(24.88) },
  imam: { from: v(24.88), to: v(30.98) },
  cta: { from: v(30.98), to: TOTAL_SECONDS },
} as const;

// Moments inside scenes (video time).
export const BEATS = {
  logo: v(13.95),
  card: v(16.9),
  scan: v(19.55),
  scanBeep: v(20.3),
  streak: v(21.85),
  highlight: v(27.95),
  gift: v(29.25),
  chips: v(31.1),
  message: v(34.35),
  follow: v(36.5),
} as const;
