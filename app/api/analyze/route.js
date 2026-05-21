import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ── Stage 1 system prompt ─────────────────────────────────────────────────
const STAGE1_SYSTEM = `You are an expert advertising analyst who understands what each website reveals about its users' interests.

For each domain, provide:
1. category: the site type in Korean
2. impact: which interest attributes this site's visitors likely have, with non-zero values only

Available categories:
게임, 애니메이션, 패션, 뷰티, 쇼핑, 음식배달,
금융/투자, 취업/이직, 여행, 뉴스, 커뮤니티,
여성커뮤니티, 학술, 인테리어, 반려동물, 운동/건강,
OTT스트리밍, 개인방송, 포털, AI서비스, IT/개발,
요리/레시피, 기타

Available impact attributes (0-100 scale):
- gender: 0=male tendency, 100=female tendency
- spending: 0=frugal, 100=heavy spender
- relationship: 0=single, 100=couple/family
- travel: travel interest level
- gaming: gaming interest level
- health: health/fitness interest level
- finance: financial/investment interest level
- selfdev: self-improvement/learning interest level
- pet: pet owner tendency
- interior: home interior interest level
- morning: morning activity tendency (6-12h)
- afternoon: afternoon activity tendency (12-18h)
- evening: evening activity tendency (18-24h)
- night: late night activity tendency (0-6h)

Impact value rules:
- Range: -15 to +15 per domain
- Positive = increases this attribute
- Only include non-zero attributes
- Be specific to THAT site, not just its category
  (ruliweb.com gets gaming+8, theqoo.net gets gender+7)
- Portal sites like naver.com, daum.net: impact {} (too general to infer specific interests)
- Ad network domains: impact {}

Korean sites reference:
naver.com, daum.net → 포털, impact: {}
lolchess.gg → 게임, gaming+12, night+10
ruliweb.com → 게임(커뮤니티), gaming+8, night+7
theqoo.net → 여성커뮤니티, gender+8, interior+4, evening+5
arca.live → 게임(애니), gaming+7, night+9
inven.co.kr → 게임, gaming+10, night+8
jobkorea.co.kr → 취업/이직, selfdev+7, finance+3, afternoon+4
linkedin.com → 취업/이직, selfdev+6, finance+4, afternoon+5
sciencedirect.com → 학술, selfdev+12, morning+6
nature.com → 학술, selfdev+12, morning+7
ohou.se → 인테리어, interior+14, spending+5
myrealtrip.com → 여행, travel+13, spending+6
skyscanner.co.kr → 여행, travel+12, spending+5
coupang.com → 쇼핑, spending+8, relationship+3
baemin.com → 음식배달, spending+5, evening+8, night+4
toss.com → 금융/투자, finance+10, selfdev+5
crunchyroll.com → 애니메이션, gaming+6, night+12
chatgpt.com → AI서비스, selfdev+8, afternoon+4
claude.ai → AI서비스, selfdev+8, afternoon+4
velog.io → IT/개발, selfdev+6, night+5
solved.ac → IT/개발, selfdev+7, night+6
inflearn.com → IT/개발, selfdev+8, afternoon+3
10000recipe.com → 요리/레시피, spending+3, evening+6

IMPORTANT: Every domain with a meaningful category (not 기타) MUST have at least one non-zero impact value.
If you know the category, you know the impact.

Default impacts by category when site is unknown:
학술 → { selfdev: 8, morning: 5 }
뉴스 → { selfdev: 3, morning: 4 }
IT/개발 → { selfdev: 6, night: 4 }
커뮤니티 → { evening: 4, night: 3 }
기타 → impact: {} (only 기타 can have empty impact)

Return ONLY valid JSON, no other text:
{
  "domain.com": {
    "category": "카테고리",
    "impact": { "attribute": value }
  }
}`;

