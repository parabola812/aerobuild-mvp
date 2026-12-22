let cachedModels = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 10 * 60 * 1000;
const modelCooldownUntil = new Map();

function setModelCooldown(modelId, durationMs) {
  modelCooldownUntil.set(modelId, Date.now() + durationMs);
}

function isModelCooledDown(modelId) {
  const until = modelCooldownUntil.get(modelId);
  if (!until) return false;
  if (Date.now() >= until) {
    modelCooldownUntil.delete(modelId);
    return false;
  }
  return true;
}

function scoreModelName(id) {
  let score = 0;

  // 무료 티어 RPD(500)·RPM(15) 및 응답 속도 최우선: 활성 카탈로그 명시 모델만 정렬
  if (/^gemini-3\.5-flash-lite/.test(id)) {
    score += 1100;
  } else if (/^gemini-3\.6-flash/.test(id)) {
    score += 900;
  } else if (/^gemini-3\.8-flash/.test(id)) {
    score += 820;
  } else if (id.includes("flash-lite")) {
    score += 780;
  } else if (id.includes("flash")) {
    score += 760;
  } else if (/helium/.test(id)) {
    score += 720;
  } else if (/hydrogen/.test(id)) {
    score += 700;
  }

  const verMatch = id.match(/^gemini-(\d+(?:\.\d+)?)/);
  if (verMatch) {
    score += parseFloat(verMatch[1]) * 10;
  }

  if (/neon|carbon|argon/.test(id)) score -= 180;
  if (id.includes("pro")) score -= 120;
  if (id.includes("preview") || id.includes("exp")) score -= 35;

  return score;
}

