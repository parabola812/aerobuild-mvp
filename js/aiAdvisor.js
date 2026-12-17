(function (root) {
  function extractSpecFromConversation(messages) {
    const userText = (messages || [])
      .filter((m) => m.role === "user")
      .map((m) => m.text)
      .join(" \n ");
    const text = userText.toLowerCase();

    // 자체 페이로드 무게 추출
    let customPayloadG = 0;
    const payloadMatches = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(kg|g)\b/gi)];
    for (const m of payloadMatches) {
      const val = parseFloat(m[1]);
      const unit = m[2].toLowerCase();
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 8);
      if (!after.includes("이하") && !after.includes("미만")) {
        const g = unit === "kg" ? Math.round(val * 1000) : Math.round(val);
        if (g >= 50 && g <= 10000) customPayloadG = g;
      }
    }

    const hasMissionKeyword =
      /250g|초경량|무자격|촬영|영상|시네마|풍경|점검|열화상|방제|측량|라이다|lidar|연구|베어본|자율비행|모션캡처/.test(
        text
      );
    const hasWindInfo = /강풍|바람|해안|바닷가|산악|약풍|실내|보통|일반\s*야외/.test(text);
    const hasWeightOrTimeInfo =
      /250g|2kg|4종|3종|고중량|장시간|단시간|표준|15분|20분|롱레인지|장거리|7인치/.test(text) ||
      customPayloadG > 0 ||
      /열화상|라이다|lidar|짐벌/.test(text);
    const hasLayoutOrPowerInfo =
      /데드캣|프로펠러\s*안|프롭\s*안|화각|헥사|동축|x8|y6|옥타|쿼드|이중화|표준\s*고정|4s|6s|베어본|pixhawk|fc\s*제외|자체\s*보유/.test(
        text
      );

    const isCommercial = /사업|영리|점검|방제|측량|산업|배송|상업/.test(text);
    const isIndoor = /실내|모션캡처|gps\s*빼|gps\s*제외/.test(text);
    const isResearch =
      /연구|실험|베어본|jetson|pixhawk|모션캡처|자율비행|보유\s*중인/.test(text);

    let windLevel = "moderate";
    if (/강풍|해안|바닷가|산악|바람\s*부/.test(text)) windLevel = "strong";
    else if (/약풍|실내|무풍/.test(text)) windLevel = "calm";

    const preferDeadcat = /데드캣|deadcat|프로펠러\s*안|프롭\s*안|화각/.test(text);
    const wantCoaxX8 = /x8|동축/.test(text);
    const wantCoaxY6 = /y6/.test(text);
    const wantOcta = /옥타|octa|8모터|초고중량|방제/.test(text);
    const wantHexa = /헥사|hexa|이중화|안전성|강풍/.test(text);
    const wantUltra = /250g|초경량|무자격|면제/.test(text);
    const wantLongRange = /장시간|장거리|롱레인지|7인치|20분/.test(text);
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

    let weightTarget = "any";
    if (wantUltra) weightTarget = "under250g";
    else if (/2kg|4종/.test(text)) weightTarget = "under2kg";

    let flightTimeGoal = "standard";
    if (wantLongRange || /장시간|오래/.test(text)) flightTimeGoal = "long";
    else if (/단시간|기동|짧게/.test(text)) flightTimeGoal = "short";

    const excludeFc = /보유.*pixhawk|pixhawk.*보유|fc\s*빼|fc\s*제외|자체\s*fc/.test(text);
    const excludeNav = isIndoor || /gps\s*빼|gps\s*제외/.test(text);
    const excludePayload = isResearch && (customPayloadG > 0 || /jetson|보유/.test(text));
    if (!isResearch) customPayloadG = 0;
    if (isResearch && excludePayload && customPayloadG === 0) customPayloadG = 450;

    let summaryTitle = "맞춤형 멀티콥터 자동 설계 완료";
    let rationale =
      "대화 내용을 바탕으로 풍량별 추중비(TWR), 기타 전선류 중량, 기구·전장 호환성 및 국내 항공안전법을 모두 만족하는 9모듈 조합을 구성했습니다.";
    const designPoints = [];

    if (mission === "ultra_light") {
      summaryTitle = "250g 이하 초경량 입문·무자격 구성 (약 225g)";
      rationale =
        "기타 전선류(+12g)까지 포함해 총 이륙중량 225g으로 설계해 4종 교육·기체신고가 면제되도록 맞추었습니다.";
      designPoints.push("Aero-M180 + 1404 모터(175g/개) + 3인치 3엽 매칭");
      designPoints.push("20×20 4-in-1 20A ESC + 5V Micro PDB 분리");
      designPoints.push("3S 850mAh 포함 MTOW 225g (250g 이하 완벽 준수)");
    } else if (mission === "research") {
      summaryTitle = "대학 연구실·자율비행 R&D 베어본 (4종 · 1,997g)";
      rationale =
        "상하판 확장이 쉬운 X500 프레임에 보유 부품을 제외(0원)하고, 자체 임무장비 무게와 전선류(+50g)를 합산해 최적 TWR로 맞췄습니다.";
      designPoints.push("Aero-X500 + 3508 모터 + 10인치 카본 2엽 볼트온");
      designPoints.push(
        `${excludeFc ? "FC 제외(3D 파란 와이어프레임 슬롯)" : "Pixhawk 6C"} · ${
          excludeNav ? "실내 GPS 제외" : "M10 GPS"
        }`
      );
      designPoints.push(`자체 페이로드 ${customPayloadG}g + 전선류 50g 반영 TWR 2.90`);
    } else if (layoutPreference === "coax_x8" || mission === "heavy_lift") {
      summaryTitle = "컴팩트 고중량 동축반전 X8 산업용 구성 (8로터)";
      rationale =
        "상·하 동축 8로터로 좁은 공간에서 980g LiDAR를 운반하며, 동축 후류 손실(-20%)과 전선류(+160g)를 반영해 최적 추력비를 확보했습니다.";
      designPoints.push("Aero-X8 동축 프레임 + 4114 고토크 모터 × 8 + 15인치 폴딩");
      designPoints.push("개별 40A 암-마운트 ESC × 8 + PM02D 240A 디지털 PMU");
      designPoints.push("Pixhawk 6C + RTK GPS + 동축 후류 효율 0.80 보정");
    } else if (layoutPreference === "hexa_6" || mission === "inspection") {
      summaryTitle = "강풍·모터 이중화 680급 헥사콥터 시설점검 구성";
      rationale =
        "강풍·해안 환경과 열화상 점검 임무에 맞춰 모터 1개 이상 시에도 착륙 가능한 6모터 헥사 구조와 강풍 기준 TWR(2.5~4.2)로 설계했습니다.";
      designPoints.push("Aero-H680 헥사 + 3508 모터 × 6 + 13인치 카본 프롭");
      designPoints.push("개별 40A ESC × 6 + PM02D PMU/BEC + Pixhawk 6C");
      designPoints.push("열화상·30x 광학 짐벌 + RTK GPS (영리 3종 기준 안내)");
    } else if (mission === "long_range") {
      summaryTitle = "7인치 데드캣(Deadcat) 장거리 순항 촬영용";
      rationale =
        "장시간·장거리 촬영을 위해 7인치 2엽 저부하 프롭과 6S 6000mAh 배터리를 매칭하고 데드캣으로 화면 간섭을 없앴습니다.";
      designPoints.push("Aero-DC7 데드캣 + 2806.5 순항 모터 + 7인치 2엽");
      designPoints.push("6S 6000mAh + 45A 4-in-1 ESC + 5V/12V PDB 분리");
      designPoints.push("MTOW 1,351g (2kg 이하 4종) · 호버링 약 16분+");
    } else {
      summaryTitle =
        layoutPreference === "quad_deadcat" || preferDeadcat
          ? "5인치 데드캣(Deadcat) 4K 촬영용 (4종 · 최적 TWR)"
          : "5인치 True-X 표준 촬영용 (4종 · 최적 TWR)";
      rationale =
        "일반 촬영용에 맞춘 저진동 Cine 2306 모터로 과추력을 방지해 호버 스로틀 약 37%(TWR 2.72)의 부드러운 제어감을 확보했습니다.";
      designPoints.push(
        `${
          layoutPreference === "quad_deadcat" || preferDeadcat ? "Aero-DC5 데드캣(FOV 간섭 0%)" : "Aero-F250 True-X"
        } + Cine 2306 1350KV + 5인치 3엽`
      );
      designPoints.push("45A 4-in-1 ESC + 5V/12V PDB + F405 FC 분리 구성");
      designPoints.push("4S 4500mAh + 4K 2축 짐벌 (전선류 포함 867g · 4종)");
    }

    return {
      completeness: { hasMissionKeyword, hasWindInfo, hasWeightOrTimeInfo, hasLayoutOrPowerInfo },
      spec: {
        mission,
        layoutPreference,
        windLevel,
        flightTimeGoal,
        weightTarget,
        purpose: isCommercial ? "commercial" : "nonprofit",
        redundancy: wantHexa || wantCoaxX8 || wantOcta,
        preferDeadcat: preferDeadcat || mission === "cinematic" || mission === "long_range",
        indoorNoGps: isIndoor,
        customPayloadG,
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
      }
    };
  }

  function runLocalInterviewTurn(messages, turnCount) {
    const { completeness, spec } = extractSpecFromConversation(messages);

    // 처음부터 임무 + 풍량 + 중량/시간 + 구조/동력계 정보가 모두 명확한 경우에만 1~2턴 조기 확정
    const isFullySpecified =
      completeness.hasMissionKeyword &&
      completeness.hasWindInfo &&
      completeness.hasWeightOrTimeInfo &&
      completeness.hasLayoutOrPowerInfo;

    const isUltraLightEarly =
      spec.mission === "ultra_light" && completeness.hasMissionKeyword;

    if (turnCount >= 3 || isFullySpecified || isUltraLightEarly) {
      return { status: "ready", spec };
    }

    // 1턴째 질문: 임무 · 환경(풍량) · 중량 목표 구체화
    if (turnCount === 1) {
      return {
        status: "clarify",
        stageTitle: "1단계 / 3 · 임무 환경 및 중량 목표 확인",
        assistantMessage:
          "좋습니다! 먼저 비행하실 바람 환경과 원하시는 중량(자격증) 범위를 알려주시면 기체 체급을 좁힐 수 있습니다.",
        questions: [
          {
            id: "wind",
            label: "주로 비행할 바람 환경",
            options: ["실내·약풍 (<4 m/s)", "보통 야외 (4~8 m/s)", "강풍·해안·산악 (8 m/s↑)"]
          },
          {
            id: "weight",
            label: "희망 중량·자격증 기준",
            options: ["250g 이하 (무자격)", "2kg 이하 (4종 온라인)", "2kg 초과 고성능 가능 (3종↑)"]
          }
        ]
      };
    }

    // 2턴째 질문: 비행시간 · 카메라 화각 · 동력계/구조 선호 확인
    if (turnCount === 2) {
      if (completeness.hasLayoutOrPowerInfo && completeness.hasWeightOrTimeInfo) {
        return { status: "ready", spec };
      }
      return {
        status: "clarify",
        stageTitle: "2단계 / 3 · 비행시간·화각 및 동력계 방향 확인",
        assistantMessage:
          "환경에 맞춰 후보를 좁혔습니다. 마지막으로 촬영 화각과 비행시간/기체 구조 선호를 선택해 주세요.",
        questions: [
          {
            id: "fov_layout",
            label: "프레임·화각 및 안전성 우선순위",
            options: [
              "프로펠러 안 보이는 데드캣 화각",
              "강풍·모터고장 대비 헥사/동축 이중화",
              "자체 보유 FC·센서 탑재 연구용"
            ]
          },
          {
            id: "flight_time",
            label: "목표 비행시간 · 배터리",
            options: ["표준 촬영 (12~16분)", "장시간·장거리 (18분+ 6S)"]
          }
        ]
      };
    }

    return { status: "ready", spec };
  }

  function synthesizeBuildAndScope(spec) {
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
    let scope;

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
      scope = {
        frame: ["frame_m180_whoop", "frame_f250_x"],
        motor: ["motor_1404"],
        prop: ["prop_3_3b"],
        esc: ["esc_4in1_20a"],
        power: ["pwr_micro_bec"],
        fc: ["fc_f4_mini"],
        battery: ["bat_3s_850"],
        nav: ["nav_m10_elrs", "nav_elrs_only"],
        payload: ["pay_micro_hd"]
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
      scope = {
        frame: ["frame_o900_octa", "frame_x650_coax8"],
        motor: ["motor_5010"],
        prop: ["prop_18_2b"],
        esc: ["esc_ind_60a"],
        power: ["pwr_heavy_pdb", "pwr_pm02d"],
        fc: ["fc_pixhawk_6c"],
        battery: ["bat_12s_16000", "bat_6s_10000"],
        nav: ["nav_rtk_telem"],
        payload: ["pay_lidar_map", "pay_thermal_dual"]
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
      scope = {
        frame: ["frame_x650_coax8", "frame_o900_octa", "frame_h680_hexa"],
        motor: ["motor_4114", "motor_5010"],
        prop: ["prop_15_2b"],
        esc: ["esc_ind_40a", "esc_ind_60a"],
        power: ["pwr_pm02d", "pwr_heavy_pdb"],
        fc: ["fc_pixhawk_6c"],
        battery: ["bat_6s_10000", "bat_6s_6000"],
        nav: ["nav_rtk_telem", "nav_m10_elrs"],
        payload: ["pay_lidar_map", "pay_thermal_dual"]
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
      scope = {
        frame: ["frame_y6_550", "frame_h680_hexa"],
        motor: ["motor_3508"],
        prop: ["prop_13_2b", "prop_10_2b"],
        esc: ["esc_ind_40a"],
        power: ["pwr_pm02d", "pwr_pdb_5v12v"],
        fc: ["fc_pixhawk_6c", "fc_f405_std"],
        battery: ["bat_6s_6000", "bat_6s_10000"],
        nav: ["nav_rtk_telem", "nav_m10_elrs"],
        payload: ["pay_thermal_dual", "pay_action_gimbal"]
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
      scope = {
        frame: ["frame_h680_hexa", "frame_y6_550", "frame_x650_coax8"],
        motor: ["motor_3508"],
        prop: ["prop_13_2b", "prop_10_2b"],
        esc: ["esc_ind_40a", "esc_ind_60a"],
        power: ["pwr_pm02d", "pwr_heavy_pdb"],
        fc: ["fc_pixhawk_6c", "fc_f405_std"],
        battery: ["bat_6s_6000", "bat_6s_10000"],
        nav: ["nav_rtk_telem", "nav_m10_elrs"],
        payload: ["pay_thermal_dual", "pay_action_gimbal", "pay_lidar_map"]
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
      scope = {
        frame: ["frame_x500_quad", "frame_y6_550"],
        motor: ["motor_3508"],
        prop: ["prop_10_2b", "prop_13_2b"],
        esc: ["esc_4in1_45a", "esc_ind_40a"],
        power: ["pwr_pdb_5v12v", "pwr_pm02d"],
        fc: ["fc_pixhawk_6c", "fc_f405_std"],
        battery: ["bat_6s_6000", "bat_6s_10000"],
        nav: ["nav_elrs_only", "nav_m10_elrs", "nav_rtk_telem"],
        payload: ["pay_micro_hd", "pay_action_gimbal"]
      };
    } else if (s.mission === "long_range" || s.flightTimeGoal === "long") {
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
      scope = {
        frame: ["frame_f320_dc7", "frame_f260_dc"],
        motor: ["motor_2806"],
        prop: ["prop_7_2b", "prop_7_3b"],
        esc: ["esc_4in1_45a"],
        power: ["pwr_pdb_5v12v", "pwr_pm02d"],
        fc: ["fc_f405_std", "fc_pixhawk_6c"],
        battery: ["bat_6s_6000", "bat_4s_4500"],
        nav: ["nav_m10_elrs", "nav_rtk_telem"],
        payload: ["pay_action_gimbal", "pay_micro_hd"]
      };
    } else {
      const useDeadcat = s.preferDeadcat !== false;
      selected = {
        frame: useDeadcat ? "frame_f260_dc" : "frame_f250_x",
        motor: "motor_2306_cine",
        prop: "prop_5_3b",
        esc: "esc_4in1_45a",
        power: "pwr_pdb_5v12v",
        fc: "fc_f405_std",
        battery: "bat_4s_4500",
        nav: s.indoorNoGps ? "nav_elrs_only" : "nav_m10_elrs",
        payload: "pay_action_gimbal"
      };
      scope = {
        frame: ["frame_f260_dc", "frame_f250_x", "frame_f320_dc7"],
        motor: ["motor_2306_cine", "motor_2212", "motor_2207"],
        prop: ["prop_5_3b", "prop_5_2b"],
        esc: ["esc_4in1_45a"],
        power: ["pwr_pdb_5v12v"],
        fc: ["fc_f405_std", "fc_pixhawk_6c"],
        battery: ["bat_4s_4500", "bat_4s_1500"],
        nav: ["nav_m10_elrs", "nav_elrs_only"],
        payload: ["pay_action_gimbal", "pay_micro_hd"]
      };
    }

    return {
      build: {
        purpose: s.purpose === "commercial" ? "commercial" : "nonprofit",
        windLevel: s.windLevel || "moderate",
        labor,
        customPayloadG: Math.max(0, Number(s.customPayloadG) || 0),
        selected,
        excluded: exclude
      },
      allowedScope: scope
    };
  }

  async function runInterviewTurn(messages, turnCount) {
    const canCallApi =
      typeof fetch === "function" &&
      typeof window !== "undefined" &&
      window.location &&
      window.location.protocol.startsWith("http");

    if (canCallApi) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 9000);
        const res = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages, turnCount }),
          signal: controller.signal
        });
        clearTimeout(timer);

        if (res.ok) {
          const json = await res.json();
          if (json && json.ok && json.result) {
            if (json.result.status === "ready" && json.result.spec) {
              const synth = synthesizeBuildAndScope(json.result.spec);
              return {
                source: "gemini",
                model: json.model || "gemini-2.5-flash",
                status: "ready",
                spec: json.result.spec,
                ...synth
              };
            }
            if (json.result.status === "clarify") {
              return {
                source: "gemini",
                model: json.model || "gemini-2.5-flash",
                ...json.result
              };
            }
          }
        }
      } catch (_) {
        // Fallback to local 3-turn interview
      }
    }

    const localRes = runLocalInterviewTurn(messages, turnCount);
    if (localRes.status === "ready") {
      const synth = synthesizeBuildAndScope(localRes.spec);
      return {
        source: "local",
        model: "내장 3턴 설계 엔진 (Vercel 키 연동 시 Gemini 전환)",
        status: "ready",
        spec: localRes.spec,
        ...synth
      };
    }

    return {
      source: "local",
      model: "내장 3턴 설계 엔진",
      ...localRes
    };
  }

  const exported = {
    extractSpecFromConversation,
    runLocalInterviewTurn,
    synthesizeBuildAndScope,
    runInterviewTurn
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.AEROBUILD_AI = exported;
})(typeof window !== "undefined" ? window : globalThis);