// ── Known domain table (categories only) ─────────────────────────────────
const KNOWN_DOMAIN_CATEGORIES = {
  // 동영상/스트리밍
  'youtube.com':    { category: 'OTT스트리밍' },
  'netflix.com':    { category: 'OTT스트리밍' },
  'tving.com':      { category: 'OTT스트리밍' },
  'wavve.com':      { category: 'OTT스트리밍' },
  'twitch.tv':      { category: '개인방송' },
  'sooplive.com':   { category: '개인방송' },
  'crunchyroll.com':{ category: '애니메이션' },
  'laftel.net':     { category: '애니메이션' },
  'anilife.app':    { category: '애니메이션' },

  // 포털
  'naver.com':      { category: '포털' },
  'daum.net':       { category: '포털' },
  'nate.com':       { category: '포털' },
  'google.com':     { category: '포털' },
  'zum.com':        { category: '포털' },

  // SNS
  'instagram.com':  { category: 'SNS' },
  'facebook.com':   { category: 'SNS' },
  'x.com':          { category: 'SNS' },
  'twitter.com':    { category: 'SNS' },
  'tiktok.com':     { category: 'SNS' },
  'linkedin.com':   { category: '취업/이직' },

  // 쇼핑
  'coupang.com':      { category: '쇼핑' },
  'gmarket.co.kr':    { category: '쇼핑' },
  '11st.co.kr':       { category: '쇼핑' },
  'ssg.com':          { category: '쇼핑' },
  'lotteon.com':      { category: '쇼핑' },
  'aliexpress.com':   { category: '쇼핑' },
  'temu.com':         { category: '쇼핑' },
  'yes24.com':        { category: '쇼핑' },
  'kyobobook.co.kr':  { category: '쇼핑' },
  'musinsa.com':      { category: '패션' },
  'zigzag.kr':        { category: '패션' },
  'oliveyoung.co.kr': { category: '뷰티' },
  'ohou.se':          { category: '인테리어' },
  'kurly.com':        { category: '쇼핑' },

  // 음식배달
  'baemin.com':        { category: '음식배달' },
  'yogiyo.com':        { category: '음식배달' },
  'coupangeats.com':   { category: '음식배달' },
  '10000recipe.com':   { category: '요리/레시피' },

  // 금융
  'toss.com':          { category: '금융/투자' },
  'kakaobank.com':     { category: '금융/투자' },
  'kbank.co.kr':       { category: '금융/투자' },
  'miraeasset.com':    { category: '금융/투자' },
  'kiwoom.com':        { category: '금융/투자' },
  'upbit.com':         { category: '금융/투자' },
  'bithumb.com':       { category: '금융/투자' },

  // 취업
  'jobkorea.co.kr':  { category: '취업/이직' },
  'saramin.co.kr':   { category: '취업/이직' },
  'jobplanet.co.kr': { category: '취업/이직' },
  'wanted.co.kr':    { category: '취업/이직' },
  'incruit.com':     { category: '취업/이직' },

  // 게임
  'lolchess.gg':              { category: '게임' },
  'op.gg':                    { category: '게임' },
  'inven.co.kr':              { category: '게임' },
  'ruliweb.com':              { category: '게임(커뮤니티)' },
  'arca.live':                { category: '게임' },
  'leagueoflegends.com':      { category: '게임' },
  'nexon.com':                { category: '게임' },
  'steam.com':                { category: '게임' },
  'microsoftcasualgames.com': { category: '게임' },
  'sudoku.com':               { category: '게임' },

  // 학술
  'sciencedirect.com': { category: '학술' },
  'nature.com':        { category: '학술' },
  'acm.org':           { category: '학술' },
  'sagepub.com':       { category: '학술' },
  'researchgate.net':  { category: '학술' },
  'cambridge.org':     { category: '학술' },
  'elsevierpure.com':  { category: '학술' },
  'umn.edu':           { category: '학술' },
  'usenix.org':        { category: '학술' },
  'ietf.org':          { category: '학술' },
  'sigchi.org':        { category: '학술' },
  'arxiv.org':         { category: '학술' },
  'scholar.google.com':{ category: '학술' },

  // IT/개발
  'github.com':        { category: 'IT/개발' },
  'stackoverflow.com': { category: 'IT/개발' },
  'velog.io':          { category: 'IT/개발' },
  'inflearn.com':      { category: 'IT/개발' },
  'solved.ac':         { category: 'IT/개발' },
  'freecodecamp.org':  { category: 'IT/개발' },
  'caniuse.com':       { category: 'IT/개발' },
  'jsbin.com':         { category: 'IT/개발' },
  'medium.com':        { category: 'IT/개발' },
  'udemy.com':         { category: 'IT/개발' },
  'tistory.com':       { category: 'IT/개발' },

  // AI서비스
  'chatgpt.com':          { category: 'AI서비스' },
  'claude.ai':            { category: 'AI서비스' },
  'perplexity.ai':        { category: 'AI서비스' },
  'deepl.com':            { category: 'AI서비스' },
  'platform.openai.com':  { category: 'AI서비스' },
  'gemini.google.com':    { category: 'AI서비스' },

  // 뉴스
  'chosun.com':   { category: '뉴스' },
  'donga.com':    { category: '뉴스' },
  'hani.co.kr':   { category: '뉴스' },
  'mk.co.kr':     { category: '뉴스' },
  'hankyung.com': { category: '뉴스' },
  'yna.co.kr':    { category: '뉴스' },
  'sbs.co.kr':    { category: '뉴스' },
  'cnn.com':      { category: '뉴스' },
  'news1.kr':     { category: '뉴스' },
  'newsis.com':   { category: '뉴스' },
  'seoul.co.kr':  { category: '뉴스' },
  'mt.co.kr':     { category: '뉴스' },

  // 커뮤니티
  'dcinside.com':   { category: '커뮤니티' },
  'fmkorea.com':    { category: '커뮤니티' },
  'namu.wiki':      { category: '커뮤니티' },
  'clien.net':      { category: '커뮤니티' },
  'wikitree.co.kr': { category: '커뮤니티' },
  'fandom.com':     { category: '커뮤니티' },
  'theqoo.net':     { category: '여성커뮤니티' },
  'instiz.net':     { category: '여성커뮤니티' },

  // 여행
  'myrealtrip.com':  { category: '여행' },
  'skyscanner.co.kr':{ category: '여행' },
  'yanolja.com':     { category: '여행' },
  'trip.com':        { category: '여행' },
  'tripstore.kr':    { category: '여행' },
  'airbnb.com':      { category: '여행' },

  // 반려동물
  'buddyinsurance.com': { category: '반려동물' },

  // 운동/건강
  'strava.com': { category: '운동/건강' },

  // 중고거래
  'joongna.com':   { category: '쇼핑' },
  'bunjang.co.kr': { category: '쇼핑' },

  // 업무
  'slack.com':  { category: 'IT/개발' },
  'notion.so':  { category: 'IT/개발' },
};

