// Two-minute exercises: 75 short guided practices — 12 everyday ones plus 9 for each of the seven areas.
// Each: { id, title, summary, when, steps[[text, seconds, {breath?}]], example{title,text}, why, takeaway,
// ask, refs[], read?, exercise?, see?, note? }. Step seconds add up to exactly 120. The topic comes from
// the file; ids are unique across all exercises (and distinct from the full exercises' ids where linked).
import general from './general.js';
import depression from './depression.js';
import anxiety from './anxiety.js';
import productivity from './productivity.js';
import selfDiscipline from './self-discipline.js';
import timeManagement from './time-management.js';
import sexualDesire from './sexual-desire.js';
import impulsiveness from './impulsiveness.js';

const tag = (topic, list) => list.map((q) => ({ ...q, topic }));

export const QUICK = [
  ...tag('general', general),
  ...tag('depression', depression),
  ...tag('anxiety', anxiety),
  ...tag('productivity', productivity),
  ...tag('self-discipline', selfDiscipline),
  ...tag('time-management', timeManagement),
  ...tag('sexual-desire', sexualDesire),
  ...tag('impulsiveness', impulsiveness),
];
export const QUICK_BY_ID = Object.fromEntries(QUICK.map((q) => [q.id, q]));
export const quickForTopic = (topic) => QUICK.filter((q) => q.topic === topic);
/** Total seconds of an exercise (always 120 for the shipped set). */
export const quickSeconds = (q) => q.steps.reduce((sum, s) => sum + s[1], 0);
