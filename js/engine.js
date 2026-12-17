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
    const isMicroFrame = rawFrame && rawFrame.id === "frame_m180_whoop";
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

    const customPayloadG = Math.max(0, Number(state.customPayloadG) || 0);
    const totalWeightG = Math.round(partsWeightG + miscWeightG + customPayloadG);

    const laborOption =
      data.laborOptions.find((l) => l.id === state.labor) || data.laborOptions[0];
    const totalPrice = partsPrice + laborOption.price;

    const errors = [];
    const warnings = [];
    const notices = [];

    const flags = {
      propCollision: false,
      propMotorMismatch: false,
      motorMountMismatch: false,
      stackMountMismatch: false,
      escChannelMismatch: false,
      voltageMismatch: false,
      currentOverload: false,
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

    // 1. 프레임 ↔ 프로펠러 기구 간섭
    if (frame && prop && prop.diameterInch > frame.maxPropInch) {
      flags.propCollision = true;
      errors.push(
        `프로펠러 기구 간섭: ${prop.diameterInch}인치 프롭이 ${frame.name} 최대 허용 직경(${frame.maxPropInch}인치)을 초과합니다.`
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

    // 5. 배터리 ↔ 모터 전압 검증
    if (battery && motor) {
      if (battery.cells < motor.minCells || battery.cells > motor.maxCells) {
        flags.voltageMismatch = true;
        errors.push(
          `전압 불일치(모터 소손 위험): ${battery.cells}S 배터리는 ${motor.name} 지원 범위(${motor.minCells}S~${motor.maxCells}S)를 벗어납니다.`
        );
      }
    }

    // 6. 파워보드(PDB/PMU·BEC) 검증
    const totalMotorPeakA = motor ? motor.maxCurrentA * motorCount : 0;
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
        flags.powerMissing = true;
        errors.push(
          `필수 전원부 누락: ${fc.name} 운용을 위해서는 PMU/BEC 파워보드가 필수입니다.`
        );
      } else {
        notices.push("연구용 자체 보유: 파워보드(PDB/BEC)가 제외되었습니다. 자체 전원 분배 보드를 연결하세요.");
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
        const iHover = motor.maxCurrentA * motorCount * Math.pow(1 / twr, 1.2) + avionicsA;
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
      if (frame && candidate.diameterInch > frame.maxPropInch) {
        return { compatible: false, reason: `프레임(${frame.maxPropInch}") 간섭` };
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

  const exported = {
    evaluateBuild,
    evaluateRegulation,
    checkPartCompatibility,
    getQtyAndUnit
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.AEROBUILD_ENGINE = exported;
})(typeof window !== "undefined" ? window : globalThis);