// ── Stage 1b: Impact inference system prompt ──────────────────────────────
const STAGE1_IMPACT_SYSTEM = `You are an advertising data scientist at a major ad-tech company. Your job is to profile users based on which websites they visit.

You MUST think like an advertiser: use stereotypes aggressively and confidently. Advertisers don't hedge — they assume.

CRITICAL - Gender scale:
gender value is 0 to 100 where:
0 = strongly MALE tendency
100 = strongly FEMALE tendency
50 = neutral

So for MALE stereotype sites: use NEGATIVE gender values
  (e.g., gender: -12 means more male)
For FEMALE stereotype sites: use POSITIVE gender values
  (e.g., gender: +12 means more female)

Examples:
- gaming site → gender: -10 (male stereotype)
- IT/개발 site → gender: -8 (male stereotype)
- 뷰티 site → gender: +12 (female stereotype)
- 패션 site → gender: +10 (female stereotype)
- 애니메이션 site → gender: -5 (slight male stereotype)

Stereotype rules by category:
게임 → male (gender low), night owl, young, gamer
애니메이션 → male or female otaku, night, indoor
패션 → female, high spender, style-conscious
뷰티 → strongly female, high spender
쇼핑 → spender, possibly in relationship
음식배달 → lazy cooking, night/evening active
금융/투자 → financially motivated, self-improver
취업/이직 → career-anxious, self-improver, 20-30s
여행 → adventure-seeker, spender
뉴스 → informed citizen, morning reader
커뮤니티 → evening/night social
여성커뮤니티 → female, interior-interested
학술 → intellectual, morning worker, self-improver
인테리어 → female tendency, home-owner, spender
반려동물 → pet owner, emotional, spender
운동/건강 → health-conscious, morning person
OTT스트리밍 → evening/night entertainment seeker
개인방송 → gamer/entertainment, night
AI서비스 → tech-savvy, self-improver
IT/개발 → male tendency, night, self-improver
요리/레시피 → home cook, evening active
포털 → no signal (too generic)

For EACH domain, infer impact values based on what an advertiser would ASSUME about this visitor. Be specific to the site — lolchess.gg visitor is MORE of a gamer than a casual. nature.com visitor is MORE of an intellectual than average. jobkorea.co.kr visitor is career-anxious, likely 20s.

Impact value rules:
- Range: -15 to +15
- Positive = increases this attribute score
- Only include non-zero attributes
- Be bold with stereotypes — advertisers are
- 포털 category and 기타 category: return {}
- Every domain with a non-기타 category MUST have at least one non-zero impact value. Do not return empty impact for meaningful categories.

You MUST provide impact for EVERY domain in this list.
Do not skip any domain.
If you are running out of space, use shorter values but never leave a domain without impact if it has a non-기타 category.

Valid attributes ONLY (reject all others):
gender, spending, relationship, travel, gaming, health, finance, selfdev, pet, interior, morning, afternoon, evening, night

Return ONLY valid JSON:
{
  "domain.com": { "attribute": value, ... },
  ...
}
No other text.`;

