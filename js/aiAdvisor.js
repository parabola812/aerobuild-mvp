(function (root) {
  function parsePromptLocally(promptText, toggles) {
    const t = toggles || {};
    const text = String(promptText || "").toLowerCase();

    const payloadMatch = text.match(/(\d+(?:\.\d+)?)\s*(kg|g)\b/i);
    let detectedPayloadG = Number(t.customPayloadG || 0);
    if (!detectedPayloadG && payloadMatch) {
      const val = parseFloat(payloadMatch[1]);
      const unit = payloadMatch[2].toLowerCase();
      // 250g/2kg 같은 규제 키워드와 구분하기 위해 '이하' 앞의 숫자는 제외
      const after = text.slice(payloadMatch.index + payloadMatch[0].length, payloadMatch.index + payloadMatch[0].length + 6);
      if (!after.includes("이하") && !after.includes("미만")) {
        detectedPayloadG = unit === "kg" ? Math.round(val * 1000) : Math.round(val);
      }
    }

    const isCommercial =
      t.purpose === "commercial" ||
      /사업|영리|점검|방제|측량|산업|배송|상업/.test(text);

    const isIndoor =
      Boolean(t.indoorNoGps) ||
      /실내|모션캡처|gps\s*빼|gps\s*제외/.test(text);

    const isResearch =
      /연구|실험|베어본|jetson|pixhawk|모션캡처|자율비행|보유\s*중인/.test(text) ||
      Boolean(t.fcExcluded);

    const preferDeadcat = /데드캣|deadcat|프로펠러\s*안|프롭\s*안|화각|시네마틱|4k\s*영상/.test(text);
    const wantCoaxX8 = /x8|동축/.test(text);
    const wantCoaxY6 = /y6/.test(text);
    const wantOcta = /옥타|octa|8모터|초고중량|방제/.test(text);
    const wantHexa = /헥사|hexa|바람|강풍|안전|이중화|해안|시설/.test(text);
    const wantUltra = /250g|초경량|무자격|면제|완구/.test(text);
    const wantLongRange = /장거리|롱레인지|7인치|크루즈/.test(text);
    const wantHeavy = /라이다|lidar|고중량|운반|매핑|측량/.test(text);

    let layoutPreference = "auto";
    if (wantCoaxX8) layoutPreference = "coax_x8";
    else if (wantCoaxY6) layoutPreference = "coax_y6";
    else if (wantOcta) layoutPreference = "octa_8";
    else if (wantHexa) layoutPreference = "hexa_6";
    else if (preferDeadcat) layoutPreference = "quad_deadcat";

    let mission = "cinematic";
    if (wantUltra) mission = "ultra_light";
    else if (isResearch) mission = "research";
    else if (wantCoaxX8 || wantOcta || wantHeavy) mission = "heavy_lift";
    else if (wantHexa || /열화상|점검/.test(text)) mission = "inspection";
    else if (wantLongRange) mission = "long_range";

    let weightTarget = t.weightTarget || "any";
    if (wantUltra) weightTarget = "under250g";
    else if (/2kg\s*이하|4종/.test(text)) weightTarget = "under2kg";

    const excludeFc =
      Boolean(t.fcExcluded) ||
      /보유.*pixhawk|pixhawk.*보유|fc\s*빼|fc\s*제외|자체\s*fc/.test(text);
    const excludeNav = isIndoor || /gps\s*빼|gps\s*제외/.test(text);
    const excludePayload = isResearch && (detectedPayloadG > 0 || /jetson|보유/.test(text));

    if (!isResearch && !t.customPayloadG) {
      // 일반 상용/촬영/산업 임무는 카탈로그 내장 임무장비(짐벌/열화상/LiDAR)를 선택하므로 이중 합산 방지
      detectedPayloadG = 0;
    }
    if (isResearch && !detectedPayloadG && excludePayload) {
      detectedPayloadG = 450;
    }

    const designPoints = [];
    let summaryTitle = "맞춤형 멀티콥터 자동 설계 완료";
    let rationale = "요구사항을 분석해 추력 여유, 기구·전기 호환성, 국내 법규를 모두 만족하는 9모듈 조합을 구성했습니다.";

    if (mission === "ultra_light") {
      summaryTitle = "250g 이하 초경량 입문·무자격 구성 (3인치 쿼드)";
      rationale = "총 이륙중량을 250g 이하로 억제해 조종자격증 및 비영리 기체신고 의무가 면제되도록 설계했습니다.";
      designPoints.push("Aero-M180(45g) + 1404 모터 + 3인치 3엽 T-Mount 매칭");
      designPoints.push("20×20mm 4-in-1 20A ESC + Micro 5V BEC 전원 분리");
      designPoints.push("3S 850mAh 조합으로 MTOW 약 213g(250g 이하) 달성");
    } else if (mission === "research") {
      summaryTitle = "대학 연구실·자율비행 R&D용 베어본(Barebone) 구성";
      rationale = "자체 FC·온보드 컴퓨터(Jetson 등) 탑재를 위해 상하판 레일 확장성이 높은 500급 프레임으로 구성하고 보유 부품을 제외했습니다.";
      designPoints.push("Aero-X500 프레임 + 3508 모터 + 10인치 2엽 볼트온 매칭");
      designPoints.push(
        `${excludeFc ? "FC 제외(자체 슬롯 개방)" : "Pixhawk 6C"} · ${
          excludeNav ? "GPS 제외(실내 모션캡처)" : "M10 GPS 포함"
        }`
      );
      designPoints.push(
        `자체 임무장비 ${detectedPayloadG}g 반영 시에도 TWR 3.0 이상 고기동 여유 확보`
      );
    } else if (layoutPreference === "coax_x8" || mission === "heavy_lift") {
      summaryTitle = "고중량·컴팩트 동축반전 X8 산업용 구성 (8로터)";
      rationale = "좁은 이착륙 공간에서도 고중량 센서(LiDAR 등)를 운반할 수 있도록 4암 8모터 동축반전 X8과 후류 손실(-20%) 보정을 적용했습니다.";
      designPoints.push("Aero-X8 동축 프레임 + 4114 고토크 모터 × 8 + 15인치 폴딩 프롭");
      designPoints.push("4-in-1 대신 개별 40A 암-마운트 ESC × 8 + PM02D 240A PMU/BEC");
      designPoints.push("Pixhawk 6C + RTK 정밀 GPS + 이중화 텔레메트리 적용");
    } else if (layoutPreference === "hexa_6" || mission === "inspection") {
      summaryTitle = "강풍·모터 이중화 대응 680급 헥사콥터 시설점검 구성";
      rationale = "해안가·강풍 및 열화상 점검 임무의 추락 리스크를 낮추기 위해 6모터 이중화가 가능한 헥사 구조로 설계했습니다.";
      designPoints.push("Aero-H680 헥사 프레임 + 3508 모터 × 6 + 13인치 카본 프롭");
      designPoints.push("6채널 대응 개별 40A ESC × 6 + PM02D 디지털 PMU/BEC 분리");
      designPoints.push("열화상·광학 듀얼 짐벌 + RTK GPS · 영리 의무보험 기준 자동 안내");
    } else if (layoutPreference === "octa_8") {
      summaryTitle = "초대형 고중량 옥타콥터 산업 구성 (8암·8모터)";
      rationale = "최대 추력과 기구적 안정성이 필요한 방제·물류 임무를 위해 900급 8암 옥타콥터로 구성했습니다.";
      designPoints.push("Aero-O900 + 5010 대형 모터 × 8 + 18인치 폴딩 프롭");
      designPoints.push("12S 고전압 지원 60A 개별 ESC × 8 + 360A 버스바 PDB/PMU");
      designPoints.push("12S 16,000mAh 고출력 배터리 + RTK 항법 패키지");
    } else {
      const is7 = mission === "long_range";
      summaryTitle = is7
        ? "7인치 데드캣(Deadcat) 장거리 시네마틱 구성"
        : "5인치 데드캣(Deadcat) 영상 촬영용 구성 (4종 준수)";
      rationale = "전방 암이 넓게 벌어진 데드캣 구조를 채택해 4K 짐벌 촬영 시 화면에 프로펠러가 걸리지 않으며 2kg 이하(4종) 기준을 충족합니다.";
      designPoints.push(
        is7
          ? "Aero-DC7 데드캣 + 2806.5 모터 + 7인치 2엽 M5 매칭"
          : "Aero-DC5 데드캣 + 2207 모터 + 5인치 3엽 M5 매칭"
      );
      designPoints.push("45A 4-in-1 ESC + 듀얼 5V/12V BEC 파워보드 + F405 FC 분리 구성");
      designPoints.push("M10 GPS(RTH 자동귀환) + 4K 2축 짐벌 탑재(MTOW 2kg 이하)");
    }

    return {
      mission,
      layoutPreference,
      weightTarget,
      purpose: isCommercial ? "commercial" : "nonprofit",
      redundancy: wantHexa || wantCoaxX8 || wantOcta,
      preferDeadcat: preferDeadcat || mission === "cinematic" || mission === "long_range",
      indoorNoGps: isIndoor,
      customPayloadG: detectedPayloadG,
      exclude: {
        esc: false,
        power: false,
        fc: excludeFc,
        nav: excludeNav,
        payload: excludePayload
      },
      summaryTitle,
      rationale,
      designPoints
    };
  }

  function synthesizeBuildFromSpec(spec) {
    const s = spec || {};
    const exclude = {
      esc: Boolean(s.exclude && s.exclude.esc),
      power: Boolean(s.exclude && s.exclude.power),
      fc: Boolean(s.exclude && s.exclude.fc),
      nav: Boolean(s.exclude && s.exclude.nav),
      payload: Boolean(s.exclude && s.exclude.payload)
    };

    let selected;
    let labor = "rtf";

    if (s.mission === "ultra_light" || s.weightTarget === "under250g") {
      selected = {
        frame: "frame_m180_whoop",
        motor: "motor_1404",
        prop: "prop_3_3b",
        esc: "esc_4in1_20a",
        power: "pwr_micro_bec",
        fc: "fc_f4_mini",
        battery: "bat_3s_850",
        nav: s.indoorNoGps ? "nav_elrs_only" : "nav_m10_elrs",
        payload: "pay_micro_hd"
      };
    } else if (s.layoutPreference === "octa_8") {
      selected = {
        frame: "frame_o900_octa",
        motor: "motor_5010",
        prop: "prop_18_2b",
        esc: "esc_ind_60a",
        power: "pwr_heavy_pdb",
        fc: "fc_pixhawk_6c",
        battery: "bat_12s_16000",
        nav: "nav_rtk_telem",
        payload: "pay_lidar_map"
      };
    } else if (s.layoutPreference === "coax_x8" || s.mission === "heavy_lift") {
      selected = {
        frame: "frame_x650_coax8",
        motor: "motor_4114",
        prop: "prop_15_2b",
        esc: "esc_ind_40a",
        power: "pwr_pm02d",
        fc: "fc_pixhawk_6c",
        battery: "bat_6s_10000",
        nav: "nav_rtk_telem",
        payload: "pay_lidar_map"
      };
    } else if (s.layoutPreference === "coax_y6") {
      selected = {
        frame: "frame_y6_550",
        motor: "motor_3508",
        prop: "prop_13_2b",
        esc: "esc_ind_40a",
        power: "pwr_pm02d",
        fc: "fc_pixhawk_6c",
        battery: "bat_6s_6000",
        nav: "nav_rtk_telem",
        payload: "pay_thermal_dual"
      };
    } else if (s.layoutPreference === "hexa_6" || s.mission === "inspection" || s.redundancy) {
      selected = {
        frame: "frame_h680_hexa",
        motor: "motor_3508",
        prop: "prop_13_2b",
        esc: "esc_ind_40a",
        power: "pwr_pm02d",
        fc: "fc_pixhawk_6c",
        battery: "bat_6s_6000",
        nav: "nav_rtk_telem",
        payload: "pay_thermal_dual"
      };
    } else if (s.mission === "research") {
      labor = exclude.fc || exclude.nav ? "barebone" : "rtf";
      selected = {
        frame: "frame_x500_quad",
        motor: "motor_3508",
        prop: "prop_10_2b",
        esc: "esc_4in1_45a",
        power: exclude.fc ? "pwr_pdb_5v12v" : "pwr_pm02d",
        fc: "fc_pixhawk_6c",
        battery: "bat_6s_6000",
        nav: s.indoorNoGps ? "nav_elrs_only" : "nav_m10_elrs",
        payload: "pay_micro_hd"
      };
    } else if (s.mission === "long_range") {
      selected = {
        frame: "frame_f320_dc7",
        motor: "motor_2806",
        prop: "prop_7_2b",
        esc: "esc_4in1_45a",
        power: "pwr_pdb_5v12v",
        fc: "fc_f405_std",
        battery: "bat_6s_6000",
        nav: "nav_m10_elrs",
        payload: "pay_action_gimbal"
      };
    } else {
      // 기본 촬영용: 데드캣 5인치 (화각 확보 + 2kg 이하)
      selected = {
        frame: s.preferDeadcat === false ? "frame_f250_x" : "frame_f260_dc",
        motor: "motor_2207",
        prop: "prop_5_3b",
        esc: "esc_4in1_45a",
        power: "pwr_pdb_5v12v",
        fc: "fc_f405_std",
        battery: "bat_4s_4500",
        nav: s.indoorNoGps ? "nav_elrs_only" : "nav_m10_elrs",
        payload: "pay_action_gimbal"
      };
    }

    return {
      purpose: s.purpose === "commercial" ? "commercial" : "nonprofit",
      labor,
      customPayloadG: Math.max(0, Number(s.customPayloadG) || 0),
      selected,
      excluded: exclude
    };
  }

  async function requestAiDesign(promptText, toggles) {
    const cleanPrompt = String(promptText || "").trim();
    const canCallApi =
      typeof fetch === "function" &&
      typeof window !== "undefined" &&
      window.location &&
      window.location.protocol.startsWith("http");

    if (canCallApi) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8500);
        const res = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: cleanPrompt, toggles }),
          signal: controller.signal
        });
        clearTimeout(timer);

        if (res.ok) {
          const json = await res.json();
          if (json && json.ok && json.spec) {
            const build = synthesizeBuildFromSpec(json.spec);
            return {
              source: "gemini",
              model: json.model || "gemini-2.5-flash",
              spec: json.spec,
              build
            };
          }
        }
      } catch (_) {
        // 로컬 정적 서버, file://, 오프라인 등에서는 내장 도메인 파서로 전환
      }
    }

    const localSpec = parsePromptLocally(cleanPrompt, toggles);
    const build = synthesizeBuildFromSpec(localSpec);
    return {
      source: "local",
      model: "내장 도메인 파서 (Gemini API Fallback)",
      spec: localSpec,
      build
    };
  }

  const exported = {
    parsePromptLocally,
    synthesizeBuildFromSpec,
    requestAiDesign
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.AEROBUILD_AI = exported;
})(typeof window !== "undefined" ? window : globalThis);
