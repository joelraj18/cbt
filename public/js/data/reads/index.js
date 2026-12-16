// Two-minute reads: 75 short articles — 12 everyday ones plus 9 for each of the seven areas.
// Each read: { id, title, summary, body[], example{title,text}, try, remember, refs[], quick?, exercise?, see?, note?, crisis? }.
// The topic comes from the file it lives in; ids are unique across all reads.
import general from './general.js';
import depression from './depression.js';
import anxiety from './anxiety.js';
import productivity from './productivity.js';
import selfDiscipline from './self-discipline.js';
import timeManagement from './time-management.js';
import sexualDesire from './sexual-desire.js';
import impulsiveness from './impulsiveness.js';

const tag = (topic, list) => list.map((r) => ({ ...r, topic }));

export const READS = [
  ...tag('general', general),
  ...tag('depression', depression),
  ...tag('anxiety', anxiety),
  ...tag('productivity', productivity),
  ...tag('self-discipline', selfDiscipline),
  ...tag('time-management', timeManagement),
  ...tag('sexual-desire', sexualDesire),
  ...tag('impulsiveness', impulsiveness),
];
export const READ_BY_ID = Object.fromEntries(READS.map((r) => [r.id, r]));
export const readsForTopic = (topic) => READS.filter((r) => r.topic === topic);