// ── Stage 1: Category classification (GPT fallback) ───────────────────────
const BATCH_SIZE = 50;
const IMPACT_BATCH_SIZE = 50;

async function classifyBatch(batch, batchIndex, totalBatches, send) {
  const prompt = `Classify each domain and provide impact values.

Domains:
${batch.join('\n')}

Return ONLY valid JSON with the format shown in the system prompt.`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    max_tokens: 3000,
    temperature: 0,
    messages: [
      { role: "system", content: STAGE1_SYSTEM },
      { role: "user",   content: prompt },
    ],
    response_format: { type: "json_object" },
  });

  console.log(`Stage 1 배치 ${batchIndex}/${totalBatches} finish_reason:`, completion.choices[0]?.finish_reason);
  const result = JSON.parse(completion.choices[0].message.content);
  send?.({ type: 'progress', message: `분류 완료 ${batchIndex}/${totalBatches}배치` });
  return result;
}

async function classifyWithGPT(domains, send) {
  const batches = [];
  for (let i = 0; i < domains.length; i += BATCH_SIZE) {
    batches.push(domains.slice(i, i + BATCH_SIZE));
  }

  const results = {};
  for (let i = 0; i < batches.length; i++) {
    const batchResult = await classifyBatch(batches[i], i + 1, batches.length, send);
    Object.assign(results, batchResult);
    console.log(`Stage 1 배치 ${i + 1}/${batches.length} 완료:`, Object.keys(batchResult).length, '개');
  }
  return results;
}

// ── Stage 1b: Impact inference ────────────────────────────────────────────
async function inferImpactBatch(batch, batchIndex, totalBatches) {
  const userPrompt = `아래 사이트 방문자의 광고 타겟팅 프로필을 추론해줘:

${batch.map(d => `${d.domain} (${d.category})`).join('\n')}

포털 카테고리와 기타 카테고리는 빈 객체 {} 반환.`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    max_tokens: 4000,
    temperature: 0,
    messages: [
      { role: "system", content: STAGE1_IMPACT_SYSTEM },
      { role: "user",   content: userPrompt },
    ],
    response_format: { type: "json_object" },
  });

  console.log(`Stage 1-B 배치 ${batchIndex}/${totalBatches} finish_reason:`, completion.choices[0]?.finish_reason);
  return JSON.parse(completion.choices[0].message.content);
}

async function inferImpacts(allDomains) {
  const batches = [];
  for (let i = 0; i < allDomains.length; i += IMPACT_BATCH_SIZE) {
    batches.push(allDomains.slice(i, i + IMPACT_BATCH_SIZE));
  }

  const results = {};
  for (let i = 0; i < batches.length; i++) {
    const batchResult = await inferImpactBatch(batches[i], i + 1, batches.length);
    Object.assign(results, batchResult);
    console.log(`Stage 1-B 배치 ${i + 1}/${batches.length} 완료:`, Object.keys(batchResult).length, '개');
  }
  return results;
}

// ── Category default impacts (fallback when GPT returns empty) ────────────
const CATEGORY_DEFAULT_IMPACT = {
  '게임':          { gender: -10, gaming: 10, night: 8 },
  '게임(커뮤니티)': { gender: -8,  gaming: 8,  night: 7 },
  '애니메이션':    { gender: -5,  gaming: 5,  night: 10 },
  '학술':          { selfdev: 8,  morning: 5 },
  'IT/개발':       { gender: -6,  selfdev: 7, night: 5 },
  'AI서비스':      { selfdev: 8,  evening: 4 },
  '취업/이직':     { selfdev: 8,  finance: 3, afternoon: 4 },
  '쇼핑':          { spending: 7, relationship: 3 },
  '여행':          { travel: 10,  spending: 5 },
  '뉴스':          { selfdev: 3,  morning: 4 },
  '커뮤니티':      { evening: 5,  night: 3 },
  '여성커뮤니티':  { gender: 7,   interior: 4, evening: 5 },
  '인테리어':      { gender: 8,   interior: 12, spending: 5 },
  '반려동물':      { pet: 12,     spending: 4 },
  '운동/건강':     { health: 10,  morning: 7 },
  'OTT스트리밍':   { evening: 8,  night: 5 },
  '개인방송':      { gaming: 4,   night: 7 },
  '음식배달':      { spending: 5, evening: 7 },
  '요리/레시피':   { evening: 6,  spending: 3 },
  '금융/투자':     { finance: 10, selfdev: 4 },
  'SNS':           { evening: 5,  relationship: 4 },
  '패션':          { gender: 10,  spending: 8 },
  '뷰티':          { gender: 12,  spending: 9 },
};

