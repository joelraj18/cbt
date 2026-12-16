// Which face the CBT companion shows after a reply. Pure, so the rules are unit-tested in Node.
//
// The faces model healthy ways to respond, never a mirror of distress: a calm, steady face when someone
// may be in danger, a caring face when something is hard, calm closed eyes while breathing, and a cheer
// for real progress (finishing a thought record, feeling better, something that worked).

export const MOODS = ['idle', 'listen', 'think', 'talk', 'cheer', 'care', 'calm', 'steady'];

const HARD = /\b(sad|down|low|depressed|anxious|anxiety|worried|worry|worrying|nervous|scared|afraid|frightened|panic|panicky|panicking|lonely|alone|stressed|stress|overwhelmed|angry|furious|hurt|tired|exhausted|awful|terrible|horrible|hopeless|crying|cried|upset|ashamed|embarrassed|guilty|useless|failure|worthless|hate myself|can[’']t cope|struggling|rough|hard day|bad day|grief|grieving|heartbroken)\b/i;
// Good news the person reports about themselves: "I feel a bit better", "it helped", "I managed to…".
// Bare words like "helps" or "working" are left out, so "what helps…?" or "working late" don't get a cheer.
const BETTER = /\b((feel|feels|feeling|felt|bit|little|lot|much|way|getting|got)\s+(better|calmer|lighter|happier)|relieved|proud of myself|good news|great news|(feel|feeling|felt) (good|great|ok|okay)|(it|that|this) (really )?(worked|helped)|(it|that|this)[’']?s (working|helping)|really helped|managed to|i did it|i[’']?ve done it|i got through)\b/i;
const NOT = /\b(not|no|never|hardly|nothing|don[’']t|doesn[’']t|didn[’']t|isn[’']t|wasn[’']t|won[’']t|haven[’']t|can[’']t|couldn[’']t)\b(\s+\w+){0,2}\s+(better|calmer|lighter|happier|good|great|ok|okay|helped|helping|worked|working|managed)\b/i;
// A question ("how can I feel better?") is not news to celebrate.
const ASKING = /\?\s*$|^\s*(how|what|why|when|where|which|who|can|could|would|should|will|do|does|is|are|am)\b/i;

/**
 * The resting face after a reply.
 *   parts: the reply's parts (crisis help, breathing, a finished thought record…)
 *   said:  what the person just wrote
 */
export function moodFor({ parts = [], said = '' } = {}) {
  const types = new Set((parts || []).map((p) => p?.type));
  if (types.has('crisis')) return 'steady';
  if (types.has('breathe')) return 'calm';
  if (types.has('summary')) return 'cheer';
  const t = String(said || '');
  if (HARD.test(t)) return 'care';
  if (BETTER.test(t) && !NOT.test(t) && !ASKING.test(t)) return 'cheer';
  return 'idle';
}

// The face's shapes on an 80 × 80 grid (y down), shared by the page (ui/face.js builds its SVG from these)
// and by drawings made away from the page, like the PDF of a chat (lib/chatpdf.js).
export const star = (x, y, s) => `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`;

export const FACE = {
  stem: 'M40 23C40 18 40.4 15 41 11.5',
  leaves: ['M40.7 14.6C35.2 14.2 31.6 11.2 31 7C36.1 7.1 39.8 10.1 40.7 14.6Z', 'M41 12.8C44.6 8.8 49.1 7.7 52.8 9.1C50.8 13.2 46.1 15.3 41 12.8Z'],
  skin: { x: 13, y: 22, width: 54, height: 48, rx: 22 },
  shine: { cx: 33, cy: 30, rx: 13, ry: 5 },
  cheeks: [{ cx: 23.5, cy: 55.5, rx: 4.6, ry: 2.8 }, { cx: 56.5, cy: 55.5, rx: 4.6, ry: 2.8 }],
  brows: ['M26.5 37.6Q31 35.4 35.5 37', 'M44.5 37Q49 35.4 53.5 37.6'],
  eyes: [{ cx: 31, cy: 46, rx: 4.3, ry: 5.4 }, { cx: 49, cy: 46, rx: 4.3, ry: 5.4 }],
  glints: [{ cx: 32.7, cy: 43.6, r: 1.5 }, { cx: 50.7, cy: 43.6, r: 1.5 }],
  happy: ['M26.5 47.8Q31 41.6 35.5 47.8', 'M44.5 47.8Q49 41.6 53.5 47.8'],
  closed: ['M26.5 45.6Q31 49.6 35.5 45.6', 'M44.5 45.6Q49 49.6 53.5 45.6'],
  smile: 'M34 56Q40 61.6 46 56',
  soft: 'M35 57.4Q40 59.2 45 57.4',
  o: { cx: 40, cy: 57.6, rx: 2.5, ry: 2.9 },
  open: 'M33.4 55Q40 66.4 46.6 55Z',
  tongue: 'M36.6 60.4Q40 64 43.4 60.4Q40 58.4 36.6 60.4Z',
  dots: [{ cx: 62, cy: 24.5, r: 1.8 }, { cx: 67.2, cy: 18.6, r: 2.3 }, { cx: 72.8, cy: 12, r: 2.8 }],
  sparkles: [star(9, 31, 4), star(71.5, 33, 3.4), star(11, 65, 3), star(70, 66, 4)],
  heart: 'M66.5 36C60.8 32.2 61.6 27.6 64.5 27.6C65.7 27.6 66.5 28.5 66.5 29.5C66.5 28.5 67.3 27.6 68.5 27.6C71.4 27.6 72.2 32.2 66.5 36Z',
};

// Each mood as a still picture: what app.css shows and moves for [data-mood] (the .face rules), for drawings
// that have no CSS. eyes/mouth pick the shapes; brows dy moves them, l/r turn each (degrees); eyeScale is
// [x, y]; look moves the eyes [x, y]; tilt turns the head (degrees); cheeks is their opacity.
export const POSES = {
  idle: { eyes: 'open', mouth: 'smile' },
  listen: { eyes: 'open', mouth: 'smile', brows: { dy: -1.3 }, eyeScale: [1.08, 1.08] },
  think: { eyes: 'open', mouth: 'o', look: [1.8, -1.9], tilt: -4, dots: true },
  talk: { eyes: 'open', mouth: 'open' },
  cheer: { eyes: 'happy', mouth: 'open', openScale: 1.14, sparkles: true, cheeks: 0.85 },
  care: { eyes: 'open', mouth: 'smile', brows: { l: -15, r: 9 }, eyeScale: [1, 0.8], tilt: 4, heart: true },
  calm: { eyes: 'closed', mouth: 'smile' },
  steady: { eyes: 'open', mouth: 'soft', brows: { dy: 0.7, l: -6, r: 6 }, cheeks: 0.2 },
};
