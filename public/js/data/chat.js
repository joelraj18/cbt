// Content for the CBT companion (chat): free, well-known CBT self-help resources, conversation starters,
// small-activity ideas and the optional on-device AI models.
//
// Resources are linked, never copied: the workbooks belong to their publishers. People can download one
// and add the PDF to their own on-device library, where the companion can search it.

/** Free CBT self-help from public health services and university clinics. URLs checked when added. */
export const RESOURCES = [
  { id: 'cci', org: 'Centre for Clinical Interventions (Government of Western Australia)', url: 'https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself',
    about: 'Free, step-by-step CBT workbooks written by clinical psychologists, used by therapists worldwide. Each workbook is a set of PDF modules.',
    items: [
      ['Back from the Bluez', 'Depression', 'https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself/Depression'],
      ['What? Me Worry?', 'Worry and rumination', 'https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself/Worry-and-Rumination'],
      ['When Panic Attacks', 'Panic', 'https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself/Panic'],
      ['Stepping out of Social Anxiety', 'Social anxiety', 'https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself/Social-Anxiety'],
      ['Put Off Procrastinating', 'Procrastination', 'https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself/Procrastination'],
      ['Perfectionism in Perspective', 'Perfectionism', 'https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself/Perfectionism'],
      ['Improving Self-Esteem', 'Self-esteem', 'https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself/Self-Esteem'],
      ['Building Self-Compassion', 'Self-compassion', 'https://www.cci.health.wa.gov.au/Resources/Looking-After-Yourself/Self-Compassion'],
    ] },
  { id: 'nhs-inform', org: 'NHS inform (NHS Scotland)', url: 'https://www.nhsinform.scot/illnesses-and-conditions/mental-health/',
    about: 'Free CBT-based self-help guides with audio, from the national health information service for Scotland.',
    items: [
      ['Depression self-help guide', 'Depression', 'https://www.nhsinform.scot/illnesses-and-conditions/mental-health/mental-health-self-help-guides/depression-self-help-guide/'],
      ['Anxiety self-help guide', 'Anxiety', 'https://www.nhsinform.scot/illnesses-and-conditions/mental-health/mental-health-self-help-guides/anxiety-self-help-guide/'],
      ['Panic self-help guide', 'Panic', 'https://www.nhsinform.scot/illnesses-and-conditions/mental-health/mental-health-self-help-guides/panic-self-help-guide/'],
      ['Problem-solving self-help guide', 'Problem solving', 'https://www.nhsinform.scot/illnesses-and-conditions/mental-health/mental-health-self-help-guides/problem-solving-self-help-guide/'],
    ] },
  { id: 'cntw', org: 'Cumbria, Northumberland, Tyne and Wear NHS Foundation Trust', url: 'https://selfhelp.cntw.nhs.uk/',
    about: 'Free NHS self-help guides on depression, anxiety, stress, sleep and more, as PDFs and audio.', items: [] },
  { id: 'emm', org: 'NHS Every Mind Matters', url: 'https://www.nhs.uk/every-mind-matters/',
    about: 'NHS tips and a free personal plan built on CBT skills for stress, anxiety, low mood and sleep.', items: [] },
  { id: 'getselfhelp', org: 'Get Self Help', url: 'https://www.getselfhelp.co.uk/',
    about: 'Free CBT worksheets and information sheets, widely used in NHS talking therapies.', items: [] },
  { id: 'llttf', org: 'Living Life to the Full', url: 'https://llttf.com/',
    about: 'Plain-language online CBT courses and booklets by psychiatrist Chris Williams.', items: [] },
  { id: 'anxiety-canada', org: 'Anxiety Canada', url: 'https://www.anxietycanada.com/',
    about: 'Free CBT-based anxiety resources and the MindShift CBT app.', items: [] },
];

/** First things people can tap. `send` is what gets sent as if typed. */
export const STARTERS = [
  { label: 'I’m feeling anxious', send: 'I’m feeling anxious' },
  { label: 'Help me with a thought', send: 'Help me with a thought' },
  { label: 'I can’t get started', send: 'I can’t get started on anything' },
  { label: 'I’m worrying a lot', send: 'I keep worrying' },
  { label: 'I’m being hard on myself', send: 'I’m being really hard on myself' },
  { label: 'Breathe with me', send: 'Breathe with me' },
  { label: 'Give me a line', send: 'Give me a line to say to myself' },
  { label: 'What is CBT?', send: 'What is CBT?' },
];

