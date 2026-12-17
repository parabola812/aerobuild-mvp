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
      reason: "GEMINI_API_KEY 미설정 — 내장 한국어 도메인 파서로 전환합니다."
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const userPrompt = String(body.prompt || "").trim();
    const toggles = body.toggles || {};

    if (!userPrompt) {
      return res.status(400).json({ ok: false, error: "요구사항 텍스트가 비어 있습니다." });
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const systemInstruction = [
      "당신은 항공공학·멀티콥터 설계 전문가입니다.",
      "사용자의 드론 요구사항과 보조 토글을 해석해 아래 JSON 스키마로만 응답하세요.",
      "선택 가능한 mission: 'ultra_light' | 'cinematic' | 'long_range' | 'inspection' | 'heavy_lift' | 'research'",
      "선택 가능한 layoutPreference: 'auto' | 'quad_x' | 'quad_deadcat' | 'hexa_6' | 'coax_y6' | 'coax_x8' | 'octa_8'",
      "선택 가능한 weightTarget: 'under250g' | 'under2kg' | 'any'",
      "선택 가능한 purpose: 'nonprofit' | 'commercial'",
      "JSON 필드:",
      "{",
      '  "mission": string,',
      '  "layoutPreference": string,',
      '  "weightTarget": string,',
      '  "purpose": string,',
      '  "redundancy": boolean,',
      '  "preferDeadcat": boolean,',
      '  "indoorNoGps": boolean,',
      '  "customPayloadG": number,',
      '  "exclude": { "fc": boolean, "esc": boolean, "power": boolean, "nav": boolean, "payload": boolean },',
      '  "summaryTitle": string,',
      '  "rationale": string,',
      '  "designPoints": [string, string, string]',
      "}"
    ].join("\n");

    const combinedInput = `사용자 요구사항: ${userPrompt}\n보조 토글 상태: ${JSON.stringify(toggles)}`;

    const apiRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: combinedInput }] }],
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
        reason: `Gemini API 응답 오류 (${apiRes.status}): ${errText.slice(0, 120)}`
      });
    }

    const payload = await apiRes.json();
    const rawText =
      payload?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = JSON.parse(rawText);

    return res.status(200).json({
      ok: true,
      mode: "gemini",
      model,
      spec: parsed
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      mode: "fallback",
      reason: `서버 파싱/호출 예외: ${err && err.message ? err.message : "unknown"}`
    });
  }
};
