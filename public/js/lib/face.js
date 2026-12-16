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