function selectModelsFromList(rawModels) {
  const excludedTerms = [
    "embedding",
    "imagen",
    "veo",
    "tts",
    "audio",
    "aqa",
    "robotics",
    "gemma",
    "learnlm",
    "computer-use",
    "deep-research",
    "image"
  ];

  const ids = (rawModels || [])
    .filter((m) => {
      const methods = Array.isArray(m.supportedGenerationMethods)
        ? m.supportedGenerationMethods
        : [];
      const name = String(m.name || "");
      const id = name.replace(/^models\//, "");
      if (!methods.includes("generateContent")) return false;
      if (!id.startsWith("gemini-")) return false;
      if (id.includes("-latest") || /^gemini-[12]\./.test(id)) return false;
      if (excludedTerms.some((term) => id.includes(term))) return false;
      return true;
    })
    .map((m) => String(m.name).replace(/^models\//, ""));

  ids.sort((a, b) => scoreModelName(b) - scoreModelName(a));
  return ids;
}

function cleanAndParseJson(rawText) {
  let cleaned = String(rawText || "").trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  }
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return JSON.parse(cleaned);
}

async function discoverModels(apiKey) {
  const now = Date.now();
  const envModel = process.env.GEMINI_MODEL ? String(process.env.GEMINI_MODEL).trim() : null;

  if (cachedModels && now - cacheTimestamp < CACHE_TTL_MS) {
    return Array.from(new Set([envModel, ...cachedModels].filter(Boolean)));
  }

  const fallbackDefaults = [
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash",
    "gemini-3.8-flash",
    "gemini-4-hydrogen",
    "gemini-helium"
  ];

  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 4000);
    const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
      apiKey
    )}&pageSize=100`;
    const listRes = await fetch(listUrl, { signal: ac.signal });
    clearTimeout(timer);
    if (listRes.ok) {
      const data = await listRes.json();
      const sorted = selectModelsFromList(data.models);
      if (sorted.length > 0) {
        cachedModels = sorted;
        cacheTimestamp = now;
        return Array.from(new Set([envModel, ...sorted].filter(Boolean)));
      }
    }
  } catch (_) {
    // 목록 조회 지연/실패 시 기본 후보로 폴백
  }

  return Array.from(new Set([envModel, ...fallbackDefaults].filter(Boolean)));
}

async function callModelOnce(endpoint, systemInstruction, userPrompt, useZeroThinking, timeoutMs = 6000) {
  const generationConfig = {
    temperature: 0.2,
    maxOutputTokens: 1536,
    responseMimeType: "application/json"
  };
  if (useZeroThinking) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ac.signal,
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig
      })
    });
    const bodyText = await res.text();
    return { ok: res.ok, status: res.status, bodyText };
  } finally {
    clearTimeout(timer);
  }
}

function normalizeModelResult(parsed, reqMode, turnCount) {
  if (!parsed || typeof parsed !== "object") return null;
  const rawStatus = String(parsed.status || "").toLowerCase().trim();
  const hasFlattenedSpec = Boolean(parsed.mission || parsed.payloadType || parsed.windLevel);

  if (
    rawStatus === "ready" ||
    rawStatus === "complete" ||
    rawStatus === "done" ||
    rawStatus === "final" ||
    (parsed.spec && typeof parsed.spec === "object") ||
    (hasFlattenedSpec && rawStatus !== "clarify")
  ) {
    const spec = parsed.spec && typeof parsed.spec === "object" ? parsed.spec : hasFlattenedSpec ? parsed : null;
    if (!spec) return null;
    return {
      ...parsed,
      status: "ready",
      spec
    };
  }

  if (rawStatus === "clarify" && reqMode === "interview" && turnCount < 3) {
    const rawQuestions = Array.isArray(parsed.questions)
      ? parsed.questions
      : parsed.question && typeof parsed.question === "object"
      ? [parsed.question]
      : [];
    const cleanQuestions = rawQuestions
      .filter((q) => q && typeof q === "object")
      .map((q, idx) => ({
        id: String(q.id || `q_${turnCount}_${idx}`),
        label: String(q.label || q.title || `확인 항목 ${idx + 1}`),
        options: Array.isArray(q.options)
          ? q.options.map((o) => String(o || "").trim()).filter(Boolean)
          : []
      }))
      .filter((q) => q.options.length > 0);

    const msg = String(parsed.assistantMessage || parsed.message || parsed.text || "").trim();
    if (!msg && cleanQuestions.length === 0) return null;
    return {
      status: "clarify",
      stageTitle: String(parsed.stageTitle || `${turnCount}단계 추가 확인`),
      assistantMessage: msg || "세부 운용 조건을 선택해 주시면 최적 기체를 설계해 드리겠습니다.",
      questions: cleanQuestions
    };
  }

  return null;
}

async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(200).end();
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (req.method === "GET") {
    if (!apiKey) {
      return res.status(200).json({ ok: false, hasKey: false, candidateModels: [] });
    }
    const models = (await discoverModels(apiKey)).slice(0, 8);
    return res.status(200).json({ ok: true, hasKey: true, candidateModels: models });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  if (!apiKey) {
    return res.status(200).json({
      ok: false,
      mode: "fallback",
      missingKey: true,
      reason: "Vercel 환경변수 GEMINI_API_KEY 미설정"
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const turnCount = Number(body.turnCount || 1);
    const reqMode =
      body.mode === "refine" ? "refine" : body.mode === "retrofit" ? "retrofit" : "interview";
    const currentBuildSummary =
      typeof body.currentBuildSummary === "string" ? body.currentBuildSummary.trim() : "";

    if (messages.length === 0) {
      return res.status(400).json({ ok: false, error: "대화 내역이 비어 있습니다." });
    }

    const baseRules =
      reqMode === "retrofit"
        ? [
            "당신은 항공공학·멀티콥터 개조(Retrofit) 전문 컨설턴트입니다.",
            "사용자는 이미 보유 중인 드론의 일부 부품을 유지(잠금)하면서 새로운 임무·조건으로 최소 비용 개조를 요청했습니다.",
            "핵심 규칙:",
            "1. 사용자의 자연어 요청(예: 휴대성·접이식·소형화, 야간 점검, 장시간 비행, 저소음, 예산 절감, 물류, 교육용 경량화 등)을 정확히 해석해 아래 JSON 스펙으로 변환하세요.",
            "2. [휴대성·소형화·접이식] 사용자가 '휴대성', '접이식', '폴더블', '작게', '가볍게', '배낭에 넣고 다니기' 등을 원하면 retrofitPriority='portability', preferFoldable=true로 설정하고, 현재 프레임이 잠겨 있더라도 소형·접이식 프레임으로 바꿔야 한다면 suggestedUnlocks에 'frame'을 포함하세요.",
            "3. [비행시간] 사용자가 '20분 이상', '30분' 등 구체적 비행시간을 말하면 minFlightTimeMin에 숫자를 넣고, 장시간·배터리 확대를 원하면 flightTimeGoal='long', retrofitPriority='flight_time'으로 설정하세요.",
            "4. [임무장비 안전 매칭] 카탈로그 임무장비 10종(micro_cam, action_cam, thermal, mirrorless, lidar, multispectral, cargo, agri)에 없는 특수 장비는 customPayloadG와 customPayloadNote로 분리하세요. 무장비/교육용이면 payloadType='none', exclude.payload=true로 설정하세요.",
            "5. [실내→실외 전환·GPS] 사용자가 '실외', '야외', '밖에서 비행', 'GPS 추가/장착', '자동귀환(RTH)' 등을 원하면 indoorNoGps=false, exclude.nav=false, windLevel='moderate'(강풍이면 'strong')로 설정하고, 현재 nav가 GPS 없는 실내 수신기(nav_elrs_only)이거나 제외 상태로 잠겨 있으면 suggestedUnlocks에 'nav'를 포함하세요.",
            "6. [실내·근접 비행 안전 — 프로펠러 가드 최우선] 사용자가 '실내', '실험실', '모션캡처', '옥내', '강당', '체육관', '창고', '인물 근접', '덕트', '시네우프', '프로펠러 가드' 등을 언급하면(가드 제외 명시 제외) 반드시 windLevel='calm', wantPropGuard=true, wantNoGuard=false로 설정하고, GPS 수신이 불가한 실내라면 indoorNoGps=true로 설정하세요.",
            "7. [잠금 충돌 해제 제안] 현재 잠긴 부품(예: frame, motor, battery, nav) 때문에 사용자의 개조 요청을 물리적으로 달성할 수 없으면 suggestedUnlocks 배열에 해제가 필요한 카테고리 ID('frame','motor','prop','esc','power','fc','battery','nav','payload' 중 해당 항목)를 넣으세요. 기존 부품을 유지할 수 있으면 빈 배열 []로 두세요.",
            "8. 반드시 status='ready'를 반환하고, rationale에는 사용자의 요청을 어떻게 해석해 어떤 방향으로 개조하는지 한국어 1~2문장으로 간결·명확하게 설명하세요.",
            "반드시 아래 JSON만 출력하세요:",
            '{"status":"ready","suggestedUnlocks":["frame"],"spec":{"mission":"ultra_light|education|cinematic|action_chase|long_range|inspection|heavy_lift|ultra_heavy|research","payloadType":"auto|none|micro_cam|action_cam|thermal|mirrorless|lidar|multispectral|cargo|agri|custom","layoutPreference":"auto|quad_x|quad_deadcat|hexa_6|coax_y6|coax_x8|octa_8","windLevel":"calm|moderate|strong|chase","flightTimeGoal":"short|standard|long","minFlightTimeMin":number,"weightTarget":"under250g|under2kg|tier3|tier2|tier1|any","purpose":"nonprofit|commercial","retrofitPriority":"balanced|flight_time|cost|thrust|portability","preferFoldable":boolean,"redundancy":boolean,"preferDeadcat":boolean,"indoorNoGps":boolean,"wantPropGuard":boolean,"wantNoGuard":boolean,"customPayloadG":number,"customPayloadNote":"string","targetPayloadG":number,"targetPropInch":number,"exclude":{"fc":boolean,"esc":boolean,"power":boolean,"nav":boolean,"payload":boolean},"summaryTitle":"string","rationale":"string"}}'
          ]
        : [
            "당신은 항공공학·멀티콥터 설계 컨설턴트입니다.",
            reqMode === "refine"
              ? "사용자는 이미 1차 확정된 드론 설계 화면(3D 컨피규레이터)에서 추가 수정 요청을 보냈습니다."
              : "사용자와 최대 3턴 문답(1턴: 임무·환경, 2턴: 페이로드·비행시간·속도/화각, 3턴: 기체구조·동력계 확정)을 거쳐 드론 사양을 구체화합니다.",
            "핵심 규칙:",
            "1. [문맥 맞춤형 동적 질문] 사용자의 직전 발화 맥락에만 100% 맞는 후속 질문과 선택지(options)를 매 턴 새로 생성하세요.",
            "   - 예: 영화·영상 촬영 사용자에게 '연구용 FC 자체 보유/제외' 같은 무관한 선택지를 절대 넣지 마세요.",
            "   - 예: 액션 영화·차량 추격·스포츠 추적처럼 고속 비행이 필요한 경우 카메라 체급, 추격 속도대, 화각 간섭(데드캣 vs True-X), 비행시간을 묻고 확정 시 mission='action_chase', windLevel='chase'로 지정하세요.",
            "   - 예: 미러리스(750g), 5kg 중형 물류(5500g), 10L 방제(11000g), 15kg 카고(15800g), 20L 방제(21500g) 등 구체적 장비·하중이나 '7인치'·'22인치'처럼 희망 프롭 크기가 있으면 targetPayloadG(g) 및 targetPropInch(인치)에 정확히 숫자를 넣으세요.",
            "   - [임무장비 안전 매칭 — 오주문 방지 필수] 카탈로그에 등록된 임무장비는 10종뿐입니다: micro_cam(18g FPV), action_cam(165g 4K 짐벌), thermal(420g 열화상·광학), mirrorless(750g 미러리스 3축), lidar(980g 3D LiDAR), multispectral(1850g 복합측량), cargo(5kg/15kg 물류 투하 박스), agri(10L/20L 방제 탱크). 사용자가 스피커·확성기·서치라이트·가스센서 등 카탈로그에 없는 특수 장비를 요청하면 절대 무게가 비슷하다는 이유로 물류 박스나 방제 탱크를 선택하지 마세요! (1) 카메라 등 일부 일치 항목이 함께 있으면 payloadType에 해당 일치 항목만 지정하고 미지원 특수 장비의 예측 중량(g)은 customPayloadG, 장비명은 customPayloadNote에 넣으세요. (2) 일치 항목이 전혀 없으면 payloadType='custom', exclude.payload=true로 비우고 예측 중량만 customPayloadG에 넣으세요.",
            "   - 예: 교육용·실습용·조종 연습·순수 비행 등 카메라나 별도 임무장비가 필요 없는 요청에는 mission='education', payloadType='none', exclude.payload=true로 설정해 카메라를 강제 장착하지 마세요.",
            "   - [국내 항공안전법 1~4종 체급 기준 — 절대 혼동 금지] 무자격(250g 이하)=under250g, 4종(250g 초과~2kg 이하)=under2kg, 3종(2kg 초과~7kg 이하)=tier3, 2종(7kg 초과~25kg 이하)=tier2, 1종(25kg 초과)=tier1. 사용자가 1종/2종/3종/4종을 명시하면 해당 중량 구간이 이미 확정된 것이므로 '2kg급인지' 같은 모순된 체급 질문을 절대 하지 마세요. 또한 사용자가 중량 기준을 언급하지 않았다면 weightTarget은 반드시 'any'로 두세요.",
            "   - [기체 구조 지정 주의] 사용자가 데드캣·헥사·Y6·X8·옥타·True-X 등 특정 구조를 직접 요청하지 않았다면 layoutPreference는 반드시 'auto'로 두세요. 단순히 카메라가 달린다는 이유만으로 quad_deadcat을 강제 지정하지 마세요(Y6의 전방 120° 개방 구조나 중대형 기체 하부 짐벌에서도 전방 화각이 충분히 확보됩니다).",
            "   - [실내·근접 비행 안전 — 프로펠러 가드 최우선] 사용자가 '실내', '실험실', '모션캡처', '옥내', '강당', '체육관', '창고', '인물 근접', '덕트', '시네우프', '프로펠러 가드' 등을 언급하면(가드 제외 명시 제외) 반드시 windLevel='calm', wantPropGuard=true, wantNoGuard=false로 설정하고, GPS 수신이 불가한 실내라면 indoorNoGps=true로 설정하세요.",
            reqMode === "refine"
              ? "2. [추가 수정 모드] 현재 확정된 설계 요약의 제외(자체 보유) 항목은 사용자가 복원을 요청하지 않는 한 그대로 유지하면서, 마지막 사용자 요청만 최우선으로 반영해 즉시 status='ready'를 반환하세요. 카탈로그상 4모터 프레임은 최대 11인치(데드캣은 8.5인치)까지만 지원하므로 사용자가 인치를 직접 지정하지 않았으면 targetPropInch=0으로 두고, 4모터·비용절감 요청 시 redundancy=false, layoutPreference='auto'로 설정하세요."
              : "2. 이미 첫 발화나 2턴 내에 임무·환경·체급·구조가 충분히 구체화되었다면 바로 status='ready'를 반환하세요.",
            "3. 단, 현재 turnCount >= 3 이거나 추가 수정 모드이면 반드시 status='ready'를 반환하세요. JSON 문자열은 간결하게 작성하세요.",
            "반드시 아래 JSON 중 하나만 출력하세요.",
            "Case A (재질문):",
            '{"status":"clarify","stageTitle":"string","assistantMessage":"string","questions":[{"id":"string","label":"string","options":["string"]}]}',
            "Case B (설계 확정):",
            '{"status":"ready","spec":{"mission":"ultra_light|education|cinematic|action_chase|long_range|inspection|heavy_lift|ultra_heavy|research","payloadType":"auto|none|micro_cam|action_cam|thermal|mirrorless|lidar|multispectral|cargo|agri|custom","layoutPreference":"auto|quad_x|quad_deadcat|hexa_6|coax_y6|coax_x8|octa_8","windLevel":"calm|moderate|strong|chase","flightTimeGoal":"short|standard|long","weightTarget":"under250g|under2kg|tier3|tier2|tier1|any","purpose":"nonprofit|commercial","redundancy":boolean,"preferDeadcat":boolean,"indoorNoGps":boolean,"wantPropGuard":boolean,"wantNoGuard":boolean,"customPayloadG":number,"customPayloadNote":"string","targetPayloadG":number,"targetPropInch":number,"exclude":{"fc":boolean,"esc":boolean,"power":boolean,"nav":boolean,"payload":boolean},"summaryTitle":"string","rationale":"string","designPoints":["string","string","string"]}}'
          ];
    const systemInstruction = baseRules.join("\n");

    const transcript = messages
      .map((m) => `${m.role === "user" ? "사용자" : "AI"}: ${m.text}`)
      .join("\n");
    const userPrompt =
      reqMode === "retrofit"
        ? `모드: 보유 기체 용도 전환·개조 분석 (즉시 status='ready' 반환)\n${
            currentBuildSummary ? `\n현재 보유 기체 및 잠금 상태:\n${currentBuildSummary}\n` : ""
          }\n개조 요청 내역:\n${transcript}`
        : reqMode === "refine"
        ? `모드: 확정 설계 추가 수정 (즉시 status='ready' 반환)\n${
            currentBuildSummary ? `\n현재 확정 설계 상태:\n${currentBuildSummary}\n` : ""
          }\n누적 대화 및 수정 요청:\n${transcript}`
        : `현재 턴: ${turnCount}/3\n\n대화 내역:\n${transcript}`;

    const TOTAL_BUDGET_MS = 18000;
    const reqStart = Date.now();
    const discovered = (await discoverModels(apiKey)).slice(0, 5);
    const healthyModels = discovered.filter((m) => !isModelCooledDown(m));
    const cooledModels = discovered.filter((m) => isModelCooledDown(m));
    const candidateModels = [...healthyModels, ...cooledModels];

    const errorReasons = [];
    for (let idx = 0; idx < candidateModels.length; idx += 1) {
      const model = candidateModels[idx];
      const remaining = TOTAL_BUDGET_MS - (Date.now() - reqStart);
      if (remaining < 2500) {
        errorReasons.push("서버 응답 대기 한도(18초) 초과");
        break;
      }
      const perAttemptMs = Math.min(6000, remaining);

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      let apiRes;
      try {
        apiRes = await callModelOnce(endpoint, systemInstruction, userPrompt, true, perAttemptMs);
        if (apiRes.status === 400) {
          // 일부 모델이 thinkingConfig 필드를 미지원할 경우 제거 후 재시도
          const retryRemaining = TOTAL_BUDGET_MS - (Date.now() - reqStart);
          if (retryRemaining >= 3000) {
            apiRes = await callModelOnce(
              endpoint,
              systemInstruction,
              userPrompt,
              false,
              Math.min(5000, retryRemaining)
            );
          }
        } else if (apiRes.status === 503 && idx === 0) {
          // 1순위 모델 503 시에만 0.5초 대기 후 1회 빠르게 재시도, 나머지는 즉시 다음 모델로 폴백
          const retryRemaining = TOTAL_BUDGET_MS - (Date.now() - reqStart);
          if (retryRemaining >= 5500) {
            await new Promise((r) => setTimeout(r, 500));
            apiRes = await callModelOnce(
              endpoint,
              systemInstruction,
              userPrompt,
              true,
              Math.min(5000, TOTAL_BUDGET_MS - (Date.now() - reqStart))
            );
          }
        }
      } catch (fetchErr) {
        if (fetchErr.name === "AbortError") {
          setModelCooldown(model, 90 * 1000);
        }
        errorReasons.push(`${model} ${fetchErr.name === "AbortError" ? "응답지연(6초 초과)" : "네트워크 오류"}`);
        continue;
      }

      if (!apiRes.ok) {
        const errText = String(apiRes.bodyText || "");
        if (apiRes.status === 429) {
          setModelCooldown(model, 10 * 60 * 1000);
        } else if (apiRes.status === 503 || apiRes.status >= 500) {
          setModelCooldown(model, 90 * 1000);
        } else if (apiRes.status === 404) {
          setModelCooldown(model, 30 * 60 * 1000);
        }
        errorReasons.push(`${model} HTTP ${apiRes.status}: ${errText.slice(0, 80)}`);
        continue;
      }

      let payload;
      try {
        payload = JSON.parse(apiRes.bodyText || "{}");
      } catch (bodyErr) {
        errorReasons.push(`${model} 응답 본문 파싱 실패`);
        continue;
      }
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (!rawText) {
        errorReasons.push(`${model} 빈 응답`);
        continue;
      }

      let parsed;
      try {
        parsed = cleanAndParseJson(rawText);
      } catch (parseErr) {
        errorReasons.push(`${model} JSON 파싱 실패: ${parseErr.message.slice(0, 60)}`);
        continue;
      }

      const normalized = normalizeModelResult(parsed, reqMode, turnCount);
      if (!normalized) {
        if (turnCount >= 3 && parsed && parsed.status !== "ready") {
          errorReasons.push("3턴 상한 도달 — 로컬 확정 전환");
          break;
        }
        errorReasons.push(`${model} 응답 스키마 불일치`);
        continue;
      }

      return res.status(200).json({
        ok: true,
        mode: "gemini",
        model,
        result: normalized
      });
    }

    const summaryReason =
      errorReasons.length > 1
        ? `${errorReasons[0]} / ${errorReasons[errorReasons.length - 1]}`
        : errorReasons[0] || "사용 가능한 Gemini 모델을 찾지 못했습니다.";

    return res.status(200).json({
      ok: false,
      mode: "error",
      reason: summaryReason
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      mode: "error",
      reason: `서버 호출 예외: ${err && err.message ? err.message : "unknown"}`
    });
  }
}

handler._selectModelsFromList = selectModelsFromList;
handler._cleanAndParseJson = cleanAndParseJson;
module.exports = handler;
