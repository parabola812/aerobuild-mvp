(function () {
  const data = window.AEROBUILD_DATA;
  const engine = window.AEROBUILD_ENGINE;
  const svgViewer = window.AEROBUILD_SVG;

  const state = {
    view: "builder",
    activePreset: "starter",
    purpose: "nonprofit",
    labor: "rtf",
    customPayloadG: 0,
    spin: true,
    openCategory: "frame",
    selected: { ...data.presets.starter.selected },
    excluded: { ...data.presets.starter.excluded }
  };

  function loadPreset(presetKey) {
    const preset = data.presets[presetKey];
    if (!preset) return;
    state.activePreset = presetKey;
    state.purpose = preset.purpose;
    state.labor = preset.labor;
    state.customPayloadG = preset.customPayloadG;
    state.selected = { ...preset.selected };
    state.excluded = { ...preset.excluded };
  }

  function applyQueryScene() {
    const params = new URLSearchParams(window.location.search);
    const scene = params.get("scene");
    if (!scene) return false;
    if (scene === "intro") {
      state.view = "intro";
      return false;
    }
    if (scene === "quote") {
      loadPreset("barebone");
      return true;
    }
    if (data.presets[scene]) {
      loadPreset(scene);
      if (scene === "conflict") {
        state.openCategory = "prop";
      } else if (scene === "barebone") {
        state.openCategory = "fcEsc";
      }
    }
    return false;
  }

  function setView(viewName) {
    state.view = viewName;
    const isBuilder = viewName === "builder";
    document.getElementById("view-builder").classList.toggle("hidden", !isBuilder);
    document.getElementById("builder-controls").classList.toggle("hidden", !isBuilder);
    document.getElementById("view-intro").classList.toggle("hidden", isBuilder);
    document.getElementById("nav-builder").classList.toggle("active", isBuilder);
    document.getElementById("nav-intro").classList.toggle("active", !isBuilder);
  }

  function renderHeaderState() {
    document
      .getElementById("purpose-nonprofit")
      .classList.toggle("active", state.purpose === "nonprofit");
    document
      .getElementById("purpose-commercial")
      .classList.toggle("active", state.purpose === "commercial");

    document.querySelectorAll(".preset-btn[data-preset]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preset === state.activePreset);
    });

    const spinBtn = document.getElementById("btn-toggle-spin");
    spinBtn.classList.toggle("active", state.spin);
    spinBtn.textContent = state.spin ? "프로펠러 회전 ON" : "프로펠러 회전 OFF";
  }

  function renderCategories(evalResult) {
    const list = document.getElementById("category-list");
    list.innerHTML = "";

    data.categories.forEach((cat) => {
      const isExcluded = cat.skippable && state.excluded[cat.id];
      const chosenPart = evalResult.selectedParts[cat.id];
      const isCollapsed = state.openCategory !== cat.id;

      const card = document.createElement("div");
      card.className = "cat-card" + (isCollapsed ? " collapsed" : "");

      const header = document.createElement("div");
      header.className = "cat-card-header";
      header.addEventListener("click", (e) => {
        if (e.target.closest(".skip-toggle")) return;
        state.openCategory = state.openCategory === cat.id ? null : cat.id;
        render();
      });

      const titleWrap = document.createElement("div");
      titleWrap.className = "cat-title-wrap";

      const title = document.createElement("span");
      title.className = "cat-title";
      title.textContent = cat.label;

      const chosen = document.createElement("span");
      chosen.className =
        "cat-chosen" +
        (isExcluded ? " is-excluded" : !chosenPart ? " is-missing" : "");
      chosen.textContent = isExcluded
        ? "자체 보유 / 미포함 (0원)"
        : chosenPart
        ? `${chosenPart.name} · ${chosenPart.weightG}g`
        : "미선택";

      titleWrap.appendChild(title);
      titleWrap.appendChild(chosen);

      const actions = document.createElement("div");
      actions.className = "cat-actions";

      if (cat.skippable) {
        const skipBtn = document.createElement("button");
        skipBtn.type = "button";
        skipBtn.className = "skip-toggle" + (isExcluded ? " active" : "");
        skipBtn.textContent = isExcluded ? "미포함 중" : "자체 보유(제외)";
        skipBtn.addEventListener("click", () => {
          state.excluded[cat.id] = !state.excluded[cat.id];
          state.activePreset = null;
          render();
        });
        actions.appendChild(skipBtn);
      }

      const chevron = document.createElement("span");
      chevron.style.fontSize = "11px";
      chevron.style.color = "#64748b";
      chevron.textContent = isCollapsed ? "▼" : "▲";
      actions.appendChild(chevron);

      header.appendChild(titleWrap);
      header.appendChild(actions);
      card.appendChild(header);

      const body = document.createElement("div");
      body.className = "cat-body";

      if (isExcluded) {
        const notice = document.createElement("div");
        notice.className = "excluded-notice";
        notice.innerHTML =
          "<strong>연구용 자체 보유 모드 활성:</strong> 해당 부품을 견적에서 제외(0원)하고 중앙 2D 설계도에 자체 장착 슬롯으로 표시합니다.";
        body.appendChild(notice);
      } else {
        data.parts[cat.id].forEach((part) => {
          const isSel = state.selected[cat.id] === part.id;
          const item = document.createElement("div");
          item.className = "part-item" + (isSel ? " selected" : "");
          item.addEventListener("click", () => {
            state.selected[cat.id] = part.id;
            state.activePreset = null;
            render();
          });

          const badgesHtml = (part.badges || [])
            .map((b) => `<span class="mini-badge">${b}</span>`)
            .join("");

          item.innerHTML = `
            <div class="part-top">
              <span>${part.name}</span>
              <span class="part-price">${part.price.toLocaleString()}원</span>
            </div>
            <div class="part-badges">
              <span class="mini-badge">${part.weightG}g</span>
              ${badgesHtml}
            </div>
          `;
          body.appendChild(item);
        });
      }

      card.appendChild(body);
      list.appendChild(card);
    });

    document.getElementById("custom-payload-badge").textContent = `${state.customPayloadG} g`;
    document.getElementById("custom-payload-input").value = state.customPayloadG;
    document.getElementById("custom-payload-range").value = Math.min(2000, state.customPayloadG);
  }

  function renderAlerts(evalResult) {
    const feed = document.getElementById("alert-feed");
    feed.innerHTML = "";

    evalResult.errors.forEach((msg) => {
      const div = document.createElement("div");
      div.className = "alert-item alert-err";
      div.textContent = "⛔ " + msg;
      feed.appendChild(div);
    });

    evalResult.warnings.forEach((msg) => {
      const div = document.createElement("div");
      div.className = "alert-item alert-warn";
      div.textContent = "⚠ " + msg;
      feed.appendChild(div);
    });

    evalResult.notices.forEach((msg) => {
      const div = document.createElement("div");
      div.className = "alert-item alert-rd";
      div.textContent = "🔬 " + msg;
      feed.appendChild(div);
    });

    if (
      evalResult.errors.length === 0 &&
      evalResult.warnings.length === 0 &&
      evalResult.notices.length === 0
    ) {
      const div = document.createElement("div");
      div.className = "alert-item alert-ok";
      div.textContent = "✓ 모든 기구적 간섭, 전기적 전압·전류 및 추력 여유 기준을 통과했습니다.";
      feed.appendChild(div);
    }
  }

  function renderRightPanel(evalResult) {
    const banner = document.getElementById("status-banner");
    banner.className = "status-banner " + evalResult.overallStatus;
    const iconMap = { ok: "●", research: "◈", warn: "▲", error: "✕" };
    banner.textContent = `${iconMap[evalResult.overallStatus]} ${evalResult.overallLabel}`;

    document.getElementById("metric-weight").textContent = `${evalResult.totalWeightG.toLocaleString()} g`;

    const twrEl = document.getElementById("metric-twr");
    if (evalResult.twr !== null) {
      const twrTag =
        evalResult.twrStatus === "danger"
          ? " (부족)"
          : evalResult.twrStatus === "adequate"
          ? " (적정)"
          : " (우수)";
      twrEl.textContent = evalResult.twr.toFixed(2) + " : 1" + twrTag;
      twrEl.className =
        "metric-value " +
        (evalResult.twrStatus === "danger"
          ? "error"
          : evalResult.twrStatus === "adequate"
          ? "warn"
          : "ok");
    } else {
      twrEl.textContent = "-";
      twrEl.className = "metric-value";
    }

    document.getElementById("metric-hover").textContent =
      evalResult.hoverTimeMin !== null ? `약 ${evalResult.hoverTimeMin.toFixed(1)} 분` : "-";
    document.getElementById("metric-headroom").textContent =
      evalResult.payloadHeadroomG !== null
        ? `+${evalResult.payloadHeadroomG.toLocaleString()} g`
        : "-";

    const reg = evalResult.regulation;
    const regTier = document.getElementById("reg-tier-badge");
    regTier.textContent = reg.tier;
    regTier.className = "reg-tier " + reg.badgeLevel;

    const regList = document.getElementById("reg-list");
    regList.innerHTML = `
      <li><strong>조종자격:</strong> ${reg.license}</li>
      <li><strong>기체신고:</strong> ${reg.registration}</li>
      <li><strong>의무보험:</strong> ${reg.insurance}</li>
      <li><strong>비행·인증:</strong> ${reg.certification} · ${reg.flightApproval}</li>
    `;

    const regTip = document.getElementById("reg-tip");
    if (reg.boundaryTip) {
      regTip.classList.remove("hidden");
      regTip.textContent = "💡 스마트 경계 팁: " + reg.boundaryTip;
    } else {
      regTip.classList.add("hidden");
    }

    const laborWrap = document.getElementById("labor-options");
    laborWrap.innerHTML = "";
    data.laborOptions.forEach((opt) => {
      const isSel = state.labor === opt.id;
      const item = document.createElement("label");
      item.className = "labor-item" + (isSel ? " selected" : "");

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "labor-opt";
      radio.checked = isSel;
      radio.addEventListener("change", () => {
        state.labor = opt.id;
        render();
      });

      const info = document.createElement("div");
      info.className = "labor-info";
      info.innerHTML = `
        <div class="labor-top">
          <span>${opt.label}</span>
          <span>+${opt.price.toLocaleString()}원</span>
        </div>
        <div class="labor-desc">${opt.desc}</div>
      `;

      item.appendChild(radio);
      item.appendChild(info);
      laborWrap.appendChild(item);
    });

    document.getElementById("parts-price").textContent = `${evalResult.partsPrice.toLocaleString()}원`;
    document.getElementById("labor-price").textContent = `+${evalResult.laborOption.price.toLocaleString()}원`;
    document.getElementById("total-price").textContent = `${evalResult.totalPrice.toLocaleString()}원`;
  }

  function openQuoteModal() {
    const evalResult = engine.evaluateBuild(data, state);
    const nowStr = new Date().toLocaleDateString("ko-KR");
    const purposeLabel = state.purpose === "commercial" ? "영리 · 사업용" : "비영리 · 연구용";
    document.getElementById("modal-meta").textContent =
      `발행일 ${nowStr} · 운용 목적: ${purposeLabel} · ${evalResult.overallLabel}`;

    let rowsHtml = "";
    data.categories.forEach((cat) => {
      const isEx = cat.skippable && state.excluded[cat.id];
      const part = evalResult.selectedParts[cat.id];
      if (isEx) {
        rowsHtml += `
          <tr>
            <td>${cat.label}</td>
            <td><strong>[자체 보유 / 미포함]</strong> 연구용 제외 슬롯</td>
            <td class="num">0 g</td>
            <td class="num">0원</td>
          </tr>
        `;
      } else if (part) {
        rowsHtml += `
          <tr>
            <td>${cat.label}</td>
            <td>${part.name}</td>
            <td class="num">${part.weightG} g</td>
            <td class="num">${part.price.toLocaleString()}원</td>
          </tr>
        `;
      } else {
        rowsHtml += `
          <tr>
            <td>${cat.label}</td>
            <td style="color:#dc2626">미선택</td>
            <td class="num">-</td>
            <td class="num">-</td>
          </tr>
        `;
      }
    });

    if (evalResult.customPayloadG > 0) {
      rowsHtml += `
        <tr>
          <td>자체 임무장비</td>
          <td>사용자 보유 커스텀 페이로드 (계산 반영)</td>
          <td class="num">${evalResult.customPayloadG} g</td>
          <td class="num">0원</td>
        </tr>
      `;
    }

    rowsHtml += `
      <tr>
        <td>조립 공임</td>
        <td>${evalResult.laborOption.label}</td>
        <td class="num">-</td>
        <td class="num">${evalResult.laborOption.price.toLocaleString()}원</td>
      </tr>
    `;

    const reg = evalResult.regulation;
    const twrStr = evalResult.twr ? `${evalResult.twr.toFixed(2)} : 1` : "-";
    const hoverStr = evalResult.hoverTimeMin ? `약 ${evalResult.hoverTimeMin.toFixed(1)}분` : "-";

    document.getElementById("modal-body").innerHTML = `
      <table class="quote-table">
        <thead>
          <tr>
            <th>구분</th>
            <th>선택 부품 및 사양</th>
            <th class="num">중량</th>
            <th class="num">금액</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr>
            <th colspan="2">총 이륙 중량 (MTOW) / 최종 견적 합계</th>
            <th class="num">${evalResult.totalWeightG.toLocaleString()} g</th>
            <th class="num" style="color:#1d4ed8;font-size:15px">${evalResult.totalPrice.toLocaleString()}원</th>
          </tr>
        </tfoot>
      </table>

      <div class="quote-summary-grid">
        <div class="quote-box">
          <h4>예상 비행 성능 요약</h4>
          <div>• 총 이륙중량: <strong>${evalResult.totalWeightG.toLocaleString()} g</strong></div>
          <div>• 추력 대 중량비(TWR): <strong>${twrStr}</strong></div>
          <div>• 예상 호버링(80% 방전): <strong>${hoverStr}</strong></div>
          <div>• 추가 페이로드 여유: <strong>+${evalResult.payloadHeadroomG ?? 0} g</strong></div>
        </div>
        <div class="quote-box">
          <h4>국내 항공안전법 체크리스트</h4>
          <div>• 중량 구간: <strong>${reg.tier}</strong></div>
          <div>• 조종자격: ${reg.license}</div>
          <div>• 기체신고: ${reg.registration}</div>
          <div>• 의무보험: ${reg.insurance}</div>
        </div>
      </div>
    `;

    document.getElementById("quote-modal").classList.remove("hidden");
  }

  function render() {
    setView(state.view);
    renderHeaderState();
    const evalResult = engine.evaluateBuild(data, state);
    renderCategories(evalResult);
    svgViewer.renderDroneSvg(document.getElementById("svg-stage"), evalResult, {
      spin: state.spin
    });
    renderAlerts(evalResult);
    renderRightPanel(evalResult);
  }

  // Event bindings
  document.getElementById("nav-builder").addEventListener("click", () => setView("builder"));
  document.getElementById("nav-intro").addEventListener("click", () => setView("intro"));
  document.getElementById("btn-go-builder").addEventListener("click", () => setView("builder"));

  document.getElementById("purpose-nonprofit").addEventListener("click", () => {
    state.purpose = "nonprofit";
    render();
  });
  document.getElementById("purpose-commercial").addEventListener("click", () => {
    state.purpose = "commercial";
    render();
  });

  document.querySelectorAll(".preset-btn[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      loadPreset(btn.dataset.preset);
      render();
    });
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    state.activePreset = null;
    state.customPayloadG = 0;
    state.excluded = { fcEsc: false, payload: false };
    state.selected = {
      frame: null,
      motor: null,
      prop: null,
      fcEsc: null,
      battery: null,
      payload: null
    };
    state.openCategory = "frame";
    render();
  });

  document.getElementById("btn-toggle-spin").addEventListener("click", () => {
    state.spin = !state.spin;
    render();
  });

  document.getElementById("custom-payload-range").addEventListener("input", (e) => {
    state.customPayloadG = Number(e.target.value) || 0;
    render();
  });
  document.getElementById("custom-payload-input").addEventListener("input", (e) => {
    state.customPayloadG = Math.max(0, Number(e.target.value) || 0);
    render();
  });

  document.getElementById("btn-open-quote").addEventListener("click", openQuoteModal);
  document.getElementById("btn-close-modal").addEventListener("click", () => {
    document.getElementById("quote-modal").classList.add("hidden");
  });
  document.getElementById("quote-modal").addEventListener("click", (e) => {
    if (e.target.id === "quote-modal") {
      document.getElementById("quote-modal").classList.add("hidden");
    }
  });

  document.getElementById("btn-print-quote").addEventListener("click", () => {
    window.print();
  });

  document.getElementById("btn-copy-quote").addEventListener("click", () => {
    const evalResult = engine.evaluateBuild(data, state);
    const lines = [
      "[AeroBuild 가상 조립 견적서]",
      `상태: ${evalResult.overallLabel}`,
      `총 중량(MTOW): ${evalResult.totalWeightG}g / TWR: ${evalResult.twr ? evalResult.twr.toFixed(2) : "-"}`,
      `법규 구간: ${evalResult.regulation.tier} (${evalResult.regulation.license})`,
      `최종 견적: ${evalResult.totalPrice.toLocaleString()}원 (${evalResult.laborOption.label})`
    ];
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lines.join("\n"));
    }
    const copyBtn = document.getElementById("btn-copy-quote");
    copyBtn.textContent = "복사 완료!";
    setTimeout(() => {
      copyBtn.textContent = "견적 내용 복사";
    }, 1500);
  });

  const shouldOpenQuote = applyQueryScene();
  render();
  if (shouldOpenQuote) {
    openQuoteModal();
  }
})();