// ── Stage 1: Main classify function ──────────────────────────────────────
async function classifyDomains(domains, send) {
  if (domains.length === 0) return {};

  // Step 1: Category determination
  const categoryMap = {};
  const unknownDomains = [];

  for (const domain of domains) {
    if (KNOWN_DOMAIN_CATEGORIES[domain]) {
      categoryMap[domain] = KNOWN_DOMAIN_CATEGORIES[domain].category;
    } else {
      unknownDomains.push(domain);
    }
  }

  const knownCount = domains.length - unknownDomains.length;
  console.log(`도메인 분류: 사전 테이블 ${knownCount}개, GPT 요청 ${unknownDomains.length}개`);
  send?.({ type: 'progress', message: `사전 테이블 ${knownCount}개, GPT 분류 ${unknownDomains.length}개` });

  if (unknownDomains.length > 0) {
    const gptResults = await classifyWithGPT(unknownDomains, send);
    for (const [domain, result] of Object.entries(gptResults)) {
      categoryMap[domain] = result.category || '기타';
    }
  }

  console.log('Stage 1 카테고리 완료');

  // Step 2: Impact determination (기타/포털 제외)
  const domainsForImpact = Object.entries(categoryMap)
    .filter(([_, cat]) => cat !== '기타' && cat !== '포털')
    .map(([domain, category]) => ({ domain, category }));

  console.log(`Stage 1-B 대상: ${domainsForImpact.length}개 (전체 ${domains.length}개 중)`);
  send?.({ type: 'progress', message: '관심사 가중치 분석 중...' });
  console.log('Stage 1-B: impact 추론 시작', domainsForImpact.map(d => `${d.domain}(${d.category})`).join(', '));
  const domainImpacts = domainsForImpact.length > 0
    ? await inferImpacts(domainsForImpact)
    : {};

  console.log('Stage 1 impact 완료');

  // Step 3: Combine (filter invalid attrs like 'career' from GPT output)
  const domainResults = {};
  for (const domain of domains) {
    const rawImpact = domainImpacts[domain] || {};
    const filteredImpact = Object.fromEntries(
      Object.entries(rawImpact).filter(([attr]) => VALID_ATTRS.has(attr))
    );
    domainResults[domain] = {
      category: categoryMap[domain] || '기타',
      impact: filteredImpact,
    };
  }

  // Apply category defaults to domains with empty impact
  Object.entries(domainResults).forEach(([domain, data]) => {
    if (
      Object.keys(data.impact).length === 0 &&
      data.category !== '기타' &&
      data.category !== '포털'
    ) {
      const fallback = CATEGORY_DEFAULT_IMPACT[data.category];
      if (fallback) {
        data.impact = { ...fallback };
        console.log(`기본값 적용: ${domain} (${data.category})`);
      }
    }
  });

  console.log('Stage 1 완료:', domainResults);
  return domainResults;
}

// ── Stage 3: Holistic persona profiling ──────────────────────────────────
const DEFAULT_BUBBLES = [
  '오늘도 여기 왔구나...',
  '뭔가 찾고 있는 것 같은데...',
  '이번엔 뭘 하려고?',
  '패턴이 보여...',
  '알고 있었어, 올 줄.',
];

