import type { ChecklistGroup, Rubric } from "@/lib/rubrics/types";

/**
 * 수업실연 채점표 (두 교재 기준 융합)
 *  - 뼈대: 『끈기 임용 2차 초등특수 수업실연』 채점기준표의 3개 영역 (교사의 기본 자세 · 수업 운영 능력 · 특수교과의 수업)
 *  - 보강: 『2025 유·초등 특수교사 임용시험의 모든 것』
 *      · 특수교사 수업 평가 기준(전병운, 2011) — 학습목표 설정, 동기유발, 수업전략, 학습참여, 언어사용, 발문, 피드백, 매체활용, 학생평가, 학습환경
 *      · 수업시연 관찰 분석 도구(남윤석, 2010) — 자료 표현방식, 학습자 지원, 시간 운영, 신체 언어, 교사 언어, 반응 피드백, 개별화, 형성평가, 목표 제시·유도
 *      · 학교 현장 수업 분석표 — 판서·자료 활용, 교사의 위치, 학생 상호 협력
 *      · 초등특수 수업실연 평가 체크리스트 → 아래 DEMO_FLOW_CHECKLIST (도입–전개–정리 ○△×)
 *  - 기존 영역·세부 기준 id는 그대로 두어 이전 기록과 점수 추이가 이어집니다. (새 기준은 이전 기록에서 '미채점')
 */
export const DEMO_RUBRIC: Rubric = {
  mode: "demo",
  title: "수업실연 채점표",
  source:
    "끈기 임용 2차 초등특수 수업실연 채점기준표 + 『2025 유·초등 특수교사 임용시험의 모든 것』 수업 분석표·특수교사 수업 평가 기준(전병운, 2011)·수업시연 관찰 분석 도구(남윤석, 2010)·초등특수 수업실연 평가 체크리스트 (요약·재구성)",
  areas: [
    {
      id: "posture",
      label: "교사의 기본 자세",
      description: "자신감·존중·열정이 드러나는 태도, 말소리·어휘, 비언어적 표현, 시간 운영",
      criteria: [
        {
          id: "stableFlow",
          label: "안정적인 흐름",
          description: "수업이 끊기거나 허둥대지 않고 자신감 있게 이어지며, 예상치 못한 상황에도 흐름을 잃지 않고 대처하는가 (활동 순서 숙지)",
        },
        {
          id: "respect",
          label: "경어 · 존중",
          description: "경어를 기본으로 학생을 존중하고, 개별 학생에게는 이름을 부르며 친근하게 다가가는가",
        },
        {
          id: "passion",
          label: "열의 · 열정",
          description: "가치 있는 배움을 주려는 열의와 열정이 드러나는가",
        },
        {
          id: "praise",
          label: "긍정적 칭찬 · 허용적 분위기",
          description:
            "행동이 그려지도록 구체적으로 칭찬하고, 답변을 경청하며, 실수를 허용하고 격려해 심리적으로 안전한 분위기를 만드는가",
        },
        {
          id: "voice",
          label: "말소리 · 어휘",
          description: "발음이 명료하고 목소리 크기가 적절하며, 학생 수준에 맞는 쉬운 어휘를 쓰는가",
        },
        {
          id: "pacing",
          label: "진행 속도 · 기다림 · 시간 운영",
          description: "핵심 발문 뒤 충분히 기다리고(약 2초 이상), 도입–전개–정리에 시간을 알맞게 배분하는가",
        },
        {
          id: "intonation",
          label: "억양 변화",
          description: "적절한 높낮이로 단조롭지 않고 매끄러운 분위기를 만드는가",
        },
        {
          id: "nonverbal",
          label: "표정 · 제스처 · 시선 · 동선",
          description:
            "밝고 진지한 표정, 효과적인 제스처와 고개 끄덕임, 몸 낮추기, 고른 시선 분산, 깔끔한 동선과 칠판·매체 앞 위치",
        },
      ],
    },
    {
      id: "operation",
      label: "수업 운영 능력",
      description: "목표 제시·동기유발부터 발문·피드백·자료 활용, 평가·정리까지 수업 실행 전반",
      criteria: [
        {
          id: "objective",
          label: "학습목표 제시 · 활동 안내",
          description:
            "도입에서 학생 수준에 맞는 학습목표를 명료하게(확인할 수 있게) 제시하거나 학생과 함께 이끌어 내고, 오늘 할 활동 순서를 안내하는가",
        },
        {
          id: "motivation",
          label: "동기유발 · 전시학습 상기",
          description: "전시학습을 상기해 선수 지식을 활성화하고, 생활 경험·흥미와 연결한 동기유발로 학습목표를 자연스럽게 이끌어 내는가",
        },
        {
          id: "interaction",
          label: "상호작용 중심 전개",
          description:
            "교사–학생, 학생–학생, 수업 내용 간 상호작용(문답, 짝·모둠 활동, 협동학습, 또래 교수 등)으로 전개되고 학생끼리 의견을 나누며 협력하는가",
        },
        {
          id: "facilitator",
          label: "활동 설명 · 학생중심 교사 역할",
          description: "활동 방법을 학생 수준의 말로 구체적으로 설명하고 시범(모델링)을 보인 뒤, 학생이 스스로 해 보도록 안내·조력하는가",
        },
        {
          id: "questioning",
          label: "발문",
          description: "학생의 장애 특성과 수준에 맞는 용어로 발문하고, 확인형('알겠죠?')보다 생각을 이끄는 확산적 발문을 하는가",
        },
        {
          id: "engagement",
          label: "학습참여 활성화",
          description: "학생이 학습에 집중하고 활동에 직접 참여하도록 다양한 방법을 쓰고, 참여가 적은 학생에게도 기회를 주는가",
        },
        {
          id: "feedback",
          label: "피드백 · 오류 지도",
          description: "학생 반응에 즉각적이고 정확하며 구체적인 피드백을 주고, 오반응은 교정적 피드백과 다시 해 볼 기회로 지도하는가",
        },
        {
          id: "conditions",
          label: "수업 내용 · 조건 반영",
          description:
            "제시된 수업 조건(자료, 학생 특성, 활동, 평가·차시 예고 등)을 정확히 이해해 빠짐없이 반영하고 자료를 입체적으로 활용하는가",
        },
        {
          id: "materials",
          label: "자료 · 매체 · 판서 활용",
          description:
            "학습목표와 학생 특성에 맞는 자료·매체(그림카드, AAC, 실물 등)를 다양한 표현 방식으로 적시에 제시하고, 판서는 목표와 연결해 알맞은 시기·위치·양으로 하는가",
        },
        {
          id: "assessment",
          label: "평가 · 정리",
          description:
            "학습목표와 일관된 평가(형성평가, 자기·동료평가 등 과정 중심)로 이해를 확인하고, 정리 단계에서 학습 내용을 목표와 연결해 정리한 뒤 차시를 예고하는가",
        },
      ],
    },
    {
      id: "special",
      label: "특수교과의 수업",
      description: "장애 특성과 삶의 맥락을 반영한 개별화된 안전한 수업",
      criteria: [
        {
          id: "disability",
          label: "장애 특성 반영",
          description:
            "학생의 장애 유형·특성, 학습 수준, 흥미를 파악해 활동과 환경에 반영하고, 중도·중복장애 학생도 공평하게 참여하도록 지원하는가",
        },
        {
          id: "functional",
          label: "기능적 목표 · 실생활 연계",
          description:
            "이 수업으로 실생활에서 얻을 것을 도입·활동·정리에서 학습 목표와 연결해 강조하고, 가정·현장체험 등 일상으로 이어 주는가",
        },
        {
          id: "behavior",
          label: "도전행동 중재",
          description: "개별 약속·강화 계획을 미리 안내하고, 문제행동이 나오면 기능에 맞는 긍정적 행동지원으로 중재하는가",
        },
        {
          id: "individualized",
          label: "개별화 · 수준별 지도",
          description: "수준별 목표·과제·발문·자료와 차별화된 수업 전략으로 학생 간 개인차를 반영하는가",
        },
        {
          id: "prompting",
          label: "촉진 · 단서 제공",
          description: "학생 반응 수준에 맞게 언어·몸짓·시범·신체 촉진과 단서를 단계적으로 제공하고, 점차 줄여 독립 수행을 이끄는가",
        },
        {
          id: "safety",
          label: "안전 · 학습 환경",
          description:
            "규칙·행동 기준을 미리 안내하고, 참여와 상호작용이 쉬운 자리 배치·공간 활용, 도구 사용 주의로 물리적·심리적 안전을 확보하는가",
        },
        {
          id: "supportStaff",
          label: "특수교육 지원인력 협력",
          description:
            "지원인력(실무원)을 정확한 명칭으로 부르고, 상황에 맞게(학생 지원, 사진 촬영, 실습 준비 등) 협력적으로 활용하는가",
        },
      ],
    },
  ],
};

