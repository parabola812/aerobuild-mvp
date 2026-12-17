(function (root) {
  function detectDomain(text) {
    if (/250g|초경량|무자격|면제|손바닥|한손|초소형|타이니|시네우프|whoop|미니\s*드론|작은\s*드론/.test(text)) return "ultra_light";
    if (/연구|실험|베어본|jetson|pixhawk|모션캡처|자율비행|보유\s*중인/.test(text)) return "research";
    if (/액션|추격|따라가|차량|자동차|드리프트|레이싱|고속|스포츠|질주|시속/.test(text)) return "action_chase";
    if (/점검|열화상|측량|라이다|lidar|방제|매핑|송전선|교량|구조물|풍력|터빈|발전기|태양광|검사|진단|외벽|배관|플랜트|감시/.test(text)) return "industrial";
    if (/촬영|영화|영상|시네마|풍경|여행|카메라|짐벌/.test(text)) return "cinematic";
    return "general";
  }

  function extractSpecFromConversation(messages) {
    const userText = (messages || [])
      .filter((m) => m.role === "user")
      .map((m) => m.text)
      .join(" \n ");
    const text = userText.toLowerCase();
    const domain = detectDomain(text);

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

    const isCommercial = /사업|영리|점검|방제|측량|산업|배송|상업|영화\s*현장/.test(text);
    const isIndoor = /실내|모션캡처|gps\s*빼|gps\s*제외/.test(text);
    const isResearch = domain === "research";

    let windLevel = "moderate";
    if (domain === "action_chase") windLevel = "chase";
    else if (/강풍|해안|바닷가|산악|바람\s*부|풍력|터빈|고층|교량/.test(text)) windLevel = "strong";
    else if (/약풍|실내|무풍/.test(text)) windLevel = "calm";

    const preferDeadcat =
      /데드캣|deadcat|프로펠러\s*안|프롭\s*안|화각|프롭\s*가림/.test(text) ||
      !/true-x|최고\s*가속/.test(text);
    const wantCoaxX8 = /x8|동축/.test(text);
    const wantCoaxY6 = /y6/.test(text);
    const wantOcta = /옥타|octa|8모터|초고중량|방제/.test(text);
    const wantHexa = /헥사|hexa|이중화|안전성/.test(text);
    const wantUltra = domain === "ultra_light";
    const wantLongRange = /장시간|장거리|롱레인지|7인치|18분|20분/.test(text);
    const wantHeavy = /라이다|lidar|고중량|운반|매핑|측량/.test(text);

    let layoutPreference = "auto";
    if (wantCoaxX8) layoutPreference = "coax_x8";
    else if (wantCoaxY6) layoutPreference = "coax_y6";
    else if (wantOcta) layoutPreference = "octa_8";
    else if (wantHexa) layoutPreference = "hexa_6";
    else if (/true-x|최고\s*가속/.test(text)) layoutPreference = "quad_x";
    else if (preferDeadcat) layoutPreference = "quad_deadcat";

    let mission = "cinematic";
    if (wantUltra) mission = "ultra_light";
    else if (isResearch) mission = "research";
    else if (domain === "action_chase") mission = "action_chase";
    else if (/20l|15kg|20kg|30kg|40kg|1종|초대형|농업\s*방제|카고|화물\s*운송/.test(text)) mission = "ultra_heavy";
    else if (wantCoaxX8 || wantOcta || wantHeavy) mission = "heavy_lift";
    else if (wantHexa || domain === "industrial" || /열화상|점검/.test(text)) mission = "inspection";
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
      "대화 맥락을 반영해 풍량·비행속도별 추중비(TWR), 기타 전선류 중량, 기구·전장 호환성 및 국내 항공안전법을 모두 만족하는 9모듈 조합을 구성했습니다.";
    const designPoints = [];

    if (mission === "action_chase") {
      const use7 = /시네마|미러리스|500g|7인치|장거리|6s/.test(text);
      summaryTitle = use7
        ? "액션 영화 차량 추격용 7인치 고속 데드캣 (6S 고출력)"
        : "액션 영화 차량 추격용 5인치 고속 데드캣 (TWR 5.0 · 고속 기동)";
      rationale =
        "차량을 따라잡는 급가속·고속 순항을 위해 '고속 추격' 프로파일(적정 TWR 3.0~5.5)을 적용하고, 추격 샷에 프로펠러가 걸리지 않도록 데드캣 구조로 설계했습니다.";
      designPoints.push(
        use7
          ? "Aero-DC7 데드캣 + 2806.5 순항/추격 모터 + 7인치 3엽"
          : "Aero-DC5 데드캣 + Race 2207 1950KV 고속 모터 + 5인치 3엽"
      );
      designPoints.push("45A 4-in-1 ESC + 5V/12V PDB + 4K 2축 짐벌 탑재");
      designPoints.push("고속 추격 기준 TWR 3.1~5.0 · 전선류(+35g) 포함 2kg 이하(4종)");
    } else if (mission === "ultra_light") {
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
        layoutPreference === "quad_x"
          ? "5인치 True-X 표준 촬영용 (4종 · 최적 TWR)"
          : "5인치 데드캣(Deadcat) 4K 촬영용 (4종 · 최적 TWR)";
      rationale =
        "일반 촬영용에 맞춘 저진동 Cine 2306 모터로 과추력을 방지해 호버 스로틀 약 37%(TWR 2.72)의 부드러운 제어감을 확보했습니다.";
      designPoints.push(
        `${
          layoutPreference === "quad_x" ? "Aero-F250 True-X" : "Aero-DC5 데드캣(FOV 간섭 0%)"
        } + Cine 2306 1350KV + 5인치 3엽`
      );
      designPoints.push("45A 4-in-1 ESC + 5V/12V PDB + F405 FC 분리 구성");
      designPoints.push("4S 4500mAh + 4K 2축 짐벌 (전선류 포함 867g · 4종)");
    }

    const hasWindOrSpeed = /강풍|바람|해안|산악|약풍|실내|보통|야외|시속|km|고속|저속|풍력|터빈|고층|교량/.test(text);
    const hasWeightOrTime =
      /250g|2kg|4종|3종|고중량|장시간|단시간|표준|10분|15분|20분|롱레인지|장거리|7인치/.test(text) ||
      customPayloadG > 0 ||
      /열화상|라이다|lidar|짐벌|액션캠|고프로|시네마/.test(text);
    const hasLayoutOrPower =
      /데드캣|프로펠러\s*안|프롭\s*안|화각|헥사|동축|x8|y6|옥타|true-x|최고\s*가속|이중화|표준\s*고정|6s|베어본|pixhawk|fc\s*제외|자체\s*보유/.test(
        text
      );

    return {
      domain,
      completeness: {
        hasMission: domain !== "general",
        hasWindOrSpeed,
        hasWeightOrTime,
        hasLayoutOrPower
      },
      spec: {
        mission,
        layoutPreference,
        windLevel,
        flightTimeGoal,
        weightTarget,
        purpose: isCommercial ? "commercial" : "nonprofit",
        redundancy: wantHexa || wantCoaxX8 || wantOcta,
        preferDeadcat,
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
    const { domain, completeness, spec } = extractSpecFromConversation(messages);

    const isFullySpecified =
      completeness.hasMission &&
      completeness.hasWindOrSpeed &&
      completeness.hasWeightOrTime &&
      completeness.hasLayoutOrPower;

    if (turnCount >= 3 || isFullySpecified || (domain === "ultra_light" && turnCount >= 1)) {
      return { status: "ready", spec };
    }

    // 문맥별 1·2턴 동적 질문 생성
    if (domain === "action_chase") {
      if (turnCount === 1) {
        return {
          status: "clarify",
          stageTitle: "1단계 / 3 · 액션 추격 속도대 및 촬영 카메라 확인",
          assistantMessage:
            "차량 추격 액션 촬영용이시군요! 빠른 기동성과 화각을 맞추기 위해 촬영 장비 체급과 목표 추격 속도를 알려주세요.",
          questions: [
            {
              id: "chase_cam",
              label: "탑재할 촬영 카메라 체급",
              options: ["경량 액션캠·고프로 급 (165g)", "고화질 6S 장거리 시네마 세팅 (7인치)"]
            },
            {
              id: "chase_speed",
              label: "추격 차량 예상 속도대",
              options: ["도심·코너링 저중속 (시속 60km 이하)", "고속 직선 추격 (시속 80km+ 고출력)"]
            }
          ]
        };
      }
      return {
        status: "clarify",
        stageTitle: "2단계 / 3 · 추격 화각(데드캣 vs 최고속) 및 규제 확인",
        assistantMessage:
          "고속 추격용 고출력 추중비(TWR 3.0~5.5)로 조율 중입니다. 촬영 화각과 운용 규제 조건만 정하면 바로 3D 설계도를 띄워드릴게요.",
        questions: [
          {
            id: "chase_frame",
            label: "추격 기체 구조 선호",
            options: ["프롭이 화면에 안 나오는 데드캣", "최고 가속력 중심 True-X"]
          },
          {
            id: "chase_reg",
            label: "운용 자격증 · 촬영 현장 구분",
            options: ["2kg 이하 (4종 온라인)", "영화 현장 사업용 · 고중량 가능 (3종↑)"]
          }
        ]
      };
    }

    if (domain === "industrial") {
      if (turnCount === 1) {
        const qList = [];
        if (!completeness.hasWindOrSpeed) {
          qList.push({
            id: "ind_wind",
            label: "현장 바람 환경",
            options: ["보통 야외 (4~8 m/s)", "강풍 · 해안 · 고층 구조물 (8 m/s↑)"]
          });
        }
        qList.push({
          id: "ind_sensor",
          label: "탑재할 임무 장비",
          options: ["열화상·30배 광학 듀얼 짐벌 (420g)", "3D LiDAR 매핑 센서 (980g)"]
        });
        if (completeness.hasWindOrSpeed) {
          qList.push({
            id: "ind_layout",
            label: "기체 안전성 · 공간 구조",
            options: ["6모터 헥사 (강풍·고장 대비)", "좁은 공간용 동축 X8 (8로터)"]
          });
        }
        return {
          status: "clarify",
          stageTitle: "1단계 / 3 · 점검 임무 장비 및 환경 확인",
          assistantMessage: completeness.hasWindOrSpeed
            ? "강풍 환경 점검용이시군요! 탑재할 점검 장비와 선호하시는 안전 기체 구조를 선택해 주세요."
            : "산업 점검·측량용이시군요! 현장 바람 세기와 장착할 임무 센서 종류를 선택해 주세요.",
          questions: qList
        };
      }
      return {
        status: "clarify",
        stageTitle: "2단계 / 3 · 모터 이중화 구조 및 사업 등록 여부",
        assistantMessage:
          "센서 무게에 맞춰 체급을 잡았습니다. 비행 안전성 구조와 영리 사업 여부를 선택해 주세요.",
        questions: [
          {
            id: "ind_layout",
            label: "기체 안전성 · 공간 구조",
            options: ["6모터 헥사 (모터 고장 대비)", "좁은 공간용 동축 X8 (8로터)", "초대형 옥타 8모터"]
          },
          {
            id: "ind_purpose",
            label: "운용 목적 (법규·의무보험 판별)",
            options: ["영리·사업용 (용역/점검)", "비영리·공공 연구용"]
          }
        ]
      };
    }

    if (domain === "research") {
      if (turnCount === 1) {
        return {
          status: "clarify",
          stageTitle: "1단계 / 3 · 연구 비행 환경 및 자체 보유 부품 확인",
          assistantMessage:
            "연구·자율비행 R&D용으로 구성하겠습니다. 실내/야외 여부와 이미 보유하고 계신 부품을 알려주세요.",
          questions: [
            {
              id: "rd_env",
              label: "비행 테스트 환경",
              options: ["실내 모션캡처 (GPS 제외)", "야외 자율비행 (M10/RTK GPS 포함)"]
            },
            {
              id: "rd_exclude",
              label: "연구실 자체 보유 부품 (견적 제외)",
              options: ["FC 자체 보유(제외)", "FC + GPS 모두 제외", "전체 신규 구매"]
            }
          ]
        };
      }
      return {
        status: "clarify",
        stageTitle: "2단계 / 3 · 자체 탑재 장비 무게 및 조립 방식",
        assistantMessage:
          "탑재하실 온보드 컴퓨터·센서 예상 무게와 희망하시는 출고 조립 형태를 선택해 주세요.",
        questions: [
          {
            id: "rd_weight",
            label: "자체 탑재 페이로드 무게",
            options: ["300g 이하 경량 센서", "450g (Jetson + 뎁스카메라)", "800g 이상 고중량 센서"]
          },
          {
            id: "rd_labor",
            label: "출고 조립 방식",
            options: ["연구용 반조립 (Barebone · 배선만 완료)", "부품만 수령 (DIY)"]
          }
        ]
      };
    }

    if (domain === "cinematic") {
      if (turnCount === 1) {
        return {
          status: "clarify",
          stageTitle: "1단계 / 3 · 촬영 바람 환경 및 중량 규제 확인",
          assistantMessage:
            "영상 촬영용 드론을 설계해 드릴게요! 주로 날리실 바람 환경과 원하시는 자격증·중량 범위를 골라주세요.",
          questions: [
            {
              id: "cine_wind",
              label: "주 비행 바람 환경",
              options: ["실내·약풍 (<4 m/s)", "보통 야외 (4~8 m/s)", "해안·산악 강풍 (8 m/s↑)"]
            },
            {
              id: "cine_weight",
              label: "희망 중량 · 자격증 기준",
              options: ["250g 이하 (무자격)", "2kg 이하 (4종 온라인)", "고화질·장거리 3종 이상 가능"]
            }
          ]
        };
      }
      return {
        status: "clarify",
        stageTitle: "2단계 / 3 · 촬영 화각 간섭 및 비행시간 확인",
        assistantMessage:
          "촬영 화각에 프로펠러가 걸리지 않는 구조가 필요한지, 목표 비행시간은 어느 정도인지 선택해 주세요.",
        questions: [
          {
            id: "cine_fov",
            label: "카메라 화각 · 기체 구조",
            options: ["프로펠러 안 보이는 데드캣", "컴팩트한 표준 True-X"]
          },
          {
            id: "cine_time",
            label: "목표 비행시간 · 거리",
            options: ["표준 촬영 (12~16분)", "장시간·장거리 순항 (18분+ 7인치)"]
          }
        ]
      };
    }

    // general (임무 자체가 아직 모호할 때)
    if (turnCount === 1) {
      return {
        status: "clarify",
        stageTitle: "1단계 / 3 · 드론 주 용도 선택",
        assistantMessage:
          "어떤 목적으로 드론을 사용하실 계획인가요? 용도를 선택해 주시면 그에 맞는 세부 질문으로 이어집니다.",
        questions: [
          {
            id: "gen_mission",
            label: "주요 비행 목적",
            options: [
              "일반 영상·풍경 촬영",
              "액션 영화·차량 고속 추격 촬영",
              "시설물 점검·열화상·측량",
              "대학 연구실·자율비행 R&D"
            ]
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

    if (s.mission === "action_chase") {
      const use7 = s.flightTimeGoal === "long" || s.weightTarget === "any" && s.layoutPreference === "auto" && s.customPayloadG > 300;
      const useDeadcat = s.layoutPreference !== "quad_x";
      if (use7) {
        selected = {
          frame: "frame_f320_dc7",
          motor: "motor_2806",
          prop: "prop_7_3b",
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
          prop: ["prop_7_3b", "prop_7_2b"],
          esc: ["esc_4in1_45a"],
          power: ["pwr_pdb_5v12v"],
          fc: ["fc_f405_std", "fc_pixhawk_6c"],
          battery: ["bat_6s_6000"],
          nav: ["nav_m10_elrs", "nav_rtk_telem"],
          payload: ["pay_action_gimbal", "pay_micro_hd"]
        };
      } else {
        selected = {
          frame: useDeadcat ? "frame_f260_dc" : "frame_f250_x",
          motor: "motor_2207",
          prop: "prop_5_3b",
          esc: "esc_4in1_45a",
          power: "pwr_pdb_5v12v",
          fc: "fc_f405_std",
          battery: "bat_4s_4500",
          nav: "nav_m10_elrs",
          payload: "pay_action_gimbal"
        };
        scope = {
          frame: ["frame_f260_dc", "frame_f250_x", "frame_f320_dc7"],
          motor: ["motor_2207", "motor_2306_cine"],
          prop: ["prop_5_3b", "prop_5_2b"],
          esc: ["esc_4in1_45a"],
          power: ["pwr_pdb_5v12v"],
          fc: ["fc_f405_std", "fc_pixhawk_6c"],
          battery: ["bat_4s_4500", "bat_6s_6000", "bat_4s_1500"],
          nav: ["nav_m10_elrs", "nav_elrs_only"],
          payload: ["pay_action_gimbal", "pay_micro_hd"]
        };
      }
    } else if (s.mission === "ultra_light" || s.weightTarget === "under250g") {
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
    } else if (s.mission === "ultra_heavy") {
      const useCoaxCargo = s.layoutPreference === "coax_x8";
      if (useCoaxCargo) {
        selected = {
          frame: "frame_x1200_coax8",
          motor: "motor_8110",
          prop: "prop_26_2b",
          esc: "esc_ind_120a",
          power: "pwr_titan_800a",
          fc: "fc_pixhawk_6c",
          battery: "bat_12s_28000",
          nav: "nav_rtk_telem",
          payload: "pay_cargo_15kg"
        };
      } else {
        selected = {
          frame: "frame_o1500_cargo",
          motor: "motor_10010",
          prop: "prop_32_2b",
          esc: "esc_ind_120a",
          power: "pwr_titan_800a",
          fc: "fc_pixhawk_6c",
          battery: "bat_14s_30000",
          nav: "nav_rtk_telem",
          payload: "pay_agri_20l"
        };
      }
      scope = {
        frame: ["frame_o1500_cargo", "frame_x1200_coax8", "frame_o900_octa"],
        motor: ["motor_10010", "motor_8110", "motor_5010"],
        prop: ["prop_32_2b", "prop_26_2b", "prop_18_2b"],
        esc: ["esc_ind_120a", "esc_ind_60a"],
        power: ["pwr_titan_800a", "pwr_heavy_pdb"],
        fc: ["fc_pixhawk_6c"],
        battery: ["bat_14s_30000", "bat_12s_28000", "bat_12s_16000"],
        nav: ["nav_rtk_telem"],
        payload: ["pay_agri_20l", "pay_cargo_15kg", "pay_lidar_map"]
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
        frame: ["frame_o900_octa", "frame_x1200_coax8", "frame_o1500_cargo", "frame_x650_coax8"],
        motor: ["motor_5010", "motor_8110", "motor_10010"],
        prop: ["prop_18_2b", "prop_26_2b", "prop_32_2b"],
        esc: ["esc_ind_60a", "esc_ind_120a"],
        power: ["pwr_heavy_pdb", "pwr_titan_800a", "pwr_pm02d"],
        fc: ["fc_pixhawk_6c"],
        battery: ["bat_12s_16000", "bat_12s_28000", "bat_14s_30000"],
        nav: ["nav_rtk_telem"],
        payload: ["pay_lidar_map", "pay_cargo_15kg", "pay_agri_20l", "pay_thermal_dual"]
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
      const useDeadcat = s.layoutPreference !== "quad_x";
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

  async function runInterviewTurn(messages, turnCount, options) {
    const opts = options || {};
    let fallbackReason = "로컬 정적 실행 환경";
    let shouldOfferRetry = false;
    const canCallApi =
      !opts.forceLocal &&
      typeof fetch === "function" &&
      typeof window !== "undefined" &&
      window.location &&
      window.location.protocol.startsWith("http");

    if (canCallApi) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 35000);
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
                model: json.model || "gemini-4-hydrogen",
                status: "ready",
                spec: json.result.spec,
                ...synth
              };
            }
            if (json.result.status === "clarify") {
              return {
                source: "gemini",
                model: json.model || "gemini-4-hydrogen",
                ...json.result
              };
            }
          } else if (json) {
            fallbackReason = json.reason || "API 응답 형식 오류";
            if (!json.missingKey) {
              shouldOfferRetry = true;
            }
          }
        } else if (res.status === 404 || res.status === 501) {
          fallbackReason = "정적 로컬 서버 환경 (/api 미탑재)";
        } else {
          fallbackReason = `/api/recommend HTTP ${res.status}`;
          shouldOfferRetry = true;
        }
      } catch (err) {
        fallbackReason =
          err && err.name === "AbortError" ? "API 응답 시간 초과 (35초)" : "API 서버 연결 지연";
        shouldOfferRetry = true;
      }
    }

    if (shouldOfferRetry && !opts.allowFallback) {
      return {
        source: "error",
        status: "error",
        errorReason: fallbackReason
      };
    }

    const localRes = runLocalInterviewTurn(messages, turnCount);
    if (localRes.status === "ready") {
      const synth = synthesizeBuildAndScope(localRes.spec);
      return {
        source: "local",
        fallbackReason,
        model: "내장 문맥 엔진",
        status: "ready",
        spec: localRes.spec,
        ...synth
      };
    }

    return {
      source: "local",
      fallbackReason,
      model: "내장 문맥 엔진",
      ...localRes
    };
  }

  const exported = {
    detectDomain,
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