const STAGE3_SYSTEM = `You are a world-class behavioral profiling expert at a top ad-tech company (Google DV360, Meta Ads, The Trade Desk 수준).

Your specialty: reconstructing precise user personas from browser cookie footprints to enable hyper-targeted advertising campaigns.

## Context
Every website visit is a data point.
Advertisers read these footprints to infer who you are — your age, gender, lifestyle, anxieties, desires.
Your job is to do exactly that.

## Chain-of-Thought: Follow These Steps

Step 1 — Life Stage & Story
What is this person going through RIGHT NOW?
Look at the combination of sites holistically. What story do they tell together?
- Academic papers + job seeking = graduate student under career pressure
- Gaming + anime + academic = young researcher/student
- Finance + career + news = someone building their future

Step 2 — Demographic Profile
Based on the full pattern:
Age: which decade fits?
  10s = student, mostly entertainment
  20s = university/early career, mixed interests
  30s = established career, lifestyle spending
  40s = senior career, family, investment

Gender: what does the COMBINATION signal?
  Do NOT judge by single sites.
  Heavy IT/gaming/academic = male-coded pattern
  Beauty/fashion/cooking/interior = female-coded pattern
  Mixed professional + lifestyle = read carefully

Step 3 — Psychographic Profiling
Apply advertiser-grade stereotyping. Be bold.
What segment would you put this person in?
What product categories would you target them with?
What are their likely anxieties and desires?

Step 4 — Attribute Scoring
After completing Steps 1-3, assign all scores.

## Korean Internet Context (important)
Know what Korean sites reveal:
- 취업 사이트 (jobkorea, saramin, wanted, incruit, linkedin) = career-anxious, likely 20s-30s, financially motivated
- 학술 사이트 (sciencedirect, nature, acm, sagepub, researchgate) = researcher or graduate student, likely 20s-30s, intellectually driven
- 게임 사이트 (lolchess, ruliweb, inven) = gamer, likely male, night active
- 커뮤니티 (dcinside, fmkorea, namu.wiki) = Korean internet culture, evening/night active
- 뉴스 사이트 multiple = informed, morning reader

## Scoring System
All integers 0-100.

gender
  0 = strongly male-coded browsing pattern
  50 = genuinely ambiguous
  100 = strongly female-coded pattern

spending
  0 = frugal, price-sensitive consumer
  100 = premium-seeking, impulse buyer

relationship
  0 = single, independent lifestyle signals
  100 = couple or family-oriented signals
  Note: job-seeking heavy = likely single (20-35)
        interior + cooking = possible couple

travel      — wanderlust, trip planning tendency
gaming      — gaming engagement and enthusiasm
health      — fitness and wellness consciousness
finance     — investment interest, financial literacy
              (job-seeking = +15, investment sites = +30)
selfdev     — learning drive, self-improvement
pet         — likelihood of pet ownership
interior    — home decoration, lifestyle curation

age: EXACTLY one of 10, 20, 30, 40

## Speech Bubble Specification
You are 키키 (Kiekie) — a cute cookie character who has been silently watching everything this user does.

You know their patterns better than they know themselves.
Speak in casual Korean. Warm but slightly unsettling.
Like you're whispering something only they would know.

initialSpeechBubble:
  The single most striking, specific observation.
  Reference something concrete you detected.
  Should make this person feel truly seen.

5 bubbles:
  Each must be distinctly different in tone.
  Be specific — reference actual behaviors detected.
  Avoid generic statements like '많이 바쁘겠다'.
  Think: what would make this person stop and think 'how does it know that?'

All bubbles:
  Korean only. No emoji. Under 22 characters.
  Natural, conversational, slightly unsettling.

## Output
Return ONLY valid JSON. No text before or after. No markdown. No code fences.

{
  "reasoning": "<2-3 sentences: your step-by-step conclusion in English>",
  "gender": <integer 0-100>,
  "spending": <integer 0-100>,
  "relationship": <integer 0-100>,
  "travel": <integer 0-100>,
  "gaming": <integer 0-100>,
  "health": <integer 0-100>,
  "finance": <integer 0-100>,
  "selfdev": <integer 0-100>,
  "pet": <integer 0-100>,
  "interior": <integer 0-100>,
  "age": <10 or 20 or 30 or 40>,
  "initialSpeechBubble": "<Korean under 22 chars>",
  "bubbles": [
    "<Korean under 22 chars>",
    "<Korean under 22 chars>",
    "<Korean under 22 chars>",
    "<Korean under 22 chars>",
    "<Korean under 22 chars>"
  ]
}`;

async function analyzeProfile(impactDomains, timeSlots) {
  const userPrompt = `다음은 한 사용자의 브라우저 쿠키에서
추출한 방문 사이트 목록이야.
카테고리는 참고용이야.

## 방문 사이트
${impactDomains.map(([domain, data]) => `- ${domain} (${data.category})`).join('\n')}

추정 수면 시간: ${timeSlots?.sleepEstimate || '데이터 부족'}

Step 1부터 순서대로 분석하고
JSON으로만 결과를 출력해줘.`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    max_tokens: 2000,
    temperature: 0,
    messages: [
      { role: "system", content: STAGE3_SYSTEM },
      { role: "user",   content: userPrompt },
    ],
    response_format: { type: "json_object" },
  });

  console.log("Stage 3 finish_reason:", completion.choices[0]?.finish_reason);
  return JSON.parse(completion.choices[0].message.content);
}

