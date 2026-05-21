// route.js Stage 1 분류 프롬프트 테스트
// 실행: node test-classify.mjs

import OpenAI from 'openai';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// .env.local 수동 파싱 (dotenv 없이)
try {
  const env = readFileSync(resolve('.env.local'), 'utf-8');
  for (const line of env.split('\n')) {
    const [key, ...vals] = line.split('=');
    if (key?.trim() && vals.length) {
      process.env[key.trim()] = vals.join('=').trim();
    }
  }
} catch {}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// route.js CATEGORY_IMPACT 키 순서 그대로
const VALID_CATEGORIES = [
  '게임', '애니메이션', '패션', '뷰티', '쇼핑', '음식배달',
  '금융/투자', '여행', '뉴스', '커뮤니티', '여성커뮤니티',
  '학술', '인테리어', '반려동물', '운동/건강', 'OTT스트리밍',
  '개인방송', '포털', 'AI서비스', 'IT/개발',
  '취업/이직', '요리/레시피', '기타',
].join(', ');

const STAGE1_SYSTEM = `You are a domain classifier for a Korean web analytics system.
Classify each domain into exactly one category based on its primary purpose.

## Category descriptions
취업/이직: job search, recruitment, career platforms (job boards, professional networks)
요리/레시피: cooking, recipe websites
IT/개발: programming, coding, developer tools, tech communities

## Known site mappings (use these exactly)
jobkorea.co.kr → 취업/이직
saramin.co.kr → 취업/이직
jobplanet.co.kr → 취업/이직
wanted.co.kr → 취업/이직
incruit.com → 취업/이직
linkedin.com → 취업/이직
inflearn.com → IT/개발
velog.io → IT/개발
solved.ac → IT/개발
github.com → IT/개발
freecodecamp.org → IT/개발
10000recipe.com → 요리/레시피`;

const DOMAINS = [
  'jobkorea.co.kr', 'saramin.co.kr', 'jobplanet.co.kr',
  'wanted.co.kr', 'incruit.com', 'linkedin.com',
  'myrealtrip.com', 'skyscanner.co.kr', 'trip.com',
  '10000recipe.com', 'ohou.se', 'solved.ac',
  'inflearn.com', 'velog.io', 'ruliweb.com',
  'namu.wiki', 'fmkorea.com', 'dcinside.com',
  'sciencedirect.com', 'researchgate.net',
  'crunchyroll.com', 'yes24.com', 'coupang.com',
  'clien.net', 'perplexity.ai', 'deepl.com',
];

// route.js classifyDomains의 프롬프트 그대로
const prompt = `Classify each domain into exactly one Korean category.
Available categories: ${VALID_CATEGORIES}

Domains:
${DOMAINS.join('\n')}

Return ONLY valid JSON: {"domain": "category", ...}
Use "기타" when uncertain.`;

console.log('══════════════════════════════════════');
console.log(' 1단계 GPT 분류 테스트');
console.log('══════════════════════════════════════');
console.log(`모델: gpt-4o-mini | max_tokens: 800 | temperature: 0`);
console.log(`도메인: ${DOMAINS.length}개\n`);
console.log('─── 프롬프트 ───────────────────────────');
console.log(prompt);
console.log('────────────────────────────────────────\n');
console.log('GPT 호출 중...');

const completion = await openai.chat.completions.create({
  model: 'gpt-4o-mini',
  max_tokens: 800,
  temperature: 0,
  messages: [
    { role: 'system', content: STAGE1_SYSTEM },
    { role: 'user',   content: prompt },
  ],
  response_format: { type: 'json_object' },
});

const { finish_reason, message } = completion.choices[0];
const usage = completion.usage;

console.log(`finish_reason: ${finish_reason}`);
console.log(`토큰: prompt=${usage.prompt_tokens}, completion=${usage.completion_tokens}, total=${usage.total_tokens}\n`);

console.log('─── GPT 원본 응답 ──────────────────────');
console.log(message.content);
console.log('────────────────────────────────────────\n');

const parsed = JSON.parse(message.content);

console.log('─── 분류 결과 ──────────────────────────');
for (const domain of DOMAINS) {
  const cat = parsed[domain] ?? '(없음)';
  const flag = !parsed[domain] ? ' ⚠️ 누락' : cat === '기타' ? ' ❓' : '';
  console.log(`  ${domain.padEnd(28)} → ${cat}${flag}`);
}

// 카테고리별 집계
const counts = {};
for (const cat of Object.values(parsed)) {
  counts[cat] = (counts[cat] || 0) + 1;
}

console.log('\n─── 카테고리별 집계 ─────────────────────');
for (const [cat, n] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${cat.padEnd(16)} ${n}개`);
}

const missing = DOMAINS.filter(d => !parsed[d]);
if (missing.length > 0) {
  console.log(`\n⚠️  GPT 응답에서 누락된 도메인 (${missing.length}개):`);
  missing.forEach(d => console.log(`  - ${d}`));
}

console.log(`\n✅ 완료: ${Object.keys(parsed).length}/${DOMAINS.length}개 분류됨`);
