// Describe stored records consistently (journal, search, reports).
import { EXERCISE_BY_ID } from '../data/exercises/index.js';
import { ASSESSMENT_BY_ID, scoreAssessment } from '../data/assessments.js';
import { fmtNum } from '../core/format.js';
import { COURSE_BY_ID } from '../data/courses.js';
import { QUICK_BY_ID } from '../data/quick/index.js';

const FELT = { better: 'felt a bit better', same: 'felt about the same', worse: 'felt worse' };

export function describeRecord(r) {
  if (r.kind === 'exercise' || r.kind === 'session') {
    const ex = EXERCISE_BY_ID[r.type];
    let summary = '';
    try { summary = ex?.summarize ? ex.summarize(r.data || {}) : ''; } catch { summary = ''; }
    return { title: ex?.title || r.type, type: 'Exercise', summary, url: `#/exercise/${r.type}?tab=history&open=${r.id}`, area: ex?.area || r.area };
  }
  if (r.kind === 'assessment') {
    const a = ASSESSMENT_BY_ID[r.type];
    const s = a ? scoreAssessment(a, r.data.answers || []) : null;
    return { title: a?.title || r.type, type: 'Check-in', summary: s ? `Score ${fmtNum(s.score)}${a.percent ? '%' : ` / ${a.max}`} — ${s.band.label}` : '', url: `#/check-in/${r.type}`, area: a?.area };
  }
  if (r.kind === 'mood') {
    const d = r.data || {};
    return { title: d.source === 'today' ? 'Daily check-in' : 'Mood log', type: 'Mood', summary: `Mood ${d.mood ?? '–'}/10 · anxiety ${d.anxiety ?? '–'}/10 · energy ${d.energy ?? '–'}/10${d.intention ? ' · intention: ' + String(d.intention).slice(0, 60) : ''}${d.note ? ' · ' + String(d.note).slice(0, 60) : ''}`, url: d.source === 'today' ? '#/today' : '#/mood', area: null };
  }
  if (r.kind === 'daily') {
    const d = r.data || {};
    return { title: 'Evening reflection', type: 'Daily', summary: [d.rating != null ? `Day ${d.rating}/10` : '', d.win ? `Win: ${d.win}` : '', d.tomorrow ? `Tomorrow: ${d.tomorrow}` : ''].filter(Boolean).join(' · '), url: '#/today', area: null };
  }
  if (r.kind === 'course') {
    const d = r.data || {};
    const c = COURSE_BY_ID[d.course];
    return { title: `CBT course · Session ${d.n ?? '?'}: ${d.title || ''}`.trim(), type: 'Course', summary: [c ? c.name : '', d.takeaway ? `Takeaway: ${String(d.takeaway).slice(0, 120)}` : d.problem ? String(d.problem).slice(0, 120) : '', d.helpful != null ? `helpful ${d.helpful}/10` : ''].filter(Boolean).join(' · '), url: `#/course/session/${d.n ?? ''}`, area: c?.area || r.area };
  }
  if (r.kind === 'quick') {
    const d = r.data || {};
    const q = QUICK_BY_ID[r.type];
    return { title: q?.title || r.type, type: '2-minute exercise', summary: [FELT[d.felt] ? `Afterwards: ${FELT[d.felt]}` : '', d.note ? String(d.note).slice(0, 140) : ''].filter(Boolean).join(' · '), url: `#/2min/${r.type}`, area: r.area };
  }
  return { title: r.type, type: r.kind, summary: '', url: '#/journal', area: r.area };
}
