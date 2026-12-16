(function (root) {
  function getPart(data, catId, partId) {
    if (!partId) return null;
    return data.parts[catId].find((p) => p.id === partId) || null;
  }

  function evaluateRegulation(totalWeightG, purpose) {
    const isCommercial = purpose === "commercial";

    if (totalWeightG <= 250) {
      return {
        tier: "250g 이하 (초경량)",
        license: "자격증 불필요 (면제)",
        registration: isCommercial
          ? "중량 기준 면제 (단, 사업자·비행목적별 지침 확인 필요)"
          : "기체신고 면제",
        certification: "안전성인증 면제",
        insurance: isCommercial
          ? "초경량비행장치사용사업 등록 시 의무보험 확인 권장"
          : "가입 의무 없음 (비영리)",
        flightApproval: "제한공역(관제권·비행금지구역·150m 이상) 외 자유 비행",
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
          ? "의무보험 가입 필수 (대인 1.5억·대물 2천만 이상, 미가입 시 과태료 500만원↓)"
          : "가입 의무 없음 (비영리)",
        flightApproval: "관제권·비행금지구역·고도 150m 이상 시 사전 비행승인 필수",
        boundaryTip:
          totalWeightG <= 320
            ? `현재 ${totalWeightG}g으로 250g 기준을 ${totalWeightG - 250}g 초과했습니다. 초경량 부품 조합 시 4종 교육도 면제됩니다.`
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
          ? "의무보험 가입 필수 (대인 1.5억·대물 2천만 이상, 미가입 시 과태료 500만원↓)"
          : "비영리 가입 의무 없음 (단, 대외 안전보험 권장)",
        flightApproval: "관제권·비행금지구역·고도 150m 이상 시 사전 비행승인 필수",
        boundaryTip:
          totalWeightG <= 2400
            ? `현재 ${(totalWeightG / 1000).toFixed(2)}kg으로 2kg 기준을 ${totalWeightG - 2000}g 초과해 3종 자격증·기체신고 대상입니다. 배터리·페이로드를 ${totalWeightG - 2000}g 줄이면 4종(2kg 이하)으로 운용 가능합니다.`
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
          ? "의무보험 가입 필수 (대인 1.5억·대물 2천만 이상)"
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
      certification: "안전성인증 필수 (항공안전기술원 검사, 미인증 시 과태료 500만원↓)",
      insurance: isCommercial
        ? "의무보험 가입 필수 (대인 1.5억·대물 2천만 이상)"
        : "비영리 가입 의무 없음 (고위험 기체 보험 강력 권장)",
      flightApproval: "공역 무관 모든 비행 전 사전 비행승인 필수 (항공안전법 제127조)",
      boundaryTip: null,
      badgeLevel: "danger"
    };
  }

  function evaluateBuild(data, state) {
    const selectedParts = {};
    let partsPrice = 0;
    let partsWeightG = 0;
    const missing = [];

    data.categories.forEach((cat) => {
      const isExcluded = cat.skippable && state.excluded && state.excluded[cat.id];
      if (isExcluded) {
        selectedParts[cat.id] = null;
        return;
      }
      const part = getPart(data, cat.id, state.selected[cat.id]);
      selectedParts[cat.id] = part;
      if (part) {
        partsPrice += part.price;
        partsWeightG += part.weightG;
      } else {
        missing.push(cat.label);
      }
    });

    const customPayloadG = Math.max(0, Number(state.customPayloadG) || 0);
    const totalWeightG = partsWeightG + customPayloadG;

    const laborOption =
      data.laborOptions.find((l) => l.id === state.labor) || data.laborOptions[0];
    const totalPrice = partsPrice + laborOption.price;

    const errors = [];
    const warnings = [];
    const notices = [];

    const flags = {
      propCollision: false,
      voltageMismatch: false,
      currentOverload: false,
      mountMismatch: false,
      lowTwr: false,
      fcExcluded: Boolean(state.excluded && state.excluded.fcEsc),
      payloadExcluded: Boolean(state.excluded && state.excluded.payload)
    };

    const { frame, motor, prop, fcEsc, battery } = selectedParts;

    // 1. 기구적 간섭 검사
    if (frame && prop && prop.diameterInch > frame.maxPropInch) {
      flags.propCollision = true;
      errors.push(
        `프로펠러 기구 간섭: 선택한 ${prop.diameterInch}인치 프로펠러가 ${frame.name} 최대 허용 크기(${frame.maxPropInch}인치)를 초과합니다.`
      );
    }

    if (frame && fcEsc && !frame.mountSizesMm.includes(fcEsc.mountSizeMm)) {
      flags.mountMismatch = true;
      warnings.push(
        `마운트 홀 규격 주의: ${fcEsc.name}(${fcEsc.mountSizeMm}mm)은 프레임 지원 규격(${frame.mountSizesMm.join("/")}mm)과 달라 변환 브라켓이 필요합니다.`
      );
    }

    // 2. 전기적 호환성 검사
    if (battery && motor) {
      if (battery.cells < motor.minCells || battery.cells > motor.maxCells) {
        flags.voltageMismatch = true;
        errors.push(
          `전압 불일치(모터 소손 위험): ${battery.cells}S 배터리는 ${motor.name} 지원 범위(${motor.minCells}S~${motor.maxCells}S)를 벗어납니다.`
        );
      }
    }

    if (fcEsc) {
      if (battery && (battery.cells < fcEsc.minCells || battery.cells > fcEsc.maxCells)) {
        flags.voltageMismatch = true;
        errors.push(
          `전압 불일치(ESC 손상 위험): ${battery.cells}S 배터리는 ${fcEsc.name} 지원 범위(${fcEsc.minCells}S~${fcEsc.maxCells}S)를 벗어납니다.`
        );
      }
      if (motor && motor.maxCurrentA > fcEsc.maxCurrentA) {
        flags.currentOverload = true;
        errors.push(
          `정격 전류 초과: 모터 최대 전류(${motor.maxCurrentA}A)가 ESC 허용 전류(${fcEsc.maxCurrentA}A)를 초과합니다.`
        );
      }
    } else if (flags.fcExcluded) {
      notices.push(
        "연구용 부분 구성: FC·ESC 스택이 [자체 보유/미포함]으로 설정되어 제어기 전압·전류 호환성은 사용자 자체 검증 대상으로 전환됩니다."
      );
    }

    if (flags.payloadExcluded) {
      notices.push(
        customPayloadG > 0
          ? `연구용 자체 임무장비(${customPayloadG}g)가 탑재 중량 및 추력 계산에 반영되었습니다.`
          : "GPS·임무장비가 [자체 보유/미포함] 상태입니다. 자체 센서 탑재 시 좌측 하단에서 예상 무게(g)를 입력하세요."
      );
    }

    // 3. 추력 대 중량비(TWR) 및 호버링 비행시간(80% 방전 원칙)
    let totalThrustG = null;
    let twr = null;
    let twrStatus = "unknown";
    let hoverTimeMin = null;
    let payloadHeadroomG = null;

    if (motor && totalWeightG > 0) {
      totalThrustG = motor.maxThrustG * 4;
      twr = totalThrustG / totalWeightG;
      payloadHeadroomG = Math.max(0, Math.round(totalThrustG / 2.0 - totalWeightG));

      if (twr < 1.8) {
        flags.lowTwr = true;
        twrStatus = "danger";
        errors.push(
          `추력 부족(TWR ${twr.toFixed(2)}): 안정적 이륙을 위한 최소 기준(1.80) 미만입니다. 모터를 상향하거나 중량을 줄이세요.`
        );
      } else if (twr < 2.5) {
        twrStatus = "adequate";
      } else {
        twrStatus = "excellent";
      }

      if (battery && twr > 0) {
        const usableAh = (battery.capacityMah * 0.8) / 1000;
        const avionicsA = flags.fcExcluded ? 0.5 : 1.0;
        const iHover = motor.maxCurrentA * 4 * Math.pow(1 / twr, 1.2) + avionicsA;
        hoverTimeMin = (usableAh / iHover) * 60;
      }
    }

    if (missing.length > 0) {
      errors.unshift(`미선택 항목 있음: ${missing.join(", ")}`);
    }

    // 종합 신호등 상태
    let overallStatus = "ok";
    let overallLabel = "정상 호환 (비행 적합)";
    if (errors.length > 0) {
      overallStatus = "error";
      overallLabel = `비호환 · 수정 필요 (${errors.length}건)`;
    } else if (flags.fcExcluded || flags.payloadExcluded) {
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
      missing,
      partsPrice,
      partsWeightG,
      customPayloadG,
      totalWeightG,
      laborOption,
      totalPrice,
      totalThrustG,
      twr,
      twrStatus,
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

  const exported = { evaluateBuild, evaluateRegulation };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.AEROBUILD_ENGINE = exported;
})(typeof window !== "undefined" ? window : globalThis);
