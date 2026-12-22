(function (root) {
  function detectDomain(text) {
    if (/250g|초경량|무자격|면제|손바닥|한손|초소형|타이니|시네우프|whoop|미니\s*드론|작은\s*드론/.test(text)) return "ultra_light";
    if (/연구|실험|베어본|jetson|pixhawk|모션캡처|자율비행|보유\s*중인/.test(text)) return "research";
    if (/교육|실습|수업|강의|학부|연습|입문|훈련|조종\s*연습|비행\s*연습/.test(text) && !/열화상|라이다|lidar|방제|물류|배송|추격|미러리스/.test(text)) return "education";
    if (/액션|추격|따라가|차량|자동차|드리프트|레이싱|고속|스포츠|질주|시속/.test(text)) return "action_chase";
    if (/점검|열화상|측량|라이다|lidar|방제|매핑|송전선|교량|구조물|풍력|터빈|발전기|태양광|검사|진단|외벽|배관|플랜트|감시|물류|배송|택배|카고|화물|농업/.test(text)) return "industrial";
    if (/촬영|영화|영상|시네마|풍경|여행|카메라|짐벌|미러리스/.test(text)) return "cinematic";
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
    let targetPayloadG = 0;
    const payloadMatches = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(kg|g|l|리터)\b/gi)];
    for (const m of payloadMatches) {
      const val = parseFloat(m[1]);
      const unit = m[2].toLowerCase();
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 8);
      if (!after.includes("이하") && !after.includes("미만")) {
        const g =
          unit === "kg" || unit === "l" || unit === "리터" ? Math.round(val * 1000) : Math.round(val);
        if (g >= 50 && g <= 30000) {
          customPayloadG = g;
          targetPayloadG = g;
        }
      }
    }

    if (/20\s*l|20\s*리터/.test(text)) targetPayloadG = 21500;
    else if (/15\s*kg/.test(text)) targetPayloadG = 15800;
    else if (/10\s*l|10\s*리터/.test(text)) targetPayloadG = 11000;
    else if (/5\s*kg/.test(text)) targetPayloadG = 5500;
    else if (/멀티스펙트럴|1\.85\s*kg/.test(text)) targetPayloadG = 1850;
    else if (/라이다|lidar|980\s*g/.test(text)) targetPayloadG = 980;
    else if (/미러리스|750\s*g/.test(text)) targetPayloadG = 750;
    else if (/열화상|420\s*g/.test(text)) targetPayloadG = 420;

    let targetPropInch = 0;
    const propMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:인치|inch|")/i);
    if (propMatch) {
      const pVal = parseFloat(propMatch[1]);
      if (pVal >= 2.5 && pVal <= 36) targetPropInch = pVal;
    }

    const isCommercial = /사업|영리|점검|방제|측량|산업|배송|상업|영화\s*현장|물류|택배/.test(text);
    const isIndoor = /실내|옥내|건물\s*안|강당|체육관|창고|실험실|연구실\s*실내|모션캡처|gps\s*빼|gps\s*제외|근접\s*촬영|인물\s*근접/.test(text);
    const isResearch = domain === "research";

    let windLevel = "moderate";
    if (domain === "action_chase") windLevel = "chase";
    else if (/강풍|해안|바닷가|산악|바람\s*부|풍력|터빈|고층|교량/.test(text)) windLevel = "strong";
    else if (/약풍|실내|옥내|건물\s*안|강당|체육관|창고|실험실|무풍|모션캡처|덕트|시네우프/.test(text)) windLevel = "calm";

    const preferDeadcat =
      /데드캣|deadcat|프로펠러\s*안|프롭\s*안|화각|프롭\s*가림/.test(text) ||
      !/true-x|최고\s*가속/.test(text);
    const wantCoaxX8 = /x8|동축/.test(text);
    const wantCoaxY6 = /y6/.test(text);
    const wantOcta = /옥타|octa|8모터|초고중량/.test(text);
    const wantHexa = /헥사|hexa|이중화|안전성/.test(text);
    const wantUltra = domain === "ultra_light";
    const userMessages = (messages || []).filter((m) => m.role === "user");
    const lastUserText = userMessages.length
      ? String(userMessages[userMessages.length - 1].text || "").toLowerCase()
      : "";

    const wantLongRange = /장시간|장거리|롱레인지|7인치|18분|20분|비행시간.*길|비행시간.*늘/.test(text);
    const wantBudgetLight = /예산.*줄|저렴|가성비|경량화/.test(lastUserText);
    const wantHeavy = /라이다|lidar|고중량|운반|매핑|측량/.test(text);

    const isEducation = domain === "education";
    const wantNoPayload = /(?:카메라|촬영|임무장비|장비|짐벌)(?:[은는이가을를도]|\s)*(?:없|제외|빼|불필요|안\s*달)|순수\s*비행|기체만|무장비/.test(text);
    const hasExplicitPayload =
      customPayloadG > 0 ||
      targetPayloadG > 0 ||
      /카메라|짐벌|고프로|액션캠|미러리스|열화상|라이다|lidar|멀티스펙트럴|촬영|영상|영화|방제|배송|카고|화물/.test(text);

    let mission = "cinematic";
    if (wantUltra) mission = "ultra_light";
    else if (isResearch) mission = "research";
    else if (isEducation) mission = "education";
    else if (domain === "action_chase") mission = "action_chase";
    else if (/20l|15kg|10l|5kg|20kg|30kg|40kg|1종|초대형|농업\s*방제|방제|카고|화물|물류|택배|배송/.test(text)) mission = "ultra_heavy";
    else if (wantCoaxX8 || wantOcta || wantHeavy) mission = "heavy_lift";
    else if (wantHexa || domain === "industrial" || /열화상|점검/.test(text)) mission = "inspection";
    else if (wantLongRange) mission = "long_range";
    else if (wantNoPayload || (domain === "general" && !hasExplicitPayload)) mission = "education";

    let explicitPropInch = Boolean(propMatch);
    if (/헥사|hexa|이중화/.test(lastUserText) && targetPropInch > 0 && targetPropInch < 8) {
      targetPropInch = 0;
      explicitPropInch = false;
    }
    if (/비행시간.*길|비행시간.*늘|장시간|롱레인지/.test(lastUserText) && !/(\d+)\s*인치/.test(lastUserText)) {
      if (targetPropInch > 0 && targetPropInch < 7) {
        targetPropInch = 7;
        explicitPropInch = false;
      }
      if (mission === "cinematic") mission = "long_range";
    }
    if (wantBudgetLight && !/(\d+)\s*인치/.test(lastUserText)) {
      targetPropInch = 4;
      explicitPropInch = false;
    }

    const explicitDeadcat = /데드캣|deadcat|프로펠러\s*안|프롭\s*안|화각|프롭\s*가림/.test(text);
    const explicitTrueX = /true-x|최고\s*가속/.test(text);
    const explicitLayout = Boolean(wantCoaxX8 || wantCoaxY6 || wantOcta || wantHexa || explicitTrueX || explicitDeadcat);
    let layoutPreference = "auto";
    if (wantCoaxX8) layoutPreference = "coax_x8";
    else if (wantCoaxY6) layoutPreference = "coax_y6";
    else if (wantOcta) layoutPreference = "octa_8";
    else if (wantHexa) layoutPreference = "hexa_6";
    else if (explicitTrueX) layoutPreference = "quad_x";
    else if (
      explicitDeadcat ||
      (preferDeadcat && (mission === "cinematic" || mission === "long_range" || mission === "action_chase"))
    ) {
      layoutPreference = "quad_deadcat";
    }

    let weightTarget = "any";
    const wantTier1 = /1종/.test(text);
    const wantTier2 = /2종/.test(text);
    const wantTier3 = /3종/.test(text);
    const wantTier4 = /2kg|4종/.test(text);
    const explicitWeightTarget = Boolean(wantUltra || wantTier4 || wantTier3 || wantTier2 || wantTier1);
    if (wantUltra) weightTarget = "under250g";
    else if (wantTier1) weightTarget = "tier1";
    else if (wantTier2) weightTarget = "tier2";
    else if (wantTier3) weightTarget = "tier3";
    else if (wantTier4 || wantBudgetLight) weightTarget = "under2kg";

    let flightTimeGoal = "standard";
    if (wantLongRange || /장시간|오래|길게|늘려/.test(text)) flightTimeGoal = "long";
    else if (/단시간|기동|짧게/.test(text) || wantBudgetLight) flightTimeGoal = "short";

    const excludeFc = /보유.*pixhawk|pixhawk.*보유|fc.*제외|fc.*빼|자체\s*fc/.test(text);
    const excludeEsc = /보유.*esc|esc.*보유|esc.*제외|esc.*빼|자체\s*esc/.test(text);
    const excludePower = /보유.*(?:파워|pdb|pmu)|(?:파워|pdb|pmu).*(?:보유|제외|빼)/.test(text);
    const excludeNav = isIndoor || /gps.*제외|gps.*빼/.test(text);
    const specEq = detectCustomSpecialtyEquipment(text);
    const inferredPt = inferCatalogPayloadType(text);
    let payloadType = inferredPt !== "none" ? inferredPt : "auto";
    let customPayloadNote = "";
    let excludePayload =
      wantNoPayload ||
      ((mission === "education" || domain === "general") && !hasExplicitPayload && !specEq.hasSpecialty) ||
      (isResearch && (customPayloadG > 0 || /jetson|보유/.test(text)) && !/fc.*gps.*제외/.test(lastUserText));

    if (specEq.hasSpecialty) {
      customPayloadNote = specEq.note;
      if (inferredPt !== "none") {
        payloadType = inferredPt;
        excludePayload = false;
      } else {
        payloadType = "custom";
        excludePayload = true;
      }
      if (customPayloadG === 0) customPayloadG = specEq.estimatedG;
      targetPayloadG = 0;
    } else {
      if (!isResearch) customPayloadG = 0;
      if (isResearch && excludePayload && customPayloadG === 0) customPayloadG = 450;
    }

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
    } else if (mission === "education") {
      summaryTitle = "교육·조종 연습용 순수 비행 쿼드콥터 (임무장비 미장착)";
      rationale =
        "카메라나 별도 임무장비 없이 비행 안정성과 정비 편의성에 집중한 교육·실습용 구성으로, 불필요한 페이로드 중량과 비용을 제외했습니다.";
      designPoints.push("대칭 True-X 쿼드 구조로 직관적인 조종 감각과 쉬운 정비성 확보");
      designPoints.push("임무장비(카메라·짐벌) 미장착(0g / 0원) — 필요 시 추후 장착 가능");
      designPoints.push("풍량 기준 적정 TWR과 국내 4종(2kg 이하) 기준 충족");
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
    } else if (targetPropInch >= 21 && targetPropInch <= 24) {
      summaryTitle = `${targetPropInch}인치 프롭 기반 중량 산업·물류 맞춤 설계`;
      rationale = `${targetPropInch}인치 대형 카본 프롭과 고토크 12S 모터를 인덱싱 매칭해 프롭-모터-프레임 간섭 없이 최적 추중비를 맞췄습니다.`;
      designPoints.push(`${targetPropInch}인치 폴딩 카본 프롭 + U8 6015/7015 고토크 모터 자동 매칭`);
      designPoints.push("12S 80A FOC 개별 ESC + 500A 이중 PMU 버스바");
      designPoints.push("전선류 중량 및 국내 항공안전법 중량 등급 자동 판별");
    } else if (targetPayloadG >= 4500 && targetPayloadG < 13000) {
      summaryTitle = `중형 ${Math.round(targetPayloadG / 1000)}급(${(targetPayloadG / 1000).toFixed(1)}kg) 산업·물류/방제 맞춤 구성`;
      rationale = "탑재 페이로드 중량에 맞춰 22~30인치 프롭과 12S 고효율 동력계 중 최적 균형 조합을 자동 선정했습니다.";
      designPoints.push("페이로드 중량 최적화 다로터 프레임 (이중화 지원)");
      designPoints.push("12S 고전압 FOC 개별 ESC + 이중 PMU 버스바 + Cube/Pixhawk");
      designPoints.push("비행 풍량 조건별 TWR·전선류 중량 실시간 반영");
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

    const noGuardRegex = /가드\s*(?:없이|제외|빼|제거|off|해제)|덕트\s*없이/;
    const guardRegex = /프로펠러\s*가드|프롭\s*가드|가드\s*링|가드링|안전\s*가드|보호\s*가드|덕트|시네우프/;
    const wantNoGuardFlag = noGuardRegex.test(lastUserText || text);
    const wantPropGuardFlag =
      !wantNoGuardFlag && (isIndoor || windLevel === "calm" || guardRegex.test(text));
    if (wantPropGuardFlag) {
      designPoints.unshift("실내·근접 안전을 위해 프로펠러 가드(덕트 또는 탈부착 가드 링) 우선 적용");
    }

    const hasWindOrSpeed = /강풍|바람|해안|산악|약풍|실내|옥내|강당|체육관|창고|보통|야외|시속|km|고속|저속|풍력|터빈|고층|교량/.test(text);
    const hasWeightOrTime =
      /250g|2kg|4종|3종|2종|1종|고중량|장시간|단시간|표준|10분|15분|20분|롱레인지|장거리|7인치|5kg|10l|15kg|20l|인치/.test(
        text
      ) ||
      customPayloadG > 0 ||
      targetPayloadG > 0 ||
      targetPropInch > 0 ||
      /열화상|라이다|lidar|짐벌|액션캠|고프로|시네마|미러리스/.test(text);
    const hasLayoutOrPower =
      /데드캣|프로펠러\s*안|프롭\s*안|화각|헥사|동축|x8|y6|옥타|true-x|최고\s*가속|이중화|표준\s*고정|6s|12s|14s|베어본|pixhawk|fc\s*제외|자체\s*보유|인치/.test(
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
        wantNoGuard: wantNoGuardFlag,
        wantPropGuard: wantPropGuardFlag,
        customPayloadG,
        customPayloadNote,
        payloadType,
        targetPayloadG,
        targetPropInch,
        explicit: {
          layout: explicitLayout,
          propInch: explicitPropInch,
          weightTarget: explicitWeightTarget
        },
        exclude: {
          esc: excludeEsc,
          power: excludePower,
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

  function getEngineAndData() {
    let eng = root.AEROBUILD_ENGINE;
    let data = root.AEROBUILD_DATA;
    if ((!eng || !data) && typeof require === "function") {
      try {
        if (!data) data = require("../data/parts.js");
        if (!eng) eng = require("./engine.js");
      } catch (_) {
        // ignore in browser
      }
    }
    return { eng, data };
  }

  function synthesizeBuildAndScope(spec) {
    const { eng, data } = getEngineAndData();
    if (eng && data && typeof eng.solveOptimalBuild === "function") {
      return eng.solveOptimalBuild(data, spec);
    }
    const s = spec || {};
    const exclude = {
      esc: Boolean(s.exclude && s.exclude.esc),
      power: Boolean(s.exclude && s.exclude.power),
      fc: Boolean(s.exclude && s.exclude.fc),
      nav: Boolean(s.exclude && s.exclude.nav),
      payload: Boolean(s.exclude && s.exclude.payload)
    };
    return {
      build: {
        purpose: s.purpose === "commercial" ? "commercial" : "nonprofit",
        windLevel: s.windLevel || "moderate",
        labor: exclude.fc || exclude.nav ? "barebone" : "rtf",
        customPayloadG: Math.max(0, Number(s.customPayloadG) || 0),
        selected: {
          frame: "frame_f260_dc",
          motor: "motor_2306_cine",
          prop: "prop_5_3b",
          esc: exclude.esc ? null : "esc_4in1_45a",
          power: exclude.power ? null : "pwr_pdb_5v12v",
          fc: exclude.fc ? null : "fc_f405_std",
          battery: "bat_4s_4500",
          nav: exclude.nav ? null : "nav_m10_elrs",
          payload: exclude.payload ? null : "pay_action_gimbal"
        },
        excluded: exclude
      },
      allowedScope: null
    };
  }

  function detectCustomSpecialtyEquipment(text) {
    const hits = [];
    let estG = 0;
    if (/스피커|확성기|메가폰|사이렌|방송/.test(text)) {
      hits.push("확성기·스피커 모듈");
      estG += 550;
    }
    if (/서치라이트|투광기|탐조등|고출력\s*조명/.test(text)) {
      hits.push("서치라이트·조명 모듈");
      estG += 450;
    }
    if (/가스\s*(?:탐지|감지|센서)|방사선|대기질|환경\s*센서/.test(text)) {
      hits.push("특수 환경·가스 센서");
      estG += 400;
    }
    if (/구명|인명|투하\s*장비|구호/.test(text) && !/물류|배송|택배|카고/.test(text)) {
      hits.push("구명·구호 투하 장치");
      estG += 1200;
    }
    return {
      hasSpecialty: hits.length > 0,
      note: hits.join(" + "),
      estimatedG: estG
    };
  }

  function inferCatalogPayloadType(text) {
    if (/방제|농약|약제\s*탱크|살포/.test(text)) return "agri";
    if (/물류|배송|택배|카고|화물|윈치/.test(text)) return "cargo";
    if (/멀티스펙트럴/.test(text)) return "multispectral";
    if (/라이다|lidar/.test(text)) return "lidar";
    if (/열화상/.test(text)) return "thermal";
    if (/미러리스|시네마\s*카메라/.test(text)) return "mirrorless";
    if (/카메라|짐벌|고프로|액션캠|촬영|영상|모니터링/.test(text)) return "action_cam";
    return "none";
  }

  function parseNumericValue(val) {
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string") {
      const m = val.match(/\d+(?:\.\d+)?/);
      if (m) return parseFloat(m[0]);
    }
    return 0;
  }

  function sanitizeRemoteSpec(rawSpec, messages, opts) {
    const s = JSON.parse(JSON.stringify(rawSpec || {}));
    const options = opts || {};
    const isRefine = options.mode === "refine";
    const userMsgs = (messages || []).filter((m) => m.role === "user");
    const uText = userMsgs.map((m) => m.text).join(" ").toLowerCase();
    const lastUserText = userMsgs.length ? String(userMsgs[userMsgs.length - 1].text || "").toLowerCase() : uText;
    const activeText = isRefine ? lastUserText : uText;

    // 비표준 enum 문자열을 엔진 규격으로 정규화 (매칭 누락 방지)
    const validMissions = new Set([
      "ultra_light",
      "education",
      "cinematic",
      "action_chase",
      "long_range",
      "inspection",
      "heavy_lift",
      "ultra_heavy",
      "research"
    ]);
    if (!validMissions.has(s.mission)) {
      const mStr = `${String(s.mission || "")} ${uText}`.toLowerCase();
      if (/점검|풍력|발전|교량|태양광|열화상|inspect|turbine|offshore/.test(mStr)) s.mission = "inspection";
      else if (/방제|농약|살포|15kg|20l|10l|ultra_heavy/.test(mStr)) s.mission = "ultra_heavy";
      else if (/물류|배송|측량|라이다|lidar|heavy/.test(mStr)) s.mission = "heavy_lift";
      else if (/연구|자율|pixhawk|ros|research/.test(mStr)) s.mission = "research";
      else if (/교육|실습|입문|연습|education/.test(mStr)) s.mission = "education";
      else if (/추격|액션|고속|레이싱|chase/.test(mStr)) s.mission = "action_chase";
      else if (/장거리|장시간|순항|long/.test(mStr)) s.mission = "long_range";
      else if (/250g|초경량|시네우프|ultra_light/.test(mStr)) s.mission = "ultra_light";
      else s.mission = "cinematic";
    }

    const validWinds = new Set(["calm", "moderate", "strong", "chase"]);
    if (!validWinds.has(s.windLevel)) {
      const wStr = `${String(s.windLevel || "")} ${uText}`.toLowerCase();
      if (/추격|고속|chase/.test(wStr)) s.windLevel = "chase";
      else if (/해상|해안|강풍|풍력|고출력|산악|strong|high|offshore/.test(wStr)) s.windLevel = "strong";
      else if (/실내|실험실|무풍|약풍|calm|indoor/.test(wStr)) s.windLevel = "calm";
      else s.windLevel = "moderate";
    }
    const remoteWantNoGuard = /가드\s*(?:없이|제외|빼|제거|off|해제)|덕트\s*없이/.test(activeText);
    const remoteWantIndoorGuard = /실내|옥내|건물\s*안|강당|체육관|창고|실험실|모션캡처|근접\s*촬영|인물\s*근접|덕트|시네우프|프로펠러\s*가드|프롭\s*가드|가드\s*링|가드링|안전\s*가드|보호\s*가드/.test(activeText);
    if (remoteWantNoGuard) {
      s.wantPropGuard = false;
      s.wantNoGuard = true;
    } else if (Boolean(s.wantPropGuard) || Boolean(s.indoorNoGps) || remoteWantIndoorGuard || s.windLevel === "calm") {
      s.wantPropGuard = true;
      s.wantNoGuard = false;
      if (remoteWantIndoorGuard && !/강풍|해안|산악|고속|추격/.test(activeText)) {
        s.windLevel = "calm";
      }
    }

    const validPayloads = new Set([
      "auto",
      "none",
      "micro_cam",
      "action_cam",
      "thermal",
      "mirrorless",
      "lidar",
      "multispectral",
      "cargo",
      "agri",
      "custom"
    ]);
    if (!validPayloads.has(s.payloadType)) {
      const pStr = `${String(s.payloadType || "")} ${uText}`.toLowerCase();
      const guessed = inferCatalogPayloadType(pStr);
      s.payloadType = guessed !== "none" ? guessed : "auto";
    }

    s.customPayloadG = Math.max(0, parseNumericValue(s.customPayloadG));
    s.targetPayloadG = Math.max(0, parseNumericValue(s.targetPayloadG));
    s.targetPropInch = Math.max(0, parseNumericValue(s.targetPropInch));

    const explicitLayout = /데드캣|deadcat|true-x|헥사|hexa|동축|x8|y6|옥타|octa|8모터|6모터|4모터|쿼드|quad/.test(activeText);
    const explicitPropInch = /(\d+(?:\.\d+)?)\s*(?:인치|inch|")/i.test(activeText);
    const wantTier1 = /1종/.test(activeText);
    const wantTier2 = /2종/.test(activeText);
    const wantTier3 = /3종/.test(activeText);
    const wantUltra = /250g|초경량|무자격/.test(activeText);
    const wantTier4 = /2kg|4종/.test(activeText);
    const explicitWeightTarget = Boolean(wantUltra || wantTier4 || wantTier3 || wantTier2 || wantTier1);

    // 사용자가 명시한 1~4종 체급을 Gemini 오인(예: 2종 -> under2kg)보다 우선 보정
    if (wantTier1) s.weightTarget = "tier1";
    else if (wantTier2) s.weightTarget = "tier2";
    else if (wantTier3) s.weightTarget = "tier3";
    else if (wantUltra) s.weightTarget = "under250g";
    else if (wantTier4) s.weightTarget = "under2kg";
    else if (!isRefine && !explicitWeightTarget) s.weightTarget = "any";

    // 사용자가 인치 수를 직접 말하지 않았는데 AI가 환각 프롭 크기(예: 12인치 4모터)를 넣은 경우 제거
    if (!explicitPropInch) {
      s.targetPropInch = 0;
    }

    // 최신 수정 발화의 모터 수·비용절감·비행시간 유지 의도를 물리 솔버에 강제 전달
    if (/4모터|4축|쿼드|quad/.test(activeText) && !/6모터|헥사|8모터|옥타|x8|y6/.test(activeText)) {
      s.targetMotorCount = 4;
      s.redundancy = false;
      if (!/데드캣|deadcat/.test(activeText) && s.layoutPreference === "quad_deadcat") {
        s.layoutPreference = "auto";
      }
    } else if (/6모터|헥사|hexa|y6/.test(activeText) && !/4모터|8모터|옥타|x8/.test(activeText)) {
      s.targetMotorCount = 6;
    } else if (/8모터|옥타|octa|x8/.test(activeText)) {
      s.targetMotorCount = 8;
    }
    if (/가격.*낮|비용.*낮|비용.*절감|예산.*줄|예산.*낮|저렴|싸게|가성비|다운그레이드/.test(activeText)) {
      s.costPriority = true;
      s.requireRtk = /rtk/.test(activeText);
    }
    if (/비행시간.*유지|비행시간.*길|비행시간.*늘|장시간|오래/.test(activeText)) {
      s.flightTimeGoal = "long";
    }

    // 추가 수정 모드에서는 직전 설계의 제외(자체 보유) 상태를 사용자가 복원 요청하지 않는 한 유지
    if (isRefine && options.prevExcluded) {
      s.exclude = s.exclude || {};
      const prevEx = options.prevExcluded;
      if (prevEx.payload && !/카메라|짐벌|라이다|lidar|열화상|미러리스|방제|물류|임무장비\s*(?:추가|장착|포함|복원)/.test(lastUserText)) {
        s.exclude.payload = true;
        s.payloadType = "none";
      }
      if (prevEx.fc && !/fc\s*(?:추가|장착|포함|복원)|픽스호크|pixhawk/.test(lastUserText)) s.exclude.fc = true;
      if (prevEx.esc && !/esc\s*(?:추가|장착|포함|복원)/.test(lastUserText)) s.exclude.esc = true;
      if (prevEx.power && !/(?:파워|pdb|pmu)\s*(?:추가|장착|포함|복원)/.test(lastUserText)) s.exclude.power = true;
      if (prevEx.nav && !/gps|rtk|항법|수신기|실외|야외|rth|자동귀환/.test(lastUserText)) s.exclude.nav = true;
    }

    // 사용자가 데드캣을 직접 요청하지 않았는데 카메라 존재만으로 강제 지정된 경우 auto로 완화
    if (!explicitLayout && s.layoutPreference === "quad_deadcat") {
      s.layoutPreference = "auto";
    }

    // 비물류·비방제 요청에 물류 박스나 방제 탱크가 오매칭되지 않도록 안전 가드 적용
    const specEq = detectCustomSpecialtyEquipment(uText);
    const inferredPt = inferCatalogPayloadType(uText);
    if (s.payloadType === "cargo" && inferredPt !== "cargo") {
      s.payloadType = inferredPt === "none" ? "custom" : inferredPt;
    }
    if (s.payloadType === "agri" && inferredPt !== "agri") {
      s.payloadType = inferredPt === "none" ? "custom" : inferredPt;
    }
    if (specEq.hasSpecialty) {
      s.exclude = s.exclude || {};
      if (inferredPt !== "none") {
        s.payloadType = inferredPt;
        s.exclude.payload = false;
      } else {
        s.payloadType = "custom";
        s.exclude.payload = true;
      }
      if (!s.customPayloadG || s.customPayloadG <= 0) {
        s.customPayloadG = specEq.estimatedG;
      }
      if (!s.customPayloadNote) {
        s.customPayloadNote = specEq.note;
      }
      // 무게 기반 오매칭을 막기 위해 targetPayloadG는 비워둠
      s.targetPayloadG = 0;
    }

    if (/보유.*esc|esc.*보유|esc.*제외|esc.*빼|자체\s*esc/i.test(uText)) {
      s.exclude = s.exclude || {};
      s.exclude.esc = true;
    }
    if (/보유.*(?:파워|pdb|pmu)|(?:파워|pdb|pmu).*(?:보유|제외|빼)/i.test(uText)) {
      s.exclude = s.exclude || {};
      s.exclude.power = true;
    }

    if (!Array.isArray(s.designPoints)) {
      s.designPoints = typeof s.designPoints === "string" && s.designPoints.trim() ? [s.designPoints.trim()] : [];
    }
    s.summaryTitle = String(s.summaryTitle || "AI 맞춤 멀티콥터 설계 구성");
    s.rationale = String(s.rationale || "대화에서 확인된 임무와 환경 조건을 바탕으로 호환 부품을 조합했습니다.");
    s.explicit = {
      layout: explicitLayout,
      propInch: explicitPropInch,
      weightTarget: explicitWeightTarget
    };
    return s;
  }

  async function postRecommendWithAutoRetry(bodyObj, timeoutMs) {
    // 서버(/api/recommend)가 18초 예산 내 503 재시도·멀티모델 폴백을 수행하므로 프론트엔드는 중복 대기 없이 1회 호출
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyObj),
        signal: controller.signal
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok && json.result) return { ok: true, json };
        const reason = (json && json.reason) || "API 응답 형식 오류";
        return { ok: false, json, reason, missingKey: Boolean(json && json.missingKey), retryable: !json?.missingKey };
      }
      if (res.status === 404 || res.status === 501) {
        return { ok: false, reason: "정적 로컬 서버 환경 (/api 미탑재)", retryable: false };
      }
      return { ok: false, reason: `/api/recommend HTTP ${res.status}`, retryable: true };
    } catch (err) {
      const errReason = err && err.name === "AbortError" ? `API 응답 시간 초과 (${Math.round(timeoutMs / 1000)}초)` : "API 서버 연결 지연";
      return { ok: false, reason: errReason, retryable: true };
    } finally {
      clearTimeout(timer);
    }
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
      const call = await postRecommendWithAutoRetry(
        {
          messages,
          turnCount,
          mode: opts.mode || "interview",
          currentBuildSummary: opts.currentBuildSummary || ""
        },
        22000
      );
      if (call.ok && call.json && call.json.result) {
        const json = call.json;
        const resultObj = json.result;
        const resolvedSpec =
          resultObj.spec && typeof resultObj.spec === "object"
            ? resultObj.spec
            : resultObj.mission || resultObj.payloadType
            ? resultObj
            : null;
        if (resultObj.status === "ready" || resolvedSpec) {
          const baseSpec = resolvedSpec || extractSpecFromConversation(messages).spec;
          const cleanSpec = sanitizeRemoteSpec(baseSpec, messages, opts);
          const synth = synthesizeBuildAndScope(cleanSpec);
          return {
            source: "gemini",
            model: json.model || "gemini-3.5-flash-lite",
            status: "ready",
            spec: cleanSpec,
            ...synth
          };
        }
        if (resultObj.status === "clarify" && turnCount < 3) {
          const safeQuestions = Array.isArray(resultObj.questions)
            ? resultObj.questions.filter((q) => q && Array.isArray(q.options) && q.options.length > 0)
            : [];
          if (safeQuestions.length > 0 || resultObj.assistantMessage) {
            return {
              source: "gemini",
              model: json.model || "gemini-3.5-flash-lite",
              status: "clarify",
              stageTitle: resultObj.stageTitle || `${turnCount}단계 추가 확인`,
              assistantMessage:
                resultObj.assistantMessage || "세부 운용 조건을 선택해 주시면 최적 기체를 설계해 드리겠습니다.",
              questions: safeQuestions
            };
          }
        }
        fallbackReason = "AI 응답 스키마 불일치";
        shouldOfferRetry = true;
      } else {
        fallbackReason = call.reason || "API 응답 형식 오류";
        if (call.retryable) shouldOfferRetry = true;
      }
    }

    if (shouldOfferRetry && !opts.allowFallback) {
      return {
        source: "error",
        status: "error",
        errorReason: fallbackReason
      };
    }

    if (opts.mode === "refine" && opts.prevSpec) {
      const userMsgs = (messages || []).filter((m) => m.role === "user");
      const lastText = userMsgs.length ? String(userMsgs[userMsgs.length - 1].text || "") : "";
      const patchedSpec = patchSpecWithPrompt(opts.prevSpec, lastText);
      const synth = synthesizeBuildAndScope(patchedSpec);
      return {
        source: "local",
        fallbackReason,
        model: "내장 스펙 패치 엔진",
        status: "ready",
        spec: patchedSpec,
        ...synth
      };
    }

    const effectiveTurn = opts.mode === "refine" ? Math.max(3, turnCount) : turnCount;
    const localRes = runLocalInterviewTurn(messages, effectiveTurn);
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

  function patchSpecWithPrompt(prevSpec, promptText) {
    const base = JSON.parse(JSON.stringify(prevSpec || {}));
    const t = String(promptText || "").toLowerCase();
    base.exclude = {
      fc: Boolean(base.exclude && base.exclude.fc),
      esc: Boolean(base.exclude && base.exclude.esc),
      power: Boolean(base.exclude && base.exclude.power),
      nav: Boolean(base.exclude && base.exclude.nav),
      payload: Boolean(base.exclude && base.exclude.payload)
    };
    base.explicit = {
      layout: Boolean(base.explicit && base.explicit.layout),
      propInch: Boolean(base.explicit && base.explicit.propInch),
      weightTarget: Boolean(base.explicit && base.explicit.weightTarget)
    };

    const changes = [];

    const propMatch = t.match(/(\d+(?:\.\d+)?)\s*(?:인치|inch|")/i);
    if (propMatch) {
      const pv = parseFloat(propMatch[1]);
      if (pv >= 2.5 && pv <= 36) {
        base.targetPropInch = pv;
        base.explicit.propInch = true;
        if (pv <= 3.5) {
          base.mission = "ultra_light";
          base.weightTarget = "under250g";
        } else if (pv >= 7 && pv <= 8 && base.mission === "ultra_light") {
          base.mission = "long_range";
          base.weightTarget = "under2kg";
        } else if (base.mission === "ultra_light") {
          base.mission = "cinematic";
          base.weightTarget = "under2kg";
        }
        changes.push(`${pv}인치 체급 반영`);
      }
    }

    if (/250g|초경량|무자격|면제|시네우프/.test(t)) {
      base.mission = "ultra_light";
      base.weightTarget = "under250g";
      base.explicit.weightTarget = true;
      base.targetPropInch = 0;
      base.explicit.propInch = false;
      base.layoutPreference = "auto";
      base.explicit.layout = false;
      base.redundancy = false;
      base.targetPayloadG = 0;
      changes.push("250g 이하 초경량 전환");
    } else if (/1종/.test(t)) {
      base.weightTarget = "tier1";
      base.explicit.weightTarget = true;
      changes.push("1종(25kg 초과) 체급 적용");
    } else if (/2종/.test(t)) {
      base.weightTarget = "tier2";
      base.explicit.weightTarget = true;
      changes.push("2종(7~25kg) 체급 적용");
    } else if (/3종/.test(t)) {
      base.weightTarget = "tier3";
      base.explicit.weightTarget = true;
      changes.push("3종(2~7kg) 체급 적용");
    } else if (/2kg|4종/.test(t)) {
      base.weightTarget = "under2kg";
      base.explicit.weightTarget = true;
      changes.push("4종(2kg 이하) 기준 적용");
    }

    if (/교육|실습|수업|연습|입문|조종\s*연습/.test(t)) {
      base.mission = "education";
      if (!/카메라|짐벌|촬영/.test(t)) {
        base.exclude.payload = true;
        base.targetPayloadG = 0;
        base.customPayloadG = 0;
      }
      changes.push("교육·실습용 구성 전환");
    }

    if (/가드\s*(?:없이|제외|빼|제거|off|해제)|덕트\s*없이/.test(t)) {
      base.wantPropGuard = false;
      base.wantNoGuard = true;
      changes.push("프로펠러 가드 해제");
    } else if (/프로펠러\s*가드|프롭\s*가드|가드\s*링|가드링|안전\s*가드|보호\s*가드|덕트|시네우프|실내|옥내|건물\s*안|강당|체육관|창고/.test(t)) {
      base.wantNoGuard = false;
      base.wantPropGuard = true;
    }
    if (/고속|추격|액션|레이싱|차량/.test(t)) {
      base.mission = "action_chase";
      base.windLevel = "chase";
      base.wantPropGuard = false;
      changes.push("고속 추격 프로파일 적용");
    } else if (/강풍|해안|산악|바람/.test(t)) {
      base.windLevel = "strong";
      base.wantPropGuard = false;
      changes.push("강풍 대응 TWR 상향");
    } else if (/약풍|실내|옥내|건물\s*안|강당|체육관|창고|실험실|무풍|모션캡처|덕트|시네우프|프로펠러\s*가드|프롭\s*가드|가드\s*링|가드링|안전\s*가드|보호\s*가드/.test(t)) {
      base.windLevel = "calm";
      if (!base.wantNoGuard) base.wantPropGuard = true;
      changes.push("실내·실험실 환경 프로펠러 가드 반영");
    } else if (/보통\s*야외|야외/.test(t)) {
      base.windLevel = "moderate";
      base.wantPropGuard = false;
      changes.push("보통 야외 프로파일 적용");
    }

    if (/동축.*x8|x8/.test(t)) {
      base.layoutPreference = "coax_x8";
      base.explicit.layout = true;
      base.redundancy = true;
      base.mission = "heavy_lift";
      base.weightTarget = "any";
      base.explicit.weightTarget = false;
      if (base.targetPropInch && base.targetPropInch < 8) {
        base.targetPropInch = 0;
        base.explicit.propInch = false;
      }
      changes.push("동축반전 X8 구조 전환");
    } else if (/y6/.test(t)) {
      base.layoutPreference = "coax_y6";
      base.explicit.layout = true;
      base.redundancy = true;
      base.weightTarget = "any";
      base.explicit.weightTarget = false;
      changes.push("동축반전 Y6 구조 전환");
    } else if (/옥타|octa|8모터/.test(t)) {
      base.layoutPreference = "octa_8";
      base.explicit.layout = true;
      base.redundancy = true;
      base.mission = "heavy_lift";
      base.weightTarget = "any";
      base.explicit.weightTarget = false;
      if (base.targetPropInch && base.targetPropInch < 10) {
        base.targetPropInch = 0;
        base.explicit.propInch = false;
      }
      changes.push("옥타콥터(8모터) 전환");
    } else if (/헥사|hexa|이중화/.test(t)) {
      base.layoutPreference = "hexa_6";
      base.explicit.layout = true;
      base.redundancy = true;
      if (base.mission === "ultra_light" || base.mission === "cinematic" || base.mission === "long_range") {
        base.mission = "inspection";
      }
      base.weightTarget = "any";
      base.explicit.weightTarget = false;
      if (base.targetPropInch && base.targetPropInch < 8) {
        base.targetPropInch = 0;
        base.explicit.propInch = false;
      }
      changes.push("헥사콥터(6모터 이중화) 전환");
    } else if (/데드캣|deadcat|화각/.test(t)) {
      base.layoutPreference = "quad_deadcat";
      base.explicit.layout = true;
      base.preferDeadcat = true;
      changes.push("데드캣 화각 확보 구조 적용");
    } else if (/true-x|쿼드|4모터|4축|quad/.test(t)) {
      base.layoutPreference = /true-x/.test(t) ? "quad_x" : "auto";
      base.targetMotorCount = 4;
      base.explicit.layout = true;
      base.redundancy = false;
      if (base.targetPropInch && base.targetPropInch > 11) {
        base.targetPropInch = 0;
        base.explicit.propInch = false;
      }
      changes.push("4모터 쿼드 구조 전환");
    }
    if (/가격.*낮|비용.*낮|비용.*절감|예산.*줄|예산.*낮|저렴|싸게|가성비/.test(t)) {
      base.costPriority = true;
      base.requireRtk = /rtk/.test(t);
      changes.push("비용 절감 우선순위 적용");
    }

    if (/비행시간.*유지|비행시간.*길|비행시간.*늘|장시간|롱레인지|오래/.test(t)) {
      base.flightTimeGoal = "long";
      if (base.mission === "cinematic" || base.mission === "ultra_light") {
        base.mission = "long_range";
        base.weightTarget = "under2kg";
        base.explicit.weightTarget = false;
        if (!propMatch) {
          base.targetPropInch = 7;
          base.explicit.propInch = false;
        }
      }
      changes.push("장시간 순항 최적화");
    } else if (/예산.*줄|저렴|가성비|경량화/.test(t)) {
      base.flightTimeGoal = "short";
      base.weightTarget = "under2kg";
      base.explicit.weightTarget = false;
      if (!propMatch) {
        base.targetPropInch = 4;
        base.explicit.propInch = false;
      }
      if (base.mission === "long_range" || base.mission === "inspection") {
        base.mission = "cinematic";
        base.layoutPreference = "quad_deadcat";
        base.explicit.layout = false;
        base.redundancy = false;
      }
      changes.push("예산 절감·경량화 적용");
    }

    if (/미러리스/.test(t)) {
      base.targetPayloadG = 750;
      base.exclude.payload = false;
      base.mission = "cinematic";
      base.weightTarget = "any";
      base.explicit.weightTarget = false;
      if (!propMatch) {
        base.targetPropInch = 8;
        base.explicit.propInch = false;
      }
      changes.push("미러리스(750g) 탑재 대응");
    } else if (/열화상/.test(t)) {
      base.targetPayloadG = 420;
      base.exclude.payload = false;
      base.mission = "inspection";
      changes.push("열화상 카메라 탑재 대응");
    } else if (/라이다|lidar/.test(t)) {
      base.targetPayloadG = 980;
      base.exclude.payload = false;
      base.mission = "heavy_lift";
      base.weightTarget = "any";
      base.explicit.weightTarget = false;
      changes.push("LiDAR(980g) 탑재 대응");
    }

    if (/(?:카메라|촬영|임무장비|장비|짐벌)(?:[은는이가을를도]|\s)*(?:없|제외|빼|불필요|안\s*달)|순수\s*비행|무장비|기체만/.test(t)) {
      base.exclude.payload = true;
      base.targetPayloadG = 0;
      base.customPayloadG = 0;
      changes.push("임무장비 미장착(제외)");
    } else if (/(?:카메라|짐벌)(?:[은는이가을를도]|\s)*(?:추가|포함|넣|달)/.test(t)) {
      base.exclude.payload = false;
      if (base.mission === "education") base.mission = "cinematic";
      changes.push("촬영용 임무장비 포함");
    }

    if (/영리|사업/.test(t)) {
      base.purpose = "commercial";
      changes.push("영리·사업용 법규 적용");
    } else if (/비영리|취미/.test(t)) {
      base.purpose = "nonprofit";
      changes.push("비영리 법규 적용");
    }

    if (/fc.*제외|fc.*빼|자체\s*fc|베어본/.test(t)) {
      base.exclude.fc = true;
      changes.push("FC 제외(자체 보유)");
    } else if (/fc.*포함|fc.*넣/.test(t)) {
      base.exclude.fc = false;
      changes.push("FC 포함");
    }
    if (/실외|야외|옥외|밖에서|외부\s*비행|gps.*(?:포함|추가|넣|달|장착|필요)|rtk|자동\s*귀환|rth/i.test(t) && !/gps.*(?:제외|빼|없)/.test(t)) {
      base.exclude.nav = false;
      base.indoorNoGps = false;
      if (!base.windLevel || base.windLevel === "calm") base.windLevel = "moderate";
      changes.push("실외 운용·GPS/항법 추가");
    } else if (/gps.*제외|gps.*빼|실내\s*모션/.test(t)) {
      base.exclude.nav = true;
      base.indoorNoGps = true;
      changes.push("GPS/항법 제외");
    }

    if (/휴대성|접이식|폴더블|컴팩트|소형화|배낭|들고\s*다니|작고\s*가볍/.test(t)) {
      base.retrofitPriority = "portability";
      base.preferFoldable = true;
      changes.push("휴대성·소형·접이식 최적화");
    }
    const minMatch = t.match(/(\d+)\s*분/);
    if (minMatch) {
      const mins = parseInt(minMatch[1], 10);
      if (mins >= 5 && mins <= 90) {
        base.minFlightTimeMin = mins;
        if (mins >= 18) base.flightTimeGoal = "long";
        changes.push(`목표 비행시간 ${mins}분 반영`);
      }
    }

    base.rationale =
      changes.length > 0
        ? `기존 설계를 유지한 채 요청하신 변경 사항(${changes.join(", ")})을 우선 반영해 재최적화했습니다.`
        : "현재 설계가 요청 조건을 이미 충족하거나 기존 구성을 유지하는 것이 가장 안정적입니다.";
    return base;
  }

  async function runRetrofitTurn(messages, currentBuildSummary, prevSpec) {
    let fallbackReason = "";
    const userMsgs = (messages || []).filter((m) => m.role === "user");
    const lastText = userMsgs.length ? String(userMsgs[userMsgs.length - 1].text || "") : "";

    if (typeof fetch === "function" && typeof window !== "undefined" && window.location.protocol !== "file:") {
      const call = await postRecommendWithAutoRetry(
        {
          mode: "retrofit",
          turnCount: 3,
          messages,
          currentBuildSummary: currentBuildSummary || ""
        },
        22000
      );
      if (call.ok && call.json && call.json.result && call.json.result.spec) {
        const json = call.json;
        const rawSpec = json.result.spec;
        const cleanSpec = sanitizeRemoteSpec(rawSpec, messages);
        const wantOutdoorGps =
          /실외|야외|옥외|밖에서|외부\s*비행|gps.*(?:포함|추가|넣|달|장착|필요)|rtk|자동\s*귀환|rth/i.test(lastText) &&
          !/gps.*(?:제외|빼|없)/i.test(lastText);
        if (wantOutdoorGps) {
          cleanSpec.indoorNoGps = false;
          cleanSpec.exclude = cleanSpec.exclude || {};
          cleanSpec.exclude.nav = false;
          if (!cleanSpec.windLevel || cleanSpec.windLevel === "calm") cleanSpec.windLevel = "moderate";
        }
        cleanSpec.retrofitPriority = [
          "balanced",
          "flight_time",
          "cost",
          "thrust",
          "portability"
        ].includes(rawSpec.retrofitPriority)
          ? rawSpec.retrofitPriority
          : "balanced";
        cleanSpec.minFlightTimeMin = Math.max(0, Number(rawSpec.minFlightTimeMin) || 0);
        cleanSpec.preferFoldable = Boolean(rawSpec.preferFoldable);
        const suggestedUnlocks = Array.isArray(json.result.suggestedUnlocks)
          ? json.result.suggestedUnlocks.filter((k) => typeof k === "string")
          : [];
        if (wantOutdoorGps && !suggestedUnlocks.includes("nav")) {
          suggestedUnlocks.push("nav");
        }
        return {
          source: "gemini",
          model: json.model || "gemini-3.5-flash-lite",
          spec: cleanSpec,
          suggestedUnlocks,
          rationale: String(rawSpec.rationale || cleanSpec.rationale || "").trim()
        };
      }
      fallbackReason = call.reason || "API 응답 형식 오류";
    } else {
      fallbackReason = "로컬 정적 실행 환경";
    }

    // 로컬 폴백: 직전 스펙이 있으면 패치, 없으면 문맥 추출
    const localSpec = prevSpec
      ? patchSpecWithPrompt(prevSpec, lastText)
      : (() => {
          const ex = extractSpecFromConversation(messages);
          const base = ex && ex.spec ? { ...ex.spec } : {};
          return patchSpecWithPrompt(base, lastText);
        })();
    const suggestedUnlocks = [];
    if (/휴대성|접이식|폴더블|컴팩트|소형화|작게|프레임.*(바꿔|해제|교체)/.test(lastText)) {
      suggestedUnlocks.push("frame");
    }
    if (/배터리.*(큰|용량|늘|업그레이드)|비행시간.*(늘|길|더|확보)/.test(lastText)) {
      suggestedUnlocks.push("battery");
    }
    if (/실외|야외|옥외|밖에서|외부\s*비행|gps|rtk|자동\s*귀환|rth/i.test(lastText) && !/gps.*(?:제외|빼|없)/i.test(lastText)) {
      suggestedUnlocks.push("nav");
    }
    return {
      source: "local",
      model: "내장 문맥 엔진",
      fallbackReason,
      spec: localSpec,
      suggestedUnlocks,
      rationale: String(localSpec.rationale || "").trim()
    };
  }

  const exported = {
    detectDomain,
    extractSpecFromConversation,
    patchSpecWithPrompt,
    sanitizeRemoteSpec,
    runLocalInterviewTurn,
    synthesizeBuildAndScope,
    runInterviewTurn,
    runRetrofitTurn
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.AEROBUILD_AI = exported;
})(typeof window !== "undefined" ? window : globalThis);
