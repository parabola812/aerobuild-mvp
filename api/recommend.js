let cachedModels = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 10 * 60 * 1000;

function scoreModelName(id) {
  let score = 0;

  if (/^gemini-3\.5-flash($|-)/.test(id) && !id.includes("lite")) {
    score += 1000;
  } else if (/^gemini-3\.5-flash-lite/.test(id)) {
    score += 950;
  } else if (id === "gemini-flash-latest") {
    score += 900;
  } else if (/^gemini-2\.5-flash($|-)/.test(id) && !id.includes("lite")) {
    score += 880;
  } else if (/^gemini-2\.5-flash-lite/.test(id)) {
    score += 850;
  } else if (/^gemini-3(?:\.0|\.6)?-flash/.test(id)) {
    score += 800;
  } else if (id.includes("flash-lite")) {
    score += 760;
  } else if (id.includes("flash")) {
    score += 650;
  }

  const verMatch = id.match(/^gemini-(\d+(?:\.\d+)?)/);
  if (verMatch) {
    score += parseFloat(verMatch[1]) * 10;
  }

  if (/hydrogen|neon|carbon|argon/.test(id)) score -= 200;
  if (/^gemini-(3\.[789]|4)/.test(id)) score -= 150;
  if (id.includes("pro")) score -= 120;
  if (id.includes("preview") || id.includes("exp")) score -= 60;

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
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-flash-latest",
    "gemini-2.5-flash-lite"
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

async function callModelOnce(endpoint, systemInstruction, userPrompt, useZeroThinking, timeoutMs = 25000) {
  const generationConfig = {
    temperature: 0.2,
    maxOutputTokens: 4096,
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
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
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
    const reqMode = body.mode === "refine" ? "refine" : "interview";
    const currentBuildSummary =
      typeof body.currentBuildSummary === "string" ? body.currentBuildSummary.trim() : "";

    if (messages.length === 0) {
      return res.status(400).json({ ok: false, error: "대화 내역이 비어 있습니다." });
    }

    const baseRules = [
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
      reqMode === "refine"
        ? "2. [추가 수정 모드] 현재 확정된 설계 요약과 전체 대화 맥락을 모두 유지하면서, 마지막 사용자 요청만 정확히 반영한 새로운 설계를 즉시 확정하세요. 반드시 status='ready'를 반환하고, rationale과 designPoints에 무엇이 왜 변경되었는지 간결히 설명하세요."
        : "2. 이미 첫 발화나 2턴 내에 임무·환경·체급·구조가 충분히 구체화되었다면 바로 status='ready'를 반환하세요.",
      "3. 단, 현재 turnCount >= 3 이거나 추가 수정 모드이면 반드시 status='ready'를 반환하세요. JSON 문자열은 간결하게 작성하세요.",
      "반드시 아래 JSON 중 하나만 출력하세요.",
      "Case A (재질문):",
      '{"status":"clarify","stageTitle":"string","assistantMessage":"string","questions":[{"id":"string","label":"string","options":["string"]}]}',
      "Case B (설계 확정):",
      '{"status":"ready","spec":{"mission":"ultra_light|education|cinematic|action_chase|long_range|inspection|heavy_lift|ultra_heavy|research","payloadType":"auto|none|micro_cam|action_cam|thermal|mirrorless|lidar|multispectral|cargo|agri|custom","layoutPreference":"auto|quad_x|quad_deadcat|hexa_6|coax_y6|coax_x8|octa_8","windLevel":"calm|moderate|strong|chase","flightTimeGoal":"short|standard|long","weightTarget":"under250g|under2kg|tier3|tier2|tier1|any","purpose":"nonprofit|commercial","redundancy":boolean,"preferDeadcat":boolean,"indoorNoGps":boolean,"customPayloadG":number,"customPayloadNote":"string","targetPayloadG":number,"targetPropInch":number,"exclude":{"fc":boolean,"esc":boolean,"power":boolean,"nav":boolean,"payload":boolean},"summaryTitle":"string","rationale":"string","designPoints":["string","string","string"]}}'
    ];
    const systemInstruction = baseRules.join("\n");

    const transcript = messages
      .map((m) => `${m.role === "user" ? "사용자" : "AI"}: ${m.text}`)
      .join("\n");
    const userPrompt =
      reqMode === "refine"
        ? `모드: 확정 설계 추가 수정 (즉시 status='ready' 반환)\n${
            currentBuildSummary ? `\n현재 확정 설계 상태:\n${currentBuildSummary}\n` : ""
          }\n누적 대화 및 수정 요청:\n${transcript}`
        : `현재 턴: ${turnCount}/3\n\n대화 내역:\n${transcript}`;

    const reqStart = Date.now();
    const candidateModels = (await discoverModels(apiKey)).slice(0, 6);

    const errorReasons = [];
    for (const model of candidateModels) {
      const remaining = 54000 - (Date.now() - reqStart);
      if (remaining < 6000) {
        errorReasons.push("서버 실행 시간 한도(54초) 도달");
        break;
      }
      const perAttemptMs = Math.min(25000, remaining);

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      let apiRes;
      try {
        apiRes = await callModelOnce(endpoint, systemInstruction, userPrompt, true, perAttemptMs);
        if (apiRes.status === 400) {
          // 일부 모델이 thinkingConfig 필드를 미지원할 경우 제거 후 재시도
          const retryRemaining = 54000 - (Date.now() - reqStart);
          if (retryRemaining >= 4000) {
            apiRes = await callModelOnce(
              endpoint,
              systemInstruction,
              userPrompt,
              false,
              Math.min(25000, retryRemaining)
            );
          }
        }
      } catch (fetchErr) {
        errorReasons.push(`${model} ${fetchErr.name === "AbortError" ? "응답지연" : "네트워크 오류"}`);
        continue;
      }

      if (!apiRes.ok) {
        const errText = await apiRes.text();
        errorReasons.push(`${model} HTTP ${apiRes.status}: ${errText.slice(0, 80)}`);
        continue;
      }

      const payload = await apiRes.json();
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

      if (turnCount >= 3 && parsed.status !== "ready") {
        errorReasons.push("3턴 상한 도달 — 로컬 확정 전환");
        break;
      }

      return res.status(200).json({
        ok: true,
        mode: "gemini",
        model,
        result: parsed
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
