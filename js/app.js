(function () {
  const data = window.AEROBUILD_DATA;
  const engine = window.AEROBUILD_ENGINE;
  const svgViewer = window.AEROBUILD_SVG;
  const aiAdvisor = window.AEROBUILD_AI;

  const state = {
    view: "builder",
    mode: "guide", // 'guide' | 'expert'
    aiExpanded: true,
    aiResult: null,
    activePreset: "ai_deadcat",
    purpose: "nonprofit",
    labor: "rtf",
    customPayloadG: 0,
    spin: true,
    openCategory: "frame",
    selected: { ...data.presets.ai_deadcat.selected },
    excluded: { ...data.presets.ai_deadcat.excluded }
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
    state.mode = presetKey === "conflict_v3" ? "expert" : "guide";
  }

  function applyAiResult(res, promptText) {
    state.aiResult = {
      source: res.source,
      model: res.model,
      spec: res.spec,
      prompt: promptText
    };
    state.activePreset = null;
    state.purpose = res.build.purpose;
    state.labor = res.build.labor;
    state.customPayloadG = res.build.customPayloadG;
    state.selected = { ...res.build.selected };
    state.excluded = { ...res.build.excluded };
    state.mode = "guide";
    state.openCategory = "frame";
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
      loadPreset("rd_barebone");
      return true;
    }
    if (scene === "ai_deadcat") {
      const prompt = data.examplePrompts[0].text;
      document.getElementById("ai-prompt-input").value = prompt;
      const spec = aiAdvisor.parsePromptLocally(prompt, {});
      applyAiResult({ source: "local", model: "내장 도메인 파서", spec, build: aiAdvisor.synthesizeBuildFromSpec(spec) }, prompt);
      return false;
    }
    if (data.presets[scene]) {
      loadPreset(scene);
      if (scene === "conflict_v3") {
        state.openCategory = "prop";
        state.aiExpanded = false;
      } else if (scene === "rd_barebone") {
        state.openCategory = "fc";
        state.aiExpanded = false;
      } else {
        state.aiExpanded = false;
      }
    }
    return false;
  }

  function setView(viewName) {
    state.view = viewName;
    const isBuilder = viewName === "builder";
    document.getElementById("view-builder").classList.toggle("hidden", !isBuilder);
    document.getElementById("builder-controls").classList.toggle("hidden", !isBuilder);
    document.getElementById("ai-bar").classList.toggle("hidden", !isBuilder);
    document.getElementById("view-intro").classList.toggle("hidden", isBuilder);
    document.getElementById("nav-builder").classList.toggle("active", isBuilder);
    document.getElementById("nav-intro").classList.toggle("active", !isBuilder);
  }

  function renderAiBar() {
    const body = document.getElementById("ai-body");
    const toggleBtn = document.getElementById("btn-toggle-ai");
    body.classList.toggle("hidden", !state.aiExpanded);
    toggleBtn.textContent = state.aiExpanded ? "접기 ▲" : "펼치기 ▼";

    const box = document.getElementById("ai-result-box");
    if (!state.aiResult) {
      box.classList.add("hidden");
      return;
    }
    box.classList.remove("hidden");
    const { spec, source, model } = state.aiResult;
    const pointsHtml = (spec.designPoints || []).map((pt) => `<li>${pt}</li>`).join("");
    const sourceBadge =
      source === "gemini" ? `Gemini API (${model})` : `내장 도메인 파서 (Vercel 키 연동 시 Gemini 전환)`;
    box.innerHTML = `
      <div class="ai-res-top">
        <span class="ai-res-title">◈ ${spec.summaryTitle}</span>
        <span class="ai-source-pill">${sourceBadge}</span>
      </div>
      <div class="ai-res-rationale">${spec.rationale}</div>
      <ul class="ai-res-points">${pointsHtml}</ul>
    `;
  }

  function renderHeaderState() {
    document.getElementById("purpose-nonprofit").classList.toggle("active", state.purpose === "nonprofit");
    document.getElementById("purpose-commercial").classList.toggle("active", state.purpose === "commercial");

    document.querySelectorAll(".preset-btn[data-preset]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preset === state.activePreset);
    });

    document.getElementById("mode-guide").classList.toggle("active", state.mode === "guide");
    document.getElementById("mode-expert").classList.toggle("active", state.mode === "expert");
    document.getElementById("filter-hint").textContent =
      state.mode === "guide"
        ? "가이드 모드: 호환 범위 내 부품만 표시"
        : "전문가 모드: 전체 부품 표시 (비호환 검증 가능)";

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
      const lineTotal = evalResult.lineTotals[cat.id];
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
      const qtySuffix = lineTotal && lineTotal.qty > 1 ? ` (×${lineTotal.qty})` : "";
      title.textContent = cat.label + qtySuffix;

      const chosen = document.createElement("span");
      chosen.className =
        "cat-chosen" + (isExcluded ? " is-excluded" : !chosenPart ? " is-missing" : "");
      chosen.textContent = isExcluded
        ? "자체 보유 / 미포함 (0원)"
        : chosenPart
        ? `${chosenPart.name} · ${lineTotal.weightG}g`
        : "미선택";

      titleWrap.appendChild(title);
      titleWrap.appendChild(chosen);

      const actions = document.createElement("div");
      actions.className = "cat-actions";

      if (cat.skippable) {
        const skipBtn = document.createElement("button");
        skipBtn.type = "button";
        skipBtn.className = "skip-toggle" + (isExcluded ? " active" : "");
        skipBtn.textContent = isExcluded ? "미포함" : "자체보유";
        skipBtn.addEventListener("click", () => {
          state.excluded[cat.id] = !state.excluded[cat.id];
          state.activePreset = null;
          render();
        });
        actions.appendChild(skipBtn);
      }

      const chevron = document.createElement("span");
      chevron.style.fontSize = "10px";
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
          "<strong>연구용 자체 보유 활성화:</strong> 0원/0g 처리되며 중앙 2D 설계도에 자체 장착 슬롯으로 반영됩니다.";
        body.appendChild(notice);
      } else {
        const allParts = data.parts[cat.id];
        let hiddenCount = 0;

        allParts.forEach((part) => {
          const isSel = state.selected[cat.id] === part.id;
          const compat = engine.checkPartCompatibility(data, state, cat.id, part);

          if (state.mode === "guide" && !compat.compatible && !isSel) {
            hiddenCount++;
            return;
          }

          const lt = engine.getQtyAndUnit(cat.id, part, evalResult.motorCount);
          const item = document.createElement("div");
          item.className =
            "part-item" + (isSel ? " selected" : "") + (!compat.compatible ? " incompat" : "");
          item.addEventListener("click", () => {
            state.selected[cat.id] = part.id;
            state.activePreset = null;
            render();
          });

          const badgesHtml = (part.badges || [])
            .map((b) => `<span class="mini-badge">${b}</span>`)
            .join("");
          const compatBadge = !compat.compatible
            ? `<span class="mini-badge bad">⛔ ${compat.reason}</span>`
            : "";

          item.innerHTML = `
            <div class="part-top">
              <span>${part.name}${lt.qty > 1 ? ` ×${lt.qty}` : ""}</span>
              <span class="part-price">${lt.price.toLocaleString()}원</span>
            </div>
            <div class="part-badges">
              <span class="mini-badge">${lt.weightG}g</span>
              ${badgesHtml}
              ${compatBadge}
            </div>
          `;
          body.appendChild(item);
        });

        if (state.mode === "guide" && hiddenCount > 0) {
          const note = document.createElement("div");
          note.className = "filter-note";
          note.textContent = `※ 규격이 맞지 않는 ${hiddenCount}종 부품은 가이드 모드에서 자동 숨김 처리됨`;
          body.appendChild(note);
        }
      }

      card.appendChild(body);
      list.appendChild(card);
    });

    document.getElementById("custom-payload-badge").textContent = `${state.customPayloadG} g`;
    document.getElementById("custom-payload-input").value = state.customPayloadG;
    document.getElementById("custom-payload-range").value = Math.min(3000, state.customPayloadG);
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
      div.textContent = "✓ 프레임·모터-프롭·ESC·파워보드·FC·배터리 9모듈 호환성을 모두 통과했습니다.";
      feed.appendChild(div);
    }
  }

  function renderRightPanel(evalResult) {
    const banner = document.getElementById("status-banner");
    banner.className = "status-banner " + evalResult.overallStatus;
    const iconMap = { ok: "●", research: "◈", warn: "▲", error: "✕" };
    banner.textContent = `${iconMap[evalResult.overallStatus]} ${evalResult.overallLabel}`;

    const frame = evalResult.selectedParts.frame;
    if (frame) {
      document.getElementById("layout-subtitle").textContent =
        data.layoutLabels[frame.layoutType] || frame.name;
    }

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

    document.getElementById("reg-list").innerHTML = `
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
      const lt = evalResult.lineTotals[cat.id];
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
            <td>${part.name}${lt.qty > 1 ? ` (×${lt.qty})` : ""}</td>
            <td class="num">${lt.weightG} g</td>
            <td class="num">${lt.price.toLocaleString()}원</td>
          </tr>
        `;
      }
    });

    if (evalResult.customPayloadG > 0) {
      rowsHtml += `
        <tr>
          <td>자체 임무장비</td>
          <td>사용자 보유 커스텀 페이로드</td>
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
          <tr><th>구분</th><th>선택 부품 및 수량</th><th class="num">중량</th><th class="num">금액</th></tr>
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
          <div>• 유효 추력 / TWR: <strong>${evalResult.totalThrustG ?? 0}g / ${twrStr}</strong></div>
          <div>• 예상 호버링(80% 방전): <strong>${hoverStr}</strong></div>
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

  function renderExampleChips() {
    const wrap = document.getElementById("ai-example-chips");
    wrap.innerHTML = "";
    data.examplePrompts.forEach((ex) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ex-chip";
      btn.textContent = ex.label;
      btn.addEventListener("click", () => {
        document.getElementById("ai-prompt-input").value = ex.text;
        runAiFlow();
      });
      wrap.appendChild(btn);
    });
  }

  async function runAiFlow() {
    const inputEl = document.getElementById("ai-prompt-input");
    const btn = document.getElementById("btn-ai-design");
    const text = inputEl.value.trim() || data.examplePrompts[0].text;
    if (!inputEl.value.trim()) inputEl.value = text;

    const toggles = {
      fcExcluded: document.getElementById("ai-tog-fc").checked,
      indoorNoGps: document.getElementById("ai-tog-indoor").checked,
      purpose: document.getElementById("ai-tog-commercial").checked ? "commercial" : "nonprofit",
      customPayloadG: state.customPayloadG
    };

    btn.disabled = true;
    btn.textContent = "AI 설계 분석 중...";
    try {
      const res = await aiAdvisor.requestAiDesign(text, toggles);
      applyAiResult(res, text);
      render();
    } finally {
      btn.disabled = false;
      btn.textContent = "AI로 초기 기체 설계";
    }
  }

  function render() {
    setView(state.view);
    renderAiBar();
    renderHeaderState();
    const evalResult = engine.evaluateBuild(data, state);
    renderCategories(evalResult);
    svgViewer.renderDroneSvg(document.getElementById("svg-stage"), evalResult, { spin: state.spin });
    renderAlerts(evalResult);
    renderRightPanel(evalResult);
  }

  // Event bindings
  renderExampleChips();
  document.getElementById("btn-toggle-ai").addEventListener("click", () => {
    state.aiExpanded = !state.aiExpanded;
    renderAiBar();
  });
  document.getElementById("btn-ai-design").addEventListener("click", runAiFlow);
  document.getElementById("ai-prompt-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runAiFlow();
  });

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

  document.getElementById("mode-guide").addEventListener("click", () => {
    state.mode = "guide";
    render();
  });
  document.getElementById("mode-expert").addEventListener("click", () => {
    state.mode = "expert";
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
    state.aiResult = null;
    state.customPayloadG = 0;
    state.excluded = { esc: false, power: false, fc: false, nav: false, payload: false };
    state.selected = {
      frame: null, motor: null, prop: null, esc: null, power: null,
      fc: null, battery: null, nav: null, payload: null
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
  document.getElementById("btn-print-quote").addEventListener("click", () => window.print());
  document.getElementById("btn-copy-quote").addEventListener("click", () => {
    const evalResult = engine.evaluateBuild(data, state);
    const lines = [
      "[AeroBuild v3 가상 조립 견적서]",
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