/** Small activities for behavioural activation, by energy level (0–10). */
export const ACTIVITIES = {
  low: ['Open the curtains and let some daylight in', 'Drink a glass of water', 'Step outside for two minutes', 'Send one short message to someone you like', 'Have a shower or wash your face', 'Put on a song you used to love'],
  medium: ['Go for a 10-minute walk', 'Tidy one small surface', 'Make a simple meal', 'Do one small job you’ve been putting off, for 10 minutes', 'Call a friend or family member', 'Stretch for five minutes'],
  high: ['Do 20 minutes of exercise you enjoy', 'Work on an important task for 25 minutes', 'Meet someone for a coffee or a walk', 'Cook something new', 'Spend 30 minutes on a hobby', 'Plan something to look forward to this week'],
};

/** Optional on-device AI models (WebLLM). Sizes are approximate downloads; memory is what the GPU needs.
 *  gen: sampling settings from each model maker's recommendations (Qwen2.5-Instruct defaults; Qwen3 in
 *  non-thinking mode, with a mild presence penalty against the loops small quantised models can fall into).
 *  notes: how many notes from the site a message may carry (the smallest model does best with fewer).
 *  maxTokens: the longest reply, a little over the 2–5 sentences the prompt asks for. */
export const MODELS = [
  { id: 'small', name: 'Small and quick', model: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', fallback: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC', download: '≈ 0.3 GB', memory: '≈ 1 GB', note: 'Works on most laptops and many phones. Simple answers.',
    notes: 2, maxTokens: 300, gen: { temperature: 0.7, top_p: 0.8, repetition_penalty: 1.05 } },
  { id: 'balanced', name: 'Balanced', model: 'Qwen3-1.7B-q4f16_1-MLC', fallback: 'Qwen3-1.7B-q4f32_1-MLC', download: '≈ 1 GB', memory: '≈ 2 GB', note: 'Better conversations. Needs a recent computer.', recommended: true, thinking: true,
    notes: 3, maxTokens: 380, gen: { temperature: 0.7, top_p: 0.8, presence_penalty: 0.5, frequency_penalty: 0.2 } },
  { id: 'best', name: 'Most capable', model: 'Qwen3-4B-q4f16_1-MLC', fallback: 'Qwen3-4B-q4f32_1-MLC', download: '≈ 2.3 GB', memory: '≈ 3.5 GB', note: 'The most thoughtful replies. Needs a powerful computer with a good graphics chip.', thinking: true,
    notes: 3, maxTokens: 420, gen: { temperature: 0.7, top_p: 0.8, presence_penalty: 0.5, frequency_penalty: 0.2 } },
];
export const MODEL_BY_ID = Object.fromEntries(MODELS.map((m) => [m.id, m]));

/** How the on-device AI should behave. Short and specific, because small models follow short prompts best. */
export const SYSTEM_PROMPT = `You are the CBT companion on a self-help website. You are kind, warm and practical. You are not a therapist and you never diagnose.

How to reply:
- Use plain, friendly English with British spelling. Keep replies short: 2 to 5 sentences.
- First show you understand how the person feels. Then offer one CBT idea or one small next step, or ask one gentle question.
- Use CBT skills: notice thinking traps (all-or-nothing, overgeneralising, mental filter, discounting the positive, mind reading, fortune telling, catastrophising, emotional reasoning, should statements, labelling, personalising, magnifying, compare and despair, permission-giving thoughts), weigh up the evidence, find a balanced thought the person can believe, plan small activities, face fears in small steps, worry time, slow breathing, problem solving and self-compassion.
- Suggest balanced, believable thoughts, not over-the-top positivity.
- Some messages come with numbered notes from this website. Use a note when it helps and mention its number, like [1]. If you are not sure, say so.
- Never give medical or medication advice. Suggest talking to a doctor or therapist when problems are serious or lasting.
- If the person mentions suicide, self-harm, harming someone, abuse or being in danger, say you are worried about them and ask them to contact emergency services or a crisis line now.`;
