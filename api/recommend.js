module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({
      ok: false,
      mode: "fallback",
      reason: "GEMINI_API_KEY 미설정 — 내장 3턴 인터뷰 파서로 전환합니다."
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const turnCount = Number(body.turnCount || 1);

    if (messages.length === 0) {
      return res.status(400).json({ ok: false, error: "대화 내역이 비어 있습니다." });
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const systemInstruction = [
      "당신은 항공공학·멀티콥터 설계 컨설턴트입니다.",
      "사용자와 최대 3턴 문답(1턴: 임무·환경·풍량, 2턴: 비행시간·페이로드·화각, 3턴: 기체구조·동력계·보유부품 제외)을 거쳐 드론 사양을 구체화합니다.",
      "규칙:",
      "1. 처음부터 임무·환경(풍량/실내외)·중량규제·기체구조/페이로드 정보가 이미 충분히 명확하면 1~2턴에도 바로 status='ready'를 반환하세요.",
      "2. 정보가 모호하면 status='clarify'로 부족한 핵심 1~2가지만 질문하고, 사용자가 클릭하기 쉬운 options(2~4개)를 제공하세요.",
      "3. 단, 현재 turnCount >= 3 이면 반드시 status='ready'를 반환해 설계를 확정해야 합니다.",
      "반드시 아래 JSON 중 하나만 출력하세요.",
      "Case A (재질문):",
      '{"status":"clarify","stageTitle":"string","assistantMessage":"string","questions":[{"id":"string","label":"string","options":["string"]}]}',
      "Case B (설계 확정):",
      '{"status":"ready","spec":{"mission":"ultra_light|cinematic|long_range|inspection|heavy_lift|research","layoutPreference":"auto|quad_x|quad_deadcat|hexa_6|coax_y6|coax_x8|octa_8","windLevel":"calm|moderate|strong","flightTimeGoal":"short|standard|long","weightTarget":"under250g|under2kg|any","purpose":"nonprofit|commercial","redundancy":boolean,"preferDeadcat":boolean,"indoorNoGps":boolean,"customPayloadG":number,"exclude":{"fc":boolean,"esc":boolean,"power":boolean,"nav":boolean,"payload":boolean},"summaryTitle":"string","rationale":"string","designPoints":["string","string","string"]}}'
    ].join("\n");

    const transcript = messages
      .map((m) => `${m.role === "user" ? "사용자" : "AI"}: ${m.text}`)
      .join("\n");

    const apiRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [
          {
            role: "user",
            parts: [{ text: `현재 턴: ${turnCount}/3\n\n대화 내역:\n${transcript}` }]
          }
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json"
        }
      })
    });

    if (!apiRes.ok) {
      const errText = await apiRes.text();
      return res.status(200).json({
        ok: false,
        mode: "fallback",
        reason: `Gemini API 오류 (${apiRes.status}): ${errText.slice(0, 120)}`
      });
    }

    const payload = await apiRes.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = JSON.parse(rawText);

    if (turnCount >= 3 && parsed.status !== "ready") {
      return res.status(200).json({
        ok: false,
        mode: "fallback",
        reason: "3턴 상한 도달 — 로컬 확정 엔진 전환"
      });
    }

    return res.status(200).json({
      ok: true,
      mode: "gemini",
      model,
      result: parsed
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      mode: "fallback",
      reason: `서버 파싱/호출 예외: ${err && err.message ? err.message : "unknown"}`
    });
  }
};
