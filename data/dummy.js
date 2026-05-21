export const initialCharacter = {
  name: "키키",
  age: 30,     // 10 | 20 | 30 | 40
  gender: "m", // "m" | "f"
};

export const initialSpectrumAttributes = [
  { id: "gender_tendency", label: "성별 성향", leftLabel: "남성", rightLabel: "여성",      value: -30 },
  { id: "spending",        label: "소비 수준", leftLabel: "절약형", rightLabel: "소비형",   value:  20 },
  { id: "relationship",    label: "관계 상태", leftLabel: "솔로",   rightLabel: "커플/가족", value: -50 },
];

export const initialBarAttributes = [
  { id: "travel",     label: "여행 관심", value: 65 },
  { id: "gaming",     label: "게이머",   value: 28 },
  { id: "health",     label: "건강/운동", value: 72 },
  { id: "investment", label: "재테크",   value: 45 },
  { id: "selfdev",    label: "자기계발", value: 58 },
  { id: "pets",       label: "반려동물", value: 20 },
  { id: "interior",   label: "인테리어", value: 80 },
];

export const initialActivityTime = [
  { id: "morning",   label: "오전", value: 25 },
  { id: "afternoon", label: "오후", value: 70 },
  { id: "evening",   label: "저녁", value: 85 },
  { id: "latenight", label: "심야", value: 60 },
];

export const initialCookies = [
  { id: 1,  name: "_ga",               domain: "google-analytics.com", type: "analytics",  expiry: "2년",    description: "Google Analytics 방문자 추적" },
  { id: 2,  name: "_fbp",              domain: "facebook.com",          type: "advertising", expiry: "90일",   description: "Facebook 픽셀 광고 추적" },
  { id: 3,  name: "_gid",              domain: "google-analytics.com", type: "analytics",  expiry: "24시간", description: "Google Analytics 세션 식별" },
  { id: 4,  name: "JSESSIONID",        domain: "example.com",           type: "functional",  expiry: "세션",   description: "사용자 세션 유지" },
  { id: 5,  name: "NID",               domain: "google.com",            type: "advertising", expiry: "6개월",  description: "Google 광고 개인화" },
  { id: 6,  name: "CONSENT",           domain: "google.com",            type: "necessary",   expiry: "2년",    description: "사용자 동의 설정 저장" },
  { id: 7,  name: "IDE",               domain: "doubleclick.net",       type: "advertising", expiry: "13개월", description: "Google 광고 효과 측정" },
  { id: 8,  name: "_tt_enable_cookie", domain: "tiktok.com",            type: "advertising", expiry: "1년",    description: "TikTok 광고 추적" },
  { id: 9,  name: "daum_btm",          domain: "daum.net",              type: "analytics",  expiry: "30일",   description: "Daum 행동 분석" },
  { id: 10, name: "NAVER_SEARCH",      domain: "naver.com",             type: "functional",  expiry: "세션",   description: "네이버 검색 히스토리" },
];

export const speechMessages = [
  "금요일 밤마다 논문을 보네...",
  "요즘 새벽에 자주 들어오던데",
  "운동 앱이랑 배달앱을 같이 쓰고 있구나",
  "최근에 갑자기 여행 사이트를 보기 시작했어",
  "주말마다 인테리어 영상을 보던데",
  "반려동물 용품을 자주 검색하네",
];

export const cookieTypeLabel = {
  analytics:   "분석",
  advertising: "광고",
  functional:  "기능",
  necessary:   "필수",
  tracking:    "추적",
  suspicious:  "의심",
  general:     "일반",
};

export const cookieTypeColor = {
  analytics:   "text-yellow-400 bg-yellow-400/10 border-yellow-400/30",
  advertising: "text-red-400   bg-red-400/10    border-red-400/30",
  functional:  "text-green-400 bg-green-400/10  border-green-400/30",
  necessary:   "text-blue-400  bg-blue-400/10   border-blue-400/30",
};