/* ───────────── 수업 흐름 점검 (초등특수 수업실연 평가 체크리스트 + 정리 단계 지침) ───────────── */

/** ○ 했음 · △ 부분적으로 · × 빠짐 · – 해당 없음/확인 불가 */
export const FLOW_STATUS_IDS = ["done", "partial", "missing", "na"] as const;
export type FlowStatus = (typeof FLOW_STATUS_IDS)[number];

export const DEMO_FLOW_CHECKLIST: ChecklistGroup[] = [
  {
    id: "intro",
    label: "도입",
    items: [
      { id: "greeting", label: "인사하기 + 수업 들머리" },
      { id: "review", label: "전시학습 상기" },
      { id: "hook", label: "동기유발 (실생활 연계)" },
      { id: "goal", label: "학습목표 및 활동 안내" },
      { id: "promise", label: "개별 약속 또는 강화 계획 안내" },
    ],
  },
  {
    id: "activity",
    label: "전개 (활동 전반)",
    items: [
      { id: "explain", label: "활동 방법 구체적 설명 · 시범" },
      { id: "realLife", label: "실생활 연계" },
      { id: "behavior", label: "문제행동 중재" },
      { id: "individual", label: "개별화 지도" },
      { id: "question", label: "적절한 발문 (용어 선택)" },
      { id: "error", label: "오류 지도" },
      { id: "prompt", label: "촉진 · 단서" },
      { id: "praise", label: "긍정적 칭찬" },
    ],
  },
  {
    id: "closing",
    label: "정리",
    items: [
      { id: "wrapUp", label: "학습 내용 정리 (학습목표와 연계)" },
      { id: "evaluate", label: "평가 (형성평가 · 자기 · 동료 평가)" },
      { id: "homework", label: "가정 학습 과제" },
      { id: "reinforce", label: "강화 (칭찬 · 보상)" },
      { id: "preview", label: "차시 예고" },
    ],
  },
  {
    id: "extra",
    label: "기타 (해당할 때)",
    items: [
      { id: "cooperative", label: "협동학습" },
      { id: "song", label: "노래 · 율동 활용" },
      { id: "staff", label: "실무원(지원인력) 활용" },
      { id: "space", label: "공간 활용" },
    ],
  },
];

export const FLOW_ITEM_IDS = DEMO_FLOW_CHECKLIST.flatMap((g) => g.items.map((i) => i.id));
