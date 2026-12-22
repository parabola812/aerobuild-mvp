(function (root) {
  function getPart(data, catId, partId) {
    if (!partId || !data.parts[catId]) return null;
    return data.parts[catId].find((p) => p.id === partId) || null;
  }

  function getQtyAndUnit(catId, part, motorCount) {
    if (!part) return { qty: 0, price: 0, weightG: 0 };
    if (catId === "motor" || catId === "prop") {
      return {
        qty: motorCount,
        price: part.unitPrice * motorCount,
        weightG: part.unitWeightG * motorCount
      };
    }
    if (catId === "esc" && part.escType === "individual") {
      return {
        qty: motorCount,
        price: part.unitPrice * motorCount,
        weightG: part.unitWeightG * motorCount
      };
    }
    return {
      qty: 1,
      price: part.price,
      weightG: part.weightG
    };
  }

  function evaluateRegulation(totalWeightG, purpose) {
    const isCommercial = purpose === "commercial";

    if (totalWeightG <= 250) {
      return {
        tier: "250g 이하 (초경량)",
        license: "자격증 불필요 (면제)",
        registration: isCommercial
          ? "중량 기준 면제 (단, 사업자·비행목적별 지침 확인)"
          : "기체신고 면제",
        certification: "안전성인증 면제",
        insurance: isCommercial
          ? "초경량비행장치사용사업 등록 시 의무보험 확인 권장"
          : "가입 의무 없음 (비영리)",
        flightApproval: "제한공역(관제권·비행금지·150m↑) 외 자유 비행",
        boundaryTip: null,
        badgeLevel: "safe"
      };
    }

    if (totalWeightG <= 2000) {
      return {
        tier: "250g 초과 ~ 2kg 이하",
        license: "4종 무인멀티콥터 (온라인 교육 6시간 + 평가)",
        registration: isCommercial
          ? "기체신고 필수 (영리 목적은 무게 무관 드론원스톱 등록)"
          : "기체신고 면제 (비영리 취미·연구용)",
        certification: "안전성인증 면제",
        insurance: isCommercial
          ? "의무보험 가입 필수 (대인 1.5억·대물 2천만↑, 미가입 시 과태료 500만원↓)"
          : "가입 의무 없음 (비영리)",
        flightApproval: "관제권·비행금지구역·고도 150m 이상 시 사전 비행승인 필수",
        boundaryTip:
          totalWeightG <= 320
            ? `현재 ${totalWeightG}g으로 250g 기준을 ${totalWeightG - 250}g 초과했습니다. 경량 부품 선택 시 4종 교육도 면제됩니다.`
            : null,
        badgeLevel: isCommercial ? "warn" : "safe"
      };
    }

    if (totalWeightG <= 7000) {
      return {
        tier: "2kg 초과 ~ 7kg 이하",
        license: "3종 무인멀티콥터 (필기시험 + 비행경력 6시간)",
        registration: "기체신고 필수 (비영리·영리 구분 없이 드론원스톱 등록)",
        certification: "안전성인증 면제 (25kg 이하)",
        insurance: isCommercial
          ? "의무보험 가입 필수 (대인 1.5억·대물 2천만↑, 미가입 시 과태료 500만원↓)"
          : "비영리 가입 의무 없음 (안전보험 권장)",
        flightApproval: "관제권·비행금지구역·고도 150m 이상 시 사전 비행승인 필수",
        boundaryTip:
          totalWeightG <= 2400
            ? `현재 ${(totalWeightG / 1000).toFixed(2)}kg으로 2kg 기준을 ${totalWeightG - 2000}g 초과해 3종·기체신고 대상입니다. 배터리·페이로드를 ${totalWeightG - 2000}g 줄이면 4종(2kg 이하)으로 운용 가능합니다.`
            : null,
        badgeLevel: "warn"
      };
    }

    if (totalWeightG <= 25000) {
      return {
        tier: "7kg 초과 ~ 25kg 이하",
        license: "2종 무인멀티콥터 (필기 + 비행경력 10시간 + 실기시험)",
        registration: "기체신고 필수 (드론원스톱 등록)",
        certification: "안전성인증 면제 (25kg 이하)",
        insurance: isCommercial
          ? "의무보험 가입 필수 (대인 1.5억·대물 2천만↑)"
          : "비영리 가입 의무 없음 (안전보험 권장)",
        flightApproval: "관제권·비행금지구역·고도 150m 이상 시 사전 비행승인 필수",
        boundaryTip: null,
        badgeLevel: "warn"
      };
    }

    return {
      tier: "25kg 초과 (대형 기체)",
      license: "1종 무인멀티콥터 (필기 + 비행경력 20시간 + 실기시험)",
      registration: "기체신고 필수 (드론원스톱 등록)",
      certification: "안전성인증 필수 (항공안전기술원 검사, 미인증 과태료 500만원↓)",
      insurance: isCommercial
        ? "의무보험 가입 필수 (대인 1.5억·대물 2천만↑)"
        : "비영리 가입 의무 없음 (고위험 기체 보험 강력 권장)",
      flightApproval: "공역 무관 모든 비행 전 사전 비행승인 필수 (항공안전법 제127조)",
      boundaryTip: null,
      badgeLevel: "danger"
    };
  }

  /**
   * 프로펠러 가드 호환성·중량·비용·인접 간섭 검증
   * - 일체형 덕트(hasIntegratedGuard): 항상 장착(추가 비용/중량 0, 호버 효율 0.96)
   * - 탈부착 가드 링: 4모터 비동축 쿼드 & 휠베이스 <= 500mm 프레임 지원 (인접 간섭 >= 6mm 검증, 호버 효율 0.95)
   * - 동축(Y6/X8), 8암 옥타, 대형 접이식 헥사(>=13")는 기구상 불가로 자동 비활성화 및 사유 안내
   */
  function evaluatePropGuard(frame, prop, wantGuard) {
    if (!frame) {
      return {
        mode: "unsupported",
        supported: false,
        active: false,
        reason: "프레임 미선택",
        weightG: 0,
        price: 0,
        hoverEffFactor: 1.0,
        propInch: prop ? prop.diameterInch : 0,
        gapMm: null,
        interference: false,
        interferenceReason: "",
        dragWarning: ""
      };
    }
    const propInch = prop ? Number(prop.diameterInch) || 0 : 0;
    if (frame.hasIntegratedGuard) {
      return {
        mode: "integrated",
        supported: true,
        active: true,
        reason: `일체형 덕트 기본 내장 (${frame.fixedPropInch || frame.maxPropInch}" 전용)`,
        weightG: 0,
        price: 0,
        hoverEffFactor: 0.96,
        propInch,
        gapMm: null,
        interference: false,
        interferenceReason: "",
        dragWarning: ""
      };
    }
    if (frame.coaxial) {
      return {
        mode: "unsupported",
        supported: false,
        active: false,
        reason: "동축반전(상·하 2중 로터) 구조로 원형 가드 링 장착 불가",
        weightG: 0,
        price: 0,
        hoverEffFactor: 1.0,
        propInch,
        gapMm: null,
        interference: false,
        interferenceReason: "",
        dragWarning: ""
      };
    }
    if (frame.motorCount >= 8 || frame.layoutType === "octa_8") {
      return {
        mode: "unsupported",
        supported: false,
        active: false,
        reason: "8암 옥타콥터는 인접 로터 간격이 좁아 가드 링 장착 불가",
        weightG: 0,
        price: 0,
        hoverEffFactor: 1.0,
        propInch,
        gapMm: null,
        interference: false,
        interferenceReason: "",
        dragWarning: ""
      };
    }
    if (frame.motorCount >= 6 || frame.wheelbaseMm > 500 || frame.maxPropInch > 11) {
      return {
        mode: "unsupported",
        supported: false,
        active: false,
        reason: "대형·접이식 다축 기체(13인치급↑)는 공력 항력·접이 간섭으로 가드 미지원",
        weightG: 0,
        price: 0,
        hoverEffFactor: 1.0,
        propInch,
        gapMm: null,
        interference: false,
        interferenceReason: "",
        dragWarning: ""
      };
    }

    // 탈부착 가드 링 지원 4모터 쿼드 (<= 500mm, <= 11")
    const d = propInch > 0 ? propInch : Math.min(10, frame.maxPropInch || 5);
    const adjMm = Math.round(frame.wheelbaseMm * (frame.layoutType === "quad_deadcat" ? 0.68 : 0.707));
    const guardOuterMm = Math.round(d * 25.4) + 24;
    const gapMm = adjMm - guardOuterMm;
    const weightG = Math.round(10 + d * d * 1.25);
    const price = Math.round((18000 + d * 5000) / 1000) * 1000;
    const active = Boolean(wantGuard);
    const interference = active && propInch > 0 && gapMm < 6;
    const interferenceReason = interference
      ? `프로펠러 가드 인접 간섭: ${propInch}인치 가드 외경(${guardOuterMm}mm)이 인접 모터 간격(${adjMm}mm)과 여유(${gapMm}mm) 부족으로 충돌합니다. 프롭 크기를 낮추거나 가드를 해제하세요.`
      : "";
    const dragWarning =
      active && !interference && propInch >= 7
        ? `대형 가드 링(${propInch}") 항력 주의: 7인치 이상 가드는 횡풍 민감도와 기류 저항이 커져 실내·저속 점검 외 야외 강풍 비행 시 제거를 권장합니다.`
        : "";

    return {
      mode: "detachable",
      supported: true,
      active,
      reason: `탈부착 ${d}" 가드 4개 세트 (+${weightG}g · +${price.toLocaleString()}원 · 인접 여유 ${gapMm}mm)`,
      weightG,
      price,
      hoverEffFactor: active ? 0.95 : 1.0,
      propInch: d,
      gapMm,
      interference,
      interferenceReason,
      dragWarning
    };
  }

  function evaluateBuild(data, state) {
    const rawFrame = getPart(data, "frame", state.selected.frame);
    const motorCount = rawFrame ? rawFrame.motorCount : 4;
    const coaxFactor = rawFrame && rawFrame.coaxial ? rawFrame.coaxialEffFactor || 0.8 : 1.0;
    const miscWeightG = rawFrame ? Number(rawFrame.miscWeightG || 0) : 0;

    const windProfiles = data.windProfiles || {};
    const windLevel = windProfiles[state.windLevel] ? state.windLevel : "moderate";
    const baseWind = windProfiles[windLevel] || {
      id: "moderate",
      label: "보통 야외 (4~8 m/s)",
      minTwr: 2.0,
      optMaxTwr: 3.2,
      warnMaxTwr: 4.0
    };
    const isMicroFrame = Boolean(rawFrame && rawFrame.wheelbaseMm <= 215);
    const windProfile = {
      ...baseWind,
      optMaxTwr: isMicroFrame ? baseWind.optMaxTwr + 0.6 : baseWind.optMaxTwr,
      warnMaxTwr: isMicroFrame ? baseWind.warnMaxTwr + 0.8 : baseWind.warnMaxTwr
    };

    const selectedParts = {};
    const quantities = {};
    const lineTotals = {};
    let partsPrice = 0;
    let partsWeightG = 0;
    const missing = [];

    data.categories.forEach((cat) => {
      const isExcluded = cat.skippable && state.excluded && state.excluded[cat.id];
      if (isExcluded) {
        selectedParts[cat.id] = null;
        quantities[cat.id] = 0;
        lineTotals[cat.id] = { qty: 0, price: 0, weightG: 0 };
        return;
      }
      const part = getPart(data, cat.id, state.selected[cat.id]);
      selectedParts[cat.id] = part;
      if (part) {
        const lt = getQtyAndUnit(cat.id, part, motorCount);
        quantities[cat.id] = lt.qty;
        lineTotals[cat.id] = lt;
        partsPrice += lt.price;
        partsWeightG += lt.weightG;
      } else {
        quantities[cat.id] = 0;
        lineTotals[cat.id] = { qty: 0, price: 0, weightG: 0 };
        missing.push(cat.label);
      }
    });

    const propGuard = evaluatePropGuard(selectedParts.frame, selectedParts.prop, Boolean(state.propGuard));
    if (propGuard.mode === "detachable" && propGuard.active) {
      partsPrice += propGuard.price;
      partsWeightG += propGuard.weightG;
    }

    const customPayloadG = Math.max(0, Number(state.customPayloadG) || 0);
    const totalWeightG = Math.round(partsWeightG + miscWeightG + customPayloadG);

    const dynamicLaborOptions = computeDynamicLaborOptions(
      data,
      selectedParts.frame,
      totalWeightG,
      state.purpose || "nonprofit"
    );
    const laborOption =
      dynamicLaborOptions.find((l) => l.id === state.labor) || dynamicLaborOptions[0];
    const totalPrice = partsPrice + laborOption.price;

    const errors = [];
    const warnings = [];
    const notices = [];

    const flags = {
      propCollision: false,
      propGuardInterference: false,
      propMotorMismatch: false,
      motorMountMismatch: false,
      stackMountMismatch: false,
      escChannelMismatch: false,
      voltageMismatch: false,
      currentOverload: false,
      batteryDischargeOverload: false,
      powerMissing: false,
      fcChannelShortage: false,
      lowTwr: false,
      overpoweredTwr: false,
      escExcluded: Boolean(state.excluded && state.excluded.esc),
      powerExcluded: Boolean(state.excluded && state.excluded.power),
      fcExcluded: Boolean(state.excluded && state.excluded.fc),
      navExcluded: Boolean(state.excluded && state.excluded.nav),
      payloadExcluded: Boolean(state.excluded && state.excluded.payload)
    };

    const { frame, motor, prop, esc, power, fc, battery, nav } = selectedParts;

    // 1. 프레임 ↔ 프로펠러 기구 간섭 및 일체형 덕트·가드링 검증
    if (frame && prop) {
      if (frame.fixedPropInch && Math.abs(prop.diameterInch - frame.fixedPropInch) > 0.15) {
        flags.propCollision = true;
        errors.push(
          `일체형 덕트 규격 불일치: ${frame.name}은 ${frame.fixedPropInch}인치 전용 덕트 구조여서 ${prop.diameterInch}인치 프로펠러를 장착할 수 없습니다.`
        );
      } else if (prop.diameterInch > frame.maxPropInch) {
        flags.propCollision = true;
        errors.push(
          `프로펠러 기구 간섭: ${prop.diameterInch}인치 프롭이 ${frame.name} 최대 허용 직경(${frame.maxPropInch}인치)을 초과합니다.`
        );
      } else if (frame.wheelbaseMm > 0 && frame.armCount >= 3) {
        const chordMm = frame.wheelbaseMm * Math.sin(Math.PI / frame.armCount);
        const propMm = prop.diameterInch * 25.4;
        const tipClearanceMm = chordMm - propMm;
        if (tipClearanceMm <= 0) {
          flags.propCollision = true;
          errors.push(
            `인접 프로펠러 물리 간섭: ${prop.diameterInch}인치 프롭(${Math.round(propMm)}mm)이 인접 암 간격(${Math.round(chordMm)}mm)보다 커 프롭 끝단이 ${Math.round(Math.abs(tipClearanceMm))}mm 겹칩니다.`
          );
        } else if (tipClearanceMm < 15) {
          warnings.push(
            `프로펠러 끝단 간격 협소: 인접 프롭 간 여유 거리가 ${Math.round(tipClearanceMm)}mm로 좁아 강풍·기동 시 블레이드 간섭 위험이 있습니다.`
          );
        }
      }
    }
    if (propGuard.interference) {
      flags.propGuardInterference = true;
      errors.push(propGuard.interferenceReason);
    } else if (propGuard.active && propGuard.dragWarning) {
      warnings.push(propGuard.dragWarning);
    }
    if (propGuard.active && propGuard.mode === "integrated") {
      notices.push("일체형 덕트 가드 적용: 실내·근접 비행 안전 확보 및 덕트 공력 보정(-4% 호버 효율)이 반영되었습니다.");
    } else if (propGuard.active && propGuard.mode === "detachable") {
      notices.push(
        `탈부착 프로펠러 가드 4개 세트(${propGuard.propInch}") 적용: 중량 +${propGuard.weightG}g · 비용 +${propGuard.price.toLocaleString()}원 · 공력 보정(-5% 호버 효율)이 반영되었습니다.`
      );
    }

    // 2. 프레임 ↔ 모터 마운트 홀 매칭
    if (frame && motor && !frame.motorMounts.includes(motor.mountPattern)) {
      flags.motorMountMismatch = true;
      errors.push(
        `모터 마운트 불일치: ${motor.name}(${motor.mountPattern}mm 홀)은 ${frame.name} 암 마운트(${frame.motorMounts.join("/")}mm)에 장착 불가합니다.`
      );
    }

    // 3. 모터 ↔ 프로펠러 공력·엽수·허브 매칭
    let propMatchFactor = 1.0;
    if (motor && prop) {
      if (prop.diameterInch < motor.minPropInch) {
        flags.propMotorMismatch = true;
        propMatchFactor = Math.max(0.25, Math.pow(prop.diameterInch / motor.minPropInch, 2));
        errors.push(
          `모터-프롭 체급 부적합(과소 프롭): ${motor.name} 권장 하한(${motor.minPropInch}인치)보다 작은 ${prop.diameterInch}인치 프롭 선택으로 유효 추력이 ${Math.round(
            propMatchFactor * 100
          )}% 수준으로 급감합니다.`
        );
      } else if (prop.diameterInch > motor.maxPropInch) {
        flags.propMotorMismatch = true;
        errors.push(
          `모터-프롭 체급 부적합(과대 프롭): ${prop.diameterInch}인치 프롭이 ${motor.name} 허용 상한(${motor.maxPropInch}인치)을 초과해 모터 과열·소손 위험이 큽니다.`
        );
      }

      if (!motor.allowedBlades.includes(prop.blades)) {
        flags.propMotorMismatch = true;
        errors.push(
          `프로펠러 엽수 부적합: ${motor.name}은 ${motor.allowedBlades.join("/")}엽만 권장하지만 ${prop.blades}엽이 선택되었습니다.`
        );
      }

      if (motor.shaftType !== prop.hubType) {
        flags.propMotorMismatch = true;
        errors.push(
          `샤프트-허브 규격 불일치: 모터(${motor.shaftType})와 프로펠러(${prop.hubType}) 체결 방식이 맞지 않습니다.`
        );
      }
    }

    // 4. ESC 검증
    if (esc) {
      if (esc.escType === "4in1" && motorCount > esc.channels) {
        flags.escChannelMismatch = true;
        errors.push(
          `ESC 채널 부족: ${motorCount}모터 구조(${frame ? frame.name : ""})에는 4-in-1 ESC(${esc.channels}채널)를 쓸 수 없습니다. 개별 ESC를 선택하세요.`
        );
      }
      if (esc.mountSizeMm && frame && !frame.stackMounts.includes(esc.mountSizeMm)) {
        flags.stackMountMismatch = true;
        warnings.push(
          `ESC 스택 마운트 주의: ${esc.name}(${esc.mountSizeMm}mm)은 프레임(${frame.stackMounts.join("/")}mm)과 달라 변환 어댑터가 필요합니다.`
        );
      }
      if (battery && (battery.cells < esc.minCells || battery.cells > esc.maxCells)) {
        flags.voltageMismatch = true;
        errors.push(
          `전압 불일치(ESC 손상 위험): ${battery.cells}S 배터리는 ${esc.name} 지원 범위(${esc.minCells}S~${esc.maxCells}S)를 벗어납니다.`
        );
      }
      if (motor && motor.maxCurrentA > esc.maxCurrentA) {
        flags.currentOverload = true;
        errors.push(
          `ESC 정격 전류 초과: 모터 최대 전류(${motor.maxCurrentA}A)가 ESC 정격(${esc.maxCurrentA}A)보다 큽니다.`
        );
      }
    } else if (flags.escExcluded) {
      notices.push("연구용 자체 보유: ESC를 제외하여 변속기 전압·전류 검증은 사용자 자체 검증으로 전환됩니다.");
    }

    // 5. 배터리 ↔ 모터 전압 및 C-rate 방전 전류 검증
    const totalMotorPeakA = motor ? motor.maxCurrentA * motorCount : 0;
    let maxBatteryDischargeA = null;
    if (battery && motor) {
      if (battery.cells < motor.minCells || battery.cells > motor.maxCells) {
        flags.voltageMismatch = true;
        errors.push(
          `전압 불일치(모터 소손 위험): ${battery.cells}S 배터리는 ${motor.name} 지원 범위(${motor.minCells}S~${motor.maxCells}S)를 벗어납니다.`
        );
      }
      if (battery.maxDischargeC && battery.capacityMah) {
        maxBatteryDischargeA = Math.round((battery.capacityMah / 1000) * battery.maxDischargeC);
        if (totalMotorPeakA > maxBatteryDischargeA * 1.15) {
          flags.batteryDischargeOverload = true;
          flags.currentOverload = true;
          errors.push(
            `배터리 방전율 부족: ${motorCount}모터 합산 피크(${totalMotorPeakA}A)가 ${battery.name} 최대 연속 방전(${maxBatteryDischargeA}A · ${battery.maxDischargeC}C)을 초과해 급격한 전압 강하·발열 위험이 큽니다.`
          );
        } else if (totalMotorPeakA > maxBatteryDischargeA * 0.9) {
          warnings.push(
            `배터리 방전 여유 빠듯함: 모터 합산 피크(${totalMotorPeakA}A)가 배터리 연속 방전 한계(${maxBatteryDischargeA}A · ${battery.maxDischargeC}C)에 근접합니다. 급가속 시 전압 강하에 주의하세요.`
          );
        }
      }
    }

    // 6. 파워보드(PDB/PMU·BEC) 검증
    if (power) {
      if (battery && (battery.cells < power.minCells || battery.cells > power.maxCells)) {
        flags.voltageMismatch = true;
        errors.push(
          `전압 불일치(파워보드 손상): ${battery.cells}S 배터리는 ${power.name} 지원(${power.minCells}S~${power.maxCells}S)을 벗어납니다.`
        );
      }
      if (motor && totalMotorPeakA > power.maxTotalCurrentA) {
        flags.currentOverload = true;
        errors.push(
          `파워보드 총 전류 초과: ${motorCount}모터 합산 피크(${totalMotorPeakA}A)가 ${power.name} 허용치(${power.maxTotalCurrentA}A)를 초과합니다.`
        );
      }
      if (fc && fc.requiresPmu && !power.forPixhawk) {
        warnings.push(
          `Pixhawk 전원 모듈 권장: ${fc.name}은 정밀 전압·전류 센싱을 지원하는 PMU 일체형 파워보드(PM02D 이상) 사용을 권장합니다.`
        );
      }
    } else if (flags.powerExcluded) {
      if (fc && fc.requiresPmu) {
        notices.push(
          `자체 보유: 파워보드(PMU/BEC)가 미포함 상태입니다. ${fc.name} 운용 시 보유 중인 전용 PMU/BEC를 연결해 주세요.`
        );
      } else {
        notices.push("자체 보유: 파워보드(PDB/BEC)가 제외되었습니다. 자체 전원 분배 보드를 연결하세요.");
      }
    }

    // 7. FC 검증
    if (fc) {
      if (fc.maxMotorChannels < motorCount) {
        flags.fcChannelShortage = true;
        errors.push(
          `FC 모터 출력 채널 부족: ${motorCount}모터 기체에는 ${fc.maxMotorChannels}채널 FC를 사용할 수 없습니다.`
        );
      }
      if (frame && !frame.stackMounts.includes(fc.mountSizeMm)) {
        flags.stackMountMismatch = true;
        warnings.push(
          `FC 마운트 규격 주의: ${fc.name}(${fc.mountSizeMm}mm)은 프레임(${frame.stackMounts.join("/")}mm)용 어댑터가 필요합니다.`
        );
      }
    } else if (flags.fcExcluded) {
      notices.push("연구용 부분 구성: FC(비행제어기)가 [자체 보유/미포함] 상태입니다. 중앙 FC 슬롯이 개방됩니다.");
    }

    // 8. 항법/GPS & 페이로드
    if (flags.navExcluded) {
      notices.push("항법·수신기 미포함: 실내 모션캡처 또는 자체 수신기/비행컴퓨터 제어 구성으로 처리됩니다.");
    } else if (nav && !nav.hasGps && state.purpose === "commercial") {
      warnings.push("GPS 미탑재 주의: 영리·야외 임무에서는 자동귀환(RTH) 및 위치 고정을 위해 M10/RTK GPS 구성을 권장합니다.");
    }

    if (flags.payloadExcluded) {
      notices.push(
        customPayloadG > 0
          ? `연구용 자체 임무장비(${customPayloadG}g)가 MTOW 및 추력·호버링 계산에 반영되었습니다.`
          : "임무장비가 [자체 보유/미포함] 상태입니다. 탑재할 센서 무게(g)를 입력할 수 있습니다."
      );
    }

    // 9. 풍량 조건별 TWR 상/하한 + 호버 스로틀 + 호버링 시간
    let totalThrustG = null;
    let rawThrustG = null;
    let twr = null;
    let twrStatus = "unknown";
    let hoverThrottlePct = null;
    let hoverTimeMin = null;
    let payloadHeadroomG = null;

    if (motor && totalWeightG > 0) {
      rawThrustG = motor.maxThrustG * motorCount;
      totalThrustG = Math.round(rawThrustG * coaxFactor * propMatchFactor);
      twr = totalThrustG / totalWeightG;
      hoverThrottlePct = Math.min(99, Math.max(5, Math.round(100 / twr)));
      payloadHeadroomG = Math.max(0, Math.round(totalThrustG / windProfile.minTwr - totalWeightG));

      if (twr < windProfile.minTwr) {
        flags.lowTwr = true;
        twrStatus = "danger";
        errors.push(
          `추력 부족(TWR ${twr.toFixed(2)}): ${windProfile.label} 최소 기준(${windProfile.minTwr.toFixed(
            1
          )}) 미만입니다. 모터를 상향하거나 중량을 줄이세요.`
        );
      } else if (twr <= windProfile.optMaxTwr) {
        twrStatus = "optimal";
      } else if (twr <= windProfile.warnMaxTwr) {
        twrStatus = "high";
        warnings.push(
          `고출력·여유 과다(TWR ${twr.toFixed(2)}, 호버 ${hoverThrottlePct}%): ${
            windProfile.label
          } 최적 상한(${windProfile.optMaxTwr.toFixed(
            1
          )})을 넘었습니다. 추가 페이로드 탑재 예정이 없다면 모터 사양을 낮춰 효율을 높일 수 있습니다.`
        );
      } else {
        flags.overpoweredTwr = true;
        twrStatus = "overpowered";
        errors.push(
          `과추력 부적합(TWR ${twr.toFixed(2)}, 호버 ${hoverThrottlePct}%): ${
            windProfile.label
          } 권장 상한(${windProfile.warnMaxTwr.toFixed(
            1
          )})을 초과해 저스로틀 고도 제어가 예민하고 무게·비용이 비효율적입니다.`
        );
      }

      if (battery && twr > 0) {
        const usableAh = (battery.capacityMah * 0.8) / 1000;
        const avionicsA = flags.fcExcluded ? 0.6 : motorCount >= 6 ? 1.4 : 1.0;
        const guardEff = propGuard && propGuard.active ? propGuard.hoverEffFactor : 1.0;
        const iHover = (motor.maxCurrentA * motorCount * Math.pow(1 / twr, 1.2)) / guardEff + avionicsA;
        hoverTimeMin = (usableAh / iHover) * 60;
      }
    }

    if (rawFrame) {
      notices.push(
        `기타 전선·XT60/90 커넥터·볼트류 추정 중량(+${miscWeightG}g)이 총 이륙중량(MTOW)에 포함되었습니다.`
      );
    }
    if (rawFrame && rawFrame.coaxial) {
      notices.push(
        `동축반전(${rawFrame.layoutType === "coax_x8" ? "X8" : "Y6"}) 공력 보정: 상·하 로터 후류 간섭 손실(-20%, 효율 0.80)이 반영되었습니다.`
      );
    }

    const cg = estimateCenterOfGravity(selectedParts, state, totalWeightG, propGuard);
    if (cg && cg.status === "warn") {
      warnings.push(`무게중심(CG) 편심 주의: ${cg.note}`);
    } else if (cg && Math.abs(cg.batOffsetXmm) >= 15) {
      notices.push(`무게중심(CG) 균형: ${cg.note}`);
    }

    if (missing.length > 0) {
      errors.unshift(`미선택 항목 있음: ${missing.join(", ")}`);
    }

    let overallStatus = "ok";
    let overallLabel = "정상 호환 (최적 밸런스)";
    if (errors.length > 0) {
      overallStatus = "error";
      overallLabel = `부적합 · 수정 필요 (${errors.length}건)`;
    } else if (
      flags.fcExcluded ||
      flags.escExcluded ||
      flags.powerExcluded ||
      flags.navExcluded ||
      flags.payloadExcluded
    ) {
      overallStatus = "research";
      overallLabel =
        warnings.length > 0
          ? `연구용 부분구성 · 주의 (${warnings.length}건)`
          : "연구용 부분구성 (호환 정상)";
    } else if (warnings.length > 0) {
      overallStatus = "warn";
      overallLabel = `주의 사항 확인 (${warnings.length}건)`;
    }

    const regulation = evaluateRegulation(totalWeightG, state.purpose || "nonprofit");

    return {
      selectedParts,
      quantities,
      lineTotals,
      motorCount,
      coaxFactor,
      propMatchFactor,
      miscWeightG,
      windLevel,
      windProfile,
      missing,
      partsPrice,
      partsWeightG: Math.round(partsWeightG),
      customPayloadG,
      totalWeightG,
      laborOption,
      laborOptions: dynamicLaborOptions,
      totalPrice,
      rawThrustG,
      totalThrustG,
      twr,
      twrStatus,
      hoverThrottlePct,
      hoverTimeMin,
      payloadHeadroomG,
      errors,
      warnings,
      notices,
      flags,
      propGuard,
      cg,
      overallStatus,
      overallLabel,
      regulation
    };
  }

  function checkPartCompatibility(data, state, catId, candidate) {
    const frame = getPart(data, "frame", state.selected.frame);
    const motor = getPart(data, "motor", state.selected.motor);
    const esc = state.excluded && state.excluded.esc ? null : getPart(data, "esc", state.selected.esc);
    const fc = state.excluded && state.excluded.fc ? null : getPart(data, "fc", state.selected.fc);
    const battery = getPart(data, "battery", state.selected.battery);
    const motorCount = frame ? frame.motorCount : 4;

    if (catId === "motor" && frame) {
      if (!frame.motorMounts.includes(candidate.mountPattern)) {
        return { compatible: false, reason: `마운트 ${candidate.mountPattern}mm 불일치` };
      }
      if (candidate.minPropInch > frame.maxPropInch) {
        return { compatible: false, reason: `프레임 최대(${frame.maxPropInch}") 초과` };
      }
    }

    if (catId === "prop") {
      if (frame && frame.fixedPropInch && Math.abs(candidate.diameterInch - frame.fixedPropInch) > 0.15) {
        return { compatible: false, reason: `덕트 ${frame.fixedPropInch}" 전용` };
      }
      if (frame && candidate.diameterInch > frame.maxPropInch) {
        return { compatible: false, reason: `프레임(${frame.maxPropInch}") 간섭` };
      }
      if (frame && state.propGuard && !frame.hasIntegratedGuard) {
        const pgCheck = evaluatePropGuard(frame, candidate, true);
        if (pgCheck.interference) {
          return { compatible: false, reason: `가드 링 인접 간섭(${candidate.diameterInch}")` };
        }
      }
      if (motor) {
        if (candidate.diameterInch < motor.minPropInch || candidate.diameterInch > motor.maxPropInch) {
          return {
            compatible: false,
            reason: `모터 권장(${motor.minPropInch}~${motor.maxPropInch}") 범위 외`
          };
        }
        if (!motor.allowedBlades.includes(candidate.blades)) {
          return { compatible: false, reason: `${candidate.blades}엽 미지원` };
        }
        if (motor.shaftType !== candidate.hubType) {
          return { compatible: false, reason: `허브(${candidate.hubType}) 불일치` };
        }
      }
    }

    if (catId === "esc") {
      if (candidate.escType === "4in1" && motorCount > candidate.channels) {
        return { compatible: false, reason: `${motorCount}모터에 4ch 불가` };
      }
      if (motor && motor.maxCurrentA > candidate.maxCurrentA) {
        return { compatible: false, reason: `전류 부족(${motor.maxCurrentA}A 필요)` };
      }
      if (battery && (battery.cells < candidate.minCells || battery.cells > candidate.maxCells)) {
        return { compatible: false, reason: `${battery.cells}S 전압 미지원` };
      }
    }

    if (catId === "power") {
      if (battery && (battery.cells < candidate.minCells || battery.cells > candidate.maxCells)) {
        return { compatible: false, reason: `${battery.cells}S 전압 미지원` };
      }
      if (motor && motor.maxCurrentA * motorCount > candidate.maxTotalCurrentA) {
        return { compatible: false, reason: `합산 전류(${motor.maxCurrentA * motorCount}A) 초과` };
      }
      if (fc && fc.requiresPmu && !candidate.forPixhawk) {
        return { compatible: false, reason: "Pixhawk PMU 미지원" };
      }
    }

    if (catId === "fc") {
      if (candidate.maxMotorChannels < motorCount) {
        return { compatible: false, reason: `${motorCount}모터 채널 부족` };
      }
      if (frame && !frame.stackMounts.includes(candidate.mountSizeMm)) {
        return { compatible: false, reason: `${candidate.mountSizeMm}mm 홀 어댑터 필요` };
      }
    }

    if (catId === "battery") {
      if (motor && (candidate.cells < motor.minCells || candidate.cells > motor.maxCells)) {
        return { compatible: false, reason: `모터(${motor.minCells}~${motor.maxCells}S) 불일치` };
      }
      if (esc && (candidate.cells < esc.minCells || candidate.cells > esc.maxCells)) {
        return { compatible: false, reason: `ESC(${esc.minCells}~${esc.maxCells}S) 불일치` };
      }
    }

    return { compatible: true, reason: "호환 적합" };
  }

  const catalogIndexCache = typeof WeakMap !== "undefined" ? new WeakMap() : null;

  /**
   * 100+종 카탈로그에서 프레임-모터-프롭 호환 트리를 사전 인덱싱해 솔버 탐색 속도를 극대화합니다.
   */
  function buildCatalogIndex(data) {
    if (catalogIndexCache && catalogIndexCache.has(data)) {
      return catalogIndexCache.get(data);
    }
    const frames = data.parts.frame || [];
    const motors = data.parts.motor || [];
    const props = data.parts.prop || [];

    const motorsByFrame = {};
    const propsByFrameMotor = {};

    frames.forEach((f) => {
      const mList = motors.filter(
        (m) => f.motorMounts.includes(m.mountPattern) && m.minPropInch <= f.maxPropInch
      );
      motorsByFrame[f.id] = mList;

      mList.forEach((m) => {
        const key = `${f.id}|${m.id}`;
        const pList = props
          .filter(
            (p) =>
              (!f.fixedPropInch || Math.abs(p.diameterInch - f.fixedPropInch) <= 0.15) &&
              p.diameterInch <= f.maxPropInch &&
              p.diameterInch >= m.minPropInch &&
              p.diameterInch <= m.maxPropInch &&
              m.allowedBlades.includes(p.blades) &&
              m.shaftType === p.hubType
          )
          .sort((a, b) => b.diameterInch / f.maxPropInch - a.diameterInch / f.maxPropInch);
        propsByFrameMotor[key] = pList;
      });
    });

    const idx = { motorsByFrame, propsByFrameMotor };
    if (catalogIndexCache) catalogIndexCache.set(data, idx);
    return idx;
  }

  function pickBestEsc(data, frame, motor, battery, preferredMinMargin) {
    const escs = (data.parts.esc || []).filter((e) => {
      if (e.escType === "4in1" && frame.motorCount > e.channels) return false;
      if (e.mountSizeMm && !frame.stackMounts.includes(e.mountSizeMm)) return false;
      if (battery.cells < e.minCells || battery.cells > e.maxCells) return false;
      if (motor.maxCurrentA > e.maxCurrentA) return false;
      return true;
    });
    if (escs.length === 0) return null;
    escs.sort((a, b) => {
      const aMargin = a.maxCurrentA >= motor.maxCurrentA * (preferredMinMargin || 1.15) ? 0 : 1;
      const bMargin = b.maxCurrentA >= motor.maxCurrentA * (preferredMinMargin || 1.15) ? 0 : 1;
      if (aMargin !== bMargin) return aMargin - bMargin;
      return a.maxCurrentA - b.maxCurrentA;
    });
    return escs[0];
  }

  function pickBestFc(data, frame, mission) {
    const fcs = (data.parts.fc || []).filter(
      (f) => f.maxMotorChannels >= frame.motorCount && frame.stackMounts.includes(f.mountSizeMm)
    );
    if (fcs.length === 0) return null;
    const prefOrder =
      mission === "ultra_heavy"
        ? ["fc_cube_orange", "fc_pixhawk_6c", "fc_h743_pro", "fc_f405_std", "fc_f4_mini"]
        : mission === "research" || mission === "heavy_lift" || mission === "inspection" || frame.motorCount >= 6
        ? ["fc_pixhawk_6c", "fc_cube_orange", "fc_h743_pro", "fc_f405_std", "fc_f4_mini"]
        : mission === "action_chase" && frame.wheelbaseMm >= 340
        ? ["fc_h743_pro", "fc_f405_std", "fc_pixhawk_6c", "fc_f4_mini"]
        : frame.wheelbaseMm <= 215
        ? ["fc_f4_mini", "fc_f405_std", "fc_h743_pro"]
        : ["fc_f405_std", "fc_h743_pro", "fc_pixhawk_6c", "fc_f4_mini"];

    fcs.sort((a, b) => {
      const ia = prefOrder.indexOf(a.id);
      const ib = prefOrder.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    return fcs[0];
  }

  function pickBestPower(data, frame, motor, battery, fc, escExcluded) {
    const totalCurrent = motor.maxCurrentA * frame.motorCount;
    const powers = (data.parts.power || []).filter((p) => {
      if (battery.cells < p.minCells || battery.cells > p.maxCells) return false;
      if (totalCurrent > p.maxTotalCurrentA) return false;
      if (fc && fc.requiresPmu && !p.forPixhawk) return false;
      return true;
    });
    if (powers.length === 0) return null;
    powers.sort((a, b) => a.maxTotalCurrentA - b.maxTotalCurrentA);
    return powers[0];
  }

  function selectPayloadId(data, spec, exclude) {
    if (exclude.payload) return null;
    const pt = spec.payloadType || "auto";
    const targetG = Number(spec.targetPayloadG) || 0;
    const m = spec.mission || "cinematic";

    if (pt === "none" || pt === "custom") return null;
    if (pt === "micro_cam") return "pay_micro_hd";
    if (pt === "action_cam") return "pay_action_gimbal";
    if (pt === "thermal") return "pay_thermal_dual";
    if (pt === "mirrorless") return "pay_mirrorless_cine";
    if (pt === "lidar") return "pay_lidar_map";
    if (pt === "multispectral") return "pay_survey_multi";
    if (pt === "cargo") return targetG >= 10000 ? "pay_cargo_15kg" : "pay_cargo_5kg";
    if (pt === "agri") return targetG >= 15000 ? "pay_agri_20l" : "pay_agri_10l";

    if (m === "education") return null;
    if (m === "ultra_light" || spec.weightTarget === "under250g") return "pay_micro_hd";
    if (m === "research") return "pay_micro_hd";
    if (m === "action_chase") {
      return targetG >= 500 ? "pay_mirrorless_cine" : "pay_action_gimbal";
    }
    if (m === "inspection") return "pay_thermal_dual";
    if (m === "heavy_lift") {
      return targetG >= 1400 && targetG <= 2500 ? "pay_survey_multi" : "pay_lidar_map";
    }
    if (m === "ultra_heavy") {
      return targetG >= 10000 ? "pay_cargo_15kg" : "pay_cargo_5kg";
    }
    if (m === "cinematic" || m === "long_range") {
      return targetG >= 500 && targetG <= 1500 ? "pay_mirrorless_cine" : "pay_action_gimbal";
    }
    return null;
  }

  function selectNavId(spec, exclude) {
    if (exclude.nav) return null;
    if (spec.indoorNoGps) return "nav_elrs_only";
    if (spec.costPriority && !spec.requireRtk) return "nav_m10_elrs";
    if (spec.mission === "ultra_light" || spec.weightTarget === "under250g") return "nav_m10_elrs";
    if (
      spec.mission === "ultra_heavy" ||
      spec.mission === "heavy_lift" ||
      spec.mission === "inspection"
    ) {
      return "nav_rtk_telem";
    }
    return "nav_m10_elrs";
  }

  /**
   * 인덱싱된 호환 트리를 이용해 요구사양(프롭 크기, 페이로드, 풍량, 중량제한, 구조)에 가장 적합한
   * 9모듈 조합과 동적 비교 범주(allowedScope)를 1~5ms 이내에 산출합니다.
   */
  function solveOptimalBuild(data, spec) {
    const s = spec || {};
    const index = buildCatalogIndex(data);
    const exclude = {
      esc: Boolean(s.exclude && s.exclude.esc),
      power: Boolean(s.exclude && s.exclude.power),
      fc: Boolean(s.exclude && s.exclude.fc),
      nav: Boolean(s.exclude && s.exclude.nav),
      payload: Boolean(s.exclude && s.exclude.payload)
    };

    const mission = s.mission || "cinematic";
    const layoutPref = s.layoutPreference || "auto";
    const windLevel = data.windProfiles && data.windProfiles[s.windLevel] ? s.windLevel : "moderate";
    const windProfile = data.windProfiles[windLevel];
    const flightTimeGoal = s.flightTimeGoal || "standard";
    const weightTarget = s.weightTarget || "any";
    const targetPropInch = Number(s.targetPropInch) || 0;
    const targetMotorCount = Number(s.targetMotorCount) || 0;
    const costPriority = Boolean(s.costPriority);
    const rawCustomPayloadG = Math.max(0, Number(s.customPayloadG) || 0);
    const rawTargetPayloadG = Math.max(0, Number(s.targetPayloadG) || 0);
    const purpose = s.purpose === "commercial" ? "commercial" : "nonprofit";
    const labor = s.labor || (exclude.fc || exclude.nav ? "barebone" : "rtf");
    const preferDeadcat = s.preferDeadcat !== false;
    const redundancy = targetMotorCount === 4 ? false : Boolean(s.redundancy);
    const wantNoGuard = Boolean(s.wantNoGuard);
    const wantPropGuard = wantNoGuard ? false : Boolean(s.wantPropGuard || windLevel === "calm" || s.indoorNoGps);

    const payloadId = selectPayloadId(data, { ...s, targetPayloadG: rawTargetPayloadG }, exclude);
    if (!payloadId) exclude.payload = true;
    const navId = selectNavId(s, exclude);
    const chosenPayWeight = payloadId ? getPart(data, "payload", payloadId)?.weightG || 0 : 0;

    // 미지원 특수 장비 예측 중량(rawCustomPayloadG)은 카탈로그 장비와 별도로 항상 합산해 오주문 방지 + 중량 정확도 확보
    const customPayloadG =
      rawCustomPayloadG > 0
        ? rawCustomPayloadG
        : !payloadId && rawTargetPayloadG > 0
        ? rawTargetPayloadG
        : rawTargetPayloadG > 0 && rawTargetPayloadG > chosenPayWeight + 150
        ? Math.round(rawTargetPayloadG - chosenPayWeight)
        : 0;

    const effectivePayloadG = chosenPayWeight + customPayloadG;

    const frames = data.parts.frame || [];
    const batteries = data.parts.battery || [];
    const candidates = [];

    for (const frame of frames) {
      if (weightTarget === "under250g" && effectivePayloadG <= 100 && frame.wheelbaseMm > 220) continue;

      const compatibleMotors = index.motorsByFrame[frame.id] || [];
      for (const motor of compatibleMotors) {
        const compatibleProps = index.propsByFrameMotor[`${frame.id}|${motor.id}`] || [];
        if (compatibleProps.length === 0) continue;

        for (const prop of compatibleProps) {
          for (const battery of batteries) {
            if (battery.cells < motor.minCells || battery.cells > motor.maxCells) continue;

            const fc = exclude.fc ? null : pickBestFc(data, frame, mission);
            if (!exclude.fc && !fc) continue;

            const esc = exclude.esc ? null : pickBestEsc(data, frame, motor, battery, 1.15);
            if (!exclude.esc && !esc) continue;

            const power = exclude.power ? null : pickBestPower(data, frame, motor, battery, fc, exclude.esc);
            if (!exclude.power && !power) continue;

            const selected = {
              frame: frame.id,
              motor: motor.id,
              prop: prop.id,
              esc: esc ? esc.id : null,
              power: power ? power.id : null,
              fc: fc ? fc.id : null,
              battery: battery.id,
              nav: navId,
              payload: payloadId
            };

            const pgProbe = evaluatePropGuard(frame, prop, true);
            const autoGuardOn =
              wantPropGuard &&
              !frame.hasIntegratedGuard &&
              pgProbe.mode === "detachable" &&
              !pgProbe.interference;
            const buildState = {
              purpose,
              windLevel,
              labor,
              propGuard: autoGuardOn,
              customPayloadG,
              selected,
              excluded: exclude
            };
            const evalRes = evaluateBuild(data, buildState);
            if (evalRes.errors.length > 0) continue;

            let score = 1000;

            // 1) 지정 프롭 크기 매칭 (예: 22인치 요구 시 정확히 22인치 매칭)
            if (targetPropInch > 0) {
              const diff = Math.abs(prop.diameterInch - targetPropInch);
              if (diff <= 0.5) score += 600;
              else if (diff <= 1.5) score += 260 - diff * 80;
              else score -= diff * 90;
              score += (prop.diameterInch / frame.maxPropInch) * 160;
            }

            // 2) 중량 규제 목표 (국내 항공안전법 무자격·4종·3종·2종·1종 구간 반영)
            if (weightTarget === "under250g") {
              score += evalRes.totalWeightG <= 250 ? 550 : -1500;
            } else if (weightTarget === "under2kg") {
              score += evalRes.totalWeightG <= 2000 ? 320 : -900;
            } else if (weightTarget === "tier3") {
              score += evalRes.totalWeightG > 2000 && evalRes.totalWeightG <= 7000 ? 540 : -1100;
            } else if (weightTarget === "tier2") {
              score += evalRes.totalWeightG > 7000 && evalRes.totalWeightG <= 25000 ? 600 : -1250;
            } else if (weightTarget === "tier1") {
              score += evalRes.totalWeightG > 25000 ? 600 : -1250;
            }

            // 3) 기체 구조(Layout) 및 모터 수 적합성
            if (targetMotorCount > 0) {
              if (frame.motorCount === targetMotorCount) score += 920;
              else score -= 920;
            }
            const explicitMeta = s.explicit || {};
            const isExplicitLayout =
              typeof explicitMeta.layout === "boolean"
                ? explicitMeta.layout
                : layoutPref !== "auto" &&
                  !(layoutPref === "quad_deadcat" && (mission === "cinematic" || mission === "long_range" || mission === "action_chase"));
            if (layoutPref !== "auto") {
              if (frame.layoutType === layoutPref) score += isExplicitLayout ? 780 : 280;
              else if (targetMotorCount === 4 && frame.motorCount === 4) score += 40;
              else score -= isExplicitLayout ? 420 : 120;
            } else {
              if (mission === "research") {
                if (frame.id === "frame_x500_quad") score += 620;
                else if (frame.id === "frame_y6_550" && targetMotorCount !== 4) score += 360;
                if (frame.wheelbaseMm < 400) score -= 350;
              } else if (mission === "education" && (weightTarget === "any" || weightTarget === "under2kg")) {
                if (frame.layoutType === "quad_x" && frame.wheelbaseMm <= 265) score += 260;
              }
              if (redundancy) score += frame.redundancy ? 220 : -180;
              if ((mission === "cinematic" || mission === "long_range" || mission === "action_chase") && preferDeadcat) {
                if (frame.layoutType === "quad_deadcat") score += 170;
                else if (frame.layoutType === "coax_y6" && targetMotorCount !== 4) score += 140;
              }
              if (mission === "inspection" && targetMotorCount !== 4 && (frame.layoutType === "hexa_6" || frame.layoutType === "coax_x8")) {
                score += 170;
              }
              if (mission === "ultra_heavy" && targetMotorCount !== 4 && frame.motorCount >= 6) score += 160;
              if (mission === "heavy_lift" && targetMotorCount !== 4 && (frame.layoutType === "coax_x8" || frame.layoutType === "octa_8")) {
                score += 160;
              }
            }

            // 3.5) 배터리-프레임 중량 비율 현실성 보정 (소형 프레임에 1.4kg 초대형 팩 탑재 방지)
            const batFrameRatio = battery.weightG / Math.max(45, frame.weightG);
            if (batFrameRatio > 2.8) {
              score -= (batFrameRatio - 2.8) * 260;
            }
            if (mission === "cinematic" && targetPropInch === 0 && weightTarget !== "under250g" && frame.wheelbaseMm < 245) {
              score -= 220;
            }
            if (
              weightTarget === "any" &&
              (mission === "cinematic" || mission === "long_range" || mission === "research" || mission === "education") &&
              evalRes.totalWeightG <= 2000
            ) {
              score += mission === "education" ? 260 : 110;
            }
            if (
              mission === "education" &&
              (weightTarget === "any" || weightTarget === "under2kg") &&
              targetPropInch === 0 &&
              frame.wheelbaseMm > 450
            ) {
              score -= 320;
            }

            // 4) 프레임 대비 프롭 직경 활용률 (대형 프레임에 소형 프롭 방지)
            const util = prop.diameterInch / frame.maxPropInch;
            if (util >= 0.85) score += 140 * util;
            else if (util < 0.72) score -= 160;

            // 5) 풍량 조건별 TWR 최적 구간 점수
            const targetTwr = (windProfile.minTwr + windProfile.optMaxTwr) * 0.5;
            if (evalRes.twrStatus === "optimal") {
              score += 240 - Math.abs(evalRes.twr - targetTwr) * 45;
            } else if (evalRes.twrStatus === "high") {
              score += 30 - Math.abs(evalRes.twr - targetTwr) * 35;
            }

            // 6) 비행시간·임무 특성
            const hoverMin = evalRes.hoverTimeMin || 0;
            if (hoverMin > 0 && hoverMin < 4) score -= 1200;
            else if (hoverMin > 0 && hoverMin < 6) score -= 500;

            if (flightTimeGoal === "long") {
              score += Math.min(hoverMin, 35) * 14;
              if (prop.blades === 2) score += 45;
              if (hoverMin >= 15) score += 80;
            } else if (flightTimeGoal === "short") {
              score -= battery.weightG * 0.12;
              if (prop.blades === 3) score += 45;
            } else {
              score += Math.min(hoverMin, 24) * 5;
            }

            if (mission === "action_chase" && prop.blades === 3) score += 55;
            if (mission === "ultra_light" && frame.wheelbaseMm <= 215) score += 120;
            if (wantNoGuard && frame.hasIntegratedGuard) {
              score -= 650;
            } else if (wantPropGuard) {
              const explicitUnguardedLayout =
                isExplicitLayout &&
                (layoutPref === "hexa_6" ||
                  layoutPref === "coax_x8" ||
                  layoutPref === "coax_y6" ||
                  layoutPref === "octa_8");
              if (frame.hasIntegratedGuard) {
                score += effectivePayloadG <= 180 ? 580 : 360;
              } else if (autoGuardOn) {
                score += 480;
              } else if (!explicitUnguardedLayout) {
                score -= 520;
              }
            }

            // 6.5) 무게중심(CG) 물리 균형 반영: 배터리 고정 한계 내 편심 초과(>8%) 시 균형 잡힌 배터리·프레임 조합 우선
            if (evalRes.cg) {
              const cgPct = evalRes.cg.offsetRatioPct;
              if (evalRes.cg.status === "warn") {
                score -= 620 + (cgPct - 8.0) * 80;
              } else if (cgPct <= 3.0) {
                score += 70;
              } else if (cgPct <= 5.5) {
                score += 35;
              } else {
                score -= (cgPct - 5.5) * 18;
              }
            }

            // 7) 과스펙·불필요한 비용 억제 (동일 성능이면 적정 체급 우선, 비용절감 요청 시 가중치 강화)
            if (effectivePayloadG > 0 && effectivePayloadG <= 500 && frame.wheelbaseMm > 750 && targetPropInch === 0) {
              score -= 220;
            }
            score -= evalRes.totalPrice / (costPriority ? 14000 : 60000);
            score -= frame.wheelbaseMm / 95;

            candidates.push({
              score,
              build: buildState,
              evalRes,
              frame,
              motor,
              prop,
              esc,
              power,
              fc,
              battery
            });
          }
        }
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    let best = candidates[0];

    // 파레토 지배 해 승격: 동일 기체 레이아웃·동등 이상 안전성 조건에서 더 저렴하고 비행시간도 더 긴 우월 조합이 있으면 자동 채택
    if (best && candidates.length > 1) {
      const bestPrice = best.evalRes.totalPrice;
      const bestHover = best.evalRes.hoverTimeMin || 0;
      const bestWarns = best.evalRes.warnings.length;
      const bestOptTwr = best.evalRes.twrStatus === "optimal";
      const bestTier = best.evalRes.regulation ? best.evalRes.regulation.tier : "";
      const dominators = candidates.filter((c) => {
        if (c === best) return false;
        if (c.frame.layoutType !== best.frame.layoutType) return false;
        if (c.evalRes.warnings.length > bestWarns) return false;
        if (bestOptTwr && c.evalRes.twrStatus !== "optimal") return false;
        if (bestTier && c.evalRes.regulation && c.evalRes.regulation.tier !== bestTier) return false;
        const cPrice = c.evalRes.totalPrice;
        const cHover = c.evalRes.hoverTimeMin || 0;
        return (
          cPrice <= bestPrice &&
          cHover >= bestHover &&
          (cPrice <= bestPrice * 0.97 || cHover >= bestHover + 0.8)
        );
      });
      if (dominators.length > 0) {
        dominators.sort((a, b) => {
          const aGain = ((a.evalRes.hoverTimeMin || 0) - bestHover) * 60000 + (bestPrice - a.evalRes.totalPrice);
          const bGain = ((b.evalRes.hoverTimeMin || 0) - bestHover) * 60000 + (bestPrice - b.evalRes.totalPrice);
          return bGain - aGain;
        });
        best = dominators[0];
      }
    }

    // 최선 조합이 전혀 없을 경우 최소한 호환 오류 없는 첫 조합 또는 기본 안전망
    if (!best) {
      const fallbackFrame = frames.find((f) => f.id === "frame_f260_dc") || frames[0];
      const fallbackSelected = {
        frame: fallbackFrame.id,
        motor: "motor_2306_cine",
        prop: "prop_5_3b",
        esc: exclude.esc ? null : "esc_4in1_45a",
        power: exclude.power ? null : "pwr_pdb_5v12v",
        fc: exclude.fc ? null : "fc_f405_std",
        battery: "bat_4s_4500",
        nav: navId,
        payload: payloadId
      };
      const fallbackScope = {};
      data.categories.forEach((c) => {
        fallbackScope[c.id] = (data.parts[c.id] || []).slice(0, 4).map((p) => p.id);
      });
      return {
        build: {
          purpose,
          windLevel,
          labor,
          customPayloadG,
          selected: fallbackSelected,
          excluded: exclude
        },
        allowedScope: fallbackScope,
        adaptations: []
      };
    }

    // 설계 자동 보정 사유(adaptations) 진단 — 사용자가 명시적으로 요구한 조건이 최종 결과에서 실제로 미충족된 경우만 안내
    const adaptations = [];
    const layoutNames = data.layoutLabels || {};
    const explicitFlags = s.explicit || {};
    const checkLayoutExplicit =
      typeof explicitFlags.layout === "boolean"
        ? explicitFlags.layout
        : layoutPref !== "auto" && layoutPref !== "quad_deadcat";
    const checkPropExplicit =
      typeof explicitFlags.propInch === "boolean" ? explicitFlags.propInch : targetPropInch > 0;
    const checkWeightExplicit =
      typeof explicitFlags.weightTarget === "boolean" ? explicitFlags.weightTarget : false;
    const loadClause =
      effectivePayloadG > 0
        ? `탑재 하중(${effectivePayloadG.toLocaleString()}g)과 `
        : "";

    if (checkLayoutExplicit && layoutPref !== "auto" && best.frame.layoutType !== layoutPref) {
      const reqName = layoutNames[layoutPref] || layoutPref;
      const actName = layoutNames[best.frame.layoutType] || best.frame.name;
      const hasRequestedValid = candidates.some((c) => c.frame.layoutType === layoutPref);
      const reasonText = hasRequestedValid
        ? `요청하신 ${reqName} 조합도 가능하나, 현재 비행시간·중량 제약에서 ${actName} 구조의 종합 호환·효율 점수가 더 높아 대체 제안했습니다.`
        : `요청하신 ${reqName} 프레임군에서는 ${loadClause}비행 조건(${windProfile.shortLabel}, 최소 TWR ${windProfile.minTwr.toFixed(1)})을 오류 없이 만족하는 조합이 없어, 호환 가능한 ${actName} 구조로 자동 보정했습니다.`;
      adaptations.push({
        kind: "layout",
        title: `기체 구조 자동 보정 (${reqName.split(" ")[0]} → ${actName.split(" ")[0]})`,
        detail: reasonText
      });
    }
    if (checkPropExplicit && targetPropInch > 0 && Math.abs(best.prop.diameterInch - targetPropInch) >= 2) {
      adaptations.push({
        kind: "prop",
        title: `프로펠러 치수 보정 (${targetPropInch}" 요청 → ${best.prop.diameterInch}" 적용)`,
        detail: `${loadClause}비행 조건(${windProfile.shortLabel}) 기준 호환 오류 없는 조합을 구성하기 위해 ${targetPropInch}인치 대신 ${best.prop.diameterInch}인치 프롭과 ${best.frame.name} 조합을 선정했습니다.`
      });
    }
    if (
      wantPropGuard &&
      !wantNoGuard &&
      best.evalRes &&
      best.evalRes.propGuard &&
      !best.evalRes.propGuard.active
    ) {
      adaptations.push({
        kind: "guard",
        title: "프로펠러 가드 미장착 안내 (기구 제약)",
        detail: `실내·안전 가드 조건이 요청되었으나 현재 하중·기체 구조(${best.frame.name})는 ${best.evalRes.propGuard.reason} 조건으로 가드를 장착할 수 없습니다.`
      });
    }
    if (best.evalRes && best.evalRes.cg && best.evalRes.cg.status === "warn") {
      adaptations.push({
        kind: "cg",
        title: `무게중심(CG) 편심 주의 (${best.evalRes.cg.offsetRatioPct}%)`,
        detail: `배터리 고정 허용범위(±${Math.round(best.evalRes.cg.maxSlideMm)}mm) 내에서 편심을 8% 이하로 완전히 상쇄하기 어렵습니다. 전방 장비 경량화 또는 후방 연장 배터리 트레이 사용을 권장합니다.`
      });
    }
    const wG = best.evalRes.totalWeightG;
    const weightMismatch =
      (weightTarget === "under250g" && wG > 250) ||
      (weightTarget === "under2kg" && wG > 2000) ||
      (weightTarget === "tier3" && (wG <= 2000 || wG > 7000)) ||
      (weightTarget === "tier2" && (wG <= 7000 || wG > 25000)) ||
      (weightTarget === "tier1" && wG <= 25000);
    if (checkWeightExplicit && weightMismatch) {
      const tierLabelMap = {
        under250g: "250g 이하(무자격)",
        under2kg: "2kg 이하(4종)",
        tier3: "3종(2~7kg)",
        tier2: "2종(7~25kg)",
        tier1: "1종(25kg 초과)"
      };
      const limitStr = tierLabelMap[weightTarget] || weightTarget;
      const detailReason =
        effectivePayloadG > 0
          ? `요청하신 임무 장비(${effectivePayloadG.toLocaleString()}g)와 추력 여유를 충족하는 현재 카탈로그 조합상 ${limitStr} 구간을 정확히 맞추기 어려워 ${wG.toLocaleString()}g 체급으로 조정했습니다.`
          : `현재 카탈로그 부품(무장비 기준)과 비행 조건(${windProfile.shortLabel}) 조합상 ${limitStr} 구간을 정확히 맞추기 어려워 ${wG.toLocaleString()}g 체급으로 조정했습니다.`;
      adaptations.push({
        kind: "weight",
        title: `목표 체급 보정 안내 (${limitStr} → ${wG.toLocaleString()}g)`,
        detail: detailReason
      });
    }
    if (s.customPayloadNote && customPayloadG > 0) {
      const matchedName = best.evalRes.selectedParts.payload ? best.evalRes.selectedParts.payload.name : null;
      adaptations.push({
        kind: "payload",
        title: matchedName
          ? `임무장비 부분 매칭 + 예측 중량(+${customPayloadG.toLocaleString()}g) 분리 반영`
          : `특수 임무장비 카탈로그 미등록 — 예측 중량(+${customPayloadG.toLocaleString()}g)만 반영`,
        detail: matchedName
          ? `요청하신 장비 중 일치하는 '${matchedName}'만 견적에 포함하고, 카탈로그에 없는 '${s.customPayloadNote}'은(는) 오주문 방지를 위해 임의 대체 없이 자체 탑재 예측 중량(+${customPayloadG.toLocaleString()}g)으로 분리 계산했습니다.`
          : `요청하신 '${s.customPayloadNote}'은(는) 현재 카탈로그에 일치 모델이 없어 오주문 방지를 위해 부품 견적에서 제외(0원)하고, 예측 중량(+${customPayloadG.toLocaleString()}g)만 이륙중량·TWR 계산에 반영했습니다.`
      });
    }

    // 동적 allowedScope 구성: 선정된 부품이 항상 0번("AI 추천") + 유사 체급 호환 대안 3~4개
    const sel = best.build.selected;
    const altFrames = [];
    for (const c of candidates) {
      if (!altFrames.includes(c.frame.id)) altFrames.push(c.frame.id);
      if (altFrames.length >= 4) break;
    }

    const bf = best.frame;
    const bm = best.motor;
    const bp = best.prop;
    const bb = best.battery;
    const bfc = best.fc;

    const scopeMotors = [bm.id];
    (index.motorsByFrame[bf.id] || []).forEach((m) => {
      if (!scopeMotors.includes(m.id)) scopeMotors.push(m.id);
    });

    const scopeProps = [bp.id];
    (index.propsByFrameMotor[`${bf.id}|${bm.id}`] || []).forEach((p) => {
      if (!scopeProps.includes(p.id)) scopeProps.push(p.id);
    });
    // 다른 대안 프레임용 프롭도 1~2개 추가해 프레임 변경 시 바로 비교 가능하도록 보완
    (data.parts.prop || []).forEach((p) => {
      if (scopeProps.length < 5 && Math.abs(p.diameterInch - bp.diameterInch) <= 2 && !scopeProps.includes(p.id)) {
        scopeProps.push(p.id);
      }
    });

    const scopeEscs = sel.esc ? [sel.esc] : [];
    (data.parts.esc || []).forEach((e) => {
      if (
        !scopeEscs.includes(e.id) &&
        !(e.escType === "4in1" && bf.motorCount > e.channels) &&
        e.maxCurrentA >= bm.maxCurrentA &&
        bb.cells >= e.minCells &&
        bb.cells <= e.maxCells
      ) {
        scopeEscs.push(e.id);
      }
    });

    const scopePowers = sel.power ? [sel.power] : [];
    (data.parts.power || []).forEach((p) => {
      if (
        !scopePowers.includes(p.id) &&
        bb.cells >= p.minCells &&
        bb.cells <= p.maxCells &&
        bm.maxCurrentA * bf.motorCount <= p.maxTotalCurrentA
      ) {
        scopePowers.push(p.id);
      }
    });

    const scopeFcs = sel.fc ? [sel.fc] : [];
    (data.parts.fc || []).forEach((f) => {
      if (!scopeFcs.includes(f.id) && f.maxMotorChannels >= bf.motorCount) {
        scopeFcs.push(f.id);
      }
    });

    const scopeBats = [bb.id];
    (data.parts.battery || []).forEach((b) => {
      if (!scopeBats.includes(b.id) && b.cells >= bm.minCells && b.cells <= bm.maxCells) {
        scopeBats.push(b.id);
      }
    });

    const scopeNavs = sel.nav ? [sel.nav] : [];
    (data.parts.nav || []).forEach((n) => {
      if (!scopeNavs.includes(n.id)) scopeNavs.push(n.id);
    });

    const scopePayloads = sel.payload ? [sel.payload] : [];
    (data.parts.payload || []).forEach((p) => {
      const refW = best.evalRes.selectedParts.payload ? best.evalRes.selectedParts.payload.weightG : effectivePayloadG;
      if (
        !scopePayloads.includes(p.id) &&
        Math.abs(p.weightG - refW) <= Math.max(400, refW * 1.1)
      ) {
        scopePayloads.push(p.id);
      }
    });

    return {
      build: best.build,
      allowedScope: {
        frame: altFrames.slice(0, 4),
        motor: scopeMotors.slice(0, 5),
        prop: scopeProps.slice(0, 5),
        esc: scopeEscs.slice(0, 4),
        power: scopePowers.slice(0, 4),
        fc: scopeFcs.slice(0, 4),
        battery: scopeBats.slice(0, 5),
        nav: scopeNavs.slice(0, 4),
        payload: scopePayloads.slice(0, 4)
      },
      adaptations
    };
  }

  function autoFixBuild(data, state) {
    const curEval = evaluateBuild(data, state);
    if (curEval.errors.length === 0) {
      return { ok: true, selected: { ...state.selected }, changes: [], evalResult: curEval };
    }

    const index = buildCatalogIndex(data);
    const curFrame = getPart(data, "frame", state.selected.frame) || data.parts.frame[0];
    const excluded = state.excluded || {};
    const windProfiles = data.windProfiles || {};
    const windLevel = windProfiles[state.windLevel] ? state.windLevel : "moderate";
    const baseWind = windProfiles[windLevel] || { minTwr: 2.0, optMaxTwr: 3.2, warnMaxTwr: 4.0 };

    function searchForFrame(frame) {
      const mList = index.motorsByFrame[frame.id] || [];
      const escs = excluded.esc
        ? [null]
        : (data.parts.esc || []).filter(
            (e) => e.escType === "individual" || (e.channels || 4) >= frame.motorCount
          );
      const fcs = excluded.fc
        ? [null]
        : (data.parts.fc || []).filter((f) => (f.maxMotorChannels || 4) >= frame.motorCount);
      const navPart = excluded.nav ? null : getPart(data, "nav", state.selected.nav);
      const payPart = excluded.payload ? null : getPart(data, "payload", state.selected.payload);

      let best = null;
      const optMidTwr = (baseWind.minTwr + baseWind.optMaxTwr) / 2;

      for (const motor of mList) {
        const key = `${frame.id}|${motor.id}`;
        const pList =
          (index.propsByFrameMotor && index.propsByFrameMotor[key]) ||
          (data.parts.prop || []).filter(
            (p) =>
              (!frame.fixedPropInch || Math.abs(p.diameterInch - frame.fixedPropInch) <= 0.15) &&
              p.diameterInch <= frame.maxPropInch &&
              p.diameterInch >= motor.minPropInch &&
              p.diameterInch <= motor.maxPropInch &&
              motor.allowedBlades.includes(p.blades) &&
              motor.shaftType === p.hubType
          );
        if (pList.length === 0) continue;

        // 현재 선택된 프로펠러가 호환되면 우선 후보
        const sortedProps = [...pList].sort((a, b) => {
          if (a.id === state.selected.prop) return -1;
          if (b.id === state.selected.prop) return 1;
          return b.diameterInch - a.diameterInch;
        });
        const prop = sortedProps[0];

        const validBats = (data.parts.battery || []).filter(
          (b) => b.cells >= motor.minCells && b.cells <= motor.maxCells
        );
        const totalPeakA = motor.maxCurrentA * frame.motorCount;

        for (const bat of validBats) {
          if (bat.maxDischargeC && bat.capacityMah) {
            const maxA = (bat.capacityMah / 1000) * bat.maxDischargeC;
            if (totalPeakA > maxA * 1.15) continue;
          }

          const compatEscs = excluded.esc
            ? [null]
            : escs.filter(
                (e) =>
                  bat.cells >= e.minCells &&
                  bat.cells <= e.maxCells &&
                  motor.maxCurrentA <= e.maxCurrentA
              );
          if (compatEscs.length === 0) continue;
          const esc =
            compatEscs.find((e) => e && e.id === state.selected.esc) ||
            compatEscs.sort((a, b) => a.price - b.price)[0];

          const compatPowers = excluded.power
            ? [null]
            : (data.parts.power || []).filter(
                (pw) =>
                  bat.cells >= pw.minCells &&
                  bat.cells <= pw.maxCells &&
                  totalPeakA <= pw.maxTotalCurrentA
              );
          if (!excluded.power && compatPowers.length === 0) continue;
          const power =
            compatPowers.find((pw) => pw && pw.id === state.selected.power) ||
            compatPowers.sort((a, b) => a.price - b.price)[0];

          const fc = excluded.fc
            ? null
            : fcs.find((f) => f && f.id === state.selected.fc) ||
              fcs.find((f) => f && (!f.requiresPmu || (power && power.forPixhawk))) ||
              fcs[0];
          if (!excluded.fc && !fc) continue;

          const candSelected = {
            ...state.selected,
            frame: frame.id,
            motor: motor.id,
            prop: prop.id,
            esc: esc ? esc.id : state.selected.esc,
            power: power ? power.id : state.selected.power,
            fc: fc ? fc.id : state.selected.fc,
            battery: bat.id,
            nav: navPart ? navPart.id : state.selected.nav,
            payload: payPart ? payPart.id : state.selected.payload
          };

          const ev = evaluateBuild(data, { ...state, selected: candSelected, excluded: { ...excluded } });
          if (ev.errors.length > 0) continue;

          let diffCount = 0;
          ["frame", "motor", "prop", "esc", "power", "fc", "battery"].forEach((k) => {
            if (candSelected[k] !== state.selected[k]) diffCount += 1;
          });

          const twrPenalty = ev.twr !== null ? Math.abs(ev.twr - optMidTwr) * 15 : 50;
          const warnPenalty = ev.warnings.length * 12;
          const cgPenalty = ev.cg && ev.cg.status === "warn" ? 300 + ev.cg.offsetRatioPct * 10 : ev.cg ? ev.cg.offsetRatioPct * 4 : 0;
          const score = 1000 - diffCount * 60 - twrPenalty - warnPenalty - cgPenalty + (ev.hoverTimeMin || 0) * 0.5;

          if (!best || score > best.score) {
            best = { score, selected: candSelected, evalResult: ev };
          }
        }
      }
      return best;
    }

    let winner = searchForFrame(curFrame);
    if (!winner) {
      for (const f of data.parts.frame) {
        if (f.id === curFrame.id) continue;
        const cand = searchForFrame(f);
        if (cand && (!winner || cand.score > winner.score)) {
          winner = cand;
        }
      }
    }

    if (!winner) {
      return { ok: false, selected: { ...state.selected }, changes: [], evalResult: curEval };
    }

    const changes = [];
    data.categories.forEach((c) => {
      if (state.selected[c.id] !== winner.selected[c.id]) {
        const fromP = getPart(data, c.id, state.selected[c.id]);
        const toP = getPart(data, c.id, winner.selected[c.id]);
        changes.push({
          catId: c.id,
          label: c.label.replace(/^\d+\.\s*/, "").split(" (")[0],
          fromName: fromP ? fromP.name : "미선택",
          toName: toP ? toP.name : "미선택"
        });
      }
    });

    return { ok: true, selected: winner.selected, excluded: { ...excluded }, changes, evalResult: winner.evalResult };
  }

  /**
   * 무게중심(CG) 편심 초과(>8%) 시 배터리 고정 한계(±10~14% WB) 내에서
   * 균형이 맞는 배터리·동력계·프레임 조합을 우선 탐색해 대체안을 제안합니다.
   */
  function autoBalanceBuild(data, state) {
    const curEval = evaluateBuild(data, state);
    if (curEval.errors.length > 0 || !curEval.cg || curEval.cg.status !== "warn") {
      return { ok: true, selected: { ...state.selected }, changes: [], evalResult: curEval, frameChanged: false };
    }

    const index = buildCatalogIndex(data);
    const curFrame = getPart(data, "frame", state.selected.frame) || data.parts.frame[0];
    const excluded = state.excluded || {};
    const windProfiles = data.windProfiles || {};
    const windLevel = windProfiles[state.windLevel] ? state.windLevel : "moderate";
    const baseWind = windProfiles[windLevel] || { minTwr: 2.0, optMaxTwr: 3.2, warnMaxTwr: 4.0 };
    const optMidTwr = (baseWind.minTwr + baseWind.optMaxTwr) / 2;
    const navPart = excluded.nav ? null : getPart(data, "nav", state.selected.nav);
    const payPart = excluded.payload ? null : getPart(data, "payload", state.selected.payload);

    function searchBalancedOnFrame(frame) {
      const mList = index.motorsByFrame[frame.id] || [];
      const escs = excluded.esc
        ? [null]
        : (data.parts.esc || []).filter(
            (e) => e.escType === "individual" || (e.channels || 4) >= frame.motorCount
          );
      const fcs = excluded.fc
        ? [null]
        : (data.parts.fc || []).filter((f) => (f.maxMotorChannels || 4) >= frame.motorCount);
      let best = null;

      for (const motor of mList) {
        const key = `${frame.id}|${motor.id}`;
        const pList = (index.propsByFrameMotor && index.propsByFrameMotor[key]) || [];
        if (pList.length === 0) continue;

        const sortedProps = [...pList].sort((a, b) => {
          if (a.id === state.selected.prop) return -1;
          if (b.id === state.selected.prop) return 1;
          return b.diameterInch - a.diameterInch;
        });
        const prop = sortedProps[0];

        const validBats = (data.parts.battery || []).filter(
          (b) => b.cells >= motor.minCells && b.cells <= motor.maxCells
        );
        const totalPeakA = motor.maxCurrentA * frame.motorCount;

        for (const bat of validBats) {
          if (bat.maxDischargeC && bat.capacityMah) {
            const maxA = (bat.capacityMah / 1000) * bat.maxDischargeC;
            if (totalPeakA > maxA * 1.15) continue;
          }

          const compatEscs = excluded.esc
            ? [null]
            : escs.filter(
                (e) => bat.cells >= e.minCells && bat.cells <= e.maxCells && motor.maxCurrentA <= e.maxCurrentA
              );
          if (compatEscs.length === 0) continue;
          const esc =
            compatEscs.find((e) => e && e.id === state.selected.esc) ||
            compatEscs.sort((a, b) => a.price - b.price)[0];

          const compatPowers = excluded.power
            ? [null]
            : (data.parts.power || []).filter(
                (pw) => bat.cells >= pw.minCells && bat.cells <= pw.maxCells && totalPeakA <= pw.maxTotalCurrentA
              );
          if (!excluded.power && compatPowers.length === 0) continue;
          const power =
            compatPowers.find((pw) => pw && pw.id === state.selected.power) ||
            compatPowers.sort((a, b) => a.price - b.price)[0];

          const fc = excluded.fc
            ? null
            : fcs.find((f) => f && f.id === state.selected.fc) ||
              fcs.find((f) => f && (!f.requiresPmu || (power && power.forPixhawk))) ||
              fcs[0];
          if (!excluded.fc && !fc) continue;

          const candSelected = {
            ...state.selected,
            frame: frame.id,
            motor: motor.id,
            prop: prop.id,
            esc: esc ? esc.id : state.selected.esc,
            power: power ? power.id : state.selected.power,
            fc: fc ? fc.id : state.selected.fc,
            battery: bat.id,
            nav: navPart ? navPart.id : state.selected.nav,
            payload: payPart ? payPart.id : state.selected.payload
          };

          const ev = evaluateBuild(data, { ...state, selected: candSelected, excluded: { ...excluded } });
          if (ev.errors.length > 0 || !ev.cg || ev.cg.status !== "ok") continue;

          let diffCount = 0;
          ["frame", "motor", "prop", "esc", "power", "fc", "battery"].forEach((k) => {
            if (candSelected[k] !== state.selected[k]) diffCount += 1;
          });

          const twrPenalty = ev.twr !== null ? Math.abs(ev.twr - optMidTwr) * 18 : 50;
          const cgScore = Math.max(0, 8.0 - ev.cg.offsetRatioPct) * 14;
          const sameLayoutBonus = frame.layoutType === curFrame.layoutType ? 120 : 0;
          const wbJumpPenalty = Math.abs((frame.wheelbaseMm || 0) - (curFrame.wheelbaseMm || 0)) * 0.25;
          const score = 1000 - diffCount * 65 + cgScore + sameLayoutBonus - wbJumpPenalty - twrPenalty;

          if (!best || score > best.score) {
            best = { score, selected: candSelected, evalResult: ev };
          }
        }
      }
      return best;
    }

    let winner = searchBalancedOnFrame(curFrame);
    if (!winner) {
      for (const f of data.parts.frame) {
        if (f.id === curFrame.id) continue;
        const cand = searchBalancedOnFrame(f);
        if (cand && (!winner || cand.score > winner.score)) {
          winner = cand;
        }
      }
    }

    if (!winner) {
      return { ok: false, selected: { ...state.selected }, changes: [], evalResult: curEval, frameChanged: false };
    }

    const changes = [];
    data.categories.forEach((c) => {
      if (state.selected[c.id] !== winner.selected[c.id]) {
        const fromP = getPart(data, c.id, state.selected[c.id]);
        const toP = getPart(data, c.id, winner.selected[c.id]);
        changes.push({
          catId: c.id,
          label: c.label.replace(/^\d+\.\s*/, "").split(" (")[0],
          fromName: fromP ? fromP.name : "미선택",
          toName: toP ? toP.name : "미선택"
        });
      }
    });

    return {
      ok: true,
      selected: winner.selected,
      excluded: { ...excluded },
      changes,
      evalResult: winner.evalResult,
      frameChanged: winner.selected.frame !== state.selected.frame
    };
  }

  /**
   * AI 기체 용도 전환(Retrofit / 개조 매칭):
   * 기존 보유 기체(baseState)에서 사용자가 잠근 부품(lockedCats)은 그대로 유지하면서
   * 새로운 임무(targetSpec)에 맞는 최소 교체·최소 비용 조합을 탐색합니다.
   * 잠긴 부품으로 새 임무가 물리적으로 불가하면 feasible: false와 원인을 반환합니다.
   */
  function solveRetrofitBuild(data, baseState, lockedCats, targetSpec) {
    const locks = lockedCats || { frame: true };
    const s = targetSpec || {};
    const index = buildCatalogIndex(data);
    const baseSel = (baseState && baseState.selected) || {};
    const baseExcl = (baseState && baseState.excluded) || {};

    // 0. 기준 기체 성능 먼저 계산 (비행시간 급감 방지 및 Before/After 비교용)
    const baseEval = evaluateBuild(data, {
      purpose: (baseState && baseState.purpose) || "nonprofit",
      windLevel: (baseState && baseState.windLevel) || "moderate",
      labor: "diy",
      propGuard: Boolean(baseState && baseState.propGuard),
      customPayloadG: Math.max(0, Number(baseState && baseState.customPayloadG) || 0),
      selected: { ...baseSel },
      excluded: { ...baseExcl }
    });
    const baseHoverMin = Number(baseEval.hoverTimeMin) || 0;
    const baseMetrics = {
      weightG: baseEval.totalWeightG || 0,
      twr: baseEval.twr || null,
      hoverTimeMin: baseEval.hoverTimeMin || null,
      tier: baseEval.regulation ? baseEval.regulation.tier : "-"
    };

    const mission = s.mission || "cinematic";
    const priority = s.retrofitPriority || "balanced"; // balanced | flight_time | cost | thrust
    const windLevel =
      priority === "thrust"
        ? "strong"
        : data.windProfiles && data.windProfiles[s.windLevel]
        ? s.windLevel
        : (baseState && baseState.windLevel) || "moderate";
    const windProfile = data.windProfiles[windLevel];
    const wantNoGuard = Boolean(s.wantNoGuard);
    const wantPropGuard = wantNoGuard ? false : Boolean(s.wantPropGuard || windLevel === "calm" || s.indoorNoGps);
    const flightTimeGoal = priority === "flight_time" ? "long" : s.flightTimeGoal || "standard";
    const weightTarget = s.weightTarget || "any";
    const purpose = s.purpose === "commercial" ? "commercial" : (baseState && baseState.purpose) || "nonprofit";
    const rawCustomPayloadG = Math.max(0, Number(s.customPayloadG) || 0);
    const rawTargetPayloadG = Math.max(0, Number(s.targetPayloadG) || 0);
    const explicitMinHover = Math.max(0, Number(s.minFlightTimeMin) || 0);

    // 실사용 최소 비행시간 하한선 (비행시간 1/7 급감 차단, 단 기준 기체 자체가 10분 미만인 대형 방제·물류 기체는 기준의 90% 하한 허용)
    const rawMissionFloor =
      mission === "action_chase" || mission === "ultra_light" || weightTarget === "under250g"
        ? 6
        : mission === "inspection" || mission === "heavy_lift" || mission === "long_range"
        ? 10
        : 8;
    const missionFloor =
      baseHoverMin > 0 && baseHoverMin < rawMissionFloor
        ? Math.max(6, Math.round(baseHoverMin * 0.9 * 10) / 10)
        : rawMissionFloor;
    const baseProtectFloor =
      mission === "action_chase" || mission === "ultra_light" || weightTarget === "under250g" || baseHoverMin <= 0
        ? 0
        : Math.min(14, Math.round(baseHoverMin * 0.55 * 10) / 10);
    const hardMinHover = Math.max(missionFloor, baseProtectFloor);
    const targetFlightMin =
      explicitMinHover > 0
        ? explicitMinHover
        : flightTimeGoal === "long"
        ? Math.max(18, Math.round(baseHoverMin))
        : Math.max(hardMinHover + 2, Math.round(baseHoverMin * 0.85));

    const exclude = {
      esc: locks.esc ? Boolean(baseExcl.esc) : Boolean(s.exclude && s.exclude.esc),
      power: locks.power ? Boolean(baseExcl.power) : Boolean(s.exclude && s.exclude.power),
      fc: locks.fc ? Boolean(baseExcl.fc) : Boolean(s.exclude && s.exclude.fc),
      nav: locks.nav ? Boolean(baseExcl.nav) : Boolean(s.exclude && s.exclude.nav),
      payload: locks.payload ? Boolean(baseExcl.payload) : Boolean(s.exclude && s.exclude.payload)
    };

    const payloadId = locks.payload
      ? baseExcl.payload
        ? null
        : baseSel.payload || null
      : selectPayloadId(data, { ...s, targetPayloadG: rawTargetPayloadG }, exclude);
    if (!payloadId) exclude.payload = true;

    const idealNavId = selectNavId(s, exclude);
    const baseNavPart = !baseExcl.nav && baseSel.nav ? getPart(data, "nav", baseSel.nav) : null;
    const baseHasGps = Boolean(
      baseNavPart &&
        baseNavPart.id !== "nav_elrs_only" &&
        /gps|m10|rtk|gnss/i.test(baseNavPart.id + " " + baseNavPart.name)
    );
    const needGpsNav = !exclude.nav && !s.indoorNoGps;
    const needHighGradeNav =
      mission === "inspection" || mission === "heavy_lift" || mission === "ultra_heavy";
    const baseIsHighGradeNav = Boolean(
      baseNavPart && /rtk|dual/i.test(baseNavPart.id + " " + baseNavPart.name)
    );
    const canKeepBaseNav =
      !exclude.nav &&
      Boolean(baseNavPart) &&
      (!needGpsNav || baseHasGps) &&
      (!needHighGradeNav || baseIsHighGradeNav) &&
      (!s.indoorNoGps || !baseHasGps);
    const navId = locks.nav
      ? baseExcl.nav
        ? null
        : baseSel.nav || null
      : exclude.nav
      ? null
      : canKeepBaseNav
      ? baseNavPart.id
      : idealNavId;

    const chosenPayWeight = payloadId ? (getPart(data, "payload", payloadId)?.weightG || 0) : 0;
    const customPayloadG = locks.payload
      ? Math.max(0, Number(baseState && baseState.customPayloadG) || 0)
      : rawCustomPayloadG > 0
      ? rawCustomPayloadG
      : !payloadId && rawTargetPayloadG > 0
      ? rawTargetPayloadG
      : rawTargetPayloadG > 0 && rawTargetPayloadG > chosenPayWeight + 150
      ? Math.round(rawTargetPayloadG - chosenPayWeight)
      : 0;

    const framesPool = locks.frame
      ? [getPart(data, "frame", baseSel.frame)].filter(Boolean)
      : data.parts.frame || [];
    const batteriesPool = locks.battery
      ? [getPart(data, "battery", baseSel.battery)].filter(Boolean)
      : data.parts.battery || [];

    const baseFcPart = !baseExcl.fc && baseSel.fc ? getPart(data, "fc", baseSel.fc) : null;
    const baseEscPart = !baseExcl.esc && baseSel.esc ? getPart(data, "esc", baseSel.esc) : null;
    const basePowerPart = !baseExcl.power && baseSel.power ? getPart(data, "power", baseSel.power) : null;

    const wpMinTwr = Number(windProfile && windProfile.minTwr) || 2.0;
    const wpMaxTwr = Number(windProfile && (windProfile.optMaxTwr || windProfile.maxTwr)) || 3.4;
    const optMidTwr = priority === "thrust" ? (wpMinTwr + wpMaxTwr) / 2 + 0.35 : (wpMinTwr + wpMaxTwr) / 2;

    let best = null;
    let bestShortHover = null; // 호환은 되지만 비행시간 하한 미달인 최선 후보(원인 안내용)

    for (const frame of framesPool) {
      const allMotors = index.motorsByFrame[frame.id] || [];
      const motorsPool = locks.motor
        ? allMotors.filter((m) => m.id === baseSel.motor)
        : allMotors;
      if (motorsPool.length === 0) continue;

      for (const motor of motorsPool) {
        const allProps = index.propsByFrameMotor[`${frame.id}|${motor.id}`] || [];
        const propsPool = locks.prop
          ? allProps.filter((p) => p.id === baseSel.prop)
          : allProps;
        if (propsPool.length === 0) continue;

        for (const prop of propsPool) {
          for (const battery of batteriesPool) {
            if (battery.cells < motor.minCells || battery.cells > motor.maxCells) continue;

            // 잠금되지 않은 전장(FC/ESC/Power)도 기존 부품이 호환되면 우선 재사용(불필요한 교체 방지)
            let fc = null;
            if (!exclude.fc) {
              if (locks.fc) {
                fc = getPart(data, "fc", baseSel.fc);
              } else if (
                baseFcPart &&
                (!baseFcPart.maxMotors || baseFcPart.maxMotors >= frame.motorCount) &&
                (!frame.fcMount || !baseFcPart.mount || baseFcPart.mount === frame.fcMount || frame.fcMount === "any")
              ) {
                fc = baseFcPart;
              } else {
                fc = pickBestFc(data, frame, mission);
              }
              if (!fc) continue;
            }

            let esc = null;
            if (!exclude.esc) {
              const reqAmp = (motor.maxCurrentA || 20) * 1.15;
              const baseEscOk =
                baseEscPart &&
                battery.cells >= (baseEscPart.minCells || 2) &&
                battery.cells <= (baseEscPart.maxCells || 12) &&
                (baseEscPart.maxCurrentA || 0) >= reqAmp &&
                (baseEscPart.type !== "4in1" || frame.motorCount === 4);
              if (locks.esc) {
                esc = getPart(data, "esc", baseSel.esc);
              } else if (baseEscOk) {
                esc = baseEscPart;
              } else {
                esc = pickBestEsc(data, frame, motor, battery, 1.15);
              }
              if (!esc) continue;
            }

            let power = null;
            if (!exclude.power) {
              const totalReqA = (motor.maxCurrentA || 20) * frame.motorCount;
              const basePowerOk =
                basePowerPart &&
                battery.cells >= (basePowerPart.minCells || 2) &&
                battery.cells <= (basePowerPart.maxCells || 14) &&
                (basePowerPart.maxTotalCurrentA || basePowerPart.maxCurrentA || 999) >= totalReqA * 0.7;
              if (locks.power) {
                power = getPart(data, "power", baseSel.power);
              } else if (basePowerOk) {
                power = basePowerPart;
              } else {
                power = pickBestPower(data, frame, motor, battery, fc, exclude.esc);
              }
              if (!power) continue;
            }

            const selected = {
              frame: frame.id,
              motor: motor.id,
              prop: prop.id,
              esc: esc ? esc.id : baseSel.esc || null,
              power: power ? power.id : baseSel.power || null,
              fc: fc ? fc.id : baseSel.fc || null,
              battery: battery.id,
              nav: navId || baseSel.nav || null,
              payload: payloadId || baseSel.payload || null
            };

            const pgProbe = evaluatePropGuard(frame, prop, true);
            const baseHadGuard = Boolean(baseEval.propGuard && baseEval.propGuard.active && baseEval.propGuard.mode === "detachable");
            const autoGuardOn =
              !wantNoGuard &&
              !frame.hasIntegratedGuard &&
              pgProbe.mode === "detachable" &&
              !pgProbe.interference &&
              (wantPropGuard || (baseHadGuard && windLevel === "calm"));
            const candState = {
              purpose,
              windLevel,
              labor: "diy",
              propGuard: autoGuardOn,
              customPayloadG,
              selected,
              excluded: exclude
            };
            const evalRes = evaluateBuild(data, candState);
            if (evalRes.errors.length > 0) continue;

            const hoverMin = evalRes.hoverTimeMin !== null ? evalRes.hoverTimeMin : 0;
            if (hoverMin < hardMinHover) {
              if (!bestShortHover || hoverMin > bestShortHover.hoverMin) {
                bestShortHover = { hoverMin, evalResult: evalRes };
              }
              continue;
            }

            // 재사용 부품 개수 + 개조 추가 비용 계산
            let reuseCount = 0;
            let newPartsCost = 0;
            data.categories.forEach((c) => {
              const cid = c.id;
              const isEx = c.skippable && exclude[cid];
              if (isEx) return;
              const wasEx = c.skippable && baseExcl[cid];
              if (!wasEx && selected[cid] && selected[cid] === baseSel[cid]) {
                reuseCount += 1;
              } else if (selected[cid]) {
                const pObj = getPart(data, cid, selected[cid]);
                if (pObj) {
                  const lt = getQtyAndUnit(cid, pObj, frame.motorCount);
                  newPartsCost += lt.price;
                }
              }
            });

            // 우선순위별 가중치: 비행시간 급감을 막고 실용적인 개조안을 최우선 선정
            const reuseW = priority === "cost" ? 130 : priority === "flight_time" ? 45 : priority === "portability" ? 40 : 75;
            const costDiv = priority === "cost" ? 24000 : priority === "flight_time" ? 130000 : priority === "portability" ? 90000 : 60000;
            const hoverW = priority === "flight_time" ? 30 : priority === "cost" ? 11 : priority === "portability" ? 13 : 17;

            let score = 1000 + reuseCount * reuseW - newPartsCost / costDiv;
            score += Math.min(hoverMin, 48) * hoverW;

            // 휴대성·접이식·소형화 우선순위 반영 (접이식 프레임은 수납 시 휠베이스 약 55% 축소 효과 반영)
            if (priority === "portability" || s.preferFoldable) {
              const isFoldableFrame = /접이식|폴더블|폴딩|fold/i.test(
                `${frame.name || ""} ${(frame.detail && frame.detail.dims) || ""} ${(frame.detail && frame.detail.pros) || ""}`
              );
              const isFoldableProp = /접이식|폴더블|폴딩|fold/i.test(
                `${prop.name || ""} ${prop.summary || ""} ${(prop.detail && prop.detail.dims) || ""}`
              );
              if (isFoldableFrame) score += 520;
              if (isFoldableProp) score += 90;
              const effectiveWb = frame.wheelbaseMm
                ? isFoldableFrame
                  ? frame.wheelbaseMm * 0.55
                  : frame.wheelbaseMm
                : 0;
              if (effectiveWb) score -= effectiveWb * 0.4;
              score -= evalRes.totalWeightG * 0.08;
            }
            if (s.targetPropInch > 0 && frame.maxPropInch) {
              score -= Math.abs(frame.maxPropInch - s.targetPropInch) * 25;
            }

            // 명시적/목표 비행시간 미달 페널티
            if (hoverMin < targetFlightMin) {
              score -= (targetFlightMin - hoverMin) * (explicitMinHover > 0 ? 45 : 22);
            } else if (explicitMinHover > 0) {
              score += 180;
            }

            // 기준 기체 대비 비행시간 급감 페널티
            if (baseHoverMin > 0 && hoverMin < baseHoverMin * 0.8 && mission !== "action_chase") {
              score -= (baseHoverMin * 0.8 - hoverMin) * 26;
            }

            if (evalRes.twr !== null) {
              score -= Math.abs(evalRes.twr - optMidTwr) * (priority === "thrust" ? 40 : 22);
            }
            if (weightTarget === "under250g") {
              score += evalRes.totalWeightG <= 250 ? 450 : -1200;
            } else if (weightTarget === "under2kg") {
              score += evalRes.totalWeightG <= 2000 ? 300 : -700;
            } else if (weightTarget === "under7kg") {
              score += evalRes.totalWeightG <= 7000 ? 250 : -500;
            }
            if (wantNoGuard && frame.hasIntegratedGuard) {
              score -= 550;
            } else if (wantPropGuard) {
              if (frame.hasIntegratedGuard || autoGuardOn) score += 220;
            }
            if (evalRes.cg && evalRes.cg.status === "warn") {
              score -= 480 + (evalRes.cg.offsetRatioPct - 8.0) * 60;
            } else if (evalRes.cg && evalRes.cg.offsetRatioPct <= 4.0) {
              score += 45;
            }
            score -= evalRes.warnings.length * 24;

            if (Number.isFinite(score) && (!best || score > best.score)) {
              best = { score, state: candState, evalResult: evalRes };
            }
          }
        }
      }
    }

    if (!best) {
      const lockedNames = data.categories
        .filter((c) => locks[c.id])
        .map((c) => c.label.replace(/^\d+\.\s*/, "").split(" (")[0]);
      const frameObj = getPart(data, "frame", baseSel.frame);
      let reason = "";
      if (bestShortHover) {
        reason = `현재 고정된 조건(${lockedNames.join(", ") || "없음"})으로 새 임무를 구성하면 최대 비행시간이 ${bestShortHover.hoverMin.toFixed(1)}분에 그쳐 실사용 기준(${hardMinHover}분 이상)을 충족하지 못합니다. 프레임 또는 배터리 잠금을 해제하거나 임무 중량을 줄여 다시 분석해 보세요.`;
      } else if (locks.frame && frameObj) {
        reason = `현재 고정된 프레임(${frameObj.name} · 최대 프롭 ${frameObj.maxPropInch}") 및 잠금 부품(${lockedNames.join(", ")}) 조건으로는 새 임무의 추력·전압·하중 안전 기준을 충족할 수 없습니다. 프레임 또는 동력계 잠금을 해제하고 다시 시도해 보세요.`;
      } else {
        reason = `현재 잠금 조건(${lockedNames.join(", ")})으로는 새 임무의 호환·추력·비행시간 기준을 충족하는 조합이 없습니다. 일부 잠금을 해제해 주세요.`;
      }
      return {
        feasible: false,
        reason,
        lockedNames,
        baseMetrics,
        priority,
        hardMinHover,
        keptItems: [],
        newItems: [],
        retrofitCost: 0,
        fullBuildCost: 0,
        savedCost: 0
      };
    }

    const frame = best.evalResult.selectedParts.frame;
    const keptItems = [];
    const newItems = [];
    let retrofitCost = 0;
    let savedCost = 0;

    data.categories.forEach((c) => {
      const cid = c.id;
      const catLabel = c.label.replace(/^\d+\.\s*/, "").split(" (")[0];
      const isEx = c.skippable && best.state.excluded[cid];
      if (isEx) return;
      const partObj = getPart(data, cid, best.state.selected[cid]);
      if (!partObj) return;
      const lt = getQtyAndUnit(cid, partObj, frame.motorCount);
      const qty = lt.qty;
      const unit = qty > 1 ? "EA" : "SET";
      const subtotal = lt.price;
      const unitPrice = qty > 0 ? Math.round(subtotal / qty) : subtotal;
      const wasEx = c.skippable && baseExcl[cid];
      const isSame = !wasEx && best.state.selected[cid] === baseSel[cid];

      if (isSame) {
        keptItems.push({
          catId: cid,
          catLabel,
          part: partObj,
          qty,
          unit,
          savedSubtotal: subtotal,
          locked: Boolean(locks[cid])
        });
        savedCost += subtotal;
      } else {
        const prevPart = !wasEx && baseSel[cid] ? getPart(data, cid, baseSel[cid]) : null;
        newItems.push({
          catId: cid,
          catLabel,
          part: partObj,
          prevName: prevPart ? prevPart.name : "미장착",
          qty,
          unit,
          unitPrice,
          subtotal
        });
        retrofitCost += subtotal;
      }
    });

    // 개조 결과 탈부착 프로펠러 가드 신규 추가 또는 유지 반영
    const winPg = best.evalResult && best.evalResult.propGuard;
    const basePg = baseEval && baseEval.propGuard;
    if (winPg && winPg.mode === "detachable" && winPg.active && winPg.price > 0) {
      const sameGuard = Boolean(basePg && basePg.mode === "detachable" && basePg.active && basePg.propInch === winPg.propInch);
      if (sameGuard) {
        keptItems.push({
          catId: "propGuard",
          catLabel: "안전 옵션",
          part: { name: `탈부착 프로펠러 가드 링 세트 (${winPg.propInch}" · 4EA)` },
          qty: 1,
          unit: "SET",
          savedSubtotal: winPg.price,
          locked: false
        });
        savedCost += winPg.price;
      } else {
        newItems.push({
          catId: "propGuard",
          catLabel: "안전 옵션",
          part: { name: `탈부착 프로펠러 가드 링 세트 (${winPg.propInch}" · 4EA)` },
          prevName: "미장착",
          qty: 1,
          unit: "SET",
          unitPrice: winPg.price,
          subtotal: winPg.price
        });
        retrofitCost += winPg.price;
      }
    }

    const fullBuildCost = retrofitCost + savedCost;
    let guardNote = "";
    if (wantPropGuard && winPg && !winPg.active) {
      guardNote = locks.frame
        ? `실내·안전 가드 조건이 요청되었으나 현재 고정된 프레임은 가드 장착이 불가합니다(${winPg.reason}). 가드 기체로 전환하려면 프레임 잠금을 해제해 보세요.`
        : `현재 조합은 기구상 프로펠러 가드 장착이 불가합니다(${winPg.reason}).`;
    }
    let portabilityNote = "";
    if (priority === "portability" || s.preferFoldable) {
      const winFrame = best.evalResult && best.evalResult.selectedParts ? best.evalResult.selectedParts.frame : null;
      const winIsFoldable = winFrame
        ? /접이식|폴더블|폴딩|fold/i.test(`${winFrame.name || ""} ${(winFrame.detail && winFrame.detail.dims) || ""} ${(winFrame.detail && winFrame.detail.pros) || ""}`)
        : false;
      if (!winIsFoldable) {
        portabilityNote = locks.frame
          ? "프레임이 잠겨 있어 접이식 프레임으로 교체할 수 없습니다. 접이식 기체로 바꾸려면 프레임 잠금을 해제하고 다시 분석해 보세요."
          : "현재 체급·호환 조건에 맞는 접이식 프레임이 카탈로그에 없어 기존 비접이식 프레임을 유지했습니다.";
      }
    }
    let roiNote = "";
    const hoverGainMin = (best.evalResult.hoverTimeMin || 0) - baseHoverMin;
    if (retrofitCost > 0 && fullBuildCost > 0) {
      const ratioPct = Math.round((retrofitCost / fullBuildCost) * 100);
      if (ratioPct >= 55) {
        roiNote = `개조 비용이 신규 기체 구매가의 ${ratioPct}%에 달합니다. 예산 효율을 위해 신규 기체 도입과 비교해 보세요.`;
      } else if (priority === "flight_time" && hoverGainMin > 0.1 && retrofitCost / hoverGainMin >= 100000) {
        const costPerMin = Math.round(retrofitCost / hoverGainMin);
        roiNote = `비행시간 +${hoverGainMin.toFixed(1)}분 증가에 ${retrofitCost.toLocaleString()}원(분당 약 ${costPerMin.toLocaleString()}원)이 소요됩니다. 투자 대비 효용을 고려해 배터리 단독 교체나 조건 조정도 검토해 보세요.`;
      }
    }
    return {
      feasible: true,
      build: best.state,
      evalResult: best.evalResult,
      baseMetrics,
      priority,
      hardMinHover,
      targetFlightMin,
      keptItems,
      newItems,
      retrofitCost,
      fullBuildCost,
      savedCost,
      guardNote,
      portabilityNote,
      roiNote,
      customPayloadG: best.state.customPayloadG,
      customPayloadNote: s.customPayloadNote || ""
    };
  }

  /**
   * 국내 드론 전문업체 조립 시세의 약 70% 선 + 다축(6~8모터) 공임 가산 + 항공안전법 연동 인허가 대행비 산출
   */
  function computeDynamicLaborOptions(data, frame, totalWeightG, purpose) {
    const wb = frame ? Number(frame.wheelbaseMm) || 0 : 0;
    const mc = frame ? Number(frame.motorCount) || 4 : 4;
    const wt = Math.max(0, Number(totalWeightG) || 0);
    const isComm = purpose === "commercial";

    let tierLabel = "초경량(250g↓)";
    let rtfBase = 100000;
    let arfBase = 50000;
    if (wt > 25000) {
      tierLabel = "1종 초대형";
      rtfBase = 560000;
      arfBase = 280000;
    } else if (wt > 7000) {
      tierLabel = "2종 대형";
      rtfBase = 350000;
      arfBase = 180000;
    } else if (wt > 2000) {
      tierLabel = "3종 중형";
      rtfBase = 160000;
      arfBase = 80000;
    } else if (wt > 250) {
      tierLabel = "4종 소형";
      rtfBase = 100000;
      arfBase = 50000;
    }

    const rtfAxisAdd = mc >= 8 ? 60000 : mc >= 6 ? 30000 : 0;
    const arfAxisAdd = mc >= 8 ? 30000 : mc >= 6 ? 20000 : 0;
    const axisLabel = mc >= 6 ? ` · ${mc}모터 다축 가산` : "";

    let regAdd = 0;
    let regNote = "비영리 2kg 이하 신고 면제(대행비 0원)";
    if (wt > 25000) {
      regAdd = 350000;
      regNote = "1종 안전성인증 실비 22만 + 서류대행 13만";
    } else if (wt > 7000) {
      regAdd = 100000;
      regNote = "2종 기체신고·비행승인 서류 대행(+10만)";
    } else if (wt > 2000) {
      regAdd = 70000;
      regNote = "3종 기체신고·제원표 작성 대행(+7만)";
    } else if (isComm) {
      regAdd = 50000;
      regNote = "영리 기체신고 서류 대행(+5만)";
    }

    const rtfPrice = rtfBase + rtfAxisAdd;
    const arfPrice = arfBase + arfAxisAdd;

    return (data.laborOptions || []).map((opt) => {
      if (opt.id === "turnkey_reg") {
        return {
          ...opt,
          price: rtfPrice + regAdd,
          calcTag: `${tierLabel}${axisLabel} · ${regNote}`
        };
      }
      if (opt.id === "rtf") {
        return {
          ...opt,
          price: rtfPrice,
          calcTag: `${tierLabel} 조립 기준${rtfAxisAdd ? ` + ${mc}모터(+${(rtfAxisAdd / 10000)}만)` : ""}`
        };
      }
      if (opt.id === "barebone") {
        return {
          ...opt,
          price: arfPrice,
          calcTag: `${tierLabel} 반조립 기준${arfAxisAdd ? ` + ${mc}모터(+${(arfAxisAdd / 10000)}만)` : ""}`
        };
      }
      return {
        ...opt,
        price: 0,
        calcTag: "조립 공임 없음"
      };
    });
  }

  /**
   * 실전 운용 환경(기온·풍속·비행 패턴·배터리 팩 수) 기반 비행시간 및 RTH 안전 운용반경 시뮬레이션
   */
  function simulateFieldMission(evalResult, envOpts) {
    const opts = envOpts || {};
    const tempC = Number.isFinite(Number(opts.tempC)) ? Number(opts.tempC) : 20;
    const windMs = Math.max(0, Number.isFinite(Number(opts.windMs)) ? Number(opts.windMs) : 5);
    const flightMode = ["hover", "cruise", "fast"].includes(opts.flightMode) ? opts.flightMode : "cruise";
    const batteryPacks = Math.max(1, Math.min(8, Math.round(Number(opts.batteryPacks) || 1)));

    const baseHoverMin = evalResult && Number(evalResult.hoverTimeMin) > 0 ? Number(evalResult.hoverTimeMin) : null;
    const twr = evalResult && Number(evalResult.twr) > 0 ? Number(evalResult.twr) : null;
    const batPart = evalResult && evalResult.selectedParts ? evalResult.selectedParts.battery : null;
    const navPart = evalResult && evalResult.selectedParts ? evalResult.selectedParts.nav : null;

    if (!baseHoverMin || !twr) {
      return {
        valid: false,
        realFlightMin: null,
        hoverDeltaPct: 0,
        tempDeratePct: 0,
        rthRadiusM: 0,
        totalFieldMin: null,
        extraBatteryCount: batteryPacks - 1,
        extraBatteryCost: 0,
        maxSafeWindMs: 0,
        status: "warn",
        note: "추진계·배터리 구성을 완료하면 실전 운용 시뮬레이션이 계산됩니다."
      };
    }

    // 1) 저온 LiPo/Li-Ion 전압강하·용량 저하 계수
    let tempFactor = 1.0;
    if (tempC < -5) tempFactor = 0.62;
    else if (tempC < 0) tempFactor = 0.71;
    else if (tempC < 5) tempFactor = 0.80;
    else if (tempC < 10) tempFactor = 0.88;
    else if (tempC < 15) tempFactor = 0.95;
    else if (tempC > 32) tempFactor = 0.97;

    // 2) 기체 추중비 기반 최대 안전 운용 풍속 추정
    const maxSafeWindMs = Math.max(3, Math.min(18, Math.round((twr - 1.25) * 6.5 * 10) / 10));

    // 3) 풍속 및 비행 패턴별 소비전력 계수 & 순항 대기속도
    let modePowerFactor = 1.0;
    let airspeedMs = 8;
    if (flightMode === "hover") {
      modePowerFactor = 1.0 + Math.pow(windMs / 22, 1.55) * 0.48;
      airspeedMs = Math.min(13, Math.max(7, 5 + twr * 2.0));
    } else if (flightMode === "fast") {
      modePowerFactor = 1.36 + Math.pow(windMs / 20, 1.4) * 0.44;
      airspeedMs = Math.min(20, Math.max(11, 8 + twr * 3.0));
    } else {
      // cruise
      modePowerFactor = 1.07 + Math.pow(windMs / 21, 1.5) * 0.42;
      airspeedMs = Math.min(15, Math.max(8, 6 + twr * 2.2));
    }

    const realFlightMin = Math.max(1.0, Math.round((baseHoverMin * tempFactor / modePowerFactor) * 10) / 10);
    const hoverDeltaPct = Math.round(((realFlightMin - baseHoverMin) / baseHoverMin) * 100);
    const tempDeratePct = Math.round((tempFactor - 1) * 100);

    // 4) RTH 30% 배터리 여유 기준 편도 안전 운용반경 (RTH 귀환 시에는 순항 추력으로 역풍 돌파)
    const rthAirspeedMs = Math.max(airspeedMs, maxSafeWindMs + 1.5);
    let rthRadiusM = 0;
    if (windMs <= maxSafeWindMs) {
      const vOut = Math.max(1.5, rthAirspeedMs - windMs);
      const vBack = rthAirspeedMs + windMs * 0.85;
      const avgGroundMs = (2 * vOut * vBack) / (vOut + vBack);
      const usableSec = realFlightMin * 60 * 0.7;
      const maxLinkM = navPart && /rtk|telem/i.test(navPart.id || "") ? 8000 : navPart && /elrs/i.test(navPart.id || "") ? 5000 : 2500;
      rthRadiusM = Math.min(maxLinkM, Math.round((usableSec * avgGroundMs) / 2));
    }

    const totalFieldMin = Math.round(realFlightMin * batteryPacks * 10) / 10;
    const extraBatteryCount = batteryPacks - 1;
    const unitBatPrice = batPart ? Number(batPart.unitPrice ?? batPart.price) || 0 : 0;
    const extraBatteryCost = extraBatteryCount * unitBatPrice;

    let status = "ok";
    let note = `30% RTH 여유 기준 · 안전 운용 풍속 한계 약 ${maxSafeWindMs.toFixed(1)} m/s`;
    if (windMs > maxSafeWindMs) {
      status = "err";
      note = `현재 풍속(${windMs} m/s)이 기체 안전 한계(${maxSafeWindMs.toFixed(1)} m/s)를 초과해 RTH 귀환이 위험합니다.`;
    } else if (tempC <= 0 || windMs >= maxSafeWindMs * 0.8) {
      status = "warn";
      note =
        tempC <= 0
          ? `영하(${tempC}℃) 배터리 출력 저하(${tempDeratePct}%) — 비행 전 배터리 예열(20℃↑)을 권장합니다.`
          : `강풍(${windMs} m/s · 한계 ${maxSafeWindMs.toFixed(1)} m/s) 구간 — 역풍 귀환 시 RTH 여유를 35% 이상 확보하세요.`;
    }

    return {
      valid: true,
      tempC,
      windMs,
      flightMode,
      batteryPacks,
      realFlightMin,
      hoverDeltaPct,
      tempDeratePct,
      rthRadiusM,
      totalFieldMin,
      extraBatteryCount,
      extraBatteryCost,
      maxSafeWindMs,
      status,
      note
    };
  }

  /**
   * 드론원스톱 민원절차 공식 서식용 데이터 생성
   * - 1) 제원 및 성능표 (배터리 포함 자체중량 / 최대이륙중량 kg / 가로×세로×높이 mm)
   * - 2) 초경량비행장치 소유 확인서 (자체 제작·부품 조립 신고용)
   * - 3) 부품 구매목록 (증빙자료 엑셀/CSV 출력용)
   */
  function buildSpecSheetData(data, state, evalResult, authProfile) {
    const ev = evalResult || evaluateBuild(data, state);
    const sp = ev.selectedParts || {};
    const frame = sp.frame;
    const motor = sp.motor;
    const prop = sp.prop;
    const bat = sp.battery;
    const pay = sp.payload;
    const reg = ev.regulation || {};
    const excluded = (state && state.excluded) || {};
    const customPayloadG = Math.max(0, Number(state && state.customPayloadG) || 0);
    const today = new Date().toISOString().slice(0, 10);
    const ym = today.slice(2, 7).replace("-", "");

    // 항공안전법·드론원스톱 기준:
    // - 자체중량: 연료·장비·화물 제외, 단 무인동력비행장치는 배터리 무게를 자체중량에 포함
    // - 최대이륙중량: 임무장비·화물 포함 이륙중량
    const mtowG = Math.round(Number(ev.totalWeightG) || 0);
    const payWeightG = !excluded.payload && pay ? Math.round(Number(pay.weightG) || 0) : 0;
    const dryWeightWithBatG = Math.max(0, mtowG - payWeightG - customPayloadG);
    const formatKg = (g) => {
      const kg = g / 1000;
      return Number(kg.toFixed(3)).toString();
    };
    const dryWeightKg = formatKg(dryWeightWithBatG);
    const mtowKg = formatKg(mtowG);

    // 가로×세로×높이(mm) 추정: 축간거리 + 프로펠러 직경(mm) 기준
    const wb = frame ? Number(frame.wheelbaseMm) || 500 : 500;
    const propMm = prop ? Math.round(Number(prop.diameterInch) * 25.4) : 254;
    const motorCount = frame ? Number(frame.motorCount) || 4 : 4;
    const isQuad = motorCount === 4;
    const guardExtraMm = ev.propGuard && ev.propGuard.active ? 24 : 0;
    const spanMm = Math.round((isQuad ? wb * 0.707 : wb) + propMm + guardExtraMm);
    const heightMm =
      wb >= 1100 ? 480 : wb >= 800 ? 360 : wb >= 500 ? 260 : wb >= 320 ? 150 : 95;
    const dimsMm = `${spanMm}×${spanMm}×${heightMm}`;

    const frameCode = frame ? frame.id.replace(/^frame_/, "").toUpperCase().slice(0, 8) : "CUSTOM";
    const modelName = frame ? `AeroBuild_${frame.name.replace(/^Aero-/, "").split(" ")[0]}` : "AeroBuild_멀티콥터";
    const serialNo = `AB-${ym}-${frameCode}-01`;

    // 부품 구매목록 (소유확인서 증빙자료 1. 구매목록.xlsx 양식 기준)
    const purchaseRows = [];
    let purchaseTotal = 0;
    (data.categories || []).forEach((c) => {
      const cid = c.id;
      if (c.skippable && excluded[cid]) return;
      const p = sp[cid];
      if (!p) return;
      const lt = getQtyAndUnit(cid, p, motorCount);
      const qty = lt.qty;
      const subtotal = lt.price;
      const unitPrice = qty > 0 ? Math.round(subtotal / qty) : subtotal;
      const catLabel = c.label.replace(/^\d+\.\s*/, "").split(" (")[0];
      const brandMatch = (p.name || "").match(/^([A-Za-z0-9\-]+)/);
      const maker = p.brand || (brandMatch ? brandMatch[1] : "AeroBuild 파트너");
      purchaseTotal += subtotal;
      purchaseRows.push({
        date: today,
        category: catLabel,
        partName: p.name,
        maker,
        unitPrice,
        qty,
        subtotal,
        vendor: "온라인 부품몰 / AeroBuild",
        note: qty > 1 ? `${qty}EA` : "1SET"
      });
    });
    if (ev.propGuard && ev.propGuard.mode === "detachable" && ev.propGuard.active && ev.propGuard.price > 0) {
      purchaseTotal += ev.propGuard.price;
      purchaseRows.push({
        date: today,
        category: "안전 옵션",
        partName: `탈부착 프로펠러 가드 링 세트 (${ev.propGuard.propInch}" 전용 · 4EA)`,
        maker: "AeroBuild 파트너",
        unitPrice: ev.propGuard.price,
        qty: 1,
        subtotal: ev.propGuard.price,
        vendor: "온라인 부품몰 / AeroBuild",
        note: "1SET"
      });
    }

    const partSummaryNames = purchaseRows.slice(0, 4).map((r) => r.category).join(", ");
    const defaultReason =
      "신규 무인멀티콥터 기체를 부품 개별 구매 및 자체 조립을 통해 제작하였기에 초경량비행장치 신고를 위해 소유 확인서를 제출합니다.";
    const defaultRoute = `${today} 기준 온라인 전문 부품몰 등을 통해 ${partSummaryNames || "프레임, 모터, 프로펠러, 배터리"} 등 주요 부품을 구매하여 직접 조립·완성하였습니다. (세부 내역은 첨부 '부품 구매목록' 참조)`;

    return {
      date: today,
      dateDot: today.replace(/-/g, "."),
      modelName,
      serialNo,
      dryWeightKg,
      mtowKg,
      dimsMm,
      maxSpeed: "",
      engineType: "",
      fuelWeight: "",
      ownerOrg: authProfile && authProfile.org ? authProfile.org : "",
      ownerName: authProfile && authProfile.name ? authProfile.name : "",
      ownerPhone: "",
      relation: "본인",
      defaultReason,
      defaultRoute,
      regulation: reg,
      purchaseRows,
      purchaseTotal
    };
  }

  /**
   * v5.8 무게중심(CG) 추정: 9모듈 질량·배치 오프셋 가중 평균
   * 좌표계(mm): +X 전방(기수), +Y 우측, +Z 상방
   */
  function estimateCenterOfGravity(selectedParts, state, totalWeightG, propGuard) {
    const sp = selectedParts || {};
    const excluded = (state && state.excluded) || {};
    const frame = sp.frame;
    const wb = frame ? Number(frame.wheelbaseMm) || 250 : 250;
    const motorCount = frame ? Number(frame.motorCount) || 4 : 4;
    const bat = sp.battery;
    const pay = !excluded.payload ? sp.payload : null;
    const customPayloadG = Math.max(0, Number(state && state.customPayloadG) || 0);
    const nav = !excluded.nav ? sp.nav : null;

    let sumW = 0;
    let sumWX = 0;
    let sumWY = 0;
    let sumWZ = 0;
    const addMass = (w, x, y, z) => {
      if (!w || w <= 0) return;
      sumW += w;
      sumWX += w * x;
      sumWY += w * y;
      sumWZ += w * z;
    };

    const frameW = frame ? (Number(frame.weightG) || 0) + (Number(frame.miscWeightG) || 0) : 100;
    addMass(frameW, 0, 0, 0);
    if (sp.motor) addMass((Number(sp.motor.unitWeightG) || 0) * motorCount, 0, 0, Math.round(wb * 0.02));
    if (sp.prop) addMass((Number(sp.prop.unitWeightG) || 0) * motorCount, 0, 0, Math.round(wb * 0.04));
    if (!excluded.esc && sp.esc) {
      const escW = sp.esc.escType === "individual" ? (Number(sp.esc.unitWeightG) || 0) * motorCount : Number(sp.esc.weightG) || 0;
      addMass(escW, 0, 0, Math.round(wb * 0.015));
    }
    if (!excluded.power && sp.power) addMass(Number(sp.power.weightG) || 0, 0, 0, Math.round(wb * 0.01));
    if (!excluded.fc && sp.fc) addMass(Number(sp.fc.weightG) || 0, 0, 0, Math.round(wb * 0.03));
    if (propGuard && propGuard.active && propGuard.weightG > 0) {
      addMass(propGuard.weightG, 0, 0, Math.round(wb * 0.035));
    }
    if (nav) {
      const navX = nav.id === "nav_elrs_only" ? -wb * 0.06 : -wb * 0.04;
      addMass(Number(nav.weightG) || 0, navX, 0, Math.round(wb * 0.11));
    }

    if (pay && Number(pay.weightG) > 0) {
      const pid = pay.id || "";
      let px = wb * 0.04;
      let pz = -wb * 0.14;
      if (/micro_hd|fpv|gimbal|thermal|mirrorless/i.test(pid)) {
        px = wb * 0.24;
        pz = -wb * 0.08;
      } else if (/lidar|survey|cargo|agri|spray/i.test(pid)) {
        px = wb * 0.02;
        pz = -wb * 0.18;
      }
      addMass(Number(pay.weightG), px, 0, pz);
    }
    if (customPayloadG > 0) {
      addMass(customPayloadG, wb * 0.12, 0, -wb * 0.10);
    }

    const isBusQuad =
      Boolean(frame && frame.motorCount === 4 && !frame.coaxial && !frame.hasIntegratedGuard && wb > 200 && wb <= 420);
    const maxSlideRatio = isBusQuad ? 0.14 : 0.10;
    const maxSlideMm = Number((wb * maxSlideRatio).toFixed(1));
    let batOffsetXmm = 0;
    let slideLimited = false;
    if (bat) {
      const batW = Number(bat.weightG) || 0;
      const hasFrontCam = pay && /micro_hd|fpv|gimbal|thermal|mirrorless/i.test(pay.id || "");
      const fallbackX = hasFrontCam ? -wb * 0.08 : -wb * 0.03;
      // 비배터리 질량 모멘트를 상쇄하도록 프레임 구조별 스트랩·레일 고정 한계(±10~14% WB) 내에서 자동 배치
      const idealBatX = batW > 0 ? -sumWX / batW : fallbackX;
      slideLimited = Boolean(batW > 0 && Math.abs(idealBatX) > maxSlideMm + 0.5);
      const batX = Math.max(-maxSlideMm, Math.min(maxSlideMm, idealBatX));
      batOffsetXmm = Number(batX.toFixed(1));
      const batZ = wb >= 650 ? -wb * 0.07 : wb * 0.075;
      addMass(batW, batX, 0, batZ);
    }

    const denom = sumW || totalWeightG || 1;
    const cgXmm = Number((sumWX / denom).toFixed(1));
    const cgYmm = Number((sumWY / denom).toFixed(1));
    const cgZmm = Number((sumWZ / denom).toFixed(1));
    const offsetMm = Number(Math.hypot(cgXmm, cgYmm).toFixed(1));
    const offsetRatioPct = Number(((offsetMm / wb) * 100).toFixed(1));
    const status = offsetRatioPct > 8.0 ? "warn" : "ok";
    const dirLabel = cgXmm > 2 ? "전방" : cgXmm < -2 ? "후방" : "중앙";
    const batDirLabel = batOffsetXmm > 2 ? "전방" : batOffsetXmm < -2 ? "후방" : "중앙";
    const batSlideTxt =
      Math.abs(batOffsetXmm) >= 2
        ? `배터리 ${batDirLabel} ${Math.round(Math.abs(batOffsetXmm))}mm 자동 배치`
        : "배터리 중앙 배치";
    const note =
      status === "warn"
        ? `배터리 고정 한계(${batDirLabel} ${Math.round(maxSlideMm)}mm) 도달에도 ${dirLabel} 편심 ${offsetRatioPct}% (${offsetMm}mm) — 배터리 용량 상향, 프레임 체급 확대, 또는 전방 장비 경량화를 권장합니다.`
        : `무게중심 균형 양호 (${batSlideTxt} · 허용 ±${Math.round(maxSlideMm)}mm · ${dirLabel} 편심 ${offsetRatioPct}%)`;

    return {
      cgXmm,
      cgYmm,
      cgZmm,
      batOffsetXmm,
      maxSlideMm,
      slideLimited,
      offsetMm,
      offsetRatioPct,
      wheelbaseMm: wb,
      status,
      note
    };
  }

  /**
   * v5.8 [3단계·4번] 다기체 플릿(Fleet) 도입 견적 & 1년/3년 TCO(총소유비용) 계산
   */
  function calculateFleetTCO(data, state, evalResult, opts) {
    const ev = evalResult || evaluateBuild(data, state);
    const sp = ev.selectedParts || {};
    const frame = sp.frame;
    const motor = sp.motor;
    const prop = sp.prop;
    const bat = sp.battery;
    const motorCount = frame ? Number(frame.motorCount) || 4 : 4;
    const reg = ev.regulation || {};
    const o = opts || {};

    const qty = Math.min(10, Math.max(2, Math.round(Number(o.qty) || 3)));
    const spareBatsPerUnit = Math.min(4, Math.max(0, Math.round(Number(o.spareBatsPerUnit ?? 2))));
    const sparePropSetsPerUnit = Math.min(4, Math.max(0, Math.round(Number(o.sparePropSetsPerUnit ?? 2))));
    const annualHoursPerUnit = Math.min(500, Math.max(20, Math.round(Number(o.annualHoursPerUnit) || 100)));

    const discountPct = qty >= 8 ? 12 : qty >= 5 ? 8 : 5;
    const unitPartsPrice = Number(ev.partsPrice) || 0;
    const unitLaborPrice = ev.laborOption ? Number(ev.laborOption.price) || 0 : 0;
    const batUnitPrice = bat ? Number(bat.price) || 0 : 0;
    const propSetPrice = prop ? (Number(prop.unitPrice) || 0) * motorCount : 0;
    const motorSetPrice = motor ? (Number(motor.unitPrice) || 0) * motorCount : 0;

    const unitSpareBundle = batUnitPrice * spareBatsPerUnit + propSetPrice * sparePropSetsPerUnit;
    const unitBaseSubtotal = unitPartsPrice + unitLaborPrice + unitSpareBundle;
    const capexBeforeDiscount = unitBaseSubtotal * qty;
    const discountAmount = Math.round((capexBeforeDiscount * discountPct) / 100);
    const capexNet = capexBeforeDiscount - discountAmount;

    const propSetsPerYr = Math.max(1, Math.ceil(annualHoursPerUnit / 50));
    const bearingCyclesPerYr = Math.floor(annualHoursPerUnit / 100);
    const hoverMin = Math.max(8, Number(ev.hoverTimeMin) || 15);
    const cyclesPerYr = Math.round((annualHoursPerUnit * 60) / hoverMin);
    const batPacksPerYr = Number((cyclesPerYr / 150).toFixed(2));

    const annualPropCost = propSetsPerYr * propSetPrice * qty;
    const annualBearingCost = Math.round(bearingCyclesPerYr * motorSetPrice * 0.18) * qty;
    const annualBatCost = Math.round(batPacksPerYr * batUnitPrice) * qty;
    const annualConsumables = annualPropCost + annualBearingCost + annualBatCost;

    const wtKg = (Number(ev.totalWeightG) || 0) / 1000;
    const isCommercial = Boolean(state && (state.purpose === "commercial" || state.commercial));
    let insurancePerUnit = 0;
    if (wtKg > 25) insurancePerUnit = 480000;
    else if (wtKg > 7) insurancePerUnit = 260000;
    else if (wtKg > 2) insurancePerUnit = 150000;
    else if (isCommercial) insurancePerUnit = 90000;

    const kiastPerUnit = wtKg > 25 ? 350000 : 0;
    const annualInsurance = insurancePerUnit * qty;
    const annualKiast = kiastPerUnit * qty;
    const annualInsuranceReg = annualInsurance + annualKiast;

    const annualOpex = annualConsumables + annualInsuranceReg;
    const tco1Yr = capexNet + annualOpex;
    const tco3Yr = capexNet + annualOpex * 3;
    const monthlyPerUnit = Math.round(tco3Yr / (36 * qty));

    return {
      qty,
      spareBatsPerUnit,
      sparePropSetsPerUnit,
      annualHoursPerUnit,
      discountPct,
      unitPartsPrice,
      unitLaborPrice,
      unitSpareBundle,
      unitNetCapex: Math.round(capexNet / qty),
      capexBeforeDiscount,
      discountAmount,
      capexNet,
      annualPropCost,
      annualBearingCost,
      annualBatCost,
      annualConsumables,
      annualInsurance,
      annualKiast,
      annualInsuranceReg,
      annualOpex,
      tco1Yr,
      tco3Yr,
      monthlyPerUnit,
      regTierLabel: reg.tier || reg.tierLabel || (wtKg <= 0.25 ? "250g 이하 (초경량)" : wtKg > 25 ? "1종 (25kg 초과)" : wtKg > 7 ? "2종" : wtKg > 2 ? "3종" : "4종"),
      propSetsPerYr,
      cyclesPerYr,
      batPacksPerYr
    };
  }

  /**
   * v5.8 [3단계·5번] FC 초기 세팅 파라미터(.param / Betaflight CLI .txt) & 배선 체크리스트 생성
   */
  function generateFcSetupPackage(data, state, evalResult) {
    const ev = evalResult || evaluateBuild(data, state);
    const sp = ev.selectedParts || {};
    const excluded = (state && state.excluded) || {};
    const frame = sp.frame;
    const motor = sp.motor;
    const esc = !excluded.esc ? sp.esc : null;
    const power = !excluded.power ? sp.power : null;
    const fc = !excluded.fc ? sp.fc : null;
    const bat = sp.battery;
    const nav = !excluded.nav ? sp.nav : null;
    const pay = !excluded.payload ? sp.payload : null;
    const guard = ev.propGuard || {};

    const layout = frame ? frame.layoutType : "quad_x";
    const motorCount = frame ? Number(frame.motorCount) || 4 : 4;
    const cells = bat ? Number(bat.cells) || 4 : 4;
    const mah = bat ? Number(bat.capacityMah) || 4500 : 4500;
    const hoverFrac = Number(Math.min(0.75, Math.max(0.18, (Number(ev.hoverThrottlePct) || 42) / 100)).toFixed(2));
    const lowVolt = Number((cells * 3.55).toFixed(2));
    const critVolt = Number((cells * 3.40).toFixed(2));
    const hasGps = Boolean(nav && nav.id !== "nav_elrs_only");
    const isIndoor = !hasGps || Boolean(guard.active) || Boolean(state && (state.windLevel === "calm" || state.windProfile === "calm"));
    const frameSlug = frame ? frame.id.replace(/^frame_/, "").toUpperCase() : "CUSTOM";
    const today = new Date().toISOString().slice(0, 10);

    const fcId = fc ? fc.id : "fc_pixhawk_6c";
    const isBetaflight = fcId === "fc_f4_mini" || fcId === "fc_f405_std";
    const firmware = fcId === "fc_f4_mini" ? "Betaflight" : fcId === "fc_f405_std" ? "INAV / Betaflight" : "ArduPilot";
    const fileExt = isBetaflight ? "txt" : "param";
    const fileName = `AeroBuild_${frameSlug}_${isBetaflight ? "cli" : "ardupilot"}.${fileExt}`;

    const frameMap = {
      quad_x: { cls: 1, type: 1, bfMixer: "QUADX", desc: "Quad X (4모터)" },
      quad_deadcat: { cls: 1, type: 1, bfMixer: "QUADX", desc: "Quad Deadcat (전방 암 오프셋 · X 믹서 기반)" },
      hexa_6: { cls: 2, type: 1, bfMixer: "HEX6X", desc: "Hexa X (6모터)" },
      coax_y6: { cls: 7, type: 10, bfMixer: "Y6", desc: "Coaxial Y6 (3암 6모터 동축)" },
      coax_x8: { cls: 3, type: 12, bfMixer: "OCTOQUAD", desc: "Coaxial X8 (4암 8모터 동축)" },
      octa_8: { cls: 3, type: 1, bfMixer: "OCTOX8", desc: "Octa X (8모터)" }
    };
    const fm = frameMap[layout] || frameMap.quad_x;

    let paramContent = "";
    if (!isBetaflight) {
      const lines = [
        `# AeroBuild v5.9 ArduPilot 초기 세팅 파라미터 (${today})`,
        `# 기체: ${frame ? frame.name : "Custom"} | ${fm.desc} | 총중량 ${ev.totalWeightG}g`,
        `# FC: ${fc ? fc.name : "자체 보유 ArduPilot/PX4 FC"} | 배터리: ${cells}S ${mah}mAh`,
        `# 주의: 실비행 전 프로펠러를 분리한 상태에서 모터 방향·전압 캘리브레이션을 반드시 확인하세요.`,
        ``,
        `# 1. 프레임 클래스 및 모터 배치`,
        `FRAME_CLASS,${fm.cls}`,
        `FRAME_TYPE,${fm.type}`,
        ``,
        `# 2. 배터리 페일세이프 (${cells}S 기준: 저전압 3.55V/cell, 위험 3.40V/cell)`,
        `BATT_MONITOR,4`,
        `BATT_CAPACITY,${mah}`,
        `BATT_LOW_VOLT,${lowVolt}`,
        `BATT_CRT_VOLT,${critVolt}`,
        `BATT_FS_LOW_ACT,${hasGps ? 2 : 1}`,
        `BATT_FS_CRT_ACT,1`,
        ``,
        `# 3. 추력·호버링 초기 학습값`,
        `MOT_THST_HOVER,${hoverFrac}`,
        `MOT_HOVER_LEARN,2`,
        `MOT_SPIN_ARM,0.08`,
        `MOT_SPIN_MIN,0.12`,
        ``,
        `# 4. 항법 · 실내/실외 안전 설정`,
        `RTL_ALT,${ev.totalWeightG > 2000 ? 3000 : 1500}`,
        `FENCE_ENABLE,${hasGps ? 1 : 0}`,
        `ARMING_CHECK,1`
      ];
      if (isIndoor) {
        lines.push(`# [실내·무GPS 안내] 실내 비행 시 Mission Planner/QGC에서 ARMING_CHECK의 GPS 비트만 선택 해제하세요.`);
      }
      if (guard.active) {
        lines.push(`# [프로펠러 가드 활성] 덕트·가드 추가 항력 보정 — 실내 저속 튜닝 권장`);
        lines.push(`ATC_ACCEL_R_MAX,72000`);
        lines.push(`ATC_ACCEL_P_MAX,72000`);
      }
      paramContent = lines.join("\n");
    } else {
      const lines = [
        `# AeroBuild v5.9 ${firmware} CLI 초기 세팅 (${today})`,
        `# 기체: ${frame ? frame.name : "Custom"} | ${fm.desc} | 총중량 ${ev.totalWeightG}g`,
        `# FC: ${fc ? fc.name : "Mini FC"} | 배터리: ${cells}S ${mah}mAh`,
        `# 적용 방법: Configurator CLI 탭에 붙여넣고 마지막 save 실행 (프롭 분리 필수)`,
        ``,
        `mixer ${fm.bfMixer}`,
        `set motor_pwm_protocol = DSHOT300`,
        `set dshot_bidir = ON`,
        `set vbat_max_cell_voltage = 435`,
        `set vbat_warning_cell_voltage = 360`,
        `set vbat_min_cell_voltage = 350`,
        `set battery_capacity = ${mah}`,
        `set failsafe_procedure = ${hasGps ? "GPS-RESCUE" : "AUTO-LAND"}`,
        `set airmode_start_throttle_percent = ${guard.active ? 20 : 25}`,
        hasGps ? `feature GPS` : `# 실내·무GPS 구성: GPS 기능 비활성`,
        guard.active ? `# [프로펠러 가드 활성] 실내 저속 제어용 스로틀 리밋(75~80%) 권장` : `# 일반 야외 비행 구성`,
        `save`
      ];
      paramContent = lines.join("\n");
    }

    const escDesc = esc
      ? esc.escType === "4in1"
        ? `${esc.name} (4-in-1 통합 · FC 8핀 하네스 연결)`
        : `${esc.name} × ${motorCount}개 (개별 암 마운트 · PDB 전원 분배)`
      : `자체 보유 ESC (${cells}S · ${motorCount}채널 · 개당 ${motor ? Math.ceil(motor.maxCurrentA * 1.2) : 30}A 이상 확인)`;

    const checklist = [
      {
        step: "1. 전원 분배 및 쇼트 점검",
        detail: `배터리(${cells}S ${mah}mAh) → ${power ? power.name : "자체 보유 PDB/PMU"} → ESC 전원선 납땜 후 멀티미터 연속성(쇼트) 검사 및 스모크스토퍼 1차 통전 확인`
      },
      {
        step: "2. FC 전원(5V BEC/PMU) 연결",
        detail: `${fc ? fc.name : "자체 보유 FC"}에 ${fc && fc.requiresPmu ? "전용 PMU 전원·전류센서 포트(POWER1)" : "5V 정전압 BEC 출력"} 연결 및 전압·전류 캘리브레이션`
      },
      {
        step: "3. ESC 및 모터 신호선 배선",
        detail: `${escDesc} → FC 모터 출력 M1~M${motorCount} 매핑 (${fm.desc} 순서 준수)`
      },
      {
        step: "4. 수신기 · GPS/항법 UART 매핑",
        detail: nav
          ? `${nav.name} 연결 — 수신기(CRSF/ELRS → UART RX/TX 교차), ${hasGps ? "GPS/나침반(UART + I2C, 기체 전방 화살표 정렬)" : "실내 전용(GPS 미장착)"}`
          : "자체 보유 수신기·모션캡처 마커/오프보드 링크 연결 및 페일세이프 동작 확인"
      },
      {
        step: "5. 임무장비 및 가드 체결",
        detail: `${pay ? `${pay.name} (${pay.weightG}g) 진동방지 마운트 체결 및 CG 확인` : "무장비 / 사용자 장비 고정"}${guard.active ? ` · ${guard.mode === "integrated" ? "일체형 덕트 변형 점검" : `탈부착 가드(${guard.propInch}") 볼트 토크 및 프롭 간극 점검`}` : ""}`
      },
      {
        step: "6. 무프롭 모터 방향·페일세이프 최종 검증",
        detail: `프로펠러를 반드시 분리한 상태에서 M1~M${motorCount} 회전 방향 확인, 저전압 페일세이프(${lowVolt}V ${hasGps ? "RTL" : "Land"} / ${critVolt}V Land) 검증 후 프롭 체결`
      }
    ];

    const checklistText = [
      `=== AeroBuild v5.9 맞춤형 조립·배선 체크리스트 (${today}) ===`,
      `기체: ${frame ? frame.name : "Custom"} | ${fm.desc} | 총중량 ${ev.totalWeightG}g`,
      `FC: ${fc ? fc.name : "자체 보유 FC"} (${firmware}) | 배터리: ${cells}S ${mah}mAh`,
      ``,
      ...checklist.map((c) => `[ ] ${c.step}\n    - ${c.detail}`)
    ].join("\n");

    return {
      firmware,
      fileExt,
      fileName,
      frameDesc: fm.desc,
      cells,
      mah,
      lowVolt,
      critVolt,
      hoverFrac,
      hasGps,
      isIndoor,
      paramContent,
      checklist,
      checklistText
    };
  }

  const exported = {
    evaluateBuild,
    evaluatePropGuard,
    evaluateRegulation,
    estimateCenterOfGravity,
    calculateFleetTCO,
    generateFcSetupPackage,
    checkPartCompatibility,
    getQtyAndUnit,
    computeDynamicLaborOptions,
    buildCatalogIndex,
    solveOptimalBuild,
    autoFixBuild,
    autoBalanceBuild,
    solveRetrofitBuild,
    simulateFieldMission,
    buildSpecSheetData
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.AEROBUILD_ENGINE = exported;
})(typeof window !== "undefined" ? window : globalThis);