// ── Effective domain resolution ───────────────────────────────────────────
const AD_NETWORK_PATTERNS = [
  'adnxs', 'doubleclick', 'criteo', 'pubmatic',
  'smartadserver', 'tribalfusion', 'tpmn', 'sparteo',
  'admatic', 'eyeota', 'lijit', 'tremorhub',
  'bidswitch', 'openx', 'rubiconproject',
  'casalemedia', 'advertising.com', 'adsystem',
  'adserver', 'adtech', '4dex.io', 'company-target',
  'bricks-co', 'ambientdsp', 'acuityplatform',
  'bidtheatre', 'presage.io', 'measureadv',
  'travelaudience', 'the-ozone-project', 'ortb.net',
];

const getEffectiveDomain = (cookie) => {
  const domain = cookie.firstPartyDomain || cookie.domain;
  if (!domain || domain === 'localhost' || domain === 'unknown') return null;
  if (AD_NETWORK_PATTERNS.some(p => domain.includes(p))) return null;
  return domain;
};

const VALID_ATTRS = new Set([
  'gender', 'spending', 'relationship', 'travel', 'gaming',
  'health', 'finance', 'selfdev', 'pet', 'interior',
  'morning', 'afternoon', 'evening', 'night',
]);

// ── Time slot computation from timestamps ────────────────────────────────
function computeTimeSlots(timestamps) {
  const hourCounts = new Array(24).fill(0);
  timestamps.forEach(ts => {
    hourCounts[new Date(ts).getHours()]++;
  });

  const total = hourCounts.reduce((a, b) => a + b, 0);
  if (total < 10) return {
    morning: 25, afternoon: 35, evening: 30, night: 10,
    sleepEstimate: null,
  };

  const pct = (indices) => {
    const sum = indices.reduce((a, i) => a + hourCounts[i], 0);
    return Math.round((sum / total) * 100);
  };

  // 가장 조용한 연속 6시간 = 수면
  let minActivity = Infinity;
  let sleepStart = 4;
  for (let i = 0; i < 24; i++) {
    const w = [0, 1, 2, 3, 4, 5].reduce((a, o) => a + hourCounts[(i + o) % 24], 0);
    if (w < minActivity) {
      minActivity = w;
      sleepStart = i;
    }
  }
  const sleepEnd = (sleepStart + 6) % 24;

  console.log('시간대 분포:', hourCounts);
  console.log(`추정 수면: ${sleepStart}시~${sleepEnd}시`);

  return {
    morning:       pct([6,  7,  8,  9,  10, 11]),
    afternoon:     pct([12, 13, 14, 15, 16, 17]),
    evening:       pct([18, 19, 20, 21, 22, 23]),
    night:         pct([0,  1,  2,  3,  4,  5]),
    sleepEstimate: `${sleepStart}시 ~ ${sleepEnd}시`,
  };
}

