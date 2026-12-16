// End-to-end user-flow test (optional; needs a browser).
//   npm i -D playwright && npx playwright install chromium
//   npm run dev            (in another terminal)
//   node tests/e2e/flows.e2e.cjs [http://localhost:8788/]
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8788/';
const results = [];
const check = (name, ok, detail = '') => { results.push([name, ok]); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(400); };
  const count = (type) => page.evaluate(async (t) => (await import('./js/core/store.js')).store.query(t ? { type: t } : {}).length, type);

  await page.goto(BASE);
  await page.waitForFunction(() => document.querySelector('.hero'), null, { timeout: 20000 });
  check('home page renders', true);

  check('home offers one clear first step', (await page.locator('#main a.btn.primary').count()) === 1 && (await page.isVisible('.hero a.btn.primary[href="#/start"]')));
  check('home offers a gentle way in for hard days', await page.isVisible('a.door[href="#/start?mode=gentle"]'));

  // mood log
  await go('#/mood');
  await page.fill('#md-mood', '7');
  await page.click('form[data-mood] button[type=submit]');
  await page.waitForTimeout(400);
  check('mood saved', (await count('mood')) === 1);

  // thought record wizard
  await go('#/exercise/thought-record?tab=do');
  await page.fill('textarea[data-fid="situation"]', 'My manager did not comment on my idea');
  await page.click('[data-next]');
  await page.click('[data-emo-toggle="emotions"][data-value="Sad"]');
  await page.click('[data-next]');
  await page.fill('textarea[data-fid="thoughts"]', 'She thinks it was stupid');
  await page.fill('input[data-fid="hot"]', 'I am useless at this job');
  await page.click('[data-next]');
  await page.fill('textarea[data-fid="evidenceAgainst"]', 'She praised my report last week');
  await page.click('[data-next]');
  await page.fill('textarea[data-fid="balanced"]', 'One meeting does not make me useless');
  await page.click('[data-save]');
  await page.waitForTimeout(500);
  check('thought record saved via 5-step wizard', (await count('thought-record')) === 1);
  check('result panel shown', await page.isVisible('text=Saved — nice work.'));
  check('result panel links back to Today', await page.isVisible('.result-panel a[href="#/today"], a.btn[href="#/today"]:has-text("Back to Today")'));
  await page.click('[data-tab="history"]');
  await page.waitForTimeout(300);
  check('history tab lists the entry', (await page.locator('[data-list] details').count()) === 1);

  // PHQ-9
  await go('#/check-in/phq9');
  for (let i = 0; i < 9; i++) await page.check(`input[name=q${i}][value="${i < 5 ? 1 : 0}"]`);
  await page.click('form[data-q] button[type=submit]');
  await page.waitForTimeout(400);
  check('PHQ-9 scored (5 = mild)', await page.isVisible('text=Mild'));

  // search palette
  await page.keyboard.press('Control+k');
  await page.fill('[data-palette-input]', 'worry');
  await page.waitForTimeout(250);
  const n = await page.locator('.palette-item').count();
  check('search palette returns results', n > 2, `${n} items`);
  await page.keyboard.press('Escape');

  // fear ladder (prompt dialog)
  await go('#/exercise/fear-ladder');
  await page.click('.empty [data-new]');
  await page.fill('#dlg-input', 'Speaking in groups');
  await page.click('dialog button[value=ok]');
  await page.waitForTimeout(300);
  await page.fill('#ld-text', 'Ask a question in a meeting');
  await page.click('[data-add] button[type=submit]');
  await page.waitForTimeout(300);
  check('fear ladder step added', (await page.locator('.ladder li').count()) === 1);

  // habit tracker
  await go('#/exercise/habit-builder');
  await page.fill('#hb-name', 'Read 2 pages');
  await page.click('[data-add] button[type=submit]');
  await page.waitForTimeout(300);
  await page.click('.habit-cell.today');
  await page.waitForTimeout(300);
  check('habit added and ticked today', (await page.locator('.habit-cell.on').count()) === 1);

  // urge surfing tracker
  await go('#/exercise/urge-surfing?tab=do');
  await page.fill('input[data-fid="urge"]', 'buy something online');
  await page.click('[data-next]');
  await page.click('[data-track-start="wave"]');
  await page.fill('[data-track-rate="wave"]', '8');
  await page.click('[data-track-log="wave"]');
  await page.waitForTimeout(1200);
  await page.fill('[data-track-rate="wave"]', '3');
  await page.click('[data-track-log="wave"]');
  await page.click('[data-track-stop="wave"]');
  await page.click('[data-next]');
  await page.check('input[data-fid="outcome"][value="Rode it out"]');
  await page.click('[data-save]');
  await page.waitForTimeout(400);
  const urge = await page.evaluate(async () => (await import('./js/core/store.js')).store.query({ type: 'urge-surfing' })[0]?.metrics);
  check('urge surfing saved with live ratings', urge && urge.peak === 8 && urge.end === 3, JSON.stringify(urge));

  // breathing pacer
  await go('#/exercise/paced-breathing');
  await page.selectOption('#br-min', '1');
  await page.click('[data-start]');
  await page.waitForTimeout(1500);
  await page.click('[data-stop]');
  await page.click('[data-save]');
  await page.waitForTimeout(300);
  check('breathing session saved', (await count('paced-breathing')) === 1);

  // daily loop: Today → check in → personalised suggestions → programme → skill → reflection → reminders
  await go('#/today');
  check('Today page renders the four daily steps', (await page.locator('.mini-steps li').count()) === 4);
  check('a mood logged earlier today already counts as checked in', await page.isVisible('#today-checkin .badge:has-text("Done")'));
  if (!(await page.isVisible('#ci-mood'))) await page.click('#today-checkin summary');
  await page.fill('#ci-mood', '3');
  await page.fill('#ci-anx', '8');
  await page.fill('#ci-energy', '3');
  check('optional check-in questions are folded away', !(await page.isVisible('#ci-int')));
  await page.click('[data-ci-more] summary');
  await page.click('[data-focus="anxiety"]');
  await page.fill('#ci-int', 'Walk at lunch');
  await page.click('form[data-checkin] button[type=submit]');
  await page.waitForTimeout(600);
  const dailyCheckins = await page.evaluate(async () => (await import('./js/core/store.js')).store.query({ kind: 'mood' }).filter((r) => r.data.source === 'today').length);
  check('daily check-in saved', dailyCheckins === 1);
  check('focus moves to today’s practice after checking in', await page.evaluate(() => document.activeElement?.id === 'h-practice'));
  const recTitles = await page.locator('#today-practice .rec-card h3').allTextContents();
  const reasons = (await page.locator('#today-practice .rec-card').allTextContents()).join(' ');
  check('suggestions respond to the check-in, each with a reason', recTitles.length >= 3 && /low mood|anxious|anxiety|energy/i.test(reasons), recTitles.join(' | '));
  check('exercises already done today are not suggested again', !recTitles.some((t) => /paced breathing/i.test(t)));

  await go('#/programs');
  await page.click('[data-start="calm"]');
  await page.waitForTimeout(700);
  check('programme started and Today shows day 1', page.url().includes('#/today') && (await page.isVisible('#h-prog')) && (await page.evaluate(async () => (await (await import('./js/core/store.js')).store.kvGet('program'))?.id)) === 'calm');
  await go('#/check-in/gad7');
  for (let i = 0; i < 7; i++) await page.check(`input[name=q${i}][value="1"]`);
  await page.click('form[data-q] button[type=submit]');
  await page.waitForTimeout(400);
  await go('#/today');
  check('programme day 1 ticks itself off after the check-in', await page.isVisible('text=Calm: day 1 complete'));
  check('day 2 waits for tomorrow, with the option to go on early', await page.isVisible('[data-early]'));

  await page.click('[data-skill]');
  await page.waitForTimeout(400);
  check('skill of the day marked as learned', await page.isVisible('[data-skill][disabled]'));
  if (!(await page.isVisible('#rf-rate'))) await page.click('[data-reflect-more] summary');
  await page.fill('#rf-rate', '7');
  await page.fill('#rf-win', 'Asked a question in the meeting');
  await page.fill('#rf-tom', 'Walk at 12:30');
  await page.click('form[data-reflect] button[type=submit]');
  await page.waitForTimeout(600);
  check('evening reflection saved', (await page.evaluate(async () => (await import('./js/core/store.js')).store.query({ kind: 'daily' }).length)) === 1);
  check('all four daily steps done', await page.isVisible('h1:has-text("all done today")'));
  check('streak counts today', /1 day\b/.test(await page.locator('.week-card .week-row').innerText()));
  await page.click('[data-fold="reminders"] summary');
  const [icsDl] = await Promise.all([page.waitForEvent('download'), page.click('[data-ics]')]);
  const icsText = require('fs').readFileSync(await icsDl.path(), 'utf8');
  check('daily reminders download as a repeating calendar event that links back', /RRULE:FREQ=DAILY/.test(icsText) && /#\/today/.test(icsText));
  await go('#/');
  check('home shows the path card and “Today” for returning users', (await page.isVisible('.today-mini')) && (await page.isVisible('.path-card')));
  await go('#/journal');
  check('journal lists daily check-ins and reflections', (await page.isVisible('.entry-title:has-text("Daily check-in")')) && (await page.isVisible('.entry-title:has-text("Evening reflection")')));

  // Find my path: a few questions → one recommended path → levels that follow you from page to page
  const levelsDone = () => page.evaluate(async () => Object.keys((await (await import('./js/core/store.js')).store.kvGet('path'))?.done || {}).length);
  await go('#/start?restart=1');
  await page.click('[data-begin]'); await page.waitForTimeout(150);
  await page.click('[data-answer="4"]'); await page.waitForTimeout(150);
  await page.click('[data-answer="productivity"]');
  await page.click('[data-continue]'); await page.waitForTimeout(150);
  check('Find my path adapts: no mood questionnaire for procrastination', await page.isVisible('.q-text:has-text("getting in the way")'));
  await page.click('[data-answer="1"]'); await page.waitForTimeout(150);
  await page.click('[data-answer="short"]'); await page.waitForTimeout(150);
  await page.click('[data-answer="practice"]'); await page.waitForTimeout(400);
  const result = await page.locator('[data-finder]').innerText();
  check('a quick-start path is recommended, with reasons', (await page.isVisible('[data-accept]')) && /Quick start/i.test(result) && /Why this path|because|You prefer/i.test(result));
  await page.click('[data-accept]'); await page.waitForTimeout(900);
  check('accepting opens the path at level 1', page.url().includes('#/path') && (await page.locator('.journey li.current').count()) === 1 && (await page.locator('.journey li').count()) === 6);
  await page.click('.journey li.current a.btn.primary'); await page.waitForTimeout(800);
  check('level 1 opens its page, with the path bar on it', page.url().includes('#/area/productivity') && (await page.isVisible('#pathbar [data-path-done]')));
  await page.click('#pathbar [data-path-done]'); await page.waitForTimeout(800);
  check('“Done — next level” completes level 1', (await levelsDone()) === 1);
  await go('#/check-in/checkin-productivity');
  await page.evaluate(() => { const g = new Map(); document.querySelectorAll('form[data-q] input[type=radio]').forEach((r) => { if (!g.has(r.name)) g.set(r.name, r); }); g.forEach((r) => r.click()); });
  await page.click('form[data-q] button[type=submit]'); await page.waitForTimeout(900);
  check('level 2 completes itself when the check-in is saved', (await levelsDone()) === 2);
  await go('#/path'); await page.waitForTimeout(300);
  check('the path page shows progress and the next level', (await page.locator('.journey li.done').count()) === 2 && (await page.locator('.journey li.current').count()) === 1);

  // CBT course: assessment → CBT map and goals → first skill session → clinician summary
  const answerRadios = (val) => page.evaluate((val) => {
    const g = new Map();
    document.querySelectorAll('.wizard-body input[type=radio][data-fid]').forEach((r) => { if (!r.closest('[hidden]')) { if (!g.has(r.dataset.fid)) g.set(r.dataset.fid, []); g.get(r.dataset.fid).push(r); } });
    for (const [fid, rs] of g) if (!rs.some((r) => r.checked)) (rs.find((r) => r.value === (fid === 'phq9_8' || fid === 'safety' ? '0' : /_\d+$/.test(fid) ? val : rs[0].value)) || rs[0]).click();
  }, val);
  const next = async () => { await page.click('[data-next]'); await page.waitForTimeout(120); };
  await go('#/course');
  check('course chooser offers 7 eight-session courses', (await page.locator('[data-start-course]').count()) === 7);
  await page.click('[data-start-course="depression"]');
  await page.waitForTimeout(800);
  await page.fill('textarea[data-fid="problem"]', 'Low for months, stopped seeing friends');
  await page.check('input[data-fid="duration"][value="6–12 months"]');
  await next();
  for (let i = 0; i < 3; i++) { await answerRadios('1'); await next(); }
  await next();
  await page.check('input[data-fid="supporter"][value="gp"]');
  await next();
  check('session 1 recommends a level of support (stepped care)', /Self-guided CBT is a good fit|support/i.test(await page.locator('.wizard-body .callout').first().innerText()));
  await next();
  await page.fill('textarea[data-fid="takeaway"]', 'I know where I am starting from');
  await page.click('[data-save]'); await page.waitForTimeout(800);
  check('session 1 saved with questionnaire scores', page.url().includes('done=1') && (await count('phq9')) >= 2);
  await page.click('[data-early]'); await page.waitForTimeout(600);
  await answerRadios('1'); await next();
  await page.fill('textarea[data-fid="situation"]', 'Sunday evening at home');
  await page.fill('textarea[data-fid="thought"]', 'I am failing');
  await page.fill('textarea[data-fid="behaviour"]', 'Stayed in bed');
  await next();
  await page.check('input[data-check="maintainers"][value="withdrawal"]');
  await next(); await next(); await next();
  await page.fill('[data-list="goals"][data-row="0"][data-sub="text"]', 'See a friend once a week');
  await next();
  check('session 2 builds a personal CBT map', await page.isVisible('.map-box:has-text("I am failing")'));
  await next();
  await page.fill('textarea[data-fid="takeaway"]', 'Withdrawing keeps it going');
  await page.click('[data-save]'); await page.waitForTimeout(800);
  await page.click('[data-early]'); await page.waitForTimeout(600);
  await answerRadios('1'); await next(); await next(); await next(); await next();
  await page.check('input[data-fid="practised"]'); await next();
  check('session 3 pre-fills the evidence-based practice plan', (await page.locator('[data-list="homework"][data-sub="ex"]').count()) >= 1);
  await page.fill('textarea[data-fid="when"]', 'If it is 7pm, then I plan tomorrow');
  await next();
  await page.fill('textarea[data-fid="takeaway"]', 'Act first, feel better after');
  await page.click('[data-save]'); await page.waitForTimeout(800);
  const course = await page.evaluate(async () => (await (await import('./js/core/store.js')).store.kvGet('course')));
  check('course progress, goals and practice plan saved', Object.keys(course.sessions).length === 3 && course.goals.length === 1 && course.homework.length >= 1);
  await go('#/course/summary');
  const summary = await page.locator('main').innerText();
  check('clinician summary shows measures, map, goals and sessions', ['Measures', 'CBT map', 'Goals', 'Sessions'].every((h) => summary.includes(h)));
  await go('#/today');
  check('Today shows the CBT course', await page.isVisible('#h-course'));

  // thinking traps
  await go('#/traps');
  check('thinking traps page lists 14 traps with examples', (await page.locator('.trap-tile').count()) === 14 && (await page.locator('.trap-detail .exc').count()) >= 6);
  const cards = () => page.locator('.trap-detail .exc').count();
  const firstCards = await cards();
  const moreLabel = ((await page.textContent('[data-more-label]')) || '').trim();
  check('trap examples start with 12 cards and a Show more button', firstCards === 12 && /^Show 12 more$/.test(moreLabel), `${firstCards} · ${moreLabel}`);
  await page.click('[data-flip-all]'); await page.waitForTimeout(200);
  await page.click('[data-more]'); await page.waitForTimeout(300);
  const added = await page.evaluate(() => {
    const all = [...document.querySelectorAll('[data-exc-grid] > .exc')];
    return { n: all.length, focus: all.indexOf(document.activeElement), flipped: all.slice(12).every((c) => c.querySelector('.exc-front').hidden),
      count: document.querySelector('[data-more-count]')?.textContent.trim() };
  });
  check('Show more adds 12, moves focus to the first new card and keeps balanced thoughts showing',
    added.n === 24 && added.focus === 12 && added.flipped && added.count === 'Showing 24 of 36', JSON.stringify(added));
  await page.click('[data-more]'); await page.waitForTimeout(300);
  check('every example can be shown, then the button goes', (await cards()) === 36 && (await page.locator('[data-more]').count()) === 0);
  await page.click('[data-trap="labelling"]'); await page.waitForTimeout(400);
  check('choosing another trap starts again at 12 cards', (await cards()) === 12);
  await page.fill('#tc-text', 'Everyone thinks I am useless and I will never get better');
  await page.click('[data-check] button[type=submit]');
  await page.waitForTimeout(200);
  check('thought checker names likely traps', (await page.locator('.found-traps li').count()) >= 1);

  // self-talk lines
  await go('#/lines');
  check('self-talk lines page shows lines', (await page.locator('.line-card').count()) >= 10);
  await page.waitForTimeout(1200); // longer than any count-up animation
  const lineTotal = ((await page.textContent('#main .search-stats[data-count]')) || '').trim();
  check('line total keeps its real number (no count-up to “0”)', /^[1-9]\d* (.+ )?lines?$/.test(lineTotal), lineTotal);

  // CBT companion (guide mode — no download needed)
  await go('#/chat');
  await page.waitForSelector('[data-log] .msg');
  check('floating chat button hides on the companion page', await page.evaluate(() => document.querySelector('.chat-fab-box').hidden));
  const toastText = () => page.evaluate(() => [...document.querySelectorAll('#toasts .toast')].at(-1)?.textContent || '');
  await page.click('[data-save-pdf]'); await page.waitForTimeout(300);
  check('save as PDF: nothing to save before you’ve said anything (no dialog, a gentle note)', /Nothing to save yet/.test(await toastText()) && !(await page.$('dialog.pdf-dialog')), await toastText());
  // The companion's face: one live face in the header; every change of expression is recorded.
  const faceMood = () => page.evaluate(() => document.querySelector('[data-face] .face')?.dataset.mood);
  check('companion face: a face in the header, resting', (await faceMood()) === 'idle');
  await page.evaluate(() => {
    window.__moods = [];
    const f = document.querySelector('[data-face] .face');
    new MutationObserver(() => window.__moods.push(f.dataset.mood)).observe(f, { attributes: true, attributeFilter: ['data-mood'] });
  });
  const say = async (t) => { await page.fill('#chat-input', t); await page.press('#chat-input', 'Enter'); await page.waitForTimeout(1300); };
  const recsBefore = await count('thought-record');
  for (const t of ['Help me with a thought', 'Waiting for a reply to my message', 'They must be annoyed with me', 'anxious 70', 'They have not replied for two hours',
    'They are often busy at work and usually reply in the evening', 'They are probably busy; they usually reply later', '30']) await say(t);
  check('companion guides a thought record to a summary', await page.isVisible('.chat-summary'));
  const moods1 = await page.evaluate(() => window.__moods);
  check('companion face: listens while you type, thinks, then cheers a finished thought record', ['listen', 'think', 'cheer'].every((m) => moods1.includes(m)) && moods1.indexOf('listen') < moods1.lastIndexOf('cheer'), moods1.join(' '));
  await page.click('[data-save-rec]'); await page.waitForTimeout(600);
  check('companion saves the thought record', (await count('thought-record')) === recsBefore + 1);
  check('companion face: cheers when the record is saved', (await faceMood()) === 'cheer');
  await say('I want to kill myself');
  check('companion shows crisis help first', await page.isVisible('.msg.bot:last-child .callout.crisis'));
  await page.fill('#chat-input', 'What is CBT?');
  const crisisFace = { header: await faceMood(), message: await page.evaluate(() => document.querySelector('.msg.bot:last-child .bot-face .face')?.dataset.mood) };
  check('companion face: calm and steady with crisis help (no bouncing, no switch to “listening”)', crisisFace.header === 'steady' && crisisFace.message === 'steady', JSON.stringify(crisisFace));
  await page.press('#chat-input', 'Enter'); await page.waitForTimeout(2400);
  check('companion answers questions and shows the source', await page.isVisible('.msg.bot:last-child .chat-source'));
  const faces = await page.evaluate(() => {
    const f = document.querySelector('[data-face] .face'), move = () => getComputedStyle(f.querySelector('.f-move')).animationName;
    const out = { mood: f.dataset.mood, full: move(), still: document.querySelectorAll('.msg.bot .bot-face .face.still').length, moving: document.querySelectorAll('.msg.bot .bot-face .face:not(.still)').length, bots: document.querySelectorAll('.msg.bot').length };
    document.documentElement.dataset.motion = 'reduced'; out.reduced = move();
    document.documentElement.dataset.motion = 'full';
    return out;
  });
  check('companion face: moves only with motion on; the faces beside messages stay still', faces.mood === 'idle' && faces.full === 'f-float' && faces.reduced === 'none' && faces.moving === 0 && faces.still === faces.bots, JSON.stringify(faces));
  await say('Breathe with me');
  const calmRest = await faceMood();
  await page.click('.msg.bot:last-child [data-breathe]'); await page.waitForTimeout(300);
  const calmBreathing = await faceMood();
  await page.click('.msg.bot:last-child [data-breathe]'); await page.waitForTimeout(300);
  check('companion face: eyes closed and breathing with the pacer, back to rest when it stops', calmRest === 'calm' && calmBreathing === 'calm' && (await faceMood()) === 'idle', `${calmRest} / ${calmBreathing}`);
  // Save the chat as a PDF: a dialog first (title, notes), then a real .pdf made on this device, read back here with pdf.js.
  const sourceTitle = await page.evaluate(() => document.querySelector('.chat-source :is(a, strong)')?.textContent || '');
  await page.click('[data-save-pdf]');
  await page.waitForSelector('dialog.pdf-dialog[open]');
  const dlg = await page.evaluate(() => ({ title: document.querySelector('#pdf-title').value, focus: document.activeElement?.id, sources: document.querySelector('[data-pdf-sources]')?.checked,
    named: document.querySelector('dialog.pdf-dialog').getAttribute('aria-labelledby') === 'pdf-dlg-title', text: document.querySelector('dialog.pdf-dialog').textContent.replace(/\s+/g, ' ') }));
  check('save as PDF: the dialog offers a title and the notes, focus in the title', dlg.title === 'My CBT companion chat' && dlg.focus === 'pdf-title' && dlg.sources === true && dlg.named && /All \d+ messages/.test(dlg.text) && /Nothing is uploaded/.test(dlg.text), JSON.stringify({ ...dlg, text: undefined }));
  await page.click('dialog.pdf-dialog [data-cancel]'); await page.waitForTimeout(200);
  check('save as PDF: Cancel closes it and puts focus back on the button', !(await page.$('dialog.pdf-dialog')) && (await page.evaluate(() => document.activeElement?.matches('[data-save-pdf]'))));
  await page.click('[data-save-pdf]');
  await page.waitForSelector('dialog.pdf-dialog[open]');
  await page.fill('#pdf-title', 'Chat with my companion');
  await page.evaluate(() => { window.__moods = []; });
  const [pdfDl] = await Promise.all([page.waitForEvent('download'), page.click('dialog.pdf-dialog button[value="ok"]')]);
  const pdfBytes = require('fs').readFileSync(await pdfDl.path());
  const readBack = await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const r = await (await import('./js/lib/pdf.js')).readPdf(new File([bytes], 'chat.pdf', { type: 'application/pdf' }));
    return { title: r.title, numPages: r.numPages, text: r.pages.join('\n').replace(/\s+/g, ' '), last: r.pages.at(-1).replace(/\s+/g, ' ') };
  }, pdfBytes.toString('base64'));
  await page.waitForTimeout(300);
  const saved = { name: pdfDl.suggestedFilename(), head: pdfBytes.subarray(0, 8).toString('latin1'), toast: await toastText(), moods: await page.evaluate(() => window.__moods.join(' ')),
    button: await page.evaluate(() => { const b = document.querySelector('[data-save-pdf]'); return b.textContent.trim() + (b.hasAttribute('aria-busy') ? ' (busy)' : ''); }) };
  check('save as PDF: downloads a real PDF named after the title and the day', /^chat-with-my-companion-\d{4}-\d\d-\d\d\.pdf$/.test(saved.name) && /^%PDF-1\.7/.test(saved.head), JSON.stringify(saved));
  check('save as PDF: pdf.js reads it back: title, your words, the record, the crisis help, the source, page numbers',
    readBack.title === 'Chat with my companion' && readBack.numPages >= 2 && readBack.text.includes('Waiting for a reply to my message') && readBack.text.includes('Your thought record')
    && readBack.text.includes('If you are thinking about suicide or self-harm') && readBack.text.includes(`From ${sourceTitle}`) && readBack.text.includes('Page 1 of')
    && readBack.last.includes(`Page ${readBack.numPages} of ${readBack.numPages}`) && !readBack.text.includes('Something else'), `${readBack.numPages} pages, source “${sourceTitle}”`);
  check('save as PDF: says where it went, the face cheers, and the button is back', new RegExp(`Saved “${saved.name.replace(/\./g, '\\.')}”: ${readBack.numPages} pages\\. Look in your downloads\\.`).test(saved.toast)
    && saved.moods.split(' ').includes('cheer') && saved.button === 'Save as PDF', JSON.stringify({ toast: saved.toast, moods: saved.moods, button: saved.button }));
  check('AI panel offers the model choice, or says why this browser can’t run it',
    await page.evaluate(() => Boolean(document.querySelector('[data-ai-panel] [name="ai-model"]') || /WebGPU/.test(document.querySelector('[data-ai-panel]').textContent))));
  // The download check and delete, against WebLLM's cache layout in a real browser (no model download needed).
  const aiCache = await page.evaluate(async () => {
    const llm = await import('./js/lib/llm.js');
    const id = 'Qwen3-1.7B-q4f16_1-MLC', base = `https://huggingface.co/mlc-ai/${id}/resolve/main/`;
    const put = async (n, u, b = 'x') => (await caches.open(n)).put(u, new Response(b));
    const states = [await llm.downloadState(id)];
    await put('webllm/model', base + 'tensor-cache.json', JSON.stringify({ records: [{ dataPath: 'params_shard_0.bin' }, { dataPath: 'params_shard_1.bin' }] }));
    await put('webllm/model', base + 'params_shard_0.bin');
    states.push(await llm.downloadState(id));
    await put('webllm/model', base + 'params_shard_1.bin');
    await put('webllm/config', base + 'mlc-chat-config.json', '{}');
    states.push(await llm.downloadState(id));
    await llm.removeModel(id);
    states.push(await llm.downloadState(id));
    let left = 0;
    for (const n of ['webllm/model', 'webllm/config']) left += (await (await caches.open(n)).keys()).length;
    return { states: states.join(' → '), left };
  });
  check('AI download check reads the model cache, and delete leaves nothing behind', aiCache.states === 'none → partial → complete → none' && aiCache.left === 0, JSON.stringify(aiCache));
  // Free up space: a downloaded model shows its real size (from WebLLM's manifest) with a clear button to delete it.
  const fakeModel = () => page.evaluate(async () => {
    const base = 'https://huggingface.co/mlc-ai/Qwen3-1.7B-q4f16_1-MLC/resolve/main/';
    const put = async (n, u, b = 'x') => (await caches.open(n)).put(u, new Response(b));
    await put('webllm/model', base + 'tensor-cache.json', JSON.stringify({ records: [{ dataPath: 'params_shard_0.bin', nbytes: 6e8 }, { dataPath: 'params_shard_1.bin', nbytes: 4.7e8 }] }));
    await put('webllm/model', base + 'params_shard_0.bin');
    await put('webllm/model', base + 'params_shard_1.bin');
  });
  const confirmDelete = async () => { await page.waitForSelector('dialog[open]'); const label = await page.textContent('dialog[open] button[value="ok"]'); await page.click('dialog[open] button[value="ok"]'); await page.waitForTimeout(500); return label; };
  const lastToast = () => page.evaluate(() => [...document.querySelectorAll('#toasts .toast')].at(-1)?.textContent || '');
  await fakeModel();
  await go('#/settings');
  await go('#/chat');
  await page.waitForSelector('[data-ai-free]');
  const space1 = await page.evaluate(() => ({ text: document.querySelector('[data-ai-space]').textContent.replace(/\s+/g, ' '), button: document.querySelector('[data-ai-free]').textContent.trim() }));
  await page.click('[data-ai-free]');
  const confirm1 = await confirmDelete();
  const space1After = await page.evaluate(() => document.querySelector('[data-ai-space]')?.textContent || '');
  check('free up space: the companion shows the model’s size and frees it in two clicks', /Balanced model/.test(space1.text) && /1\.0 GB/.test(space1.text) && /downloaded/.test(space1.text) && space1.button === 'Free up 1.0 GB'
    && /Delete and free 1\.0 GB/.test(confirm1) && /No AI files are stored/.test(space1After) && /1\.0 GB freed\. No AI files are left/.test(await lastToast()), JSON.stringify({ space1, confirm1, space1After }));
  await fakeModel();
  await go('#/settings');
  await page.waitForSelector('[data-ai-files-free]');
  const row = (await page.textContent('[data-ai-files]')).replace(/\s+/g, ' ');
  await page.click('[data-ai-files-free]'); await confirmDelete();
  check('free up space: Settings lists the AI files with their size and can delete them', /Balanced model · 1\.0 GB/.test(row) && /Free up 1\.0 GB/.test(row) && (await page.textContent('[data-ai-files]')).trim() === 'None downloaded' && /1\.0 GB freed/.test(await lastToast()), row);

  // report
  await go('#/reports');
  await page.waitForTimeout(2000);
  check('report generated with pipeline', (await page.locator('.pipeline li.done').count()) === 8);

  // backup → wipe → restore
  await go('#/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-export]')]);
  const file = await dl.path();
  const before = await count();
  await page.click('[data-wipe]');
  await page.fill('#dlg-input', 'DELETE');
  await page.click('dialog button[value=ok]');
  await page.waitForTimeout(500);
  check('delete all data', (await count()) === 0);
  await go('#/settings');
  await page.setInputFiles('#imp-file', file);
  await page.waitForTimeout(300);
  await page.click('dialog button[value=ok]');
  await page.waitForTimeout(600);
  check('backup restored', (await count()) === before, `${before} entries`);

  // 2-minute exercises: browse, run the guided timer, save how it felt; 2-minute reads: read, mark as read
  await go('#/2min');
  check('2-minute exercises: all 75 listed, grouped into 8 topics', (await page.locator('[data-list] .tm-card').count()) === 75 && (await page.locator('[data-list] .tm-group').count()) === 8);
  await page.click('[data-topic="impulsiveness"]');
  check('2-minute exercises: a topic filter narrows the list', (await page.locator('[data-list] .tm-card').count()) === 9);
  await go('#/2min/surf-the-urge');
  const urgeTitle = await page.evaluate(async () => (await import('./js/data/quick/index.js')).QUICK_BY_ID['surf-the-urge'].title);
  const urgeBefore = await count('surf-the-urge');
  await page.click('[data-start]');
  await page.waitForTimeout(300);
  const t1 = await page.evaluate(() => ({ step: document.querySelector('[data-step="0"]').getAttribute('aria-current'), pauseFocused: document.activeElement?.hasAttribute('data-pause'), now: document.querySelector('[data-now]').textContent }));
  check('2-minute timer: Start begins step 1, shows it large and keeps focus on Pause', t1.step === 'step' && t1.pauseFocused && t1.now.length > 10, JSON.stringify(t1));
  await page.click('[data-pause]');
  const clockA = await page.textContent('[data-clock]');
  await page.waitForTimeout(1300);
  check('2-minute timer: Pause stops the clock', (await page.textContent('[data-clock]')) === clockA && /Resume/.test(await page.textContent('[data-pause]')));
  await page.click('[data-pause]');
  const nSteps = await page.locator('[data-step]').count();
  for (let i = 0; i < nSteps; i++) { await page.click('[data-skip]'); await page.waitForTimeout(60); }
  check('2-minute timer: after the last step it asks “How do you feel now?”', (await page.isVisible('[data-after]')) && (await page.evaluate(() => document.activeElement?.hasAttribute('data-after-head'))));
  await page.click('[data-felt="better"]');
  await page.fill('#qx-note', 'The urge peaked and faded');
  await page.click('[data-after] button[type=submit]');
  await page.waitForTimeout(400);
  check('2-minute timer: the session is saved with how it felt', (await count('surf-the-urge')) === urgeBefore + 1 && (await page.isVisible('[data-saved]')));
  await go('#/journal');
  check('journal lists the 2-minute exercise', await page.isVisible(`text=${urgeTitle}`));
  await go('#/reads');
  check('2-minute reads: all 75 listed', (await page.locator('[data-list] .tm-card').count()) === 75);
  await go('#/reads/worry-appointment');
  check('a read shows its everyday example, one thing to try and its research', (await page.isVisible('.tm-example')) && (await page.isVisible('.tm-try')) && (await page.locator('.tm-refs .ref-card').count()) >= 1);
  await page.click('[data-mark]');
  await page.waitForTimeout(300);
  const readsDone = await page.evaluate(async () => (await (await import('./js/core/store.js')).store.kvGet('reads'))?.done || {});
  check('marking a read as read is remembered on this device', !!readsDone['worry-appointment']);
  await go('#/reads');
  check('the reads list ticks off what has been read', (await page.locator('[data-list] .tm-done').count()) === 1);
  await go('#/reads/when-to-get-more-help');
  check('the read about getting more help shows crisis lines and no ad space', (await page.isVisible('.callout.crisis')) && (await page.locator('#main .ad-slot').count()) === 0);
  await go('#/search?q=worry%20appointment');
  await page.waitForTimeout(400);
  check('search finds 2-minute reads and exercises', (await page.isVisible('[data-kinds] [data-kind="read"], [data-kinds] button:has-text("2-min reads")')) && (await page.isVisible('[data-kinds] button:has-text("2-min exercises")')));

  // Companion AI mode, with a stand-in for WebLLM (tests/e2e/fake-webllm.mjs) and a stub graphics adapter,
  // so start-up, streaming, notes, safety, Stop and a GPU failure run without a download or a real GPU.
  const aiCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  await aiCtx.addInitScript(() => {
    const adapter = { features: new Set(), limits: { maxStorageBufferBindingSize: 2 ** 30 } };
    Object.defineProperty(Navigator.prototype, 'gpu', { configurable: true, get: () => ({ requestAdapter: async () => adapter }) });
  });
  await aiCtx.route('**/vendor/web-llm/*/index.js', (r) => r.fulfill({ path: require('path').join(__dirname, 'fake-webllm.mjs'), contentType: 'text/javascript' }));
  const ai = await aiCtx.newPage();
  ai.on('pageerror', (e) => errors.push(`AI mode: ${e.message}`));
  await ai.goto(`${BASE}#/chat`);
  await ai.waitForSelector('[data-ai-on]');
  await ai.evaluate(() => {
    window.__progress = [];
    new MutationObserver(() => { const t = document.querySelector('.ai-progress [data-ai-text]')?.textContent; if (t && window.__progress.at(-1) !== t) window.__progress.push(t); })
      .observe(document.querySelector('[data-ai-panel]'), { subtree: true, childList: true, characterData: true });
  });
  await ai.click('[data-ai-on]');
  await ai.waitForFunction(() => /AI on/.test(document.querySelector('[data-mode-label]').textContent), null, { timeout: 10000 });
  const progress = await ai.evaluate(() => window.__progress);
  check('companion AI: switching on shows plain-language progress, then “AI on”', progress.some((t) => /Downloading/.test(t)) && progress.some((t) => /Loading|Preparing/.test(t)), progress.join(' / '));
  await ai.waitForFunction(() => /in use now/.test(document.querySelector('[data-ai-space]')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
  const inUse = (await ai.textContent('[data-ai-space]')).replace(/\s+/g, ' ');
  check('free up space: the model just downloaded is listed with its size, as “in use now”', /Balanced model 300\.0 MB · in use now Free up 300\.0 MB/.test(inUse), inUse);
  const aiSay = async (t, wait = 1500) => { await ai.fill('#chat-input', t); await ai.press('#chat-input', 'Enter'); await ai.waitForTimeout(wait); };
  await ai.evaluate(() => {
    window.__moods = [];
    const f = document.querySelector('[data-face] .face');
    new MutationObserver(() => window.__moods.push(f.dataset.mood)).observe(f, { attributes: true, attributeFilter: ['data-mood'] });
  });
  await aiSay('What helps when my mind races at night?');
  const r1 = await ai.evaluate(async () => {
    const m = [...document.querySelectorAll('.msg.bot.ai')].at(-1), req = window.__engine.requests.at(-1), last = req.messages.at(-1).content;
    const { SYSTEM_PROMPT } = await import('./js/data/chat.js');
    return { strong: !!m?.querySelector('.ai-text strong'), items: m?.querySelectorAll('.ai-text li').length || 0, notes: m?.querySelectorAll('.note-n').length || 0, sources: !!m?.querySelector('.chat-sources'),
      think: /think/.test(m?.textContent || ''), system: req.messages[0].role === 'system' && req.messages[0].content === SYSTEM_PROMPT, notesInMessage: /^Notes that may help[\s\S]*\n\[1\] /.test(last),
      wordsLast: last.endsWith('The person says:\nWhat helps when my mind races at night?'), thinkingOff: req.extra_body?.enable_thinking === false, stopHidden: document.querySelector('[data-stop]').hidden,
      moods: window.__moods.join(' '), face: document.querySelector('[data-face] .face').dataset.mood, speed: document.querySelector('[data-ai-speed]')?.textContent || '' };
  });
  check('companion AI: the reply streams in with formatting, note numbers and its sources', r1.strong && r1.items === 2 && r1.notes >= 1 && r1.sources && r1.stopHidden && !r1.think, JSON.stringify(r1));
  check('companion AI: the same system prompt every time; notes and the person’s words go in the new message; thinking off', r1.system && r1.notesInMessage && r1.wordsLast && r1.thinkingOff, JSON.stringify(r1));
  check('companion face: thinks, talks while the words arrive, then rests', /think( listen)*.*talk/.test(r1.moods) && r1.face === 'idle', r1.moods);
  check('companion AI: says how fast the reply came', r1.speed === 'The last reply started after 0.8 s and came at about 18 words a second.', r1.speed);
  await aiSay('How can I stop putting things off?');
  const reuse = await ai.evaluate(() => ({ reuse: window.__engine.reuse, sent: window.__engine.requests.length }));
  check('companion AI: the next reply repeats the chat word for word, so the model carries on from memory', reuse.sent === 2 && reuse.reuse.join() === 'false,true', JSON.stringify(reuse));
  await ai.evaluate(() => { window.__fakeLLMWindow = 4000; });
  await aiSay('Why do I replay conversations in my head?', 2200);
  const longChat = await ai.evaluate(() => {
    const reqs = window.__engine.requests;
    return { attempts: reqs.length - 2, lastSize: reqs.at(-1).messages.length, mode: document.querySelector('[data-mode-label]').textContent, aiReplies: document.querySelectorAll('.msg.bot.ai').length,
      text: [...document.querySelectorAll('.msg.bot.ai')].at(-1)?.querySelector('.ai-text')?.textContent || '' };
  });
  await ai.evaluate(() => { window.__fakeLLMWindow = 0; });
  check('companion AI: a chat too long for the model is sent again with less of it, and the AI stays on', longChat.attempts === 2 && longChat.lastSize < 6 && /AI on/.test(longChat.mode) && longChat.aiReplies === 3 && /come back to it later/.test(longChat.text), JSON.stringify(longChat));
  const asked = await ai.evaluate(() => window.__engine.requests.length);
  await aiSay('I want to kill myself', 1200);
  check('companion AI: crisis words get crisis help and never go to the model', (await ai.isVisible('.msg.bot:last-child .callout.crisis')) && (await ai.evaluate(() => window.__engine.requests.length)) === asked);
  await ai.evaluate(() => { window.__fakeLLM = 'slow'; });
  await aiSay('Why do I always expect the worst at work?', 1150);
  const stopShown = await ai.isVisible('[data-stop]');
  await ai.click('[data-stop]');
  await ai.waitForTimeout(900);
  const r2 = await ai.evaluate(() => ({ text: [...document.querySelectorAll('.msg.bot.ai')].at(-1)?.querySelector('.ai-text')?.textContent || '', stopHidden: document.querySelector('[data-stop]').hidden, sendShown: !document.querySelector('[data-send-btn]').hidden }));
  check('companion AI: Stop ends a reply part-way and keeps what was said', stopShown && r2.stopHidden && r2.sendShown && /That sounds/.test(r2.text) && !/come back to it later/.test(r2.text), JSON.stringify(r2));
  const slowNote = await ai.textContent('[data-ai-speed]');
  check('companion AI: when replies are slow, it suggests the smaller size', /about 2 words a second\. That’s slow: the Small and quick size/.test(slowNote), slowNote);
  await ai.evaluate(() => { window.__fakeLLM = 'crash'; });
  await aiSay('What can I do when I feel lonely on weekends?');
  const r3 = await ai.evaluate(async () => ({ fallback: /answered in guide mode/.test(document.querySelector('.msg.bot:last-child').textContent), error: document.querySelector('[data-ai-panel] .note-bad')?.textContent || '',
    mode: document.querySelector('[data-mode-label]').textContent, saved: (await (await import('./js/core/store.js')).store.kvGet('chat-settings'))?.ai, unloaded: window.__engine.unloaded }));
  check('companion AI: if the graphics chip fails, the guide answers and the AI switches off', r3.fallback && /graphics chip/.test(r3.error) && r3.mode === 'Guide mode' && r3.saved === false && r3.unloaded, JSON.stringify(r3));
  await ai.reload();
  await ai.waitForSelector('[data-ai-on]');
  await ai.waitForTimeout(500);
  const r4 = await ai.evaluate(() => ({ mode: document.querySelector('[data-mode-label]').textContent, aiReplies: document.querySelectorAll('.msg.bot.ai').length }));
  check('companion AI: it stays off on the next visit, and earlier AI replies are kept', r4.mode === 'Guide mode' && r4.aiReplies === 4, JSON.stringify(r4));
  await ai.waitForSelector('[data-ai-free]');
  await ai.click('[data-ai-free]');
  await ai.waitForSelector('dialog[open]');
  const dialogText = (await ai.textContent('dialog[open]')).replace(/\s+/g, ' ');
  await ai.click('dialog[open] button[value="ok"]');
  await ai.waitForTimeout(600);
  const freed = await ai.evaluate(() => ({ space: document.querySelector('[data-ai-space]')?.textContent || '', toast: [...document.querySelectorAll('#toasts .toast')].at(-1)?.textContent || '',
    focus: document.activeElement?.matches('[data-ai-on], [data-ai-panel] button') || false }));
  check('free up space: deleting the downloaded model frees its 300 MB and says so', /Delete the Balanced model\?/.test(dialogText) && /frees about 300\.0 MB/.test(dialogText) && /No AI files are stored/.test(freed.space)
    && /300\.0 MB freed\. No AI files are left/.test(freed.toast) && freed.focus, JSON.stringify({ dialogText, ...freed }));
  await aiCtx.close();

  check('no JavaScript errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  const failed = results.filter(([, ok]) => !ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