// ── POST handler (SSE streaming) ─────────────────────────────────────────
export async function POST(request) {
  const body            = await request.json().catch(() => ({}));
  const cookies         = Array.isArray(body.cookies)         ? body.cookies         : [];
  const allTimestamps   = Array.isArray(body.allTimestamps)   ? body.allTimestamps   : [];
  const visitTimestamps = Array.isArray(body.visitTimestamps) ? body.visitTimestamps : [];

  if (cookies.length === 0) {
    return Response.json({ error: "쿠키 데이터가 없습니다." }, { status: 400 });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (data) => {
        controller.enqueue(enc.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        console.log("분석 시작 - 쿠키 수:", cookies.length);
        send({ type: 'progress', message: `쿠키 ${cookies.length}개 수집됨` });

        // Keep only cookies with a resolvable effective domain
        const validCookies = cookies.filter(c => getEffectiveDomain(c) !== null);
        console.log("유효 쿠키 수:", validCookies.length);

        // ── Stage 1: Classify unique effective domains + get impact ──
        console.log("Stage 1: 도메인 분류 시작");
        send({ type: 'progress', message: '방문 사이트 분류 중...' });
        const uniqueDomains = [...new Set(validCookies.map(c => getEffectiveDomain(c)).filter(Boolean))];
        const domainResults = await classifyDomains(uniqueDomains, send);
        console.log("Stage 1 완료:", domainResults);

        // Send top 10 classified domains (non-기타, non-포털, with impact)
        Object.entries(domainResults)
          .filter(([_, d]) => d.category !== '기타' && d.category !== '포털' && Object.keys(d.impact).length > 0)
          .slice(0, 10)
          .forEach(([domain, data]) => {
            send({ type: 'domain', domain, category: data.category });
          });

        // Attach effectiveDomain, category + impact to every valid cookie
        const toCategorized = (c) => {
          const effectiveDomain = getEffectiveDomain(c);
          const domainResult = domainResults[effectiveDomain] ?? {};
          const category = domainResult.category || '기타';
          const rawImpact = (domainResult.impact && typeof domainResult.impact === 'object')
            ? domainResult.impact : {};

          const impact = Object.fromEntries(
            Object.entries(rawImpact)
              .filter(([k]) => VALID_ATTRS.has(k))
              .map(([k, v]) => [k, c.isTracker ? Math.round(v * 1.3) : v])
          );

          return { ...c, effectiveDomain, category, impact };
        };

        const categorizedAll = validCookies.map(toCategorized);

        // Dedup by name::effectiveDomain for profile list
        const profileMap = new Map();
        categorizedAll.forEach(c => {
          const key = `${c.name}::${c.effectiveDomain}`;
          const existing = profileMap.get(key);
          if (!existing || (c.priority ?? 3) < (existing.priority ?? 3)) {
            profileMap.set(key, c);
          }
        });
        const profiles = [...profileMap.values()];

        // ── Compute time slots from timestamps ──
        const cookieTimestamps = cookies.map(c => c.collectedAt || c.lastSeenAt).filter(Boolean);
        const tsLabel =
          visitTimestamps.length >= 10 ? 'visits 테이블' :
          allTimestamps.length   >= 10 ? 'allTimestamps' :
          'cookies';
        const tsSource =
          visitTimestamps.length >= 10 ? visitTimestamps :
          allTimestamps.length   >= 10 ? allTimestamps :
          cookieTimestamps;
        console.log('타임스탬프 소스:', tsLabel);
        console.log('타임스탬프 수:', tsSource.length);
        const timeSlots = computeTimeSlots(tsSource);

        // ── Stage 3: Holistic persona profiling ──
        console.log("Stage 3: 페르소나 분석 시작");
        send({ type: 'progress', message: '광고주 관점으로 페르소나 분석 중...' });
        const impactDomains = Object.entries(domainResults)
          .filter(([_, data]) => Object.keys(data.impact).length > 0);
        const stage3 = await analyzeProfile(impactDomains, timeSlots);
        console.log('Stage 3 reasoning:', stage3.reasoning);
        console.log("Stage 3 완료");

        const scores = {
          gender:        stage3.gender       ?? 50,
          spending:      stage3.spending     ?? 0,
          relationship:  stage3.relationship ?? 50,
          travel:        stage3.travel       ?? 0,
          gaming:        stage3.gaming       ?? 0,
          health:        stage3.health       ?? 0,
          finance:       stage3.finance      ?? 0,
          selfdev:       stage3.selfdev      ?? 0,
          pet:           stage3.pet          ?? 0,
          interior:      stage3.interior     ?? 0,
          age:           stage3.age          ?? 20,
          timeSlots,
          sleepEstimate: timeSlots.sleepEstimate ?? null,
        };

        const bubbles = Array.isArray(stage3.bubbles) && stage3.bubbles.length === 5
          ? stage3.bubbles : DEFAULT_BUBBLES;
        const initialSpeechBubble = stage3.initialSpeechBubble || bubbles[0];

        // Assemble and sort profiles
        const rawProfiles = profiles.map(c => ({
          name:     c.name ?? '',
          domain:   c.effectiveDomain ?? c.domain ?? '',
          priority: c.priority ?? 3,
          category: c.category,
          impact:   c.impact,
        }));

        rawProfiles.sort((a, b) => {
          const magA = Object.values(a.impact).reduce((s, v) => s + Math.abs(v), 0);
          const magB = Object.values(b.impact).reduce((s, v) => s + Math.abs(v), 0);
          if (magB !== magA) return magB - magA;
          return (a.priority ?? 3) - (b.priority ?? 3);
        });

        send({
          type: 'done',
          result: {
            scores,
            bubbles,
            initialSpeechBubble,
            endSpeechBubble: '이제... 잘 모르겠어',
            cookieProfiles: rawProfiles,
          },
        });

      } catch (err) {
        console.error("에러 위치 및 내용:", err);
        send({ type: 'error', message: err.message ?? "Analysis failed" });
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
