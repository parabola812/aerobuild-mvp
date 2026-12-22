(function () {
  const data = window.AEROBUILD_DATA;
  const engine = window.AEROBUILD_ENGINE;
  const thumbs = window.AEROBUILD_THUMBS;
  const aiAdvisor = window.AEROBUILD_AI;
  const viewer3d = window.AEROBUILD_3D;

  const state = {
    stage: "interview", // 'interview' | 'builder'
    turnCount: 0,
    messages: [],
    pendingQuestions: [],
    pickedOptions: {},
    isThinking: false,
    retryError: null,
    lastEngineSource: null,
    lastEngineInfo: "",
    scopeMode: "narrow", // 'narrow' | 'all'
    allowedScope: null,
    aiMeta: null,
    adaptations: [],
    showRationale: false,
    openRightDrawer: null,
    quickDocsOpen: false,
    showCgOverlay: true,
    hoveredCat: null,
    windLevel: "moderate",
    envSim: { tempC: 20, windMs: 5, flightMode: "cruise", batteryPacks: 1 },
    purpose: "nonprofit",
    labor: "rtf",
    propGuard: false,
    customPayloadG: 0,
    spin: true,
    camPreset: "iso",
    openCategory: "frame",
    detailTarget: null,
    searchQuery: "",
    compatOnly: false,
    refineOpen: false,
    refineThinking: false,
    refineLog: [],
    refineError: null,
    lastRefinePrompt: "",
    prevBuildSnapshot: null,
    prevMetrics: null,
    spareMode: false,
    spareCart: [],
    quoteMode: "full",
    includeConsumables: false,
    lastRetrofitResult: null,
    statement: {
      buyer: "고객 (기관·연구실)",
      receiver: "담당자",
      date: new Date().toISOString().slice(0, 10),
      vatMode: "included",
      note: ""
    },
    selected: {
      frame: "frame_f260_dc",
      motor: "motor_2306_cine",
      prop: "prop_5_3b",
      esc: "esc_4in1_45a",
      power: "pwr_pdb_5v12v",
      fc: "fc_f405_std",
      battery: "bat_4s_4500",
      nav: "nav_m10_elrs",
      payload: "pay_action_gimbal"
    },
    excluded: { esc: false, power: false, fc: false, nav: false, payload: false }
  };

  function resetInterview() {
    state.stage = "interview";
    state.turnCount = 0;
    state.pendingQuestions = [];
    state.pickedOptions = {};
    state.isThinking = false;
    state.retryError = null;
    state.lastEngineSource = null;
    state.lastEngineInfo = "";
    state.refineOpen = false;
    state.refineThinking = false;
    state.refineLog = [];
    state.refineError = null;
    state.lastRefinePrompt = "";
    state.prevBuildSnapshot = null;
    state.prevMetrics = null;
    try { localStorage.removeItem("aerobuild-saved-state-v1"); } catch (_) {}
    state.messages = [
      {
        role: "assistant",
        stageTitle: "AI 설계 시작 (1/3단계)",
        text: "안녕하세요! 원하시는 드론의 용도나 비행 환경(예: 영상 촬영, 강풍 점검, 연구실 실내, 250g 이하 등)을 편하게 적어주세요."
      }
    ];
  }

  function applySynthesizedResult(res) {
    if (!res || !res.build || !res.build.selected) {
      throw new Error("설계 결과 조합(build)이 비어 있습니다.");
    }
    state.stage = "builder";
    state.scopeMode = "narrow";
    state.allowedScope = res.allowedScope || null;
    state.adaptations = Array.isArray(res.adaptations) ? res.adaptations : [];
    state.showRationale = false;
    state.openRightDrawer = null;
    state.aiMeta = {
      source: res.source,
      model: res.model,
      spec: res.spec
    };
    state.purpose = res.build.purpose;
    state.windLevel = res.build.windLevel || "moderate";
    state.labor = res.build.labor;
    state.propGuard = Boolean(res.build.propGuard);
    state.customPayloadG = res.build.customPayloadG;
    state.selected = { ...res.build.selected };
    state.excluded = { ...res.build.excluded };
    state.openCategory = "frame";
  }

  async function executeTurnRequest(options) {
    state.isThinking = true;
    state.retryError = null;
    renderInterview();

    const sendBtn = document.getElementById("btn-chat-send");
    const chatInput = document.getElementById("chat-input");
    sendBtn.disabled = true;
    chatInput.disabled = true;
    sendBtn.textContent = "응답 준비 중...";

    try {
      const res = await aiAdvisor.runInterviewTurn(state.messages, state.turnCount, options);
      state.isThinking = false;

      if (!res || res.status === "error") {
        state.lastEngineSource = "error";
        state.lastEngineInfo = (res && res.errorReason) || "API 연결 지연";
        state.retryError = (res && res.errorReason) || "일시적 응답 지연이 발생했습니다.";
        renderInterview();
        return;
      }

      state.lastEngineSource = res.source;
      state.lastEngineInfo =
        res.source === "gemini"
          ? `Gemini API 실시간 응답 (${res.model})`
          : `로컬 문맥 엔진 (${res.fallbackReason || "오프라인"})`;

      if (res.status === "clarify" && state.turnCount < 3) {
        state.messages.push({
          role: "assistant",
          stageTitle: res.stageTitle || `${state.turnCount}단계 추가 확인`,
          text: res.assistantMessage || "세부 조건을 선택해 주세요."
        });
        state.pendingQuestions = Array.isArray(res.questions) ? res.questions : [];
        renderInterview();
      } else {
        applySynthesizedResult(res);
        render();
      }
    } catch (err) {
      state.isThinking = false;
      state.stage = "interview";
      state.lastEngineSource = "error";
      state.lastEngineInfo = "응답 처리 오류";
      state.retryError = (err && err.message) || "응답 처리 중 오류가 발생했습니다.";
      renderInterview();
    } finally {
      state.isThinking = false;
      sendBtn.disabled = false;
      chatInput.disabled = false;
      sendBtn.textContent = "전송";
    }
  }

  async function handleUserTurn(userText) {
    const clean = String(userText || "").trim();
    if (!clean || state.isThinking) return;

    state.messages.push({ role: "user", text: clean });
    state.turnCount += 1;
    state.pendingQuestions = [];
    state.pickedOptions = {};
    await executeTurnRequest({ allowFallback: false });
  }

  function renderInterview() {
    document.getElementById("stage-interview").classList.toggle("hidden", state.stage !== "interview");
    document.getElementById("stage-builder").classList.toggle("hidden", state.stage !== "builder");
    if (state.stage !== "interview") return;

    // 3단계 진행 표시
    const s1 = document.getElementById("step-dot-1");
    const s2 = document.getElementById("step-dot-2");
    const s3 = document.getElementById("step-dot-3");
    [s1, s2, s3].forEach((el) => el.classList.remove("active", "done"));
    if (state.turnCount === 0) {
      s1.classList.add("active");
    } else if (state.turnCount === 1) {
      s1.classList.add("done");
      s2.classList.add("active");
    } else {
      s1.classList.add("done");
      s2.classList.add("done");
      s3.classList.add("active");
    }

    const engPill = document.getElementById("engine-status-pill");
    if (!state.lastEngineSource) {
      engPill.className = "engine-pill";
      engPill.textContent = "✦ AI 맞춤 설계 준비 완료";
    } else if (state.lastEngineSource === "gemini") {
      engPill.className = "engine-pill gemini";
      engPill.textContent = "✦ " + state.lastEngineInfo;
    } else if (state.lastEngineSource === "error") {
      engPill.className = "engine-pill error";
      engPill.textContent = "⚠ " + state.lastEngineInfo;
    } else {
      engPill.className = "engine-pill local";
      engPill.textContent = "⚙ " + state.lastEngineInfo;
    }

    const log = document.getElementById("chat-log");
    log.innerHTML = "";
    state.messages.forEach((m) => {
      const row = document.createElement("div");
      row.className = "msg-row " + m.role;
      const bubble = document.createElement("div");
      bubble.className = "msg-bubble";
      bubble.innerHTML =
        (m.stageTitle ? `<span class="msg-stage-tag">${m.stageTitle}</span>` : "") + m.text;
      row.appendChild(bubble);
      log.appendChild(row);
    });

    if (state.isThinking) {
      const tRow = document.createElement("div");
      tRow.className = "msg-row assistant";
      const tBubble = document.createElement("div");
      tBubble.className = "msg-bubble typing-bubble";
      const thinkingMsg =
        state.turnCount >= 3
          ? "최적 기체 구조와 9모듈 호환 부품을 설계하고 있습니다..."
          : "AI가 요구사항을 분석해 맞춤 질문을 준비하고 있습니다...";
      tBubble.innerHTML = `
        <div class="typing-dots"><span></span><span></span><span></span></div>
        <span class="typing-text">${thinkingMsg}</span>
      `;
      tRow.appendChild(tBubble);
      log.appendChild(tRow);
    }

    log.scrollTop = log.scrollHeight;

    const clarify = document.getElementById("clarify-area");
    if (state.retryError) {
      clarify.classList.remove("hidden");
      clarify.innerHTML = `
        <div class="retry-card">
          <div>
            <strong>Gemini 응답 지연/오류 (${state.retryError})</strong><br />
            <small>대화 맥락이 끊기지 않도록 로컬 엔진으로 자동 전환하지 않았습니다. 다시 요청하거나 로컬 엔진으로 이어갈 수 있습니다.</small>
          </div>
          <div class="retry-actions">
            <button id="btn-retry-gemini" class="btn-retry-gemini" type="button">↺ Gemini로 다시 요청</button>
            <button id="btn-retry-local" class="btn-retry-local" type="button">로컬 엔진으로 계속</button>
          </div>
        </div>
      `;
      clarify.querySelector("#btn-retry-gemini").addEventListener("click", () => {
        executeTurnRequest({ allowFallback: false });
      });
      clarify.querySelector("#btn-retry-local").addEventListener("click", () => {
        executeTurnRequest({ forceLocal: true, allowFallback: true });
      });
    } else if (!Array.isArray(state.pendingQuestions) || state.pendingQuestions.length === 0) {
      clarify.classList.add("hidden");
    } else {
      clarify.classList.remove("hidden");
      clarify.innerHTML = "";

      state.pendingQuestions.forEach((q, idx) => {
        if (!q || typeof q !== "object") return;
        const qId = String(q.id || `q_${idx}`);
        const block = document.createElement("div");
        const label = document.createElement("div");
        label.className = "clarify-q-label";
        label.textContent = q.label || `확인 항목 ${idx + 1}`;
        block.appendChild(label);

        const opts = document.createElement("div");
        opts.className = "clarify-opts";
        (Array.isArray(q.options) ? q.options : []).forEach((optText) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "opt-chip" + (state.pickedOptions[qId] === optText ? " picked" : "");
          btn.textContent = optText;
          btn.addEventListener("click", () => {
            state.pickedOptions[qId] = optText;
            renderInterview();
          });
          opts.appendChild(btn);
        });
        block.appendChild(opts);
        clarify.appendChild(block);
      });

      const subRow = document.createElement("div");
      subRow.className = "clarify-submit-row";
      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "btn-clarify-next";
      nextBtn.textContent =
        state.turnCount >= 2 ? "선택 내용으로 최종 3D 기체 생성 →" : "선택 내용 전달하고 다음 단계 →";
      nextBtn.addEventListener("click", () => {
        const answers = Object.values(state.pickedOptions);
        if (answers.length === 0) {
          handleUserTurn("표준 권장 조건으로 진행해줘");
        } else {
          handleUserTurn(answers.join(" / "));
        }
      });
      subRow.appendChild(nextBtn);
      clarify.appendChild(subRow);
    }
  }

  function renderAiSummaryBar(evalResult) {
    const titleEl = document.getElementById("ai-sum-title");
    const srcEl = document.getElementById("ai-sum-source");
    const chipEl = document.getElementById("ai-actual-chip");
    const ratEl = document.getElementById("ai-sum-rationale");
    const ptsEl = document.getElementById("ai-sum-points");
    const drawerEl = document.getElementById("ai-rationale-drawer");
    const toggleBtn = document.getElementById("btn-toggle-rationale");
    const adaptBox = document.getElementById("ai-adaptation-box");

    const f = evalResult && evalResult.selectedParts ? evalResult.selectedParts.frame : null;
    const p = evalResult && evalResult.selectedParts ? evalResult.selectedParts.prop : null;
    if (f) {
      const guardSuffix =
        evalResult.propGuard && evalResult.propGuard.active
          ? ` · ${evalResult.propGuard.mode === "integrated" ? "덕트 가드" : "가드 ON"}`
          : "";
      chipEl.textContent = `적용: ${f.name.split(" ")[0]}${p ? ` · ${p.diameterInch}"` : ""} · ${evalResult.totalWeightG.toLocaleString()}g${guardSuffix}`;
      chipEl.classList.remove("hidden");
    } else {
      chipEl.classList.add("hidden");
    }

    drawerEl.classList.toggle("hidden", !state.showRationale);
    toggleBtn.textContent = state.showRationale ? "상세 근거 ▴" : "상세 근거 ▾";

    if (state.adaptations && state.adaptations.length > 0) {
      adaptBox.classList.remove("hidden");
      adaptBox.innerHTML = state.adaptations
        .map(
          (a) =>
            `<div class="adapt-item"><strong>⚠ ${escapeHtml(a.title)}</strong><span>${escapeHtml(a.detail)}</span></div>`
        )
        .join("");
    } else {
      adaptBox.classList.add("hidden");
      adaptBox.innerHTML = "";
    }

    if (!state.aiMeta || !state.aiMeta.spec) {
      titleEl.textContent = "수동 3D 드론 설계 모드";
      srcEl.textContent = "직접 구성";
      ratEl.textContent = "9모듈 부품을 직접 조합하거나 [AI 다시 질문하기]로 맞춤 추천을 받을 수 있습니다.";
      ptsEl.innerHTML = "";
      return;
    }

    const { spec, source, model } = state.aiMeta;
    titleEl.textContent = `◈ ${spec.summaryTitle || "AI 맞춤 드론 설계"}`;
    srcEl.textContent = source === "gemini" ? `Gemini (${model})` : "내장 엔진";
    ratEl.textContent = spec.rationale || "";
    const points = Array.isArray(spec.designPoints)
      ? spec.designPoints
      : typeof spec.designPoints === "string" && spec.designPoints.trim()
      ? [spec.designPoints.trim()]
      : [];
    ptsEl.innerHTML = points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("");
  }

  function renderCategories(evalResult) {
    const list = document.getElementById("category-list");
    list.innerHTML = "";

    const totalCatalogCount = data.categories.reduce(
      (sum, c) => sum + ((data.parts[c.id] || []).length),
      0
    );
    const query = (state.searchQuery || "").trim().toLowerCase();
    const isNarrow = state.scopeMode === "narrow" && state.allowedScope && !query;
    const showSearch = state.scopeMode === "all" || Boolean(query);
    document.getElementById("catalog-search-bar").classList.toggle("hidden", !showSearch);
    document.getElementById("scope-narrow").classList.toggle("active", state.scopeMode === "narrow" && !query);
    document.getElementById("scope-all").classList.toggle("active", state.scopeMode === "all" || Boolean(query));
    document.getElementById("scope-subtitle").textContent = query
      ? `"${state.searchQuery}" 전체 ${totalCatalogCount}종 검색 중`
      : isNarrow
      ? "AI 추천 호환 후보"
      : `전체 ${totalCatalogCount}종 (호환 우선)`;

    data.categories.forEach((cat) => {
      const isExcluded = cat.skippable && state.excluded[cat.id];
      const chosenPart = evalResult.selectedParts[cat.id];
      const lineTotal = evalResult.lineTotals[cat.id];
      const isCollapsed = state.openCategory !== cat.id;

      const card = document.createElement("div");
      card.className = "cat-card" + (isCollapsed ? " collapsed" : "");
      card.style.setProperty("--cat-color", `var(--c-${cat.id})`);
      card.addEventListener("mouseenter", () => {
        state.hoveredCat = cat.id;
        if (viewer3d.setHighlightCategory) viewer3d.setHighlightCategory(cat.id);
        updateViewerHudLegend(evalResult);
      });
      card.addEventListener("mouseleave", () => {
        state.hoveredCat = null;
        if (viewer3d.setHighlightCategory) viewer3d.setHighlightCategory(null);
        updateViewerHudLegend(evalResult);
      });

      const header = document.createElement("div");
      header.className = "cat-card-header";
      header.addEventListener("click", (e) => {
        if (e.target.closest(".skip-toggle")) return;
        state.openCategory = state.openCategory === cat.id ? null : cat.id;
        renderBuilder();
      });

      const titleWrap = document.createElement("div");
      titleWrap.className = "cat-title-wrap";
      const title = document.createElement("span");
      title.className = "cat-title";
      const iconWrap = document.createElement("span");
      iconWrap.className = "cat-icon";
      iconWrap.setAttribute("aria-hidden", "true");
      iconWrap.innerHTML = thumbs.getCategoryIconSvg ? thumbs.getCategoryIconSvg(cat.id) : "";
      title.appendChild(iconWrap);
      const cleanLabel = String(cat.label || "").replace(/^\d+\.\s*/, "");
      title.appendChild(
        document.createTextNode(cleanLabel + (lineTotal && lineTotal.qty > 1 ? ` (×${lineTotal.qty})` : ""))
      );

      const chosen = document.createElement("span");
      chosen.className = "cat-chosen" + (isExcluded ? " is-excluded" : !chosenPart ? " is-missing" : "");
      chosen.textContent = isExcluded
        ? cat.id === "payload" && state.customPayloadG === 0
          ? "미장착 / 자체보유 (0원)"
          : "자체 보유 / 미포함 (0원)"
        : chosenPart
        ? `${chosenPart.name} · ${lineTotal.weightG}g`
        : "미선택";
      titleWrap.appendChild(title);
      titleWrap.appendChild(chosen);

      const actions = document.createElement("div");
      actions.className = "cat-actions";
      const curCompat =
        !isExcluded && chosenPart ? engine.checkPartCompatibility(data, state, cat.id, chosenPart) : null;
      if (curCompat && !curCompat.compatible) {
        const errDot = document.createElement("span");
        errDot.className = "cat-status-dot is-err";
        errDot.title = curCompat.reason || "호환 오류";
        actions.appendChild(errDot);
      }
      if (cat.skippable) {
        const skipBtn = document.createElement("button");
        skipBtn.type = "button";
        skipBtn.className = "skip-toggle" + (isExcluded ? " active" : "");
        skipBtn.textContent = isExcluded ? "미포함" : "자체보유";
        skipBtn.addEventListener("click", () => {
          if (!state.excluded[cat.id] && (cat.id === "esc" || cat.id === "power")) {
            openExcludeConfirmModal(cat.id);
            return;
          }
          state.excluded[cat.id] = !state.excluded[cat.id];
          renderBuilder();
        });
        actions.appendChild(skipBtn);
      }
      const chev = document.createElement("span");
      chev.className = "cat-chev";
      chev.textContent = isCollapsed ? "▼" : "▲";
      actions.appendChild(chev);

      header.appendChild(titleWrap);
      header.appendChild(actions);
      card.appendChild(header);

      const body = document.createElement("div");
      body.className = "cat-body";

      if (isExcluded) {
        const notice = document.createElement("div");
        notice.className = "excluded-notice";
        notice.innerHTML =
          cat.id === "payload" && state.customPayloadG === 0
            ? "<strong>임무장비 미장착 (순수 비행·교육용):</strong> 0원/0g 처리되며 필요 시 상단 [미포함] 버튼을 눌러 장비를 추가할 수 있습니다."
            : "<strong>자체 보유 / 제외 활성화:</strong> 0원/0g 처리되며 3D 설계도에 파란 와이어프레임 슬롯으로 표시됩니다.";
        body.appendChild(notice);
      } else {
        const allParts = data.parts[cat.id];
        const scopedIds = isNarrow ? state.allowedScope[cat.id] || [] : null;
        let hiddenCount = 0;

        // 호환 부품 우선 정렬 (narrow 모드에서는 AI 추천 순서 유지)
        const decorated = allParts.map((part, idx) => {
          const isSel = state.selected[cat.id] === part.id;
          const compat = engine.checkPartCompatibility(data, state, cat.id, part);
          const inScope = !isNarrow || !scopedIds || scopedIds.includes(part.id) || isSel;
          const scopeRank = scopedIds ? scopedIds.indexOf(part.id) : -1;
          const searchHay = [
            part.name,
            part.summary || "",
            (part.badges || []).join(" "),
            part.detail ? part.detail.dims || "" : ""
          ]
            .join(" ")
            .toLowerCase();
          const matchesQuery = !query || searchHay.includes(query);
          const matchesCompat = !state.compatOnly || compat.compatible || isSel;

          return { part, idx, isSel, compat, inScope, scopeRank, matchesQuery, matchesCompat };
        });

        decorated.sort((a, b) => {
          if (isNarrow) {
            const ar = a.scopeRank === -1 ? 999 : a.scopeRank;
            const br = b.scopeRank === -1 ? 999 : b.scopeRank;
            if (ar !== br) return ar - br;
          }
          if (a.isSel !== b.isSel) return a.isSel ? -1 : 1;
          if (a.compat.compatible !== b.compat.compatible) return a.compat.compatible ? -1 : 1;
          return a.idx - b.idx;
        });

        let shownCount = 0;
        decorated.forEach(({ part, isSel, compat, inScope, matchesQuery, matchesCompat }) => {
          if (!inScope) {
            hiddenCount++;
            return;
          }
          if (!matchesQuery || !matchesCompat) {
            return;
          }
          shownCount++;

          const lt = engine.getQtyAndUnit(cat.id, part, evalResult.motorCount);
          const item = document.createElement("div");
          item.className =
            "part-item" + (isSel ? " selected" : "") + (!compat.compatible ? " incompat" : "");
          item.addEventListener("click", (e) => {
            if (e.target.closest(".btn-detail")) return;
            state.selected[cat.id] = part.id;
            renderBuilder();
          });

          const thumbHtml = `<div class="part-thumb">${thumbs.getPartIllustrationSvg(cat.id, part, 52)}</div>`;
          const recTag =
            isNarrow && scopedIds && scopedIds[0] === part.id
              ? `<span class="mini-badge rec">AI 추천</span>`
              : "";
          const compatBadge = !compat.compatible
            ? `<span class="mini-badge bad">⛔ ${compat.reason}</span>`
            : "";
          const coreBadge = (part.badges || [])[0]
            ? `<span class="mini-badge">${part.badges[0]}</span>`
            : "";

          item.innerHTML = `
            ${thumbHtml}
            <div class="part-main">
              <div class="part-name">${part.name}${lt.qty > 1 ? ` ×${lt.qty}` : ""}</div>
              <div class="part-summary">${part.summary || ""}</div>
              <div class="part-footer">
                <div class="part-badges">
                  ${recTag}
                  <span class="mini-badge">${lt.weightG}g</span>
                  ${coreBadge}
                  ${compatBadge}
                </div>
                <div class="part-footer-right">
                  <span class="part-price">${lt.price.toLocaleString()}원</span>
                  <button class="btn-detail" type="button">상세</button>
                </div>
              </div>
            </div>
          `;
          item.querySelector(".btn-detail").addEventListener("click", () => openDetailModal(cat, part));
          body.appendChild(item);
        });

        if (shownCount === 0) {
          const emptyNote = document.createElement("div");
          emptyNote.className = "filter-note";
          emptyNote.textContent = "조건(검색어/호환 필터)에 해당하는 부품이 이 카테고리에 없습니다.";
          body.appendChild(emptyNote);
        }

        if (isNarrow && hiddenCount > 0) {
          const note = document.createElement("div");
          note.className = "filter-note";
          note.textContent = `※ AI가 추린 비교 후보만 표시 중 (나머지 ${hiddenCount}종은 [전체 보기]에서 확인)`;
          body.appendChild(note);
        }
      }

      card.appendChild(body);
      list.appendChild(card);
    });

    const pgBox = document.getElementById("prop-guard-box");
    const pgToggle = document.getElementById("prop-guard-toggle");
    const pgBadge = document.getElementById("prop-guard-badge");
    const pgDesc = document.getElementById("prop-guard-desc");
    const pgCamBtn = document.getElementById("btn-toggle-guard");
    const pgCamLbl = document.getElementById("btn-toggle-guard-label");
    if (evalResult && evalResult.propGuard) {
      const pg = evalResult.propGuard;
      if (pgBox && pgToggle && pgBadge && pgDesc) {
        pgBox.classList.remove("hidden");
        if (pg.mode === "integrated") {
          pgToggle.checked = true;
          pgToggle.disabled = true;
          pgBox.classList.add("is-active");
          pgBox.classList.remove("is-disabled");
          pgBadge.textContent = "일체형 덕트";
          pgDesc.textContent = pg.reason;
        } else if (pg.mode === "detachable") {
          pgToggle.checked = Boolean(state.propGuard);
          pgToggle.disabled = false;
          pgBox.classList.toggle("is-active", pg.active);
          pgBox.classList.remove("is-disabled");
          pgBadge.textContent = pg.active ? `장착 중 (+${pg.weightG}g)` : "해제됨 (OFF)";
          pgDesc.textContent = pg.interference ? pg.interferenceReason : pg.reason;
        } else {
          pgToggle.checked = false;
          pgToggle.disabled = true;
          pgBox.classList.remove("is-active");
          pgBox.classList.add("is-disabled");
          pgBadge.textContent = "장착 불가";
          pgDesc.textContent = pg.reason;
        }
      }
      if (pgCamBtn) {
        pgCamBtn.classList.remove("hidden");
        if (pg.mode === "integrated") {
          pgCamBtn.disabled = true;
          pgCamBtn.classList.add("active");
          pgCamBtn.setAttribute("aria-checked", "true");
          if (pgCamLbl) pgCamLbl.textContent = "덕트 내장";
          pgCamBtn.title = pg.reason;
        } else if (pg.mode === "detachable") {
          pgCamBtn.disabled = false;
          pgCamBtn.classList.toggle("active", Boolean(pg.active));
          pgCamBtn.setAttribute("aria-checked", pg.active ? "true" : "false");
          if (pgCamLbl) pgCamLbl.textContent = "가드";
          pgCamBtn.title = pg.active
            ? "클릭해 프로펠러 가드 해제 · " + pg.reason
            : "클릭해 프로펠러 가드 장착 · " + pg.reason;
        } else {
          pgCamBtn.disabled = true;
          pgCamBtn.classList.remove("active");
          pgCamBtn.setAttribute("aria-checked", "false");
          if (pgCamLbl) pgCamLbl.textContent = "가드 불가";
          pgCamBtn.title = pg.reason;
        }
      }
    }

    document.getElementById("custom-payload-badge").textContent = `${state.customPayloadG.toLocaleString()} g`;
    document.getElementById("custom-payload-input").value = state.customPayloadG;
    document.getElementById("custom-payload-range").value = Math.min(30000, state.customPayloadG);
  }

  function renderAlerts(evalResult) {
    const feed = document.getElementById("alert-feed");
    feed.innerHTML = "";

    if (evalResult.errors.length > 0 && typeof engine.autoFixBuild === "function") {
      const bar = document.createElement("div");
      bar.className = "alert-autofix-bar";
      bar.innerHTML = `
        <span><strong>호환 오류 ${evalResult.errors.length}건 감지</strong> · 현재 프레임을 기준으로 호환 부품 조합을 자동 보정할 수 있습니다.</span>
        <button id="btn-autofix-build" class="btn-autofix" type="button">⚙ 호환 부품으로 자동 맞춤</button>
      `;
      bar.querySelector("#btn-autofix-build").addEventListener("click", () => {
        const prevSnap = snapshotCurrentBuild();
        const fix = engine.autoFixBuild(data, state);
        if (fix && fix.ok && fix.changes.length > 0) {
          state.prevBuildSnapshot = prevSnap;
          state.selected = { ...fix.selected };
          const summary = fix.changes.map((c) => `${c.label}→${c.toName.split(" ")[0]}`).join(", ");
          state.refineLog.push({
            role: "assistant",
            text: `호환 오류 자동 맞춤 완료 (${fix.changes.length}개 모듈 보정: ${summary})`,
            diffs: fix.changes.map((c) => ({ label: c.label, prevName: c.fromName, nextName: c.toName }))
          });
          renderBuilder();
        }
      });
      feed.appendChild(bar);
    } else if (
      evalResult.errors.length === 0 &&
      evalResult.cg &&
      evalResult.cg.status === "warn" &&
      typeof engine.autoBalanceBuild === "function"
    ) {
      const cgBar = document.createElement("div");
      cgBar.className = "alert-autofix-bar is-warn";
      cgBar.innerHTML = `
        <span><strong>무게중심 편심 ${evalResult.cg.offsetRatioPct}% (허용 8% 초과)</strong> · 배터리 고정 한계(±${Math.round(evalResult.cg.maxSlideMm)}mm) 내 균형이 맞는 배터리·기체 조합으로 자동 대체할 수 있습니다.</span>
        <button id="btn-autofix-cg" class="btn-autofix" type="button">⚖ 균형 조합으로 자동 대체</button>
      `;
      cgBar.querySelector("#btn-autofix-cg").addEventListener("click", () => {
        const prevSnap = snapshotCurrentBuild();
        const fix = engine.autoBalanceBuild(data, state);
        if (fix && fix.ok && fix.changes.length > 0) {
          state.prevBuildSnapshot = prevSnap;
          state.selected = { ...fix.selected };
          if (fix.frameChanged) {
            state.scopeMode = "all";
          }
          const summary = fix.changes.map((c) => `${c.label}→${c.toName.split(" ")[0]}`).join(", ");
          state.refineLog.push({
            role: "assistant",
            text: `무게중심(CG) 균형 조합 자동 대체 완료 (편심 ${fix.evalResult.cg.offsetRatioPct}% · ${summary})`,
            diffs: fix.changes.map((c) => ({ label: c.label, prevName: c.fromName, nextName: c.toName }))
          });
          renderBuilder();
          showToast(`무게중심 균형 조합 적용 완료 (CG ${fix.evalResult.cg.offsetRatioPct}%)`, "success");
        } else {
          showToast("현재 전방 하중이 커 카탈로그 조합만으로 8% 이내 균형이 어렵습니다. 전방 장비를 줄이거나 후방 배터리 레일을 연장해 주세요.");
        }
      });
      feed.appendChild(cgBar);
    }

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
    if (evalResult.overallStatus === "research") {
      evalResult.notices
        .filter((n) => !n.startsWith("기타 전선"))
        .slice(0, 2)
        .forEach((msg) => {
          const div = document.createElement("div");
          div.className = "alert-item alert-rd";
          div.textContent = "ℹ " + msg;
          feed.appendChild(div);
        });
    }
    if (evalResult.errors.length === 0 && evalResult.warnings.length === 0) {
      const div = document.createElement("div");
      div.className = "alert-item alert-ok";
      div.textContent = `✓ ${evalResult.windProfile.shortLabel} 기준 기구·전장 호환성 및 TWR 모두 적합 (전선 +${evalResult.miscWeightG}g 반영)`;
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
        `${data.layoutLabels[frame.layoutType] || frame.name} · 드래그 회전 / 휠 줌`;
    }

    // Wind UI
    document.querySelectorAll(".wind-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.wind === state.windLevel);
    });
    document.getElementById("wind-desc").textContent = evalResult.windProfile.desc;

    document.getElementById("metric-weight").textContent = `${evalResult.totalWeightG.toLocaleString()} g`;
    document.getElementById("metric-weight-sub").textContent = `전선 +${evalResult.miscWeightG}g 포함`;

    const twrEl = document.getElementById("metric-twr");
    const twrSubEl = document.getElementById("metric-twr-sub");
    if (evalResult.twr !== null) {
      const tagMap = {
        danger: "부족",
        optimal: "최적",
        high: "고출력",
        overpowered: "과추력"
      };
      const clsMap = {
        danger: "error",
        optimal: "ok",
        high: "warn",
        overpowered: "error"
      };
      const cls = clsMap[evalResult.twrStatus] || "";
      twrEl.textContent = `${evalResult.twr.toFixed(2)} : 1`;
      twrEl.className = "metric-value " + cls;
      twrSubEl.textContent = `호버 ${evalResult.hoverThrottlePct}% · ${tagMap[evalResult.twrStatus] || ""}`;
      twrSubEl.className = "metric-sub-badge " + cls;
    } else {
      twrEl.textContent = "-";
      twrEl.className = "metric-value";
      twrSubEl.textContent = "-";
      twrSubEl.className = "metric-sub-badge";
    }

    document.getElementById("metric-hover").textContent =
      evalResult.hoverTimeMin !== null ? `${evalResult.hoverTimeMin.toFixed(1)} 분` : "-";
    document.getElementById("metric-headroom").textContent =
      evalResult.payloadHeadroomG !== null
        ? `+${evalResult.payloadHeadroomG.toLocaleString()} g`
        : "-";

    updateMetricDeltas(evalResult);

    document.getElementById("purpose-nonprofit").classList.toggle("active", state.purpose === "nonprofit");
    document.getElementById("purpose-commercial").classList.toggle("active", state.purpose === "commercial");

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

    renderEnvSimulator(evalResult);

    const laborWrap = document.getElementById("labor-options");
    laborWrap.innerHTML = "";
    const activeLaborOptions = evalResult.laborOptions || data.laborOptions;
    activeLaborOptions.forEach((opt) => {
      const isSel = state.labor === opt.id;
      const item = document.createElement("label");
      item.className = "labor-item" + (isSel ? " selected" : "");
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "labor-opt";
      radio.checked = isSel;
      radio.addEventListener("change", () => {
        state.labor = opt.id;
        renderBuilder();
      });
      const info = document.createElement("div");
      info.className = "labor-info";
      info.innerHTML = `
        <div class="labor-top"><span>${opt.label}</span><span>+${opt.price.toLocaleString()}원</span></div>
        <div class="labor-desc">${opt.desc}</div>
        ${opt.calcTag ? `<div class="labor-desc" style="font-family:var(--mono);opacity:0.85;margin-top:2px;">↳ ${escapeHtml(opt.calcTag)}</div>` : ""}
      `;
      item.appendChild(radio);
      item.appendChild(info);
      laborWrap.appendChild(item);
    });

    const lawSummaryEl = document.getElementById("rp-summary-law");
    if (lawSummaryEl) {
      const licMatch = String(reg.license || "").match(/(\d종)/);
      const shortTier = licMatch
        ? licMatch[1]
        : /250g/.test(String(reg.tier || ""))
        ? "250g 이하"
        : "규제";
      lawSummaryEl.textContent = `${shortTier} · ${state.purpose === "commercial" ? "영리" : "비영리"}`;
    }

    const laborSummaryEl = document.getElementById("rp-summary-labor");
    if (laborSummaryEl && evalResult.laborOption) {
      const laborNameMap = {
        turnkey_reg: "완조립+서류",
        rtf: "완조립 RTF",
        barebone: "반조립 ARF",
        diy: "DIY"
      };
      const opt = evalResult.laborOption;
      const shortOpt = laborNameMap[opt.id] || opt.label.split(" ")[0];
      const costTag = opt.price > 0 ? `+${Math.round(opt.price / 10000)}만` : "0원";
      laborSummaryEl.textContent = `${shortOpt} · ${costTag}`;
    }

    const gearSummaryEl = document.getElementById("rp-summary-gear");
    if (gearSummaryEl) {
      const pg = evalResult.propGuard || {};
      const guardShort =
        pg.mode === "integrated"
          ? "덕트 내장"
          : pg.mode === "detachable"
          ? pg.active
            ? "가드 ON"
            : "가드 OFF"
          : "가드 불가";
      gearSummaryEl.textContent = `${state.customPayloadG > 0 ? `${state.customPayloadG}g` : "0g"} · ${guardShort}`;
    }

    if (typeof syncRightDrawers === "function") {
      syncRightDrawers();
    }

    document.getElementById("price-breakdown-line").textContent =
      `${evalResult.partsPrice.toLocaleString()}원 + ${evalResult.laborOption.price.toLocaleString()}원`;
    document.getElementById("total-price").textContent = `${evalResult.totalPrice.toLocaleString()}원`;
  }

  function buildPartSpecRows(catId, part) {
    const rows = [];
    const add = (label, val) => {
      if (val !== undefined && val !== null && val !== "") rows.push([label, String(val)]);
    };
    const layoutMap = data.layoutLabels || {};
    add("모델명", part.name);
    add("단품 중량", `${Number(part.weightG || 0).toLocaleString()} g`);
    add("단품 기준가", `${Number(part.price || 0).toLocaleString()} 원`);

    if (catId === "frame") {
      add("기체 구조", layoutMap[part.layoutType] || part.layoutType);
      add("휠베이스 (축간거리)", part.wheelbaseMm ? `${part.wheelbaseMm} mm` : "");
      add("최대 지원 프롭", part.maxPropInch ? `${part.maxPropInch} inch` : "");
      add("모터 장착 수", part.motorCount ? `${part.motorCount} EA (${part.armCount || part.motorCount} 암)` : "");
      add("모터 마운트 패턴", Array.isArray(part.motorMounts) ? part.motorMounts.map((m) => `${m}×${m} mm`).join(", ") : "");
      add("스택 마운트 규격", Array.isArray(part.stackMounts) ? part.stackMounts.map((m) => `${m}×${m} mm`).join(", ") : "");
      add("기타 전선·체결류 예상", part.miscWeightG ? `+${part.miscWeightG} g` : "");
      add("동축 후류 효율", part.coaxial ? `${Math.round((part.coaxialEffFactor || 0.8) * 100)}% (동축반전)` : "100% (단일 로터)");
      add("모터 이중화", part.redundancy ? "지원 (1모터 이상 시 비상 착륙)" : "미지원");
    } else if (catId === "motor") {
      add("KV 등급", part.kv ? `${part.kv} KV` : "");
      add("최대 정지 추력 (1개)", part.maxThrustG ? `${Number(part.maxThrustG).toLocaleString()} g` : "");
      add("최대 연속 전류", part.maxCurrentA ? `${part.maxCurrentA} A` : "");
      add("지원 배터리 전압", part.minCells && part.maxCells ? `${part.minCells}S ~ ${part.maxCells}S LiPo` : "");
      add("권장 프롭 범위", part.propMin && part.propMax ? `${part.propMin}" ~ ${part.propMax}"` : "");
      add("마운트 홀 규격", part.mountMm ? `${part.mountMm}×${part.mountMm} mm` : "");
    } else if (catId === "prop") {
      add("프로펠러 직경", part.diameterInch ? `${part.diameterInch} inch` : "");
      add("블레이드 수", part.blades ? `${part.blades}엽` : "");
      add("추력 보정 계수", part.thrustFactor ? `×${part.thrustFactor}` : "");
      add("효율 보정 계수", part.effFactor ? `×${part.effFactor}` : "");
    } else if (catId === "esc") {
      add("ESC 형식", part.escType === "4in1" ? `4-in-1 통합형 (${part.channels || 4}채널)` : "개별 암-마운트형 (모터당 1개)");
      add("연속 허용 전류", part.maxCurrentA ? `${part.maxCurrentA} A` : "");
      add("지원 전압 범위", part.minCells && part.maxCells ? `${part.minCells}S ~ ${part.maxCells}S` : "");
      add("스택 마운트", part.mountMm ? `${part.mountMm}×${part.mountMm} mm` : "암(Arm) 개별 고정");
    } else if (catId === "power") {
      add("최대 총 허용 전류", part.maxTotalCurrentA ? `${part.maxTotalCurrentA} A` : "");
      add("지원 전압 범위", part.minCells && part.maxCells ? `${part.minCells}S ~ ${part.maxCells}S` : "");
      add("Pixhawk PMU 호환", part.forPixhawk ? "전용 디지털/아날로그 PMU 지원" : "범용 PDB / BEC");
    } else if (catId === "fc") {
      add("최대 모터 출력 채널", part.maxMotorChannels ? `${part.maxMotorChannels} CH` : "");
      add("마운트 규격", part.mountMm ? `${part.mountMm}×${part.mountMm} mm` : "전용 진동감쇠 마운트");
      add("전용 PMU 필요 여부", part.requiresPmu ? "필수 (Pixhawk/Cube 계열)" : "일반 5V BEC/PDB 호환");
    } else if (catId === "battery") {
      const nomV = part.cells ? (part.cells * 3.7).toFixed(1) : "";
      const wh = part.cells && part.capacityMah ? ((part.cells * 3.7 * part.capacityMah) / 1000).toFixed(1) : "";
      const maxContA = part.maxDischargeC && part.capacityMah ? Math.round((part.capacityMah / 1000) * part.maxDischargeC) : "";
      add("셀 구성 / 정격 전압", part.cells ? `${part.cells}S (${nomV} V)` : "");
      add("배터리 용량", part.capacityMah ? `${Number(part.capacityMah).toLocaleString()} mAh` : "");
      add("총 에너지", wh ? `${wh} Wh` : "");
      add("연속 방전율 (C-rate)", part.maxDischargeC ? `${part.maxDischargeC}C (최대 연속 ${maxContA}A)` : "");
    } else if (catId === "nav") {
      add("RTK 정밀 측위", part.hasRtk ? "지원 (cm급 정밀도)" : "표준 GNSS / 수신기");
    } else if (catId === "payload") {
      add("탑재 유형", part.kind || "임무장비 모듈");
    }

    if (part.detail && part.detail.dims) {
      add("치수 · 상세 제원", part.detail.dims);
    }
    return rows;
  }

  function getPartHeroMetrics(catId, part) {
    const metrics = [
      { label: "단품 중량", value: `${Number(part.weightG || 0).toLocaleString()}g` },
      { label: "단품 가격", value: `${Number(part.price || 0).toLocaleString()}원` }
    ];
    if (catId === "frame") {
      metrics.push({ label: "휠베이스 · 프롭", value: `${part.wheelbaseMm}mm / ${part.maxPropInch}"` });
    } else if (catId === "motor") {
      metrics.push({ label: "최대 추력 · KV", value: `${Number(part.maxThrustG || 0).toLocaleString()}g · ${part.kv}KV` });
    } else if (catId === "prop") {
      metrics.push({ label: "직경 · 블레이드", value: `${part.diameterInch}" · ${part.blades}엽` });
    } else if (catId === "esc") {
      metrics.push({ label: "허용 전류 · 전압", value: `${part.maxCurrentA}A · ${part.minCells}-${part.maxCells}S` });
    } else if (catId === "power") {
      metrics.push({ label: "허용 전류 · 전압", value: `${part.maxTotalCurrentA}A · ${part.minCells}-${part.maxCells}S` });
    } else if (catId === "fc") {
      metrics.push({ label: "출력 채널", value: `최대 ${part.maxMotorChannels}모터` });
    } else if (catId === "battery") {
      metrics.push({ label: "전압 · 용량 · 방전", value: `${part.cells}S · ${part.capacityMah}mAh · ${part.maxDischargeC || "-"}C` });
    } else {
      metrics.push({ label: "핵심 규격", value: (part.badges && part.badges[0]) || "표준 모듈" });
    }
    return metrics;
  }

  function openDetailModal(cat, part) {
    state.detailTarget = { catId: cat.id, partId: part.id };
    const cleanCatLabel = String(cat.label || "").replace(/^\d+\.\s*/, "");
    document.getElementById("detail-title").textContent = part.name;
    document.getElementById("detail-cat").textContent = cleanCatLabel;
    const d = part.detail || {};
    const heroMetrics = getPartHeroMetrics(cat.id, part);
    const specRows = buildPartSpecRows(cat.id, part);
    const badgesHtml = (part.badges || [])
      .map((b) => `<span class="mini-badge">${escapeHtml(b)}</span>`)
      .join("");

    const bodyEl = document.getElementById("detail-body");
    bodyEl.innerHTML = `
      <div class="detail-showcase" style="--cat-color: var(--c-${cat.id});">
        <div class="detail-visual-stage">
          <div class="detail-visual-top">
            <span class="detail-cat-pill">
              <span class="detail-cat-pill-icon">${thumbs.getCategoryIconSvg ? thumbs.getCategoryIconSvg(cat.id) : ""}</span>
              ${escapeHtml(cleanCatLabel)}
            </span>
            <span class="detail-cad-tag">CAD SPEC</span>
          </div>
          <div class="detail-visual-svg">${thumbs.getPartIllustrationSvg(cat.id, part, 224)}</div>
        </div>
        <div class="detail-hero-info">
          <h3>${escapeHtml(part.name)}</h3>
          <p class="detail-summary-lead">${escapeHtml(part.summary || "")}</p>
          <div class="detail-kpi-strip">
            ${heroMetrics
              .map(
                (m) => `
              <div class="detail-kpi-item">
                <span>${escapeHtml(m.label)}</span>
                <strong>${escapeHtml(m.value)}</strong>
              </div>
            `
              )
              .join("")}
          </div>
          ${badgesHtml ? `<div class="detail-badge-row">${badgesHtml}</div>` : ""}
        </div>
      </div>

      <div class="detail-seg-wrap">
        <div class="detail-seg-toggle" role="tablist" aria-label="부품 상세 보기 전환" data-active="overview">
          <span class="detail-seg-slider" aria-hidden="true"></span>
          <button type="button" class="detail-seg-btn active" data-dtab="overview" role="tab" aria-selected="true">특징 요약</button>
          <button type="button" class="detail-seg-btn" data-dtab="spec" role="tab" aria-selected="false">Specification</button>
        </div>
      </div>

      <div class="detail-pane" data-dpane="overview">
        <div class="detail-grid">
          <div class="detail-box"><strong>주요 권장 용도</strong>${escapeHtml(d.useCase || "-")}</div>
          <div class="detail-box"><strong>핵심 장점</strong>${escapeHtml(d.pros || "-")}</div>
          <div class="detail-box detail-box-warn"><strong>선택 시 유의사항</strong>${escapeHtml(d.caution || "-")}</div>
        </div>
      </div>

      <div class="detail-pane hidden" data-dpane="spec">
        <table class="detail-spec-table">
          <tbody>
            ${specRows
              .map(
                ([k, v]) => `
              <tr>
                <th>${escapeHtml(k)}</th>
                <td>${escapeHtml(v)}</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `;

    const seg = bodyEl.querySelector(".detail-seg-toggle");
    const segBtns = bodyEl.querySelectorAll(".detail-seg-btn");
    const panes = bodyEl.querySelectorAll(".detail-pane");
    segBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.dtab;
        seg.dataset.active = target;
        segBtns.forEach((b) => {
          const on = b.dataset.dtab === target;
          b.classList.toggle("active", on);
          b.setAttribute("aria-selected", on ? "true" : "false");
        });
        panes.forEach((p) => {
          p.classList.toggle("hidden", p.dataset.dpane !== target);
        });
      });
    });

    document.getElementById("detail-modal").classList.remove("hidden");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function parseDateParts(isoStr) {
    const fallback = new Date();
    if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) {
      const y = String(fallback.getFullYear());
      const m = String(fallback.getMonth() + 1).padStart(2, "0");
      const d = String(fallback.getDate()).padStart(2, "0");
      return { y, m, d };
    }
    const [y, m, d] = isoStr.split("-");
    return { y, m, d };
  }

  function buildStatementItems(evalResult) {
    const items = [];
    if (state.quoteMode === "spare") {
      state.spareCart.forEach((sc) => {
        items.push({
          name: `[스페어 교체] ${sc.partName} (${sc.catLabel})`,
          unit: "EA",
          qty: sc.qty,
          unitPrice: sc.unitPrice,
          subtotal: sc.unitPrice * sc.qty,
          weightG: (sc.weightG || 0) * sc.qty
        });
      });
      if (state.statement.note && state.statement.note.trim()) {
        items.push({ name: `비고: ${state.statement.note.trim()}`, unit: "-", qty: "-", unitPrice: 0, subtotal: 0, isNote: true });
      }
      return items;
    }

    if (state.quoteMode === "retrofit" && state.lastRetrofitResult && state.lastRetrofitResult.feasible) {
      const r = state.lastRetrofitResult;
      r.newItems.forEach((it) => {
        items.push({
          name: `[개조 신규] ${it.part.name} (${it.catLabel})`,
          unit: it.qty > 1 ? "EA" : "SET",
          qty: it.qty,
          unitPrice: it.unitPrice,
          subtotal: it.subtotal,
          weightG: (it.part.weightG || 0) * it.qty
        });
      });
      if (state.statement.note && state.statement.note.trim()) {
        items.push({ name: `비고: ${state.statement.note.trim()}`, unit: "-", qty: "-", unitPrice: 0, subtotal: 0, isNote: true });
      }
      return items;
    }

    data.categories.forEach((cat) => {
      const isEx = cat.skippable && state.excluded[cat.id];
      const part = evalResult.selectedParts[cat.id];
      const lt = evalResult.lineTotals[cat.id];
      if (isEx) {
        items.push({
          name: `${cat.label} — [자체 보유 / 제외] 연구용 개방 슬롯`,
          unit: "식",
          qty: 1,
          unitPrice: 0,
          subtotal: 0,
          weightG: 0
        });
      } else if (part) {
        const unitPrice = lt.qty > 0 ? Math.round(lt.price / lt.qty) : lt.price;
        items.push({
          name: `${part.name}${part.detail && part.detail.dims ? ` (${part.detail.dims.split("·")[0].trim()})` : ""}`,
          unit: lt.qty > 1 ? "EA" : "SET",
          qty: lt.qty,
          unitPrice,
          subtotal: lt.price,
          weightG: lt.weightG
        });
      }
    });

    if (evalResult.propGuard && evalResult.propGuard.mode === "detachable" && evalResult.propGuard.active) {
      items.push({
        name: `프로펠러 가드 링 세트 (${evalResult.propGuard.propInch}" 전용 · 4개 1세트)`,
        unit: "SET",
        qty: 1,
        unitPrice: evalResult.propGuard.price,
        subtotal: evalResult.propGuard.price,
        weightG: evalResult.propGuard.weightG
      });
    }

    items.push({
      name: `기타 전장·체결류 (실리콘 배선, 커넥터, 볼트·너트 / ${evalResult.miscWeightG}g)`,
      unit: "식",
      qty: 1,
      unitPrice: 0,
      subtotal: 0,
      weightG: evalResult.miscWeightG,
      priceIncludedText: "포함"
    });

    if (evalResult.customPayloadG > 0) {
      items.push({
        name: `자체 보유 임무장비 페이로드 (${evalResult.customPayloadG.toLocaleString()} g)`,
        unit: "식",
        qty: 1,
        unitPrice: 0,
        subtotal: 0,
        weightG: evalResult.customPayloadG
      });
    }

    if (evalResult.laborOption.price > 0 || evalResult.laborOption.id !== "diy") {
      items.push({
        name: `서비스·공임 (${evalResult.laborOption.label})`,
        unit: "식",
        qty: 1,
        unitPrice: evalResult.laborOption.price,
        subtotal: evalResult.laborOption.price,
        weightG: 0
      });
    }

    if (state.includeConsumables) {
      const propPart = evalResult.selectedParts.prop;
      const batPart = evalResult.selectedParts.battery;
      if (propPart) {
        const pLt = evalResult.lineTotals.prop;
        const pUnit = pLt && pLt.qty > 0 ? Math.round(pLt.price / pLt.qty) : Number(propPart.unitPrice || propPart.price) || 0;
        const pQty = (pLt && pLt.qty) || evalResult.motorCount || 4;
        items.push({
          name: `[예비 소모품] 여분 프로펠러 1세트 (${propPart.name})`,
          unit: "EA",
          qty: pQty,
          unitPrice: pUnit,
          subtotal: pUnit * pQty,
          weightG: 0
        });
      }
      if (batPart) {
        const bPrice = Number(batPart.price) || 0;
        items.push({
          name: `[예비 소모품] 추가 배터리 1팩 (${batPart.name})`,
          unit: "EA",
          qty: 1,
          unitPrice: bPrice,
          subtotal: bPrice,
          weightG: 0
        });
      }
    }

    if (state.statement.note && state.statement.note.trim()) {
      items.push({
        name: `비고: ${state.statement.note.trim()}`,
        unit: "-",
        qty: "-",
        unitPrice: 0,
        subtotal: 0,
        isNote: true
      });
    }

    return items;
  }

  function renderQuoteStatement() {
    const evalResult = engine.evaluateBuild(data, state);
    const { y, m, d } = parseDateParts(state.statement.date);
    const purposeLabel = state.purpose === "commercial" ? "영리 · 사업용" : "비영리 · 연구용";
    const modePrefix =
      state.quoteMode === "spare"
        ? "[스페어 교체 견적] "
        : state.quoteMode === "retrofit"
        ? "[AI 기체 용도 전환·개조 견적] "
        : "";
    document.getElementById("modal-meta").textContent =
      `${modePrefix}발행일 ${y}-${m}-${d} · ${evalResult.windProfile.label} · ${purposeLabel} · ${evalResult.overallLabel}`;

    const consWrap = document.getElementById("stmt-consumables-wrap");
    const consCb = document.getElementById("stmt-consumables-cb");
    if (consWrap) consWrap.classList.toggle("hidden", state.quoteMode !== "full");
    if (consCb) consCb.checked = Boolean(state.includeConsumables);

    const items = buildStatementItems(evalResult);
    const totalVatIncl =
      state.quoteMode === "spare" || state.quoteMode === "retrofit" || state.includeConsumables
        ? items.reduce((acc, it) => acc + (it.isNote ? 0 : Number(it.subtotal) || 0), 0)
        : evalResult.totalPrice;
    const supplyAmount = Math.round(totalVatIncl / 1.1);
    const vatAmount = totalVatIncl - supplyAmount;
    const isSplitVat = state.statement.vatMode === "split";

    let itemRowsHtml = items
      .map((it) => {
        if (it.isNote) {
          return `<tr>
            <td class="c">${m}</td>
            <td class="c">${d}</td>
            <td>${escapeHtml(it.name)}</td>
            <td class="c">-</td>
            <td class="c">-</td>
            <td class="r">-</td>
            <td class="r">-</td>
          </tr>`;
        }
        return `<tr>
          <td class="c">${m}</td>
          <td class="c">${d}</td>
          <td>${escapeHtml(it.name)}</td>
          <td class="c">${it.unit}</td>
          <td class="c">${it.qty}</td>
          <td class="r">${it.priceIncludedText ? "포함" : it.unitPrice.toLocaleString()}</td>
          <td class="r">${it.priceIncludedText ? "포함" : it.subtotal.toLocaleString()}</td>
        </tr>`;
      })
      .join("");

    itemRowsHtml += `
      <tr class="stmt-blank-marker">
        <td class="c">${m}</td>
        <td class="c">${d}</td>
        <td colspan="5" class="c">*** 이 하 여 백 ***</td>
      </tr>
      <tr class="stmt-empty-row"><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
      <tr class="stmt-empty-row"><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
    `;

    const serialNo = `AB-${y}${m}${d}-01`;
    const buyerDisplay = escapeHtml(state.statement.buyer || "고객 (기관·연구실)");
    const receiverDisplay = escapeHtml(state.statement.receiver || "담당자");
    const reg = evalResult.regulation;
    const twrStr = evalResult.twr ? `${evalResult.twr.toFixed(2)}:1 (호버 ${evalResult.hoverThrottlePct}%)` : "-";
    const hoverStr = evalResult.hoverTimeMin ? `약 ${evalResult.hoverTimeMin.toFixed(1)}분` : "-";

    const stampSvg = `
      <svg class="stmt-stamp" viewBox="0 0 72 72" width="54" height="54" aria-hidden="true">
        <circle cx="36" cy="36" r="31" fill="none" stroke="#c81e1e" stroke-width="2.6" />
        <circle cx="36" cy="36" r="26" fill="none" stroke="#c81e1e" stroke-width="0.9" />
        <text x="36" y="29" text-anchor="middle" fill="#c81e1e" font-size="10.5" font-weight="800">에어로</text>
        <text x="36" y="42" text-anchor="middle" fill="#c81e1e" font-size="10.5" font-weight="800">빌드인</text>
        <text x="36" y="54" text-anchor="middle" fill="#c81e1e" font-size="8.5" font-weight="700">모의견적</text>
      </svg>
    `;

    const vatSubHtml = isSplitVat
      ? `<div class="stmt-vat-split">공급가액 ${supplyAmount.toLocaleString()}원 + 부가세(10%) ${vatAmount.toLocaleString()}원</div>`
      : "";

    document.getElementById("quote-statement-content").innerHTML = `
      <div class="stmt-paper">
        <table class="stmt-header-table">
          <tbody>
            <tr>
              <td rowspan="2" class="stmt-main-title">
                거 래 명 세 표 <span>(공급받는자보관용)</span>
              </td>
              <th class="stmt-meta-lbl">책 번 호</th>
              <td class="stmt-meta-val">&nbsp;</td>
              <td class="stmt-meta-unit">권</td>
              <td class="stmt-meta-val">&nbsp;</td>
              <td class="stmt-meta-unit">호</td>
            </tr>
            <tr>
              <th class="stmt-meta-lbl">일련번호</th>
              <td colspan="4" class="stmt-meta-val c">${serialNo}</td>
            </tr>
          </tbody>
        </table>

        <div class="stmt-mid-grid">
          <div class="stmt-buyer-pane">
            <div class="stmt-date-no">
              <span>${y} 년 &nbsp;${m} 월 &nbsp;${d} 일</span>
              <span class="stmt-no-txt">No. ${serialNo}</span>
            </div>
            <div class="stmt-buyer-name">
              <strong>${buyerDisplay}</strong> <span>귀하</span>
            </div>
            <div class="stmt-calc-notice">아래와 같이 계산합니다. (가상 설계 산출물)</div>
            <div class="stmt-total-banner">
              <div>
                <div class="stmt-total-lbl">합계금액 ${isSplitVat ? "(VAT포함 총액)" : "(부가세포함)"}</div>
                ${vatSubHtml}
              </div>
              <div class="stmt-total-num">${totalVatIncl.toLocaleString()} 원정</div>
            </div>
          </div>

          <table class="stmt-supplier-table">
            <colgroup>
              <col style="width: 24px" />
              <col style="width: 64px" />
              <col />
              <col style="width: 44px" />
              <col style="width: 82px" />
            </colgroup>
            <tbody>
              <tr>
                <th rowspan="4" class="stmt-sup-vert">공<br />급<br />자</th>
                <th>등록번호</th>
                <td colspan="3" class="c stmt-sup-reg">000-00-02026 <small>(AeroBuild 가상견적)</small></td>
              </tr>
              <tr>
                <th>상 &nbsp;&nbsp;호<br />(법인명)</th>
                <td class="c"><strong>(주) 에어로빌드</strong></td>
                <th>성 명</th>
                <td class="c stmt-stamp-cell">
                  <span>양희우 외</span>
                  ${stampSvg}
                </td>
              </tr>
              <tr>
                <th>사업장<br />소재지</th>
                <td colspan="3" class="stmt-sup-addr">AeroBuild AI 맞춤 드론 설계 플랫폼 (웹 MVP 시연용)</td>
              </tr>
              <tr>
                <th>업 &nbsp;&nbsp;태</th>
                <td class="c">제조 · 도소매</td>
                <th>종 목</th>
                <td class="c">드론부품·전자상거래</td>
              </tr>
            </tbody>
          </table>
        </div>

        <table class="stmt-items-table">
          <colgroup>
            <col style="width: 30px" />
            <col style="width: 30px" />
            <col />
            <col style="width: 44px" />
            <col style="width: 44px" />
            <col style="width: 84px" />
            <col style="width: 92px" />
          </colgroup>
          <thead>
            <tr>
              <th>월</th>
              <th>일</th>
              <th>품 목 / 규 격</th>
              <th>단 위</th>
              <th>수 량</th>
              <th>단 가</th>
              <th>소 계</th>
            </tr>
          </thead>
          <tbody>
            ${itemRowsHtml}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="2" class="c stmt-foot-lbl">소 계</td>
              <td colspan="4" class="stmt-foot-sub">
                총 이륙중량(MTOW, 전선 +${evalResult.miscWeightG}g 포함): <strong>${evalResult.totalWeightG.toLocaleString()} g</strong>
                ${isSplitVat ? ` · 공급가액 ${supplyAmount.toLocaleString()}원 / 세액 ${vatAmount.toLocaleString()}원` : ""}
              </td>
              <td class="r"><strong>${totalVatIncl.toLocaleString()}</strong></td>
            </tr>
            <tr class="stmt-foot-final">
              <td colspan="2" class="c stmt-foot-lbl">미수금</td>
              <td class="r" style="padding-right:10px;">0</td>
              <td class="c stmt-foot-lbl">합 계</td>
              <td colspan="2" class="r"><strong>${totalVatIncl.toLocaleString()} 원</strong></td>
              <td class="c"><span class="stmt-rec-lbl">인수자</span> <strong>${receiverDisplay}</strong></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="quote-summary-grid stmt-appendix">
        <div class="quote-box">
          <h4>부속 공학 검증 (${evalResult.windProfile.shortLabel})</h4>
          <div>• 총 이륙중량: <strong>${evalResult.totalWeightG.toLocaleString()} g</strong> (전선 +${evalResult.miscWeightG}g 포함)</div>
          <div>• TWR / 호버 스로틀: <strong>${twrStr}</strong></div>
          <div>• 예상 호버링(80% 방전): <strong>${hoverStr}</strong> · 판정: <strong>${evalResult.overallLabel}</strong></div>
        </div>
        <div class="quote-box">
          <h4>국내 항공안전법 자동 판별 (${purposeLabel})</h4>
          <div>• 중량 구간: <strong>${reg.tier}</strong></div>
          <div>• 조종자격: ${reg.license}</div>
          <div>• 기체신고·보험: ${reg.registration} / ${reg.insurance}</div>
        </div>
      </div>
    `;
  }

  function openQuoteModal() {
    document.getElementById("stmt-buyer-input").value = state.statement.buyer;
    document.getElementById("stmt-receiver-input").value = state.statement.receiver;
    document.getElementById("stmt-date-input").value = state.statement.date;
    document.getElementById("stmt-vat-mode").value = state.statement.vatMode;
    document.getElementById("stmt-note-input").value = state.statement.note;
    renderQuoteStatement();
    document.getElementById("quote-modal").classList.remove("hidden");
  }

  function renderBuilder() {
    document.getElementById("stage-interview").classList.toggle("hidden", state.stage !== "interview");
    document.getElementById("stage-builder").classList.toggle("hidden", state.stage !== "builder");
    if (state.stage !== "builder") return;

    const evalResult = engine.evaluateBuild(data, state);
    renderAiSummaryBar(evalResult);
    renderCategories(evalResult);

    const spinBtn = document.getElementById("btn-toggle-spin");
    spinBtn.classList.toggle("active", state.spin);
    spinBtn.setAttribute("aria-checked", state.spin ? "true" : "false");
    const spinLbl = spinBtn.querySelector(".ts-label");
    if (spinLbl) spinLbl.textContent = "회전";
    const cgBtn = document.getElementById("btn-toggle-cg");
    if (cgBtn) {
      cgBtn.classList.toggle("active", state.showCgOverlay);
      cgBtn.setAttribute("aria-checked", state.showCgOverlay ? "true" : "false");
    }
    document.querySelectorAll(".cam-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.cam === state.camPreset);
    });

    viewer3d.render3D(document.getElementById("viewer-stage"), evalResult, { spin: state.spin });
    renderViewerScaleHud(evalResult);
    updateViewerHudLegend(evalResult);
    renderAlerts(evalResult);
    renderRightPanel(evalResult);
    renderRefinePopup(evalResult);
    saveBuilderState();
  }

  const STORAGE_KEY = "aerobuild-saved-state-v1";

  function saveBuilderState() {
    if (state.stage !== "builder") return;
    try {
      const payload = {
        v: 1,
        selected: state.selected,
        excluded: state.excluded,
        windLevel: state.windLevel,
        purpose: state.purpose,
        labor: state.labor,
        propGuard: Boolean(state.propGuard),
        customPayloadG: state.customPayloadG,
        scopeMode: state.scopeMode,
        allowedScope: state.allowedScope,
        aiMeta: state.aiMeta,
        adaptations: state.adaptations
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function restoreSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || !saved.selected || !saved.selected.frame) return false;
      state.stage = "builder";
      state.selected = { ...state.selected, ...saved.selected };
      state.excluded = { ...state.excluded, ...(saved.excluded || {}) };
      if (saved.windLevel && data.windProfiles[saved.windLevel]) state.windLevel = saved.windLevel;
      if (saved.purpose === "commercial" || saved.purpose === "nonprofit") state.purpose = saved.purpose;
      if (saved.labor) state.labor = saved.labor;
      state.propGuard = Boolean(saved.propGuard);
      state.customPayloadG = Math.max(0, Number(saved.customPayloadG) || 0);
      state.scopeMode = saved.scopeMode === "all" ? "all" : "narrow";
      state.allowedScope = saved.allowedScope || null;
      state.aiMeta = saved.aiMeta || null;
      state.adaptations = Array.isArray(saved.adaptations) ? saved.adaptations : [];
      return true;
    } catch (_) {
      return false;
    }
  }

  function encodeBuildShareUrl() {
    const compact = {
      s: state.selected,
      e: state.excluded,
      w: state.windLevel,
      p: state.purpose,
      l: state.labor,
      g: state.propGuard ? 1 : 0,
      c: state.customPayloadG
    };
    const json = JSON.stringify(compact);
    const b64 = btoa(unescape(encodeURIComponent(json)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("build", b64);
    return url.toString();
  }

  function applySharedBuildFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const b64 = params.get("build");
      if (!b64) return false;
      const norm = b64.replace(/-/g, "+").replace(/_/g, "/");
      const pad = norm + "=".repeat((4 - (norm.length % 4)) % 4);
      const parsed = JSON.parse(decodeURIComponent(escape(atob(pad))));
      if (!parsed || !parsed.s || !parsed.s.frame) return false;
      state.stage = "builder";
      state.scopeMode = "all";
      state.allowedScope = null;
      state.selected = { ...state.selected, ...parsed.s };
      state.excluded = { ...state.excluded, ...(parsed.e || {}) };
      if (parsed.w && data.windProfiles[parsed.w]) state.windLevel = parsed.w;
      if (parsed.p === "commercial" || parsed.p === "nonprofit") state.purpose = parsed.p;
      if (parsed.l) state.labor = parsed.l;
      state.propGuard = Boolean(parsed.g);
      state.customPayloadG = Math.max(0, Number(parsed.c) || 0);
      state.aiMeta = {
        source: "local",
        model: "공유 링크 불러옴",
        spec: {
          summaryTitle: "공유된 맞춤형 드론 설계안",
          rationale: "URL 공유 링크로부터 불러온 9모듈 조합입니다. 우측에서 풍량·법규·견적을 확인하거나 AI 추가 수정으로 바로 변경할 수 있습니다.",
          designPoints: []
        }
      };
      return true;
    } catch (_) {
      return false;
    }
  }

  function renderViewerScaleHud(evalResult) {
    const el = document.getElementById("viewer-hud-scale");
    if (!el) return;
    const frame = evalResult && evalResult.selectedParts ? evalResult.selectedParts.frame : null;
    const prop = evalResult && evalResult.selectedParts ? evalResult.selectedParts.prop : null;
    if (!frame) {
      el.textContent = "";
      return;
    }
    const wb = frame.wheelbaseMm || 250;
    const propText = prop ? `${prop.diameterInch}"` : `${frame.maxPropInch}"`;
    const cg = evalResult && evalResult.cg ? evalResult.cg : null;
    const cgSpan = cg
      ? `<span>·</span><span class="${cg.status === "warn" ? "hud-cg-warn" : "hud-cg-ok"}" title="${escapeHtml(cg.note)}">CG 편심 <strong>${cg.status === "warn" ? `⚠ ${cg.offsetRatioPct}%` : `${cg.offsetRatioPct}% (양호)`}</strong></span>`
      : "";
    el.innerHTML = `<span>축간 <strong>${wb.toLocaleString()}mm</strong></span><span>·</span><span>프롭 <strong>${propText}</strong></span><span>·</span><span>격자 1칸 = <strong>100mm</strong></span>${cgSpan}`;
  }

  function updateViewerHudLegend(evalResult) {
    const legEl = document.getElementById("viewer-hud-legend");
    if (!legEl) return;
    const ev = evalResult || engine.evaluateBuild(data, state);
    const items = [];
    if (state.hoveredCat) {
      const hCat = (data.categories || []).find((c) => c.id === state.hoveredCat);
      if (hCat) {
        const cleanName = String(hCat.label || "").replace(/^\d+\.\s*/, "").split(" (")[0];
        items.push(
          `<span class="hud-leg-focus"><i class="dot" style="background: var(--c-${hCat.id})"></i>${escapeHtml(cleanName)} 강조</span>`
        );
      }
    }
    if (state.showCgOverlay && ev && ev.cg) {
      items.push(`<span><i class="dot dot-cg"></i>무게중심(CG)</span>`);
    }
    const frame = ev && ev.selectedParts ? ev.selectedParts.frame : null;
    if (frame && frame.coaxial) {
      items.push(`<span><i class="dot dot-coax"></i>동축하부</span>`);
    }
    const hasExcluded = Object.keys(state.excluded || {}).some((k) => state.excluded[k]);
    if (hasExcluded) {
      items.push(`<span><i class="dot dot-custom"></i>자체슬롯</span>`);
    }
    if (ev && ev.errors && ev.errors.length > 0) {
      items.push(`<span><i class="dot dot-err"></i>오류·간섭</span>`);
    }
    legEl.classList.toggle("hidden", items.length === 0);
    legEl.innerHTML = items.join("");
  }

  function applyDeltaBadge(badgeId, cardId, diff, formatter, polarity) {
    const badge = document.getElementById(badgeId);
    if (!badge) return;
    if (diff === null || diff === undefined || Math.abs(diff) < 0.005) {
      badge.textContent = "";
      badge.className = "metric-delta";
      return;
    }
    const sign = diff > 0 ? "+" : "-";
    badge.textContent = `${sign}${formatter(Math.abs(diff))}`;
    let cls = "neutral";
    if (polarity === "higher-good") cls = diff > 0 ? "good" : "bad";
    else if (polarity === "lower-good") cls = diff < 0 ? "good" : "bad";
    badge.className = `metric-delta ${cls}`;
    if (cardId) {
      const card = document.getElementById(cardId);
      if (card) {
        card.classList.remove("kpi-flash");
        void card.offsetWidth;
        card.classList.add("kpi-flash");
      }
    }
  }

  function updateMetricDeltas(evalResult) {
    const cur = {
      weight: evalResult.totalWeightG,
      twr: evalResult.twr,
      hover: evalResult.hoverTimeMin,
      headroom: evalResult.payloadHeadroomG,
      price: evalResult.totalPrice
    };
    const prev = state.prevMetrics;
    if (!prev) {
      ["delta-weight", "delta-twr", "delta-hover", "delta-headroom", "delta-price"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
      });
      state.prevMetrics = cur;
      return;
    }
    const changed =
      cur.weight !== prev.weight ||
      cur.price !== prev.price ||
      (cur.twr !== null && prev.twr !== null && Math.abs(cur.twr - prev.twr) >= 0.01) ||
      (cur.hover !== null && prev.hover !== null && Math.abs(cur.hover - prev.hover) >= 0.1);
    if (!changed) return;

    ["delta-weight", "delta-twr", "delta-hover", "delta-headroom", "delta-price"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    });
    applyDeltaBadge("delta-weight", "card-metric-weight", cur.weight - prev.weight, (v) => `${Math.round(v).toLocaleString()}g`, "lower-good");
    if (cur.twr !== null && prev.twr !== null) {
      applyDeltaBadge("delta-twr", "card-metric-twr", cur.twr - prev.twr, (v) => v.toFixed(2), "neutral");
    }
    if (cur.hover !== null && prev.hover !== null) {
      applyDeltaBadge("delta-hover", "card-metric-hover", cur.hover - prev.hover, (v) => `${v.toFixed(1)}분`, "higher-good");
    }
    if (cur.headroom !== null && prev.headroom !== null) {
      applyDeltaBadge("delta-headroom", "card-metric-headroom", cur.headroom - prev.headroom, (v) => `${Math.round(v).toLocaleString()}g`, "higher-good");
    }
    applyDeltaBadge("delta-price", null, cur.price - prev.price, (v) => `${Math.round(v).toLocaleString()}원`, "lower-good");
    state.prevMetrics = cur;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildCurrentSummaryText(evalResult) {
    const lines = [];
    data.categories.forEach((c) => {
      if (state.excluded[c.id]) {
        lines.push(`- ${c.label}: 제외 (자체 보유/미탑재)`);
      } else {
        const p = (data.parts[c.id] || []).find((item) => item.id === state.selected[c.id]);
        if (p) lines.push(`- ${c.label}: ${p.name}`);
      }
    });
    const windInfo = data.windProfiles[state.windLevel] || data.windProfiles.moderate;
    const twrText = evalResult.twr !== null && evalResult.twr !== undefined ? `${evalResult.twr.toFixed(2)}:1` : "-";
    const hoverText =
      evalResult.hoverTimeMin !== null && evalResult.hoverTimeMin !== undefined
        ? `${evalResult.hoverTimeMin.toFixed(1)}분`
        : "-";
    lines.push(
      `현재 지표: 총이륙중량 ${evalResult.totalWeightG}g, TWR ${twrText}, 예상 호버링 ${hoverText}, 풍량 ${windInfo.shortLabel}, 용도 ${state.purpose === "commercial" ? "영리" : "비영리"}, 자체 페이로드 ${state.customPayloadG}g, 총견적 ${evalResult.totalPrice.toLocaleString()}원`
    );
    return lines.join("\n");
  }

  function snapshotCurrentBuild() {
    return {
      scopeMode: state.scopeMode,
      allowedScope: state.allowedScope ? JSON.parse(JSON.stringify(state.allowedScope)) : null,
      adaptations: [...state.adaptations],
      aiMeta: state.aiMeta ? JSON.parse(JSON.stringify(state.aiMeta)) : null,
      purpose: state.purpose,
      windLevel: state.windLevel,
      labor: state.labor,
      propGuard: Boolean(state.propGuard),
      customPayloadG: state.customPayloadG,
      selected: { ...state.selected },
      excluded: { ...state.excluded }
    };
  }

  function diffSelectedParts(prevSnap, nextSel, nextExcl) {
    if (!prevSnap) return [];
    const diffs = [];
    data.categories.forEach((c) => {
      const wasExcl = Boolean(prevSnap.excluded[c.id]);
      const nowExcl = Boolean(nextExcl[c.id]);
      const prevId = prevSnap.selected[c.id];
      const nextId = nextSel[c.id];
      if (wasExcl === nowExcl && prevId === nextId) return;

      const label = c.label.replace(/^\d+\.\s*/, "").split(" (")[0];
      const prevName = wasExcl
        ? "제외"
        : ((data.parts[c.id] || []).find((p) => p.id === prevId) || {}).name || "미선택";
      const nextName = nowExcl
        ? "제외(자체 보유)"
        : ((data.parts[c.id] || []).find((p) => p.id === nextId) || {}).name || "미선택";
      diffs.push({ label, prevName, nextName });
    });
    return diffs;
  }

  function renderRefinePopup(evalResult) {
    const fab = document.getElementById("ai-fab-btn");
    const popup = document.getElementById("ai-refine-popup");
    if (!fab || !popup) return;

    const isBuilder = state.stage === "builder";
    fab.classList.toggle("hidden", !isBuilder);
    const isOpen = isBuilder && state.refineOpen;
    popup.classList.toggle("hidden", !isOpen);
    fab.setAttribute("aria-expanded", isOpen ? "true" : "false");
    if (!isOpen) return;

    const ev = evalResult || engine.evaluateBuild(data, state);
    const ctxEl = document.getElementById("refine-ctx-line");
    if (ctxEl) {
      const frame = (data.parts.frame || []).find((p) => p.id === state.selected.frame);
      const frameShort = frame ? frame.name.split(" ")[0] : "기체";
      const twrShort = ev.twr !== null && ev.twr !== undefined ? ev.twr.toFixed(2) : "-";
      ctxEl.textContent = `${frameShort} · ${ev.totalWeightG}g · TWR ${twrShort} · ${ev.totalPrice.toLocaleString()}원`;
    }

    const undoBtn = document.getElementById("btn-refine-undo");
    if (undoBtn) {
      undoBtn.classList.toggle("hidden", !state.prevBuildSnapshot);
    }

    const logEl = document.getElementById("refine-log");
    logEl.innerHTML = "";

    const intro = document.createElement("div");
    intro.className = "refine-msg assistant";
    intro.textContent =
      "현재 확정된 설계를 유지한 채 추가 요청(비행시간, 예산, 풍량, 탑재 장비 등)을 바로 반영해 드립니다.";
    logEl.appendChild(intro);

    state.refineLog.forEach((entry) => {
      const div = document.createElement("div");
      div.className = "refine-msg " + entry.role;
      let html = escapeHtml(entry.text);
      if (entry.diffs && entry.diffs.length > 0) {
        html += `<ul class="refine-diff-list">${entry.diffs
          .slice(0, 5)
          .map(
            (d) =>
              `<li><strong>${escapeHtml(d.label)}</strong>: ${escapeHtml(d.nextName)}</li>`
          )
          .join("")}${
          entry.diffs.length > 5
            ? `<li>외 ${entry.diffs.length - 5}개 모듈 변경</li>`
            : ""
        }</ul>`;
      }
      div.innerHTML = html;
      logEl.appendChild(div);
    });

    if (state.refineThinking) {
      const tDiv = document.createElement("div");
      tDiv.className = "refine-msg assistant";
      tDiv.innerHTML = `
        <div class="typing-dots"><span></span><span></span><span></span></div>
        <span class="typing-text">현재 설계를 기준으로 수정안을 계산하고 있습니다...</span>
      `;
      logEl.appendChild(tDiv);
    } else if (state.refineError) {
      const eDiv = document.createElement("div");
      eDiv.className = "refine-msg error";
      eDiv.innerHTML = `
        <div><strong>AI 응답 지연/오류</strong> (${escapeHtml(state.refineError)})</div>
        <div class="refine-retry-row">
          <button id="btn-refine-retry-gemini" class="btn-retry-gemini" type="button">↺ Gemini 재시도</button>
          <button id="btn-refine-retry-local" class="btn-retry-local" type="button">로컬 엔진으로 반영</button>
        </div>
      `;
      eDiv.querySelector("#btn-refine-retry-gemini").addEventListener("click", () => {
        handleRefineRequest(state.lastRefinePrompt, { isRetry: true, allowFallback: false });
      });
      eDiv.querySelector("#btn-refine-retry-local").addEventListener("click", () => {
        handleRefineRequest(state.lastRefinePrompt, {
          isRetry: true,
          forceLocal: true,
          allowFallback: true
        });
      });
      logEl.appendChild(eDiv);
    }

    logEl.scrollTop = logEl.scrollHeight;

    const sendBtn = document.getElementById("btn-refine-send");
    const inputEl = document.getElementById("refine-input");
    if (sendBtn) {
      sendBtn.disabled = state.refineThinking;
      sendBtn.textContent = state.refineThinking ? "반영 중..." : "반영";
    }
    if (inputEl) inputEl.disabled = state.refineThinking;
  }

  async function handleRefineRequest(userText, opts) {
    const options = opts || {};
    const clean = String(userText || "").trim();
    if (!clean || state.refineThinking) return;

    let evalBefore = null;
    try {
      const prevSnap = snapshotCurrentBuild();
      evalBefore = engine.evaluateBuild(data, state);
      const currentBuildSummary = buildCurrentSummaryText(evalBefore);

      if (!options.isRetry) {
        state.lastRefinePrompt = clean;
        state.messages.push({ role: "user", text: clean });
        state.refineLog.push({ role: "user", text: clean });
      }

      state.refineThinking = true;
      state.refineError = null;
      renderRefinePopup(evalBefore);

      const res = await aiAdvisor.runInterviewTurn(
        state.messages,
        Math.max(3, state.turnCount + 1),
        {
          mode: "refine",
          currentBuildSummary,
          prevSpec: state.aiMeta && state.aiMeta.spec ? state.aiMeta.spec : null,
          prevExcluded: { ...state.excluded },
          allowFallback: Boolean(options.allowFallback),
          forceLocal: Boolean(options.forceLocal)
        }
      );

      state.refineThinking = false;

      if (res.status === "error") {
        state.refineError = res.errorReason || "일시적 응답 지연이 발생했습니다.";
        renderRefinePopup(evalBefore);
        return;
      }

      state.prevBuildSnapshot = prevSnap;
      const keepCat = state.openCategory;
      applySynthesizedResult(res);
      state.openCategory = keepCat;

      const diffs = diffSelectedParts(prevSnap, state.selected, state.excluded);
      const summaryMsg =
        diffs.length > 0
          ? (res.spec && res.spec.rationale) || `요청 사항을 반영해 ${diffs.length}개 모듈을 업데이트했습니다.`
          : "현재 구성이 이미 요청 조건에 가장 적합하거나 물리적 호환 범위상 기존 부품을 유지했습니다.";

      state.messages.push({
        role: "assistant",
        stageTitle: "추가 수정 반영",
        text: summaryMsg
      });
      state.refineLog.push({
        role: "assistant",
        text: summaryMsg,
        diffs
      });
      render();
    } catch (err) {
      state.refineThinking = false;
      state.refineError = err && err.message ? err.message : "요청 처리 중 오류가 발생했습니다.";
      renderRefinePopup(evalBefore);
    }
  }

  function undoLastRefine() {
    if (!state.prevBuildSnapshot) return;
    const snap = state.prevBuildSnapshot;
    state.scopeMode = snap.scopeMode;
    state.allowedScope = snap.allowedScope;
    state.adaptations = snap.adaptations;
    state.aiMeta = snap.aiMeta;
    state.purpose = snap.purpose;
    state.windLevel = snap.windLevel;
    state.labor = snap.labor;
    state.propGuard = Boolean(snap.propGuard);
    state.customPayloadG = snap.customPayloadG;
    state.selected = { ...snap.selected };
    state.excluded = { ...snap.excluded };
    state.prevBuildSnapshot = null;
    state.refineLog.push({
      role: "assistant",
      text: "직전 설계 상태로 되돌렸습니다."
    });
    render();
  }

  function render() {
    if (state.stage === "interview") {
      renderInterview();
      renderRefinePopup();
    } else {
      renderBuilder();
    }
  }

  function renderStarterChips() {
    const wrap = document.getElementById("starter-chips");
    wrap.innerHTML = "";
    data.interviewStarters.forEach((st) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "starter-chip";
      btn.textContent = st.label;
      btn.addEventListener("click", () => handleUserTurn(st.text));
      wrap.appendChild(btn);
    });
  }

  function applyQueryScene() {
    const params = new URLSearchParams(window.location.search);
    const themeParam = params.get("theme");
    if (themeParam === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else if (themeParam === "light") {
      document.documentElement.removeAttribute("data-theme");
    }
    const scene = params.get("scene");
    if (!scene) return;

    if (scene === "interview_step2") {
      state.messages.push({ role: "user", text: "여행이나 야외 풍경 찍을 촬영용 드론 맞추고 싶어" });
      state.turnCount = 1;
      const r1 = aiAdvisor.runLocalInterviewTurn(state.messages, 1);
      state.messages.push({ role: "assistant", stageTitle: r1.stageTitle, text: r1.assistantMessage });
      state.pendingQuestions = r1.questions;
      return;
    }

    if (scene === "typing_demo") {
      state.messages.push({ role: "user", text: "손바닥 크기 실내 촬영용 드론 추천해줘" });
      state.turnCount = 1;
      state.isThinking = true;
      return;
    }

    if (scene === "chase_interview") {
      state.messages.push({
        role: "user",
        text: "영화 촬영용 드론을 맞추고 싶은데, 액션 영화라 차를 따라갈 수가 있어야 해"
      });
      state.turnCount = 1;
      state.lastEngineSource = "local";
      state.lastEngineInfo = "로컬 문맥 엔진 (동적 분기 미리보기)";
      const r1 = aiAdvisor.runLocalInterviewTurn(state.messages, 1);
      state.messages.push({ role: "assistant", stageTitle: r1.stageTitle, text: r1.assistantMessage });
      state.pendingQuestions = r1.questions;
      return;
    }

    if (scene === "stage2_deadcat") {
      const r = aiAdvisor.runLocalInterviewTurn(
        [{ role: "user", text: "여행 풍경 4K 촬영용 데드캣 2kg 이하 보통 야외용 드론 맞춰줘" }],
        3
      );
      const synth = aiAdvisor.synthesizeBuildAndScope(r.spec);
      applySynthesizedResult({ source: "local", model: "내장 3턴 설계 엔진", spec: r.spec, ...synth });
      return;
    }

    if (scene === "stage2_coax_side") {
      const r = aiAdvisor.runLocalInterviewTurn(
        [{ role: "user", text: "980g LiDAR 달고 강풍에 쓸 동축반전 X8 산업용 드론 짜줘" }],
        3
      );
      const synth = aiAdvisor.synthesizeBuildAndScope(r.spec);
      applySynthesizedResult({ source: "local", model: "내장 3턴 설계 엔진", spec: r.spec, ...synth });
      state.camPreset = "side";
      return;
    }

    if (scene === "stage2_overpower") {
      const r = aiAdvisor.runLocalInterviewTurn(
        [{ role: "user", text: "여행 풍경 4K 촬영용 데드캣 2kg 이하 보통 야외용 드론 맞춰줘" }],
        3
      );
      const synth = aiAdvisor.synthesizeBuildAndScope(r.spec);
      applySynthesizedResult({ source: "local", model: "내장 3턴 설계 엔진", spec: r.spec, ...synth });
      state.windLevel = "calm";
      state.selected.motor = "motor_2207"; // 1100g*4 = 4400g on ~879g -> TWR 5.01!
      state.openCategory = "motor";
      return;
    }

    if (scene === "adaptation_demo") {
      const r = aiAdvisor.runLocalInterviewTurn(
        [{ role: "user", text: "데드캣 5kg 화물 운반용 물류 드론 고속 추격으로 짜줘" }],
        3
      );
      const synth = aiAdvisor.synthesizeBuildAndScope(r.spec);
      applySynthesizedResult({ source: "local", model: "내장 3턴 설계 엔진", spec: r.spec, ...synth });
      return;
    }

    if (scene === "part_detail") {
      const r = aiAdvisor.runLocalInterviewTurn(
        [{ role: "user", text: "여행 풍경 4K 촬영용 데드캣 2kg 이하 보통 야외용 드론 맞춰줘" }],
        3
      );
      const synth = aiAdvisor.synthesizeBuildAndScope(r.spec);
      applySynthesizedResult({ source: "local", model: "내장 3턴 설계 엔진", spec: r.spec, ...synth });
      render();
      const targetPart = data.parts.frame.find((p) => p.id === "frame_f260_dc");
      openDetailModal(data.categories[0], targetPart);
    }
  }

  function syncThemeButton() {
    const btn = document.getElementById("btn-theme-toggle");
    if (!btn) return;
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    btn.textContent = isDark ? "☀" : "☾";
    const label = isDark ? "라이트 모드로 전환" : "다크 모드로 전환";
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.setAttribute("aria-pressed", isDark ? "true" : "false");
  }

  function applyThemeMode(mode) {
    if (mode === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    syncThemeButton();
    if (viewer3d.applyTheme) viewer3d.applyTheme();
    if (state.stage === "builder") renderBuilder();
  }

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const next = isDark ? "light" : "dark";
    try {
      localStorage.setItem("aerobuild-theme", next);
    } catch (_) {}
    applyThemeMode(next);
  }

  if (window.matchMedia) {
    const darkMql = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemThemeChange = (e) => {
      let saved = null;
      try {
        saved = localStorage.getItem("aerobuild-theme");
      } catch (_) {}
      if (!saved) applyThemeMode(e.matches ? "dark" : "light");
    };
    if (darkMql.addEventListener) {
      darkMql.addEventListener("change", onSystemThemeChange);
    } else if (darkMql.addListener) {
      darkMql.addListener(onSystemThemeChange);
    }
  }

  // Event bindings
  resetInterview();
  renderStarterChips();

  document.getElementById("btn-toggle-rationale").addEventListener("click", () => {
    state.showRationale = !state.showRationale;
    const evalResult = engine.evaluateBuild(data, state);
    renderAiSummaryBar(evalResult);
  });

  document.getElementById("btn-theme-toggle").addEventListener("click", toggleTheme);
  document.getElementById("btn-new-design").addEventListener("click", () => {
    resetInterview();
    render();
  });

  function toggleRefinePopup(forceOpen) {
    state.refineOpen = typeof forceOpen === "boolean" ? forceOpen : !state.refineOpen;
    renderRefinePopup();
    if (state.refineOpen) {
      const inp = document.getElementById("refine-input");
      if (inp) setTimeout(() => inp.focus(), 30);
    }
  }
  document.getElementById("ai-fab-btn").addEventListener("click", () => toggleRefinePopup());
  document.getElementById("btn-close-refine").addEventListener("click", () => toggleRefinePopup(false));
  document.getElementById("btn-refine-undo").addEventListener("click", undoLastRefine);
  document.getElementById("btn-refine-send").addEventListener("click", () => {
    const inp = document.getElementById("refine-input");
    const txt = inp.value;
    inp.value = "";
    handleRefineRequest(txt);
  });
  document.getElementById("refine-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const inp = document.getElementById("refine-input");
      const txt = inp.value;
      inp.value = "";
      handleRefineRequest(txt);
    }
  });
  document.querySelectorAll("#refine-chips .refine-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      handleRefineRequest(chip.dataset.prompt || chip.textContent);
    });
  });
  document.getElementById("btn-skip-to-3d").addEventListener("click", () => {
    const r = aiAdvisor.runLocalInterviewTurn(
      [{ role: "user", text: "5인치 데드캣 촬영용 2kg 이하 보통 야외용 드론" }],
      3
    );
    const synth = aiAdvisor.synthesizeBuildAndScope(r.spec);
    applySynthesizedResult({ source: "local", model: "기본 추천", spec: r.spec, ...synth });
    render();
  });

  document.getElementById("btn-chat-send").addEventListener("click", () => {
    const input = document.getElementById("chat-input");
    const txt = input.value;
    input.value = "";
    handleUserTurn(txt);
  });
  document.getElementById("chat-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const input = document.getElementById("chat-input");
      const txt = input.value;
      input.value = "";
      handleUserTurn(txt);
    }
  });

  document.getElementById("scope-narrow").addEventListener("click", () => {
    state.scopeMode = "narrow";
    state.searchQuery = "";
    document.getElementById("part-search-input").value = "";
    renderBuilder();
  });
  document.getElementById("scope-all").addEventListener("click", () => {
    state.scopeMode = "all";
    renderBuilder();
  });
  document.getElementById("part-search-input").addEventListener("input", (e) => {
    state.searchQuery = e.target.value || "";
    const q = state.searchQuery.trim().toLowerCase();
    if (q) {
      const currentList = data.parts[state.openCategory] || [];
      const hasInOpen = currentList.some((p) => {
        const hay = `${p.name} ${p.summary || ""} ${(p.badges || []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      });
      if (!hasInOpen) {
        const firstHitCat = data.categories.find((c) =>
          (data.parts[c.id] || []).some((p) =>
            `${p.name} ${p.summary || ""} ${(p.badges || []).join(" ")}`.toLowerCase().includes(q)
          )
        );
        if (firstHitCat) state.openCategory = firstHitCat.id;
      }
    }
    const evalResult = engine.evaluateBuild(data, state);
    renderCategories(evalResult);
  });
  document.getElementById("part-compat-only").addEventListener("change", (e) => {
    state.compatOnly = Boolean(e.target.checked);
    const evalResult = engine.evaluateBuild(data, state);
    renderCategories(evalResult);
  });

  const WIND_PRESET_MS = { calm: 2, moderate: 5, strong: 10, chase: 7 };
  document.querySelectorAll(".wind-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.windLevel = btn.dataset.wind;
      if (WIND_PRESET_MS[state.windLevel] !== undefined) {
        state.envSim.windMs = WIND_PRESET_MS[state.windLevel];
      }
      const curFrame = (data.parts.frame || []).find((f) => f.id === state.selected.frame);
      const curProp = (data.parts.prop || []).find((p) => p.id === state.selected.prop);
      if (state.windLevel === "calm" && curFrame && !curFrame.hasIntegratedGuard && engine.evaluatePropGuard) {
        const pg = engine.evaluatePropGuard(curFrame, curProp, true);
        state.propGuard = Boolean(pg.mode === "detachable" && !pg.interference);
      } else if (state.windLevel !== "calm") {
        state.propGuard = false;
      }
      renderBuilder();
    });
  });

  // ---------------- 실전 운용 환경 시뮬레이터 ----------------
  function renderEnvSimulator(evalResult) {
    if (!engine.simulateFieldMission) return;
    const sim = engine.simulateFieldMission(evalResult, state.envSim);
    const tempRange = document.getElementById("env-temp-range");
    const windRange = document.getElementById("env-wind-range");
    const tempVal = document.getElementById("env-temp-val");
    const windVal = document.getElementById("env-wind-val");
    const packsVal = document.getElementById("env-packs-val");
    const outFlight = document.getElementById("env-out-flight");
    const outDelta = document.getElementById("env-out-delta");
    const outRth = document.getElementById("env-out-rth");
    const outTotal = document.getElementById("env-out-total");
    const outBatCost = document.getElementById("env-out-batcost");
    const noteEl = document.getElementById("env-sim-note");
    const summaryEl = document.getElementById("env-sim-summary");
    if (!outFlight || !outRth || !outTotal || !noteEl) return;

    if (tempRange) tempRange.value = String(state.envSim.tempC);
    if (windRange) windRange.value = String(state.envSim.windMs);
    if (tempVal) tempVal.textContent = `${state.envSim.tempC}℃`;
    if (windVal) windVal.textContent = `${state.envSim.windMs} m/s`;
    if (packsVal) packsVal.textContent = `${state.envSim.batteryPacks}팩`;

    document.querySelectorAll(".env-mode-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.envMode === state.envSim.flightMode);
    });

    if (!sim.valid) {
      outFlight.textContent = "-";
      outDelta.textContent = "-";
      outRth.textContent = "-";
      outTotal.textContent = "-";
      outBatCost.textContent = "-";
      noteEl.className = "env-sim-note";
      noteEl.textContent = sim.note;
      if (summaryEl) summaryEl.textContent = "계산 대기";
      return;
    }

    outFlight.textContent = `${sim.realFlightMin.toFixed(1)} 분`;
    outFlight.className = "env-kpi-val mono" + (sim.status === "err" ? " is-err" : sim.status === "warn" ? " is-warn" : "");
    outDelta.textContent = sim.hoverDeltaPct === 0 ? "표준 대비 동일" : `표준 대비 ${sim.hoverDeltaPct > 0 ? "+" : ""}${sim.hoverDeltaPct}%`;

    let rthText = "-";
    if (sim.rthRadiusM <= 0) {
      rthText = "귀환 불가";
      outRth.textContent = rthText;
      outRth.className = "env-kpi-val mono is-err";
    } else if (sim.rthRadiusM >= 1000) {
      rthText = `${(sim.rthRadiusM / 1000).toFixed(2)} km`;
      outRth.textContent = rthText;
      outRth.className = "env-kpi-val mono";
    } else {
      rthText = `${sim.rthRadiusM.toLocaleString()} m`;
      outRth.textContent = rthText;
      outRth.className = "env-kpi-val mono";
    }

    if (summaryEl) {
      summaryEl.textContent = `실전 ${sim.realFlightMin.toFixed(1)}분 · RTH ${rthText}`;
    }

    outTotal.textContent = `${sim.totalFieldMin.toFixed(1)} 분`;
    outBatCost.textContent =
      sim.extraBatteryCount > 0
        ? `추가 ${sim.extraBatteryCount}팩 +${sim.extraBatteryCost.toLocaleString()}원`
        : "1팩 기준";

    noteEl.className = `env-sim-note is-${sim.status}`;
    noteEl.textContent = sim.note;
  }

  const envTempRange = document.getElementById("env-temp-range");
  if (envTempRange) {
    envTempRange.addEventListener("input", () => {
      state.envSim.tempC = Number(envTempRange.value);
      renderEnvSimulator(engine.evaluateBuild(data, state));
    });
  }
  const envWindRange = document.getElementById("env-wind-range");
  if (envWindRange) {
    envWindRange.addEventListener("input", () => {
      state.envSim.windMs = Number(envWindRange.value);
      renderEnvSimulator(engine.evaluateBuild(data, state));
    });
  }
  document.querySelectorAll(".env-mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.envSim.flightMode = btn.dataset.envMode || "cruise";
      renderEnvSimulator(engine.evaluateBuild(data, state));
    });
  });
  const envPacksDec = document.getElementById("env-packs-dec");
  const envPacksInc = document.getElementById("env-packs-inc");
  if (envPacksDec) {
    envPacksDec.addEventListener("click", () => {
      state.envSim.batteryPacks = Math.max(1, state.envSim.batteryPacks - 1);
      renderEnvSimulator(engine.evaluateBuild(data, state));
    });
  }
  if (envPacksInc) {
    envPacksInc.addEventListener("click", () => {
      state.envSim.batteryPacks = Math.min(8, state.envSim.batteryPacks + 1);
      renderEnvSimulator(engine.evaluateBuild(data, state));
    });
  }

  // ---------------- 드론원스톱 초경량비행장치 민원서류 출력 모달 ----------------
  const civilDocState = {
    tab: "spec", // 'spec' | 'ownership' | 'purchase'
    modelName: "",
    serialNo: "",
    dimsMm: "",
    maxSpeed: "",
    ownerName: "",
    ownerPhone: "",
    relation: "본인",
    date: new Date().toISOString().slice(0, 10),
    reason: "",
    route: "",
    lastBuildKey: ""
  };

  function syncCivilDocDefaults(sheet) {
    const buildKey = `${sheet.modelName}|${sheet.dimsMm}|${sheet.mtowKg}`;
    if (civilDocState.lastBuildKey !== buildKey) {
      civilDocState.modelName = sheet.modelName;
      civilDocState.serialNo = sheet.serialNo;
      civilDocState.dimsMm = sheet.dimsMm;
      civilDocState.reason = sheet.defaultReason;
      civilDocState.route = sheet.defaultRoute;
      civilDocState.lastBuildKey = buildKey;
    }
    if (!civilDocState.ownerName && sheet.ownerName) civilDocState.ownerName = sheet.ownerName;
    if (!civilDocState.date) civilDocState.date = sheet.date;
  }

  function renderCivilDocPreview(sheet) {
    const preview = document.getElementById("civil-doc-preview");
    if (!preview) return;
    const dateStr = civilDocState.date || sheet.date;
    const dateDot = dateStr.replace(/-/g, ".");
    const modelName = civilDocState.modelName || sheet.modelName;
    const serialNo = civilDocState.serialNo || sheet.serialNo;
    const dimsMm = civilDocState.dimsMm || sheet.dimsMm;
    const maxSpeed = civilDocState.maxSpeed || "";
    const ownerName = civilDocState.ownerName || "";
    const ownerPhone = civilDocState.ownerPhone || "";
    const relation = civilDocState.relation || "본인";
    const reason = civilDocState.reason || sheet.defaultReason;
    const route = civilDocState.route || sheet.defaultRoute;

    if (civilDocState.tab === "spec") {
      preview.innerHTML = `
        <div class="gov-doc">
          <div class="gov-top-note">“이 문서는 전산망에 의한 문서입니다.”</div>
          <h2 class="gov-title">제원 및 성능표</h2>
          <table class="gov-table gov-spec-table">
            <colgroup>
              <col style="width:7%" />
              <col style="width:20%" />
              <col style="width:28%" />
              <col style="width:21%" />
              <col style="width:24%" />
            </colgroup>
            <tbody>
              <tr>
                <th rowspan="4" class="gov-vert-th">주<br/>요<br/>제<br/>원</th>
                <th>모델명</th>
                <td>${escapeHtml(modelName)}</td>
                <th>제작번호<br/>(시리얼넘버)</th>
                <td class="mono">${escapeHtml(serialNo)}</td>
              </tr>
              <tr>
                <th>*자체중량<br/>(kg)</th>
                <td class="mono">${escapeHtml(sheet.dryWeightKg)}</td>
                <th>최고속도</th>
                <td>${escapeHtml(maxSpeed)}</td>
              </tr>
              <tr>
                <th>*최대이륙중량<br/>(kg)</th>
                <td class="mono">${escapeHtml(sheet.mtowKg)}</td>
                <th>엔진형식</th>
                <td></td>
              </tr>
              <tr>
                <th>*가로×세로×높이<br/>(mm)</th>
                <td class="mono">${escapeHtml(dimsMm)}</td>
                <th>연료중량</th>
                <td></td>
              </tr>
            </tbody>
          </table>

          <div class="gov-notes">
            <p><strong>*별 표시는 필수입력 값이며, 고정 단위에 맞춰서 기재</strong></p>
            <p class="gov-note-indent">ex) 단위환산 1g=0.001kg, 1kg=1000g, 0.01m=1cm=10mm, 1m=100cm=1000mm</p>
            <p>-최고속도는 제작사 제원표상에 있으면 기재 (없으면 공란 처리)</p>
            <p>-엔진형식은 엔진으로 구동하는 무인비행장치에 해당되면 기재 (모터는 제외)</p>
            <p>-연료중량은 연료로 구동하는 무인비행장치에 해당되면 기재 (배터리는 제외)</p>
            <p>-자체중량은 연료, 장비, 화물 등을 포함하지 않은 항공기의 중량(무인동력비행장치는 배터리 무게를 자체중량에 포함)</p>
            <p>-최대이륙중량은 항공기가 이륙함에 있어 설계상·운영상의 한계를 벗어나지 않는 한도 내에서 최대 적재 가능한 중량</p>
          </div>

          <div class="gov-sign-block">
            <div class="gov-sign-row"><span>작 성 자 :</span><strong>${escapeHtml(ownerName || "　　　　　")}</strong></div>
            <div class="gov-sign-row"><span>연 락 처 :</span><strong class="mono">${escapeHtml(ownerPhone || "　　　　　")}</strong></div>
            <div class="gov-sign-row"><span>소유자와의 관계 :</span><strong>${escapeHtml(relation)}</strong></div>
            <div class="gov-sign-omit">서명생략</div>
          </div>
        </div>
      `;
      return;
    }

    if (civilDocState.tab === "ownership") {
      preview.innerHTML = `
        <div class="gov-doc">
          <div class="gov-top-note">“이 문서는 전산망에 의한 문서입니다.”</div>
          <h2 class="gov-title">초경량비행장치 소유 확인서</h2>
          <div class="gov-intro-notes">
            <p>◇ 본 서류는 개인 간 중고 직거래, 구매업체 폐업 등으로 인해, 공식적으로 기체 및 소유자 정보 일치여부를 확인할 수 없을 경우, 부득이하게 최종적으로 제출받는 서류입니다.</p>
            <p>◇ 세금계산서, 거래명세서, 계약서, 견적서(입금내역 포함), 인터넷 구매내역 확인 등으로 기체 및 소유자 정보 일치여부를 확인할 수 있는 경우에는 본 초경량비행장치 소유확인서가 아닌 관련 증빙서류를 제출해 주시면 되겠습니다.</p>
          </div>

          <div class="gov-sec-head">□ 비행장치 및 소유자 정보</div>
          <table class="gov-table">
            <colgroup>
              <col style="width:22%" />
              <col style="width:28%" />
              <col style="width:22%" />
              <col style="width:28%" />
            </colgroup>
            <tbody>
              <tr>
                <th>형식(모델명)</th>
                <td>${escapeHtml(modelName)}</td>
                <th>소유자</th>
                <td>${escapeHtml(ownerName)}</td>
              </tr>
              <tr>
                <th>제작번호(시리얼번호)</th>
                <td class="mono">${escapeHtml(serialNo)}</td>
                <th>구입(제작일자)</th>
                <td class="mono">${escapeHtml(dateStr)}</td>
              </tr>
            </tbody>
          </table>

          <div class="gov-sec-head">□ 소유확인 근거 및 증빙자료 제출</div>
          <table class="gov-table gov-own-table">
            <colgroup>
              <col style="width:16%" />
              <col style="width:84%" />
            </colgroup>
            <tbody>
              <tr>
                <th>주의</th>
                <td class="gov-warn-cell">
                  1. 이 서류를 제출하시는 경우에는 최소한의 증빙자료를 추가로 제출해 주셔야 합니다.<br/>
                  2. 소유확인서를 제출하는 사유가 구체적이지 않고 추가증빙자료가 첨부되지 않을 경우, 신고처리가 반려(보완요구) 될 수 있습니다.
                </td>
              </tr>
              <tr>
                <th>내용기재</th>
                <td class="gov-reason-cell">
                  <div class="gov-q-label">1. 소유확인서 제출사유 기재</div>
                  <div class="gov-q-body">${escapeHtml(reason)}</div>
                  <div class="gov-q-label">2. 해당기체 구입일자(연도), 구입(보유) 경로, 판매자정보 등을 구체적으로 기술</div>
                  <div class="gov-q-body">${escapeHtml(route)}</div>
                </td>
              </tr>
              <tr>
                <th>증빙자료</th>
                <td class="gov-attach-cell">
                  <div>증빙첨부 (별도 압축하여 첨부가능)</div>
                  <div class="gov-attach-sub">※ 첨부 권장: 부품 구매목록(CSV/엑셀) · 부품 거래명세서/영수증 · 기체 실물 사진</div>
                </td>
              </tr>
            </tbody>
          </table>

          <div class="gov-declare">
            <p class="gov-declare-main">${escapeHtml(dateDot)}. 현재 해당 초경량비행장치를 소유하고 있음을 확인합니다.</p>
            <p class="gov-declare-sub">※ 해당 소유 확인서는 장치신고 민원 확인용으로만 사용됩니다.</p>
            <p class="gov-declare-sub">※ 허위 작성으로 인한 문제 발생 시 작성자(신청인)에 책임이 있음을 알려드립니다.</p>
          </div>

          <div class="gov-sign-block">
            <div class="gov-sign-row"><span>신청일자 :</span><strong class="mono">${escapeHtml(dateDot)}</strong></div>
            <div class="gov-sign-row"><span>소유자와의 관계 :</span><strong>${escapeHtml(relation)}</strong></div>
            <div class="gov-sign-row"><span>신청인 성명 :</span><strong>${escapeHtml(ownerName || "　　　　　")}</strong></div>
            <div class="gov-sign-row"><span>신청인 연락처 :</span><strong class="mono">${escapeHtml(ownerPhone || "　　　　　")}</strong></div>
            <div class="gov-sign-omit">서명생략</div>
          </div>
        </div>
      `;
      return;
    }

    // purchase tab
    preview.innerHTML = `
      <div class="gov-doc">
        <div class="gov-top-note">초경량비행장치 자체제작 소유확인서 첨부용 증빙자료</div>
        <h2 class="gov-title">기체 부품 구매목록 (${escapeHtml(modelName)})</h2>
        <div class="gov-purchase-meta">
          <span>작성일: ${escapeHtml(dateStr)}</span>
          <span>제작번호: ${escapeHtml(serialNo)}</span>
          <span>소유자: ${escapeHtml(ownerName || "-")}</span>
        </div>
        <table class="gov-table gov-purchase-table">
          <thead>
            <tr>
              <th>구매일자</th>
              <th>구매 품목</th>
              <th>세부제품명</th>
              <th>제조사</th>
              <th class="num">금액(원)</th>
              <th class="num">수량</th>
              <th class="num">총금액(원)</th>
              <th>구매처</th>
            </tr>
          </thead>
          <tbody>
            ${sheet.purchaseRows
              .map(
                (r) => `<tr>
                  <td class="mono">${escapeHtml(dateStr)}</td>
                  <td>${escapeHtml(r.category)}</td>
                  <td>${escapeHtml(r.partName)}</td>
                  <td>${escapeHtml(r.maker)}</td>
                  <td class="num mono">${r.unitPrice.toLocaleString()}</td>
                  <td class="num mono">${r.qty}</td>
                  <td class="num mono">${r.subtotal.toLocaleString()}</td>
                  <td>${escapeHtml(r.vendor)}</td>
                </tr>`
              )
              .join("")}
          </tbody>
          <tfoot>
            <tr>
              <th colspan="6" style="text-align:right">합계 금액 (부가세 포함 기준)</th>
              <th class="num mono">${sheet.purchaseTotal.toLocaleString()}</th>
              <th></th>
            </tr>
          </tfoot>
        </table>
        <div class="gov-notes">
          <p>※ 상단 <strong>구매목록 CSV (엑셀)</strong> 버튼으로 내려받아 실제 구매처·결제일자·영수증 링크를 보완한 뒤 소유 확인서와 함께 압축해 드론원스톱에 제출하세요.</p>
        </div>
      </div>
    `;
  }

  function downloadPurchaseCsv() {
    if (!engine.buildSpecSheetData) return;
    const evalResult = engine.evaluateBuild(data, state);
    const sheet = engine.buildSpecSheetData(data, state, evalResult, loadAuthProfile());
    const dateStr = civilDocState.date || sheet.date;
    const csvEsc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["구매일자", "구매 품목", "세부제품명", "제조사", "금액", "수량", "총금액", "구매처", "비고"];
    const lines = [header.map(csvEsc).join(",")];
    sheet.purchaseRows.forEach((r) => {
      lines.push(
        [dateStr, r.category, r.partName, r.maker, r.unitPrice, r.qty, r.subtotal, r.vendor, r.note].map(csvEsc).join(",")
      );
    });
    lines.push(["", "", "", "", "", "합계", sheet.purchaseTotal, "", ""].map(csvEsc).join(","));
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `구매목록_${(civilDocState.modelName || sheet.modelName).replace(/[^\w가-힣\-]/g, "_")}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    showToast("부품 구매목록 CSV 파일이 저장되었습니다.", "success");
  }

  function openSpecSheetModal() {
    if (!engine.buildSpecSheetData) return;
    const modal = document.getElementById("spec-sheet-modal");
    const body = document.getElementById("spec-sheet-body");
    if (!modal || !body) return;
    const evalResult = engine.evaluateBuild(data, state);
    const sheet = engine.buildSpecSheetData(data, state, evalResult, loadAuthProfile());
    syncCivilDocDefaults(sheet);

    const hwpxBtn = document.getElementById("btn-download-civil-hwpx");
    if (hwpxBtn) hwpxBtn.classList.toggle("hidden", civilDocState.tab === "purchase");
    const xlsxBtn = document.getElementById("btn-download-purchase-xlsx");
    if (xlsxBtn) xlsxBtn.classList.toggle("hidden", civilDocState.tab !== "purchase");
    const csvBtn = document.getElementById("btn-download-purchase-csv");
    if (csvBtn) csvBtn.classList.toggle("hidden", civilDocState.tab !== "purchase");
    document.querySelectorAll(".civil-tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.civilTab === civilDocState.tab);
    });

    body.innerHTML = `
      <div class="civil-edit-bar no-print">
        <div class="civil-edit-grid">
          <label class="stmt-ctrl">
            <span>모델명</span>
            <input id="cd-model" type="text" value="${escapeHtml(civilDocState.modelName)}" />
          </label>
          <label class="stmt-ctrl">
            <span>제작번호 (S/N)</span>
            <input id="cd-serial" type="text" value="${escapeHtml(civilDocState.serialNo)}" />
          </label>
          <label class="stmt-ctrl">
            <span>가로×세로×높이 (mm)</span>
            <input id="cd-dims" type="text" value="${escapeHtml(civilDocState.dimsMm)}" />
          </label>
          <label class="stmt-ctrl">
            <span>작성자 / 소유자 성명</span>
            <input id="cd-owner" type="text" placeholder="예: 홍길동" value="${escapeHtml(civilDocState.ownerName)}" />
          </label>
          <label class="stmt-ctrl">
            <span>연락처</span>
            <input id="cd-phone" type="text" placeholder="예: 010-0000-0000" value="${escapeHtml(civilDocState.ownerPhone)}" />
          </label>
          <label class="stmt-ctrl">
            <span>제작(신청)일자</span>
            <input id="cd-date" type="date" value="${escapeHtml(civilDocState.date)}" />
          </label>
        </div>
        ${
          civilDocState.tab === "ownership"
            ? `<div class="civil-edit-textareas">
                <label class="stmt-ctrl">
                  <span>1. 소유확인서 제출사유</span>
                  <input id="cd-reason" type="text" value="${escapeHtml(civilDocState.reason)}" />
                </label>
                <label class="stmt-ctrl">
                  <span>2. 구입(제작)일자 · 경로 · 판매자 정보</span>
                  <textarea id="cd-route" rows="2">${escapeHtml(civilDocState.route)}</textarea>
                </label>
              </div>`
            : ""
        }
      </div>
      <div id="civil-doc-preview"></div>
    `;

    const bindInput = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", () => {
        civilDocState[key] = el.value;
        renderCivilDocPreview(sheet);
      });
    };
    bindInput("cd-model", "modelName");
    bindInput("cd-serial", "serialNo");
    bindInput("cd-dims", "dimsMm");
    bindInput("cd-owner", "ownerName");
    bindInput("cd-phone", "ownerPhone");
    bindInput("cd-date", "date");
    bindInput("cd-reason", "reason");
    bindInput("cd-route", "route");

    renderCivilDocPreview(sheet);
    modal.classList.remove("hidden");
  }

  document.querySelectorAll(".civil-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      civilDocState.tab = btn.dataset.civilTab || "spec";
      openSpecSheetModal();
    });
  });
  function triggerBinaryDownload(bytes, filename, mimeType) {
    const blob = new Blob([bytes], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  function getMergedCivilSheet() {
    const evalResult = engine.evaluateBuild(data, state);
    const sheet = engine.buildSpecSheetData(data, state, evalResult, loadAuthProfile());
    syncCivilDocDefaults(sheet);
    return {
      ...sheet,
      modelName: civilDocState.modelName || sheet.modelName,
      serialNo: civilDocState.serialNo || sheet.serialNo,
      dimsMm: civilDocState.dimsMm || sheet.dimsMm,
      ownerName: civilDocState.ownerName || sheet.ownerName,
      ownerPhone: civilDocState.ownerPhone || sheet.ownerPhone,
      date: civilDocState.date || sheet.date,
      dateDot: (civilDocState.date || sheet.date || "").replace(/-/g, ".")
    };
  }
  const dlHwpxBtn = document.getElementById("btn-download-civil-hwpx");
  if (dlHwpxBtn) {
    dlHwpxBtn.addEventListener("click", () => {
      const exp = window.AEROBUILD_DOC_EXPORTER;
      if (!exp) return;
      const merged = getMergedCivilSheet();
      const safeModel = (merged.modelName || "AeroBuild").replace(/[^A-Za-z0-9가-힣_\-]/g, "_");
      if (civilDocState.tab === "ownership") {
        const bytes = exp.buildOwnershipHwpx(merged, {
          ownerName: civilDocState.ownerName,
          ownerPhone: civilDocState.ownerPhone,
          reason: civilDocState.reason,
          route: civilDocState.route
        });
        triggerBinaryDownload(bytes, `1_초경량비행장치_소유_확인서_${safeModel}.hwpx`, "application/hwp+zip");
        showToast("초경량비행장치 소유 확인서(.hwpx) 다운로드 완료", "success");
      } else {
        const bytes = exp.buildSpecSheetHwpx(merged);
        triggerBinaryDownload(bytes, `2_성능_및_제원표_${safeModel}.hwpx`, "application/hwp+zip");
        showToast("제원 및 성능표(.hwpx) 다운로드 완료", "success");
      }
    });
  }
  const dlXlsxBtn = document.getElementById("btn-download-purchase-xlsx");
  if (dlXlsxBtn) {
    dlXlsxBtn.addEventListener("click", () => {
      const exp = window.AEROBUILD_DOC_EXPORTER;
      if (!exp) return;
      const merged = getMergedCivilSheet();
      const safeModel = (merged.modelName || "AeroBuild").replace(/[^A-Za-z0-9가-힣_\-]/g, "_");
      const bytes = exp.buildPurchaseXlsx(merged);
      triggerBinaryDownload(
        bytes,
        `1_부품_구매목록_${safeModel}.xlsx`,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      showToast("부품 구매목록 엑셀(.xlsx) 다운로드 완료", "success");
    });
  }
  const dlCsvBtn = document.getElementById("btn-download-purchase-csv");
  if (dlCsvBtn) dlCsvBtn.addEventListener("click", downloadPurchaseCsv);

  const openSpecBtn = document.getElementById("btn-open-specsheet");
  if (openSpecBtn) openSpecBtn.addEventListener("click", openSpecSheetModal);
  const quickSpecBtn = document.getElementById("btn-quick-specsheet");
  if (quickSpecBtn) quickSpecBtn.addEventListener("click", openSpecSheetModal);
  const closeSpecBtn = document.getElementById("btn-close-specsheet");
  if (closeSpecBtn) {
    closeSpecBtn.addEventListener("click", () => {
      document.getElementById("spec-sheet-modal").classList.add("hidden");
    });
  }
  const specModalEl = document.getElementById("spec-sheet-modal");
  if (specModalEl) {
    specModalEl.addEventListener("click", (e) => {
      if (e.target === specModalEl) specModalEl.classList.add("hidden");
    });
  }
  const printSpecBtn = document.getElementById("btn-print-specsheet");
  if (printSpecBtn) {
    printSpecBtn.addEventListener("click", () => {
      document.body.classList.add("printing-specsheet");
      window.print();
      setTimeout(() => document.body.classList.remove("printing-specsheet"), 400);
    });
    window.addEventListener("afterprint", () => document.body.classList.remove("printing-specsheet"));
  }

  document.querySelectorAll(".cam-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.camPreset = btn.dataset.cam;
      viewer3d.setCameraPreset(state.camPreset);
      document.querySelectorAll(".cam-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  document.getElementById("btn-toggle-spin").addEventListener("click", () => {
    state.spin = !state.spin;
    renderBuilder();
  });

  document.getElementById("purpose-nonprofit").addEventListener("click", () => {
    state.purpose = "nonprofit";
    renderBuilder();
  });
  document.getElementById("purpose-commercial").addEventListener("click", () => {
    state.purpose = "commercial";
    renderBuilder();
  });

  const propGuardToggleEl = document.getElementById("prop-guard-toggle");
  if (propGuardToggleEl) {
    propGuardToggleEl.addEventListener("change", (e) => {
      state.propGuard = Boolean(e.target.checked);
      renderBuilder();
    });
  }
  const propGuardCamBtn = document.getElementById("btn-toggle-guard");
  if (propGuardCamBtn) {
    propGuardCamBtn.addEventListener("click", () => {
      if (propGuardCamBtn.disabled) return;
      state.propGuard = !state.propGuard;
      renderBuilder();
    });
  }
  document.getElementById("custom-payload-range").addEventListener("input", (e) => {
    state.customPayloadG = Number(e.target.value) || 0;
    renderBuilder();
  });
  document.getElementById("custom-payload-input").addEventListener("input", (e) => {
    state.customPayloadG = Math.max(0, Number(e.target.value) || 0);
    renderBuilder();
  });

  // Modals
  document.getElementById("btn-open-about").addEventListener("click", () => {
    document.getElementById("about-modal").classList.remove("hidden");
  });
  document.getElementById("btn-close-about").addEventListener("click", () => {
    document.getElementById("about-modal").classList.add("hidden");
  });
  document.getElementById("about-modal").addEventListener("click", (e) => {
    if (e.target.id === "about-modal") document.getElementById("about-modal").classList.add("hidden");
  });

  let pendingExcludeCatId = null;
  function closeExcludeConfirmModal() {
    pendingExcludeCatId = null;
    const modal = document.getElementById("exclude-confirm-modal");
    if (modal) modal.classList.add("hidden");
  }
  function openExcludeConfirmModal(catId) {
    const modal = document.getElementById("exclude-confirm-modal");
    const titleEl = document.getElementById("exclude-confirm-title");
    const metaEl = document.getElementById("exclude-confirm-meta");
    const bodyEl = document.getElementById("exclude-confirm-body");
    if (!modal || !titleEl || !metaEl || !bodyEl) {
      state.excluded[catId] = true;
      renderBuilder();
      return;
    }
    const frame = (data.parts.frame || []).find((p) => p.id === state.selected.frame);
    const motor = (data.parts.motor || []).find((p) => p.id === state.selected.motor);
    const battery = (data.parts.battery || []).find((p) => p.id === state.selected.battery);
    const fc = !state.excluded.fc ? (data.parts.fc || []).find((p) => p.id === state.selected.fc) : null;
    const motorCount = frame ? frame.motorCount : 4;
    const cells = battery ? battery.cells : null;
    const motorMaxA = motor ? motor.maxCurrentA : null;
    const totalPeakA = motorMaxA ? motorMaxA * motorCount : null;
    const items = [];

    if (catId === "esc") {
      titleEl.textContent = "ESC(변속기) 자체 보유 사양 확인";
      metaEl.textContent = frame ? `현재 기체(${frame.name} · ${motorCount}모터) 기준` : "현재 설계안 기준 필수 사양";
      items.push({
        label: "지원 전압",
        val: cells ? `${cells}S 이상 지원` : "선택 배터리 셀 수 이상"
      });
      items.push({
        label: "출력 채널 / 수량",
        val: motorCount === 4 ? "4채널 (4-in-1 1개 또는 개별 4개)" : `${motorCount}채널 (개별 ESC ${motorCount}개 권장)`
      });
      if (motorMaxA) {
        const recA = Math.ceil((motorMaxA * 1.15) / 5) * 5;
        items.push({
          label: "채널당 연속 전류",
          val: `최소 ${motorMaxA}A 이상 (권장 ${recA}A+)`
        });
      }
      if (frame && frame.stackMounts && frame.stackMounts.length) {
        items.push({
          label: "스택 마운트 (4-in-1 시)",
          val: `${frame.stackMounts.join(" / ")}mm`
        });
      }
      bodyEl.innerHTML =
        `<p class="exclude-spec-lead">현재 구성에서 안전하게 비행하려면 아래 사양의 <strong>ESC(변속기)</strong>가 필요합니다. 보유하고 계신 제품이 맞나요?</p>` +
        `<div class="exclude-spec-grid">` +
        items.map((it) => `<div class="exclude-spec-item"><span class="exclude-spec-label">${escapeHtml(it.label)}</span><span class="exclude-spec-val">${escapeHtml(it.val)}</span></div>`).join("") +
        `</div>` +
        `<p class="exclude-spec-warn">⚠ 전압·정격 전류가 부족한 ESC를 연결하면 비행 중 과열·소손 및 추락 위험이 있습니다.</p>`;
    } else {
      titleEl.textContent = "파워모듈(PDB/PMU·BEC) 자체 보유 사양 확인";
      metaEl.textContent = frame ? `현재 기체(${frame.name} · ${motorCount}모터) 기준` : "현재 설계안 기준 필수 사양";
      items.push({
        label: "지원 입력 전압",
        val: cells ? `${cells}S 이상 지원` : "선택 배터리 셀 수 이상"
      });
      if (totalPeakA) {
        items.push({
          label: "총 허용 전류",
          val: `${totalPeakA}A 이상 (${motorCount}모터 합산 피크)`
        });
      }
      items.push({
        label: "FC 전원 · BEC",
        val: fc && fc.requiresPmu ? `${fc.name} 전용 PMU (정밀 센싱 + 5V BEC)` : "5V BEC 출력 지원 PDB/PMU"
      });
      bodyEl.innerHTML =
        `<p class="exclude-spec-lead">현재 구성에서 안정적으로 전원을 공급하려면 아래 사양의 <strong>파워모듈</strong>이 필요합니다. 보유하고 계신 제품이 맞나요?</p>` +
        `<div class="exclude-spec-grid">` +
        items.map((it) => `<div class="exclude-spec-item"><span class="exclude-spec-label">${escapeHtml(it.label)}</span><span class="exclude-spec-val">${escapeHtml(it.val)}</span></div>`).join("") +
        `</div>` +
        `<p class="exclude-spec-warn">⚠ 허용 전류가 부족하거나 FC용 5V BEC 출력이 맞지 않으면 비행 중 FC 전원 차단(브라운아웃) 위험이 있습니다.</p>`;
    }
    pendingExcludeCatId = catId;
    modal.classList.remove("hidden");
  }
  document.getElementById("btn-close-exclude-confirm").addEventListener("click", closeExcludeConfirmModal);
  document.getElementById("btn-cancel-exclude").addEventListener("click", closeExcludeConfirmModal);
  document.getElementById("exclude-confirm-modal").addEventListener("click", (e) => {
    if (e.target.id === "exclude-confirm-modal") closeExcludeConfirmModal();
  });
  document.getElementById("btn-accept-exclude").addEventListener("click", () => {
    if (pendingExcludeCatId) {
      state.excluded[pendingExcludeCatId] = true;
      closeExcludeConfirmModal();
      renderBuilder();
    }
  });

  document.getElementById("btn-close-detail").addEventListener("click", () => {
    document.getElementById("detail-modal").classList.add("hidden");
  });
  document.getElementById("detail-modal").addEventListener("click", (e) => {
    if (e.target.id === "detail-modal") document.getElementById("detail-modal").classList.add("hidden");
  });
  document.getElementById("btn-select-from-detail").addEventListener("click", () => {
    if (state.detailTarget) {
      state.selected[state.detailTarget.catId] = state.detailTarget.partId;
      document.getElementById("detail-modal").classList.add("hidden");
      renderBuilder();
    }
  });

  document.getElementById("btn-open-quote").addEventListener("click", () => {
    state.quoteMode = "full";
    openQuoteModal();
  });
  ["stmt-buyer-input", "stmt-receiver-input", "stmt-date-input", "stmt-vat-mode", "stmt-note-input"].forEach(
    (id) => {
      document.getElementById(id).addEventListener("input", () => {
        state.statement.buyer = document.getElementById("stmt-buyer-input").value;
        state.statement.receiver = document.getElementById("stmt-receiver-input").value;
        state.statement.date = document.getElementById("stmt-date-input").value;
        state.statement.vatMode = document.getElementById("stmt-vat-mode").value;
        state.statement.note = document.getElementById("stmt-note-input").value;
        renderQuoteStatement();
      });
    }
  );
  document.getElementById("btn-close-modal").addEventListener("click", () => {
    document.getElementById("quote-modal").classList.add("hidden");
  });
  document.getElementById("quote-modal").addEventListener("click", (e) => {
    if (e.target.id === "quote-modal") document.getElementById("quote-modal").classList.add("hidden");
  });
  document.getElementById("btn-print-quote").addEventListener("click", () => window.print());
  const exportCsvBtn = document.getElementById("btn-export-csv");
  if (exportCsvBtn) {
    exportCsvBtn.addEventListener("click", () => {
      const evalResult = engine.evaluateBuild(data, state);
      const items = buildStatementItems(evalResult);
      const csvCell = (val) => `"${String(val === undefined || val === null ? "" : val).replace(/"/g, '""')}"`;
      const rows = [
        ["No", "구분/품명", "규격", "수량", "단위", "단가(원)", "소계(원)", "중량(g)"]
      ];
      items.forEach((it, idx) => {
        rows.push([
          idx + 1,
          it.name,
          it.spec || "-",
          it.isNote ? "-" : it.qty,
          it.isNote ? "-" : it.unit,
          it.isNote ? 0 : it.unitPrice,
          it.isNote ? 0 : it.subtotal,
          it.weightG || 0
        ]);
      });
      rows.push([]);
      rows.push(["요약", "총 이륙중량(MTOW)", `${evalResult.totalWeightG}g`, "TWR", evalResult.twr ? `${evalResult.twr.toFixed(2)}:1` : "-", "예상 호버링", evalResult.hoverTimeMin ? `${evalResult.hoverTimeMin.toFixed(1)}분` : "-", ""]);
      rows.push(["요약", "국내 항공법규", evalResult.regulation.tier, "자격", evalResult.regulation.license, "합계금액(원)", evalResult.totalPrice, ""]);
      const csvText = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `AeroBuild_BOM_${state.statement.date || "export"}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  const COMPARE_KEY = "aerobuild-compare-slots-v1";
  function loadCompareSlots() {
    try {
      const raw = localStorage.getItem(COMPARE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return { A: parsed && parsed.A ? parsed.A : null, B: parsed && parsed.B ? parsed.B : null };
    } catch (_) {
      return { A: null, B: null };
    }
  }
  function saveCompareSlots(slots) {
    try { localStorage.setItem(COMPARE_KEY, JSON.stringify(slots)); } catch (_) {}
    syncCompareButtonCount(slots);
  }
  function syncCompareButtonCount(slots) {
    const s = slots || loadCompareSlots();
    const cnt = (s.A ? 1 : 0) + (s.B ? 1 : 0);
    const btn = document.getElementById("btn-open-compare");
    if (btn) btn.textContent = cnt > 0 ? `A/B 비교 (${cnt}/2)` : "A/B 비교";
  }
  function captureCompareSlot(label) {
    const ev = engine.evaluateBuild(data, state);
    const frame = (data.parts.frame || []).find((p) => p.id === state.selected.frame);
    return {
      label,
      savedAt: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }),
      title: (state.aiMeta && state.aiMeta.spec && state.aiMeta.spec.summaryTitle) || (frame ? frame.name : "설계안"),
      selected: { ...state.selected },
      excluded: { ...state.excluded },
      windLevel: state.windLevel,
      purpose: state.purpose,
      labor: state.labor,
      propGuard: Boolean(state.propGuard),
      customPayloadG: state.customPayloadG,
      metrics: {
        weightG: ev.totalWeightG,
        twr: ev.twr,
        hoverThrottlePct: ev.hoverThrottlePct,
        hoverTimeMin: ev.hoverTimeMin,
        headroomG: ev.payloadHeadroomG,
        totalPrice: ev.totalPrice,
        regTier: ev.regulation.tier,
        overallLabel: ev.overallLabel
      }
    };
  }
  function renderCompareModal() {
    const wrap = document.getElementById("compare-content");
    if (!wrap) return;
    const slots = loadCompareSlots();
    syncCompareButtonCount(slots);
    const colA = slots.A;
    const colB = slots.B || (colA ? captureCompareSlot("현재 설계") : null);
    if (!colA && !colB) {
      wrap.innerHTML = `<div class="compare-empty">아직 저장된 설계안이 없습니다.<br/>상단의 <strong>[현재 설계 → 슬롯 A 저장]</strong> 버튼을 눌러 첫 번째 기준안을 저장해 보세요.</div>`;
      return;
    }
    const aM = colA ? colA.metrics : null;
    const bM = colB ? colB.metrics : null;
    const partName = (slot, catId) => {
      if (!slot) return "-";
      if (slot.excluded && slot.excluded[catId]) return "제외(자체 보유)";
      const p = (data.parts[catId] || []).find((item) => item.id === slot.selected[catId]);
      return p ? p.name : "-";
    };
    const winCls = (v1, v2, mode) => {
      if (v1 === null || v2 === null || v1 === undefined || v2 === undefined || Math.abs(v1 - v2) < 0.01) return ["", ""];
      if (mode === "lower") return v1 < v2 ? ["compare-win", ""] : ["", "compare-win"];
      return v1 > v2 ? ["compare-win", ""] : ["", "compare-win"];
    };
    const [wA, wB] = aM && bM ? winCls(aM.weightG, bM.weightG, "lower") : ["", ""];
    const [hA, hB] = aM && bM ? winCls(aM.hoverTimeMin, bM.hoverTimeMin, "higher") : ["", ""];
    const [pA, pB] = aM && bM ? winCls(aM.totalPrice, bM.totalPrice, "lower") : ["", ""];
    const rowsHtml = [
      ["판정 상태", aM ? aM.overallLabel : "-", bM ? bM.overallLabel : "-", "", "", false],
      ["총 이륙중량", aM ? `${aM.weightG.toLocaleString()} g` : "-", bM ? `${bM.weightG.toLocaleString()} g` : "-", wA, wB, false],
      ["추중비 (TWR)", aM && aM.twr !== null ? `${aM.twr.toFixed(2)}:1 (호버 ${aM.hoverThrottlePct}%)` : "-", bM && bM.twr !== null ? `${bM.twr.toFixed(2)}:1 (호버 ${bM.hoverThrottlePct}%)` : "-", "", "", false],
      ["예상 호버링", aM && aM.hoverTimeMin !== null ? `${aM.hoverTimeMin.toFixed(1)} 분` : "-", bM && bM.hoverTimeMin !== null ? `${bM.hoverTimeMin.toFixed(1)} 분` : "-", hA, hB, false],
      ["페이로드 여유", aM && aM.headroomG !== null ? `+${aM.headroomG.toLocaleString()} g` : "-", bM && bM.headroomG !== null ? `+${bM.headroomG.toLocaleString()} g` : "-", "", "", false],
      ["국내 항공법규", aM ? aM.regTier : "-", bM ? bM.regTier : "-", "", "", false],
      ["최종 예상 견적", aM ? `${aM.totalPrice.toLocaleString()}원` : "-", bM ? `${bM.totalPrice.toLocaleString()}원` : "-", pA, pB, false]
    ];
    data.categories.forEach((c) => {
      const nA = partName(colA, c.id);
      const nB = partName(colB, c.id);
      rowsHtml.push([c.label.replace(/^\d+\.\s*/, "").split(" (")[0], nA, nB, "", "", Boolean(colA && colB && nA !== nB)]);
    });
    wrap.innerHTML = `
      <table class="compare-table">
        <thead>
          <tr>
            <th style="width:130px;">비교 항목</th>
            <th>
              <div class="compare-slot-hdr">
                <span>슬롯 A ${colA ? `(${escapeHtml(colA.savedAt)})` : "(비어있음)"}</span>
                ${colA ? `<span class="compare-mini-btns"><button class="compare-mini-btn" data-load-slot="A" type="button">불러오기</button><button class="compare-mini-btn" data-clear-slot="A" type="button">비우기</button></span>` : ""}
              </div>
            </th>
            <th>
              <div class="compare-slot-hdr">
                <span>${slots.B ? `슬롯 B (${escapeHtml(slots.B.savedAt)})` : "현재 설계 (실시간)"}</span>
                ${slots.B ? `<span class="compare-mini-btns"><button class="compare-mini-btn" data-load-slot="B" type="button">불러오기</button><button class="compare-mini-btn" data-clear-slot="B" type="button">비우기</button></span>` : ""}
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml.map(([lbl, vA, vB, cA, cB, diff]) => `<tr class="${diff ? "compare-row-diff" : ""}"><td><strong>${escapeHtml(lbl)}</strong></td><td class="${cA}">${escapeHtml(vA)}</td><td class="${cB}">${escapeHtml(vB)}</td></tr>`).join("")}
        </tbody>
      </table>
    `;
    wrap.querySelectorAll("[data-load-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slot = loadCompareSlots()[btn.dataset.loadSlot];
        if (!slot) return;
        state.prevBuildSnapshot = snapshotCurrentBuild();
        state.selected = { ...slot.selected };
        state.excluded = { ...slot.excluded };
        state.windLevel = slot.windLevel;
        state.purpose = slot.purpose;
        state.labor = slot.labor;
        state.propGuard = Boolean(slot.propGuard);
        state.customPayloadG = slot.customPayloadG;
        document.getElementById("compare-modal").classList.add("hidden");
        renderBuilder();
      });
    });
    wrap.querySelectorAll("[data-clear-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = loadCompareSlots();
        s[btn.dataset.clearSlot] = null;
        saveCompareSlots(s);
        renderCompareModal();
      });
    });
  }

  const openCompareBtn = document.getElementById("btn-open-compare");
  if (openCompareBtn) {
    openCompareBtn.addEventListener("click", () => {
      renderCompareModal();
      document.getElementById("compare-modal").classList.remove("hidden");
    });
  }
  document.getElementById("btn-close-compare").addEventListener("click", () => {
    document.getElementById("compare-modal").classList.add("hidden");
  });
  document.getElementById("compare-modal").addEventListener("click", (e) => {
    if (e.target.id === "compare-modal") document.getElementById("compare-modal").classList.add("hidden");
  });
  document.getElementById("btn-save-slot-a").addEventListener("click", () => {
    const s = loadCompareSlots();
    s.A = captureCompareSlot("슬롯 A");
    saveCompareSlots(s);
    renderCompareModal();
  });
  document.getElementById("btn-save-slot-b").addEventListener("click", () => {
    const s = loadCompareSlots();
    s.B = captureCompareSlot("슬롯 B");
    saveCompareSlots(s);
    renderCompareModal();
  });
  const printCompareBtn = document.getElementById("btn-print-compare");
  if (printCompareBtn) {
    printCompareBtn.addEventListener("click", () => {
      const metaEl = document.getElementById("compare-print-meta");
      if (metaEl) {
        const today = new Date().toISOString().slice(0, 10);
        metaEl.textContent = `작성일 ${today} · AeroBuild v5.9 공학·항공안전법 자동 검증 기준`;
      }
      document.body.classList.add("printing-compare");
      window.print();
      setTimeout(() => document.body.classList.remove("printing-compare"), 400);
    });
    window.addEventListener("afterprint", () => document.body.classList.remove("printing-compare"));
  }
  syncCompareButtonCount();

  // ---------------- 비차단형 토스트 알림 & 전역 Esc 모달 닫기 ----------------
  let toastTimer = null;
  function showToast(message, type) {
    let el = document.getElementById("ab-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "ab-toast";
      el.className = "ab-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.className = `ab-toast show${type ? ` ${type}` : ""}`;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("show");
    }, 2400);
  }

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modalIds = [
      "exclude-confirm-modal",
      "fleet-tco-modal",
      "fc-setup-modal",
      "spec-sheet-modal",
      "auth-modal",
      "detail-modal",
      "about-modal",
      "quote-modal",
      "compare-modal",
      "hangar-modal"
    ];
    for (const id of modalIds) {
      const m = document.getElementById(id);
      if (m && !m.classList.contains("hidden")) {
        m.classList.add("hidden");
        return;
      }
    }
    const refinePopup = document.getElementById("ai-refine-popup");
    if (state.refineOpen || (refinePopup && !refinePopup.classList.contains("hidden"))) {
      state.refineOpen = false;
      renderRefinePopup();
    }
  });

  // ---------------- 3D 스페어 교체 모드 & 장바구니 ----------------
  const SPARE_CART_KEY = "aerobuild-spare-cart-v1";
  function saveSpareCart() {
    try { localStorage.setItem(SPARE_CART_KEY, JSON.stringify(state.spareCart)); } catch (_) {}
  }
  try {
    const rawCart = localStorage.getItem(SPARE_CART_KEY);
    if (rawCart) {
      const parsedCart = JSON.parse(rawCart);
      if (Array.isArray(parsedCart)) {
        state.spareCart = parsedCart.filter((it) => it && it.partId && it.qty > 0);
      }
    }
  } catch (_) {}

  function renderSpareCartBar() {
    const bar = document.getElementById("spare-cart-bar");
    const itemsEl = document.getElementById("spare-cart-items");
    const totalEl = document.getElementById("spare-cart-total");
    const quoteBtn = document.getElementById("btn-open-spare-quote");
    const modeBtn = document.getElementById("btn-spare-mode");
    const tipEl = document.getElementById("viewer-hud-tip");
    const totalQty = state.spareCart.reduce((acc, it) => acc + (Number(it.qty) || 0), 0);
    if (modeBtn) {
      modeBtn.classList.toggle("active", state.spareMode);
      modeBtn.setAttribute("aria-checked", state.spareMode ? "true" : "false");
      const modeLbl = modeBtn.querySelector(".ts-label");
      const labelText = totalQty > 0 ? `◈ 스페어 모드 (${totalQty})` : "◈ 스페어 모드";
      if (modeLbl) modeLbl.textContent = labelText;
      else modeBtn.textContent = labelText;
    }
    if (tipEl) {
      tipEl.textContent = state.spareMode
        ? "◈ 스페어 모드 활성 — 3D에서 파손·교체 부품을 클릭해 담으세요"
        : "좌측 카드 호버 ↔ 3D 부품 클릭 연동";
    }
    if (!bar || !itemsEl || !totalEl || !quoteBtn) return;
    const show = state.spareMode;
    bar.classList.toggle("hidden", !show);
    const total = state.spareCart.reduce((acc, it) => acc + it.unitPrice * it.qty, 0);
    totalEl.textContent = `${total.toLocaleString()}원`;
    quoteBtn.disabled = state.spareCart.length === 0;

    if (state.spareCart.length === 0) {
      itemsEl.innerHTML = `<span class="spare-cart-hint">아직 담긴 스페어 부품이 없습니다. 3D 모델의 프로펠러·모터·암·배터리 등을 클릭해 보세요.</span>`;
      return;
    }
    itemsEl.innerHTML = state.spareCart
      .map(
        (it, idx) =>
          `<span class="spare-chip"><span>${escapeHtml(it.catLabel)}: ${escapeHtml(it.partName)}</span><button class="spare-qty-btn" data-dec-spare="${idx}" type="button" title="수량 감소">−</button><span class="spare-chip-qty">×${it.qty}</span><button class="spare-qty-btn" data-inc-spare="${idx}" type="button" title="수량 증가">+</button><button class="spare-chip-rm" data-rm-spare="${idx}" type="button" title="제거">✕</button></span>`
      )
      .join("");
    itemsEl.querySelectorAll("[data-dec-spare]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.decSpare);
        if (!Number.isNaN(i) && state.spareCart[i]) {
          state.spareCart[i].qty -= 1;
          if (state.spareCart[i].qty <= 0) state.spareCart.splice(i, 1);
          saveSpareCart();
          renderSpareCartBar();
        }
      });
    });
    itemsEl.querySelectorAll("[data-inc-spare]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.incSpare);
        if (!Number.isNaN(i) && state.spareCart[i]) {
          state.spareCart[i].qty += 1;
          saveSpareCart();
          renderSpareCartBar();
        }
      });
    });
    itemsEl.querySelectorAll("[data-rm-spare]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.rmSpare);
        if (!Number.isNaN(i)) {
          state.spareCart.splice(i, 1);
          saveSpareCart();
          renderSpareCartBar();
        }
      });
    });
  }

  const spareModeBtn = document.getElementById("btn-spare-mode");
  if (spareModeBtn) {
    spareModeBtn.addEventListener("click", () => {
      state.spareMode = !state.spareMode;
      renderSpareCartBar();
      showToast(
        state.spareMode
          ? "스페어 모드 ON — 3D 부품을 클릭해 담으세요."
          : state.spareCart.length > 0
          ? "스페어 모드를 닫았습니다. 담은 부품은 유지되며 다시 켜면 이어서 견적할 수 있습니다."
          : "스페어 모드를 종료했습니다."
      );
    });
  }
  const clearSpareBtn = document.getElementById("btn-clear-spare");
  if (clearSpareBtn) {
    clearSpareBtn.addEventListener("click", () => {
      state.spareCart = [];
      saveSpareCart();
      renderSpareCartBar();
      showToast("스페어 장바구니를 비웠습니다.");
    });
  }
  const openSpareQuoteBtn = document.getElementById("btn-open-spare-quote");
  if (openSpareQuoteBtn) {
    openSpareQuoteBtn.addEventListener("click", () => {
      if (state.spareCart.length === 0) return;
      state.quoteMode = "spare";
      openQuoteModal();
    });
  }

  // ---------------- 간편 로그인 · 기관 프로필 전환 & 계정별 내 기체 차고 ----------------
  const AUTH_KEY = "aerobuild-auth-profile-v1";
  const HANGAR_KEY_BASE = "aerobuild-hangar-v1";
  let retrofitBaseDrone = null;
  let retrofitLocks = { frame: true, motor: false, prop: false, esc: false, power: false, fc: false, battery: false, nav: false, payload: false };
  let retrofitSpec = null;
  let retrofitPriority = "balanced";
  let retrofitHistory = [];
  let retrofitMessages = [];
  let retrofitAiMeta = null;
  let retrofitLoading = false;

  function loadAuthProfile() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }
  function saveAuthProfile(profile) {
    try {
      if (profile) localStorage.setItem(AUTH_KEY, JSON.stringify(profile));
      else localStorage.removeItem(AUTH_KEY);
    } catch (_) {}
    syncAuthUi();
    syncHangarHeaderCount();
  }
  function getHangarStorageKey() {
    const p = loadAuthProfile();
    return p && p.email ? `${HANGAR_KEY_BASE}:${p.email.toLowerCase()}` : HANGAR_KEY_BASE;
  }
  function syncAuthUi() {
    const p = loadAuthProfile();
    const btn = document.getElementById("btn-open-auth");
    if (btn) {
      btn.textContent = p ? `● ${p.name}` : "◯ 로그인";
      btn.title = p ? `${p.org} · ${p.name} (${p.email})` : "간편 로그인 · 기관 프로필";
      btn.classList.toggle("active", Boolean(p));
    }
    const hangarBtn = document.getElementById("btn-open-hangar");
    if (hangarBtn) {
      hangarBtn.classList.toggle("hidden", !p);
    }
    const box = document.getElementById("auth-signed-in-box");
    if (box) {
      if (p) {
        box.classList.remove("hidden");
        box.innerHTML = `
          <div class="auth-profile-meta">
            <strong>● ${escapeHtml(p.org)} · ${escapeHtml(p.name)}</strong>
            <span class="auth-profile-sub">${escapeHtml(p.email)} · ${p.role === "commercial" ? "영리 · B2B 사업자" : "비영리 · 연구실/개인"}</span>
          </div>
          <button id="btn-auth-logout" class="btn-outline-sm" type="button">로그아웃</button>
        `;
        const lo = document.getElementById("btn-auth-logout");
        if (lo) {
          lo.addEventListener("click", () => {
            saveAuthProfile(null);
            state.statement.buyer = "고객 (기관·연구실)";
            state.statement.receiver = "담당자";
            const hm = document.getElementById("hangar-modal");
            if (hm) hm.classList.add("hidden");
            render();
          });
        }
      } else {
        box.classList.add("hidden");
        box.innerHTML = "";
      }
    }
  }
  function applyProfileAndLogin(profile) {
    saveAuthProfile(profile);
    state.statement.buyer = profile.org;
    state.statement.receiver = profile.name;
    state.purpose = profile.role === "commercial" ? "commercial" : "nonprofit";
    const modal = document.getElementById("auth-modal");
    if (modal) modal.classList.add("hidden");
    render();
  }

  const openAuthBtn = document.getElementById("btn-open-auth");
  if (openAuthBtn) {
    openAuthBtn.addEventListener("click", () => {
      syncAuthUi();
      const p = loadAuthProfile();
      if (p) {
        const orgEl = document.getElementById("auth-org-input");
        const nameEl = document.getElementById("auth-name-input");
        const emailEl = document.getElementById("auth-email-input");
        const roleEl = document.getElementById("auth-role-select");
        if (orgEl) orgEl.value = p.org || "";
        if (nameEl) nameEl.value = p.name || "";
        if (emailEl) emailEl.value = p.email || "";
        if (roleEl) roleEl.value = p.role || "nonprofit";
      }
      document.getElementById("auth-modal").classList.remove("hidden");
    });
  }
  const closeAuthBtn = document.getElementById("btn-close-auth");
  if (closeAuthBtn) {
    closeAuthBtn.addEventListener("click", () => document.getElementById("auth-modal").classList.add("hidden"));
  }
  const authModalEl = document.getElementById("auth-modal");
  if (authModalEl) {
    authModalEl.addEventListener("click", (e) => {
      if (e.target.id === "auth-modal") authModalEl.classList.add("hidden");
    });
  }
  const DEMO_PROFILES = {
    lab: { org: "한국항공대 무인기연구실", name: "김연구", email: "lab@kau.ac.kr", role: "nonprofit" },
    b2b: { org: "(주)스카이인스펙션", name: "박팀장", email: "ops@skyinspect.kr", role: "commercial" }
  };
  document.querySelectorAll("[data-demo-auth]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const prof = DEMO_PROFILES[btn.dataset.demoAuth];
      if (prof) applyProfileAndLogin(prof);
    });
  });
  const authFormEl = document.getElementById("auth-form");
  if (authFormEl) {
    authFormEl.addEventListener("submit", (e) => {
      e.preventDefault();
      const org = (document.getElementById("auth-org-input").value || "").trim();
      const name = (document.getElementById("auth-name-input").value || "").trim();
      const email = (document.getElementById("auth-email-input").value || "").trim();
      const role = document.getElementById("auth-role-select").value || "nonprofit";
      if (!org || !name || !email) return;
      applyProfileAndLogin({ org, name, email, role });
    });
  }
  const consumablesCb = document.getElementById("stmt-consumables-cb");
  if (consumablesCb) {
    consumablesCb.addEventListener("change", () => {
      state.includeConsumables = consumablesCb.checked;
      renderQuoteStatement();
    });
  }
  // 초기 로드 시 저장된 프로필이 있으면 명세표 기본 정보 동기화
  const initProfile = loadAuthProfile();
  if (initProfile) {
    state.statement.buyer = initProfile.org;
    state.statement.receiver = initProfile.name;
  }
  syncAuthUi();

  function loadHangar() {
    try {
      const raw = localStorage.getItem(getHangarStorageKey());
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }
  function saveHangar(list) {
    try { localStorage.setItem(getHangarStorageKey(), JSON.stringify(list)); } catch (_) {}
    syncHangarHeaderCount(list);
  }
  function syncHangarHeaderCount(list) {
    const p = loadAuthProfile();
    const btn = document.getElementById("btn-open-hangar");
    if (!btn) return;
    btn.classList.toggle("hidden", !p);
    if (!p) return;
    const arr = list || loadHangar();
    btn.textContent = arr.length > 0 ? `⊞ 내 기체 (${arr.length})` : "⊞ 내 기체";
  }

  function setHangarTab(tab) {
    document.querySelectorAll(".hangar-tab").forEach((b) => b.classList.toggle("active", b.dataset.htab === tab));
    document.getElementById("hangar-pane-list").classList.toggle("hidden", tab !== "list");
    document.getElementById("hangar-pane-retrofit").classList.toggle("hidden", tab !== "retrofit");
    if (tab === "list") renderHangarList();
    if (tab === "retrofit") renderRetrofitPane();
  }

  let openLogDroneId = null;

  function addPartToSpareCart(catId, partId, qtyToAdd) {
    const partList = (data.parts && data.parts[catId]) || [];
    const part = partList.find((p) => p.id === partId);
    if (!part) return false;
    const catObj = data.categories.find((c) => c.id === catId);
    const catLabel = catObj ? catObj.label.replace(/^\d+\.\s*/, "").split(" (")[0] : catId;
    const addQty = Math.max(1, Number(qtyToAdd) || 1);
    const existing = state.spareCart.find((it) => it.partId === part.id);
    if (existing) {
      existing.qty += addQty;
    } else {
      state.spareCart.push({
        catId,
        catLabel,
        partId: part.id,
        partName: part.name,
        unitPrice: Number(part.unitPrice ?? part.price) || 0,
        weightG: Number(part.unitWeightG ?? part.weightG) || 0,
        qty: addQty
      });
    }
    saveSpareCart();
    renderSpareCartBar();
    showToast(`${catLabel}: ${part.name} 스페어 장바구니에 담겼습니다.`, "success");
    return true;
  }

  function renderHangarList() {
    const wrap = document.getElementById("hangar-list-wrap");
    if (!wrap) return;
    const list = loadHangar();
    if (list.length === 0) {
      wrap.innerHTML = `<div class="hangar-empty">등록된 보유 기체가 없습니다.<br/>상단에서 현재 설계 기체를 등록하면 <strong>비행 로그 · 소모품 수명 추적 · 3D 스페어 재주문 · AI 용도 전환</strong>을 언제든 바로 실행할 수 있습니다.</div>`;
      return;
    }
    wrap.innerHTML = list
      .map((item) => {
        const cycles = Number(item.cycles) || 0;
        const flightMin = item.flightMinutes !== undefined ? Number(item.flightMinutes) || 0 : cycles * 12;
        const flightHrs = flightMin / 60;
        const shockCount = Number(item.shockCount) || 0;
        const propPct = Math.min(100, Math.round((flightHrs / 50) * 100 + shockCount * 20));
        const motorPct = Math.min(100, Math.round((flightHrs / 100) * 100 + shockCount * 10));
        const batPct = Math.min(100, Math.round((cycles / 150) * 100));
        const wearCls = (pct) => (pct >= 85 ? "is-err" : pct >= 65 ? "is-warn" : "is-ok");
        const anyAlert = propPct >= 80 || motorPct >= 80 || batPct >= 80 || shockCount > 0;
        const logs = Array.isArray(item.flightLogs) ? item.flightLogs.slice(0, 3) : [];
        const isLogOpen = openLogDroneId === item.id;

        const wearRow = (label, detail, pct, catId, partId, forceBtn) => {
          const needReorder = pct >= 80 || forceBtn;
          return `<div class="hangar-wear-item">
            <div class="hangar-wear-head">
              <span class="hangar-wear-lbl">${label} <span class="muted mono">${detail}</span></span>
              <span class="hangar-wear-right">
                <span class="hangar-wear-pct mono ${wearCls(pct)}">${pct}%</span>
                ${needReorder && partId ? `<button class="hangar-reorder-btn" data-hquickspare="${escapeHtml(item.id)}|${catId}|${escapeHtml(partId)}" type="button">+ 스페어</button>` : ""}
              </span>
            </div>
            <div class="hangar-wear-track"><div class="hangar-wear-fill ${wearCls(pct)}" style="width:${pct}%"></div></div>
          </div>`;
        };

        return `<div class="hangar-card">
          <div class="hangar-card-top">
            <div>
              <div class="hangar-card-title">${escapeHtml(item.name)}</div>
              <div class="hangar-card-sub">${escapeHtml(item.frameName)} · ${item.weightG.toLocaleString()}g · ${escapeHtml(item.regTier)} · 등록 ${escapeHtml(item.savedAt)}</div>
            </div>
            <span class="hangar-cycle-badge${anyAlert ? " is-warn" : ""}">${anyAlert ? "⚠ " : ""}누적 ${cycles}회 · ${flightHrs.toFixed(1)}h${shockCount > 0 ? ` · 충격 ${shockCount}` : ""}</span>
          </div>
          <div class="hangar-wear-grid">
            ${wearRow("프로펠러", `${flightHrs.toFixed(1)}/50h`, propPct, "prop", item.selected && item.selected.prop, shockCount > 0)}
            ${wearRow("모터 베어링", `${flightHrs.toFixed(1)}/100h`, motorPct, "motor", item.selected && item.selected.motor, false)}
            ${wearRow("배터리", `${cycles}/150회`, batPct, "battery", item.selected && item.selected.battery, false)}
          </div>
          ${
            isLogOpen
              ? `<div class="hangar-log-drawer">
                  <div class="hangar-log-form">
                    <label class="hangar-log-field">
                      <span>비행시간(분)</span>
                      <input type="number" min="1" max="180" value="15" data-hlog-min="${escapeHtml(item.id)}" />
                    </label>
                    <label class="hangar-log-field">
                      <span>운용 환경</span>
                      <select data-hlog-cond="${escapeHtml(item.id)}">
                        <option value="normal">일반 비행</option>
                        <option value="wind">강풍·해안</option>
                        <option value="cold">저온(영하)</option>
                        <option value="shock">충격·하드랜딩</option>
                      </select>
                    </label>
                    <button class="btn-primary-sm" data-hlog-save="${escapeHtml(item.id)}" type="button">기록 저장</button>
                    <button class="btn-outline-sm" data-hcycle="${escapeHtml(item.id)}" type="button" title="+10회(+120분) 일괄 추가">+10회</button>
                  </div>
                  ${
                    logs.length > 0
                      ? `<div class="hangar-log-recent">최근: ${logs
                          .map((l) => `${escapeHtml(l.date)} ${l.minutes}분(${escapeHtml(l.condLabel)})`)
                          .join(" · ")}</div>`
                      : ""
                  }
                </div>`
              : ""
          }
          <div class="hangar-card-actions">
            <button class="btn-outline-sm" data-hload="${escapeHtml(item.id)}" type="button">3D 불러오기</button>
            <button class="btn-outline-sm" data-hspare="${escapeHtml(item.id)}" type="button">◈ 3D 스페어</button>
            <button class="btn-primary-sm" data-hretro="${escapeHtml(item.id)}" type="button">↻ AI 용도 전환</button>
            <button class="btn-outline-sm${isLogOpen ? " active" : ""}" data-hlogtoggle="${escapeHtml(item.id)}" type="button">+ 비행 기록</button>
            <button class="btn-outline-sm" data-hdel="${escapeHtml(item.id)}" type="button">삭제</button>
          </div>
        </div>`;
      })
      .join("");

    const applyHangarItem = (item) => {
      state.stage = "builder";
      state.selected = { ...item.selected };
      state.excluded = { ...item.excluded };
      state.windLevel = item.windLevel || "moderate";
      state.purpose = item.purpose || "nonprofit";
      state.labor = item.labor || "rtf";
      state.propGuard = Boolean(item.propGuard);
      state.customPayloadG = Number(item.customPayloadG) || 0;
    };

    wrap.querySelectorAll("[data-hload]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = loadHangar().find((x) => x.id === btn.dataset.hload);
        if (!item) return;
        applyHangarItem(item);
        document.getElementById("hangar-modal").classList.add("hidden");
        render();
      });
    });
    wrap.querySelectorAll("[data-hspare]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = loadHangar().find((x) => x.id === btn.dataset.hspare);
        if (!item) return;
        applyHangarItem(item);
        state.spareMode = true;
        document.getElementById("hangar-modal").classList.add("hidden");
        render();
        renderSpareCartBar();
      });
    });
    wrap.querySelectorAll("[data-hquickspare]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [, catId, partId] = (btn.dataset.hquickspare || "").split("|");
        if (!catId || !partId) return;
        addPartToSpareCart(catId, partId, 1);
      });
    });
    wrap.querySelectorAll("[data-hretro]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = loadHangar().find((x) => x.id === btn.dataset.hretro);
        if (!item) return;
        retrofitBaseDrone = item;
        state.lastRetrofitResult = null;
        setHangarTab("retrofit");
      });
    });
    wrap.querySelectorAll("[data-hlogtoggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.hlogtoggle;
        openLogDroneId = openLogDroneId === id ? null : id;
        renderHangarList();
      });
    });
    wrap.querySelectorAll("[data-hlog-save]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.hlogSave;
        const arr = loadHangar();
        const item = arr.find((x) => x.id === id);
        if (!item) return;
        const minEl = wrap.querySelector(`[data-hlog-min="${id}"]`);
        const condEl = wrap.querySelector(`[data-hlog-cond="${id}"]`);
        const mins = Math.max(1, Math.min(180, Math.round(Number(minEl && minEl.value) || 15)));
        const cond = (condEl && condEl.value) || "normal";
        const condLabelMap = { normal: "일반", wind: "강풍", cold: "저온", shock: "충격" };
        const prevCycles = Number(item.cycles) || 0;
        const prevMin = item.flightMinutes !== undefined ? Number(item.flightMinutes) || 0 : prevCycles * 12;
        item.cycles = prevCycles + 1;
        item.flightMinutes = prevMin + mins;
        if (cond === "shock") item.shockCount = (Number(item.shockCount) || 0) + 1;
        if (!Array.isArray(item.flightLogs)) item.flightLogs = [];
        item.flightLogs.unshift({
          date: new Date().toISOString().slice(5, 10),
          minutes: mins,
          condition: cond,
          condLabel: condLabelMap[cond] || "일반"
        });
        item.flightLogs = item.flightLogs.slice(0, 10);
        saveHangar(arr);
        renderHangarList();
        showToast(`${item.name}: 비행 ${mins}분(${condLabelMap[cond] || "일반"}) 기록됨`, "success");
      });
    });
    wrap.querySelectorAll("[data-hcycle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const arr = loadHangar();
        const item = arr.find((x) => x.id === btn.dataset.hcycle);
        if (!item) return;
        const prevCycles = Number(item.cycles) || 0;
        const prevMin = item.flightMinutes !== undefined ? Number(item.flightMinutes) || 0 : prevCycles * 12;
        item.cycles = prevCycles + 10;
        item.flightMinutes = prevMin + 120;
        saveHangar(arr);
        renderHangarList();
      });
    });
    wrap.querySelectorAll("[data-hdel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const arr = loadHangar().filter((x) => x.id !== btn.dataset.hdel);
        saveHangar(arr);
        renderHangarList();
      });
    });
  }

  function getActiveRetrofitBase() {
    if (retrofitBaseDrone) return retrofitBaseDrone;
    const ev = engine.evaluateBuild(data, state);
    const frame = ev.selectedParts.frame;
    return {
      name: (state.aiMeta && state.aiMeta.spec && state.aiMeta.spec.summaryTitle) || (frame ? frame.name : "현재 작업 중인 기체"),
      frameName: frame ? frame.name : "-",
      weightG: ev.totalWeightG,
      regTier: ev.regulation.tier,
      selected: { ...state.selected },
      excluded: { ...state.excluded },
      windLevel: state.windLevel,
      purpose: state.purpose,
      labor: state.labor,
      customPayloadG: state.customPayloadG
    };
  }

  function renderRetrofitPane() {
    const base = getActiveRetrofitBase();
    const nameEl = document.getElementById("retrofit-base-name");
    const metaEl = document.getElementById("retrofit-base-meta");
    const gridEl = document.getElementById("retrofit-lock-grid");
    if (nameEl) nameEl.textContent = base.name;
    if (metaEl) metaEl.textContent = `${base.frameName} · ${base.weightG.toLocaleString()}g · ${base.regTier}`;
    if (!gridEl) return;

    gridEl.innerHTML = data.categories
      .map((c) => {
        const cid = c.id;
        const shortLabel = c.label.replace(/^\d+\.\s*/, "").split(" (")[0];
        const isLocked = Boolean(retrofitLocks[cid]);
        return `<label class="retrofit-lock-chip${isLocked ? " locked" : ""}"><input type="checkbox" data-rlock="${cid}" ${isLocked ? "checked" : ""} /><i class="dot dot-${cid}"></i><span>${escapeHtml(shortLabel)} 유지</span></label>`;
      })
      .join("");
    gridEl.querySelectorAll("[data-rlock]").forEach((cb) => {
      cb.addEventListener("change", () => {
        retrofitLocks[cb.dataset.rlock] = cb.checked;
        cb.closest(".retrofit-lock-chip").classList.toggle("locked", cb.checked);
        if (retrofitSpec && state.lastRetrofitResult) {
          executeRetrofitWithCurrentSpec(true);
        }
      });
    });

    const resWrap = document.getElementById("retrofit-result-wrap");
    if (!resWrap) return;
    if (retrofitLoading) {
      resWrap.classList.remove("hidden");
      resWrap.innerHTML = `<div class="retrofit-loading">✦ Gemini AI가 보유 기체와 개조 요청을 분석하는 중입니다...</div>`;
      return;
    }
    if (!state.lastRetrofitResult) {
      resWrap.classList.add("hidden");
      resWrap.innerHTML = "";
      return;
    }
    resWrap.classList.remove("hidden");
    const aiNoteHtml =
      retrofitAiMeta && (retrofitAiMeta.rationale || (retrofitAiMeta.autoUnlocked && retrofitAiMeta.autoUnlocked.length))
        ? `<div class="retrofit-ai-note">
            <div class="retrofit-ai-note-head">${
              retrofitAiMeta.source === "gemini"
                ? `✦ Gemini AI 개조 해석 (${escapeHtml(retrofitAiMeta.model || "Gemini")})`
                : `⚙ 내장 문맥 엔진 분석${retrofitAiMeta.fallbackReason ? ` (${escapeHtml(retrofitAiMeta.fallbackReason)})` : ""}`
            }</div>
            <div>${escapeHtml(retrofitAiMeta.rationale || "요청 조건을 반영해 최소 비용 개조안을 산출했습니다.")}${
              retrofitAiMeta.autoUnlocked && retrofitAiMeta.autoUnlocked.length
                ? ` <strong>(${escapeHtml(retrofitAiMeta.autoUnlocked.join(", "))} 잠금 자동 해제)</strong>`
                : ""
            }</div>
          </div>`
        : "";
    const r = state.lastRetrofitResult;
    if (!r.feasible) {
      resWrap.innerHTML = `
        ${aiNoteHtml}
        <div class="retrofit-infeasible">
          <strong>⚠ 현재 잠금 조건으로는 용도 전환 불가</strong><br/>${escapeHtml(r.reason)}
          <div class="retrofit-infeasible-actions">
            ${retrofitLocks.frame ? `<button id="btn-unlock-frame-retry" class="btn-primary-sm" type="button">프레임 잠금 해제 후 재분석</button>` : ""}
            <button id="btn-unlock-all-retry" class="btn-outline-sm" type="button">전체 잠금 해제 후 재분석</button>
            <button id="btn-reset-retrofit" class="btn-outline-sm" type="button">✕ 초기화</button>
          </div>
        </div>
      `;
      const ufBtn = document.getElementById("btn-unlock-frame-retry");
      if (ufBtn) {
        ufBtn.addEventListener("click", () => {
          retrofitLocks.frame = false;
          executeRetrofitWithCurrentSpec(true);
        });
      }
      const uaBtn = document.getElementById("btn-unlock-all-retry");
      if (uaBtn) {
        uaBtn.addEventListener("click", () => {
          Object.keys(retrofitLocks).forEach((k) => { retrofitLocks[k] = false; });
          executeRetrofitWithCurrentSpec(true);
        });
      }
      const rsBtn = document.getElementById("btn-reset-retrofit");
      if (rsBtn) {
        rsBtn.addEventListener("click", () => {
          state.lastRetrofitResult = null;
          retrofitSpec = null;
          retrofitHistory = [];
          retrofitMessages = [];
          retrofitAiMeta = null;
          renderRetrofitPane();
        });
      }
      return;
    }
    const ev = r.evalResult;
    const bm = r.baseMetrics || {};
    const twrTxt = ev.twr ? `${ev.twr.toFixed(2)}:1` : "-";
    const hoverTxt = ev.hoverTimeMin ? `${ev.hoverTimeMin.toFixed(1)}분` : "-";
    const baseHover = Number(bm.hoverTimeMin) || 0;
    const curHover = Number(ev.hoverTimeMin) || 0;
    const hoverDiff = baseHover > 0 && curHover > 0 ? curHover - baseHover : null;
    const hoverDiffHtml = hoverDiff !== null
      ? `<span class="${hoverDiff >= -1.5 ? "retrofit-delta-up" : "retrofit-delta-down"}">(${hoverDiff >= 0 ? "+" : ""}${hoverDiff.toFixed(1)}분)</span>`
      : "";
    resWrap.innerHTML = `
      ${aiNoteHtml}
      ${r.guardNote ? `<div class="retrofit-portability-note">⚠ ${escapeHtml(r.guardNote)}</div>` : ""}
      ${r.portabilityNote ? `<div class="retrofit-portability-note">ℹ ${escapeHtml(r.portabilityNote)}</div>` : ""}
      ${r.roiNote ? `<div class="retrofit-portability-note">◈ ${escapeHtml(r.roiNote)}</div>` : ""}
      <div class="retrofit-savings-banner">
        <div>
          <div class="retrofit-cost-main">개조 추가 비용 ${r.retrofitCost.toLocaleString()}원</div>
          <div class="retrofit-cost-sub">신규 기체 구매(${r.fullBuildCost.toLocaleString()}원) 대비 <strong>${r.savedCost.toLocaleString()}원 절감</strong> · 기존 ${r.keptItems.length}종 재사용</div>
        </div>
        <span class="retrofit-tag">${escapeHtml(ev.regulation.tier)}</span>
      </div>
      <div class="retrofit-compare-strip">
        <span class="retrofit-cmp-pill">무게 <strong>${(bm.weightG || 0).toLocaleString()}g → ${ev.totalWeightG.toLocaleString()}g</strong></span>
        <span class="retrofit-cmp-pill">추중비 <strong>${bm.twr ? bm.twr.toFixed(2) : "-"} → ${twrTxt}</strong></span>
        <span class="retrofit-cmp-pill">비행시간 <strong>${baseHover > 0 ? baseHover.toFixed(1) + "분" : "-"} → ${hoverTxt}</strong> ${hoverDiffHtml}</span>
      </div>
      <div class="retrofit-result-grid">
        <div class="retrofit-col">
          <h4><span>기존 유지 부품 (재사용)</span><span>₩0 (${r.keptItems.length}종)</span></h4>
          <ul class="retrofit-item-list">
            ${r.keptItems.length ? r.keptItems.map((it) => `<li class="retrofit-item-row"><span class="retrofit-item-name">${it.catId ? `<i class="dot dot-${escapeHtml(it.catId)}"></i>` : ""}<span><span class="retrofit-item-cat">${escapeHtml(it.catLabel)}</span>${escapeHtml(it.part.name)}</span></span><span class="retrofit-item-price">0원</span></li>`).join("") : `<li class="retrofit-item-row"><span>유지된 부품 없음</span></li>`}
          </ul>
        </div>
        <div class="retrofit-col">
          <h4><span>신규 구매 필요 부품</span><span>${r.retrofitCost.toLocaleString()}원 (${r.newItems.length}종)</span></h4>
          <ul class="retrofit-item-list">
            ${r.newItems.length ? r.newItems.map((it) => `<li class="retrofit-item-row"><span class="retrofit-item-name">${it.catId ? `<i class="dot dot-${escapeHtml(it.catId)}"></i>` : ""}<span><span class="retrofit-item-cat">${escapeHtml(it.catLabel)}</span>${escapeHtml(it.part.name)} ×${it.qty}</span></span><span class="retrofit-item-price">${it.subtotal.toLocaleString()}원</span></li>`).join("") : `<li class="retrofit-item-row"><span>추가 구매 없이 바로 운용 가능</span><span class="retrofit-item-price">0원</span></li>`}
          </ul>
        </div>
      </div>
      <div class="retrofit-refine-box">
        <div class="retrofit-input-row">
          <input id="retrofit-refine-input" type="text" placeholder="마음에 안 드는 점을 추가 요청하세요 (예: 비행시간 20분 이상, 배터리 더 큰 걸로, 예산 줄여줘)" />
          <button id="btn-refine-retrofit" class="btn-outline-sm" type="button">✦ 조건 반영 재분석</button>
        </div>
      </div>
      <div class="retrofit-actions-row">
        <div class="retrofit-actions-left">
          ${retrofitHistory.length > 0 ? `<button id="btn-undo-retrofit" class="btn-outline-sm" type="button">↺ 이전 개조안</button>` : ""}
          <button id="btn-reset-retrofit" class="btn-outline-sm" type="button">✕ 초기화</button>
        </div>
        <div class="retrofit-actions-right">
          <button id="btn-apply-retrofit" class="btn-outline" type="button">이 개조안 3D에 적용</button>
          <button id="btn-quote-retrofit" class="btn-primary-sm" type="button" ${r.newItems.length === 0 ? "disabled" : ""}>신규 개조 부품만 견적서 출력</button>
        </div>
      </div>
    `;
    const refBtn = document.getElementById("btn-refine-retrofit");
    const refInp = document.getElementById("retrofit-refine-input");
    if (refBtn && refInp) {
      refBtn.addEventListener("click", () => applyRetrofitFollowUp(refInp.value));
      refInp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") applyRetrofitFollowUp(e.target.value);
      });
    }
    const undoBtn = document.getElementById("btn-undo-retrofit");
    if (undoBtn) {
      undoBtn.addEventListener("click", () => {
        const prev = retrofitHistory.pop();
        if (!prev) return;
        retrofitSpec = prev.spec;
        retrofitPriority = prev.priority;
        retrofitLocks = { ...prev.locks };
        state.lastRetrofitResult = prev.result;
        retrofitAiMeta = prev.aiMeta || null;
        renderRetrofitPane();
      });
    }
    const resetBtn = document.getElementById("btn-reset-retrofit");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        state.lastRetrofitResult = null;
        retrofitSpec = null;
        retrofitHistory = [];
        retrofitMessages = [];
        retrofitAiMeta = null;
        retrofitPriority = "balanced";
        renderRetrofitPane();
      });
    }
    const applyBtn = document.getElementById("btn-apply-retrofit");
    if (applyBtn) {
      applyBtn.addEventListener("click", () => {
        state.stage = "builder";
        state.prevBuildSnapshot = snapshotCurrentBuild();
        state.selected = { ...r.build.selected };
        state.excluded = { ...r.build.excluded };
        state.windLevel = r.build.windLevel;
        state.purpose = r.build.purpose;
        state.propGuard = Boolean(r.build.propGuard);
        state.customPayloadG = r.build.customPayloadG;
        document.getElementById("hangar-modal").classList.add("hidden");
        render();
      });
    }
    const quoteBtn = document.getElementById("btn-quote-retrofit");
    if (quoteBtn) {
      quoteBtn.addEventListener("click", () => {
        state.stage = "builder";
        state.selected = { ...r.build.selected };
        state.excluded = { ...r.build.excluded };
        state.windLevel = r.build.windLevel;
        state.purpose = r.build.purpose;
        state.propGuard = Boolean(r.build.propGuard);
        state.customPayloadG = r.build.customPayloadG;
        state.quoteMode = "retrofit";
        document.getElementById("hangar-modal").classList.add("hidden");
        render();
        openQuoteModal();
      });
    }
  }

  function parseRetrofitFlightMinutes(text) {
    const m = (text || "").match(/(\d+)\s*분/);
    if (!m) return 0;
    const mins = parseInt(m[1], 10);
    return mins >= 5 && mins <= 90 ? mins : 0;
  }

  function buildRetrofitBaseSummary(base) {
    const ev = engine.evaluateBuild(data, {
      purpose: base.purpose || "nonprofit",
      windLevel: base.windLevel || "moderate",
      labor: "diy",
      customPayloadG: Number(base.customPayloadG) || 0,
      selected: { ...(base.selected || {}) },
      excluded: { ...(base.excluded || {}) }
    });
    const partLines = data.categories.map((c) => {
      const label = c.label.replace(/^\d+\.\s*/, "").split(" (")[0];
      const part = ev.selectedParts[c.id];
      const lockMark = retrofitLocks[c.id] ? " [유지 잠금]" : "";
      return `- ${label}(${c.id}): ${part ? part.name : "미장착"}${lockMark}`;
    });
    return [
      `기체명: ${base.name}`,
      `현재 성능: 총중량 ${ev.totalWeightG}g, TWR ${ev.twr ? ev.twr.toFixed(2) : "-"}, 호버링 ${ev.hoverTimeMin ? ev.hoverTimeMin.toFixed(1) + "분" : "-"}, 체급 ${ev.regulation ? ev.regulation.tier : "-"}`,
      ...partLines
    ].join("\n");
  }

  function applySuggestedUnlocks(suggestedUnlocks) {
    const unlockedLabels = [];
    (suggestedUnlocks || []).forEach((cid) => {
      if (retrofitLocks[cid]) {
        retrofitLocks[cid] = false;
        const cat = data.categories.find((c) => c.id === cid);
        unlockedLabels.push(cat ? cat.label.replace(/^\d+\.\s*/, "").split(" (")[0] : cid);
      }
    });
    return unlockedLabels;
  }

  function executeRetrofitWithCurrentSpec(pushHistory) {
    if (!retrofitSpec) return;
    if (pushHistory && state.lastRetrofitResult) {
      retrofitHistory.push({
        spec: { ...retrofitSpec },
        priority: retrofitPriority,
        locks: { ...retrofitLocks },
        result: state.lastRetrofitResult,
        aiMeta: retrofitAiMeta ? { ...retrofitAiMeta } : null
      });
      if (retrofitHistory.length > 8) retrofitHistory.shift();
    }
    const base = getActiveRetrofitBase();
    state.lastRetrofitResult = engine.solveRetrofitBuild(data, base, retrofitLocks, {
      ...retrofitSpec,
      retrofitPriority
    });
    renderRetrofitPane();
    const resWrap = document.getElementById("retrofit-result-wrap");
    if (resWrap && resWrap.scrollIntoView) {
      resWrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  async function applyRetrofitFollowUp(followUpText) {
    const txt = (followUpText || "").trim();
    if (!txt || !retrofitSpec || retrofitLoading) return;
    const base = getActiveRetrofitBase();
    retrofitMessages.push({ role: "user", text: txt });
    retrofitLoading = true;
    renderRetrofitPane();
    const turnRes = await aiAdvisor.runRetrofitTurn(retrofitMessages, buildRetrofitBaseSummary(base), retrofitSpec);
    retrofitLoading = false;
    const nextSpec = { ...(turnRes.spec || retrofitSpec) };
    const explicitMin = parseRetrofitFlightMinutes(txt);
    if (explicitMin > 0) nextSpec.minFlightTimeMin = explicitMin;
    const unlocks = [...(turnRes.suggestedUnlocks || [])];
    if ((nextSpec.preferFoldable || nextSpec.retrofitPriority === "portability") && !unlocks.includes("frame")) {
      unlocks.push("frame");
    }
    const autoUnlocked = applySuggestedUnlocks(unlocks);
    if (nextSpec.retrofitPriority) {
      retrofitPriority = nextSpec.retrofitPriority;
    } else if (explicitMin >= 18) {
      retrofitPriority = "flight_time";
    }
    retrofitAiMeta = {
      source: turnRes.source,
      model: turnRes.model,
      rationale: turnRes.rationale,
      fallbackReason: turnRes.fallbackReason || "",
      autoUnlocked
    };
    retrofitSpec = nextSpec;
    executeRetrofitWithCurrentSpec(true);
  }

  async function runRetrofitAnalysis(promptText) {
    const text = (promptText || "").trim();
    const resWrap = document.getElementById("retrofit-result-wrap");
    if (!text) {
      const inp = document.getElementById("retrofit-prompt-input");
      if (inp) inp.focus();
      if (resWrap) {
        resWrap.classList.remove("hidden");
        resWrap.innerHTML = `<div class="retrofit-infeasible">전환하려는 새 임무나 용도를 입력하거나 위의 추천 칩을 클릭해 주세요.</div>`;
      }
      return;
    }
    if (retrofitLoading) return;
    const base = getActiveRetrofitBase();
    retrofitMessages = [{ role: "user", text }];
    retrofitLoading = true;
    renderRetrofitPane();
    const turnRes = await aiAdvisor.runRetrofitTurn(retrofitMessages, buildRetrofitBaseSummary(base), null);
    retrofitLoading = false;
    const parsedSpec = { ...(turnRes.spec || {}) };
    const explicitMin = parseRetrofitFlightMinutes(text);
    if (explicitMin > 0 && !parsedSpec.minFlightTimeMin) parsedSpec.minFlightTimeMin = explicitMin;
    const unlocks = [...(turnRes.suggestedUnlocks || [])];
    if ((parsedSpec.preferFoldable || parsedSpec.retrofitPriority === "portability") && !unlocks.includes("frame")) {
      unlocks.push("frame");
    }
    const autoUnlocked = applySuggestedUnlocks(unlocks);
    retrofitSpec = parsedSpec;
    retrofitPriority = parsedSpec.retrofitPriority || (explicitMin >= 18 ? "flight_time" : "balanced");
    retrofitAiMeta = {
      source: turnRes.source,
      model: turnRes.model,
      rationale: turnRes.rationale,
      fallbackReason: turnRes.fallbackReason || "",
      autoUnlocked
    };
    executeRetrofitWithCurrentSpec(Boolean(state.lastRetrofitResult));
  }

  const openHangarBtn = document.getElementById("btn-open-hangar");
  if (openHangarBtn) {
    openHangarBtn.addEventListener("click", () => {
      retrofitBaseDrone = null;
      setHangarTab("list");
      document.getElementById("hangar-modal").classList.remove("hidden");
    });
  }
  document.getElementById("btn-close-hangar").addEventListener("click", () => {
    document.getElementById("hangar-modal").classList.add("hidden");
  });
  document.getElementById("hangar-modal").addEventListener("click", (e) => {
    if (e.target.id === "hangar-modal") document.getElementById("hangar-modal").classList.add("hidden");
  });
  document.querySelectorAll(".hangar-tab").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => setHangarTab(tabBtn.dataset.htab));
  });
  document.getElementById("btn-save-to-hangar").addEventListener("click", () => {
    const input = document.getElementById("hangar-name-input");
    const ev = engine.evaluateBuild(data, state);
    const frame = ev.selectedParts.frame;
    const defaultName = (state.aiMeta && state.aiMeta.spec && state.aiMeta.spec.summaryTitle) || (frame ? frame.name : "내 드론");
    const name = (input && input.value.trim()) || defaultName;
    const list = loadHangar();
    list.unshift({
      id: `hg_${Date.now()}`,
      name,
      frameName: frame ? frame.name : "-",
      weightG: ev.totalWeightG,
      regTier: ev.regulation.tier,
      savedAt: new Date().toISOString().slice(0, 10),
      cycles: 0,
      selected: { ...state.selected },
      excluded: { ...state.excluded },
      windLevel: state.windLevel,
      purpose: state.purpose,
      labor: state.labor,
      propGuard: Boolean(state.propGuard),
      customPayloadG: state.customPayloadG
    });
    saveHangar(list);
    if (input) input.value = "";
    renderHangarList();
  });
  const RETROFIT_PRESETS = {
    thermal: "기존 프레임 유지하면서 열화상 듀얼 카메라 달고 야간 시설물 점검용으로 개조해줘",
    mapping: "25분 이상 장시간 정밀 매핑 측량용으로 배터리와 GPS를 업그레이드해줘",
    delivery: "1kg 소형 물류 투하 임무용으로 개조해줘",
    edu: "임무장비 빼고 교육 연습용 무장비 경량 기체로 전환해줘"
  };
  document.querySelectorAll(".retrofit-preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const inp = document.getElementById("retrofit-prompt-input");
      const txt = RETROFIT_PRESETS[chip.dataset.rpreset] || "";
      if (inp) inp.value = txt;
      runRetrofitAnalysis(txt);
    });
  });
  document.getElementById("btn-run-retrofit").addEventListener("click", () => {
    const inp = document.getElementById("retrofit-prompt-input");
    runRetrofitAnalysis(inp ? inp.value : "");
  });
  document.getElementById("retrofit-prompt-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runRetrofitAnalysis(e.target.value);
  });
  syncHangarHeaderCount();

  document.getElementById("btn-copy-quote").addEventListener("click", () => {
    const evalResult = engine.evaluateBuild(data, state);
    const items = buildStatementItems(evalResult);
    const { y, m, d } = parseDateParts(state.statement.date);
    const copyTotal =
      state.quoteMode === "spare" || state.quoteMode === "retrofit"
        ? items.reduce((acc, it) => acc + (it.isNote ? 0 : Number(it.subtotal) || 0), 0)
        : evalResult.totalPrice;
    const lines = [
      `[AeroBuild 거래명세표 (공급받는자보관용)]`,
      `발행일: ${y}-${m}-${d} / 공급받는자: ${state.statement.buyer} 귀하 / 인수자: ${state.statement.receiver}`,
      `--------------------------------------------------`,
      ...items.map((it) =>
        it.isNote
          ? `- ${it.name}`
          : `- ${it.name} | ${it.qty}${it.unit} | 단가 ${it.priceIncludedText || it.unitPrice.toLocaleString() + "원"} | 소계 ${it.priceIncludedText || it.subtotal.toLocaleString() + "원"}`
      ),
      `--------------------------------------------------`,
      `풍량 조건: ${evalResult.windProfile.label}`,
      `총 이륙중량(전선 +${evalResult.miscWeightG}g 포함): ${evalResult.totalWeightG.toLocaleString()} g`,
      `TWR: ${evalResult.twr ? evalResult.twr.toFixed(2) : "-"}(호버 ${evalResult.hoverThrottlePct}%)`,
      `법규: ${evalResult.regulation.tier} / ${evalResult.regulation.license}`,
      `합계금액(부가세포함): ${copyTotal.toLocaleString()}원`
    ];
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(lines.join("\n"));
    const btn = document.getElementById("btn-copy-quote");
    btn.textContent = "복사 완료!";
    setTimeout(() => { btn.textContent = "명세서 텍스트 복사"; }, 1400);
  });

  const shareBtn = document.getElementById("btn-share-build");
  if (shareBtn) {
    shareBtn.addEventListener("click", () => {
      const shareUrl = encodeBuildShareUrl();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl).catch(() => {});
      }
      try { window.history.replaceState(null, "", shareUrl); } catch (_) {}
      shareBtn.textContent = "링크 복사됨!";
      showToast("설계 공유 링크가 클립보드에 복사되었습니다.", "success");
      setTimeout(() => { shareBtn.textContent = "공유 링크"; }, 1500);
    });
  }

  if (viewer3d.setOnPartClick) {
    viewer3d.setOnPartClick((catId) => {
      if (!data.categories.some((c) => c.id === catId)) return;
      const evalResult = engine.evaluateBuild(data, state);
      if (state.spareMode) {
        const part = evalResult.selectedParts[catId];
        if (!part) return;
        const catObj = data.categories.find((c) => c.id === catId);
        const catLabel = catObj ? catObj.label.replace(/^\d+\.\s*/, "").split(" (")[0] : catId;
        const existing = state.spareCart.find((it) => it.partId === part.id);
        if (existing) {
          existing.qty += 1;
        } else {
          state.spareCart.push({
            catId,
            catLabel,
            partId: part.id,
            partName: part.name,
            unitPrice: Number(part.unitPrice ?? part.price) || 0,
            weightG: Number(part.unitWeightG ?? part.weightG) || 0,
            qty: 1
          });
        }
        saveSpareCart();
        renderSpareCartBar();
        showToast(`${catLabel}: ${part.name} 스페어 담김`, "success");
        return;
      }
      state.openCategory = catId;
      renderCategories(evalResult);
      const listEl = document.getElementById("category-list");
      if (listEl) {
        const idx = data.categories.findIndex((c) => c.id === catId);
        const target = listEl.children[idx];
        if (target && target.scrollIntoView) {
          target.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
    });
  }

  // ---------------- v5.8: 3D CG·외곽선 토글, 민원서류 PDF 직접 저장, 다기체 TCO, FC 초기 세팅 ----------------
  const cgToggleBtn = document.getElementById("btn-toggle-cg");
  if (cgToggleBtn) {
    cgToggleBtn.addEventListener("click", () => {
      state.showCgOverlay = !state.showCgOverlay;
      cgToggleBtn.classList.toggle("active", state.showCgOverlay);
      cgToggleBtn.setAttribute("aria-checked", state.showCgOverlay ? "true" : "false");
      if (viewer3d.setOverlayOptions) {
        viewer3d.setOverlayOptions({ showCg: state.showCgOverlay, showBounds: state.showCgOverlay });
      }
      renderBuilder();
    });
  }

  const rightDrawerMap = [
    { key: "env", btnId: "btn-toggle-env-sim", bodyId: "env-sim-body" },
    { key: "law", btnId: "btn-toggle-law", bodyId: "rp-body-law" },
    { key: "labor", btnId: "btn-toggle-labor", bodyId: "rp-body-labor" },
    { key: "gear", btnId: "btn-toggle-gear", bodyId: "rp-body-gear" }
  ];

  function syncRightDrawers() {
    rightDrawerMap.forEach(({ key, btnId, bodyId }) => {
      const btn = document.getElementById(btnId);
      const body = document.getElementById(bodyId);
      const isOpen = state.openRightDrawer === key;
      if (body) body.classList.toggle("hidden", !isOpen);
      if (btn) {
        btn.classList.toggle("is-open", isOpen);
        btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
      }
    });
  }

  rightDrawerMap.forEach(({ key, btnId }) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener("click", () => {
      state.openRightDrawer = state.openRightDrawer === key ? null : key;
      syncRightDrawers();
    });
  });

  const toggleQuickDocsBtn = document.getElementById("btn-toggle-quick-docs");
  const quickDocsDrawer = document.getElementById("quote-quick-docs-drawer");
  if (toggleQuickDocsBtn && quickDocsDrawer) {
    toggleQuickDocsBtn.addEventListener("click", () => {
      state.quickDocsOpen = !state.quickDocsOpen;
      quickDocsDrawer.classList.toggle("hidden", !state.quickDocsOpen);
      toggleQuickDocsBtn.classList.toggle("is-open", state.quickDocsOpen);
      toggleQuickDocsBtn.setAttribute("aria-expanded", state.quickDocsOpen ? "true" : "false");
    });
  }

  const pdfSpecBtn = document.getElementById("btn-pdf-specsheet");
  if (pdfSpecBtn) {
    pdfSpecBtn.addEventListener("click", () => {
      const target = document.getElementById("spec-sheet-body");
      if (!target) return;
      if (typeof window.html2pdf === "function") {
        const docName = `AeroBuild_민원서류_${new Date().toISOString().slice(0, 10)}.pdf`;
        showToast("PDF 파일을 생성하고 있습니다...", "success");
        window
          .html2pdf()
          .set({
            margin: 10,
            filename: docName,
            image: { type: "jpeg", quality: 0.96 },
            html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
            jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
          })
          .from(target)
          .save();
      } else {
        document.body.classList.add("printing-specsheet");
        window.print();
        setTimeout(() => document.body.classList.remove("printing-specsheet"), 400);
      }
    });
  }

  // [3단계·4번] 다기체 플릿 도입 견적 & 연간 TCO 리포트 모달
  const tcoOpts = { qty: 3, spareBatsPerUnit: 2, sparePropSetsPerUnit: 2, annualHoursPerUnit: 100 };
  function renderFleetTcoModal() {
    const bodyEl = document.getElementById("fleet-tco-body");
    if (!bodyEl || !engine.calculateFleetTCO) return;
    const ev = engine.evaluateBuild(data, state);
    const tco = engine.calculateFleetTCO(
      data,
      { ...state, commercial: state.purpose === "commercial" },
      ev,
      tcoOpts
    );
    const frame = ev.selectedParts && ev.selectedParts.frame ? ev.selectedParts.frame : null;
    const today = new Date().toISOString().slice(0, 10);

    const qtyVal = document.getElementById("tco-qty-val");
    const discBadge = document.getElementById("tco-disc-badge");
    const batVal = document.getElementById("tco-spare-bats-val");
    const propVal = document.getElementById("tco-spare-props-val");
    const hrVal = document.getElementById("tco-hours-val");
    if (qtyVal) qtyVal.textContent = `${tco.qty}대`;
    if (discBadge) discBadge.textContent = `수량할인 -${tco.discountPct}%`;
    if (batVal) batVal.textContent = `${tco.spareBatsPerUnit}팩`;
    if (propVal) propVal.textContent = `${tco.sparePropSetsPerUnit}세트`;
    if (hrVal) hrVal.textContent = `${tco.annualHoursPerUnit}시간`;

    bodyEl.innerHTML = `
      <div class="tco-print-head">
        <div class="tco-print-title">AeroBuild 여러 대 일괄 도입 견적 & 1·3년 유지비 리포트</div>
        <div class="tco-print-meta">기준 기체: ${escapeHtml(frame ? frame.name : "맞춤 기체")} (${ev.totalWeightG.toLocaleString()}g · ${escapeHtml(tco.regTierLabel)} · ${state.purpose === "commercial" ? "영리" : "비영리"}) · 작성일 ${today}</div>
      </div>
      <div class="tco-kpi-grid">
        <div class="tco-kpi-card">
          <span>초기 도입비 (할인 적용)</span>
          <strong>${tco.capexNet.toLocaleString()}원</strong>
          <small>대당 ${tco.unitNetCapex.toLocaleString()}원 (할인 -${tco.discountAmount.toLocaleString()}원)</small>
        </div>
        <div class="tco-kpi-card">
          <span>1년 총비용 (도입+유지비)</span>
          <strong>${tco.tco1Yr.toLocaleString()}원</strong>
          <small>연간 유지비 ${tco.annualOpex.toLocaleString()}원 포함</small>
        </div>
        <div class="tco-kpi-card is-accent">
          <span>3년 총비용 (도입+3년 유지)</span>
          <strong>${tco.tco3Yr.toLocaleString()}원</strong>
          <small>대당 월 환산 약 ${tco.monthlyPerUnit.toLocaleString()}원</small>
        </div>
      </div>
      <div class="tco-table-wrap">
        <table class="tco-table">
          <thead>
            <tr>
              <th>구분</th>
              <th>산출 근거 (${tco.qty}대 기준)</th>
              <th class="num">금액 (원)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>기체 부품 · 조립 공임</strong></td>
              <td>(부품 ${tco.unitPartsPrice.toLocaleString()}원 + 공임 ${tco.unitLaborPrice.toLocaleString()}원) × ${tco.qty}대</td>
              <td class="num">${((tco.unitPartsPrice + tco.unitLaborPrice) * tco.qty).toLocaleString()}</td>
            </tr>
            <tr>
              <td><strong>초기 예비 부품 번들</strong></td>
              <td>대당 예비 배터리 ${tco.spareBatsPerUnit}팩 + 프롭 ${tco.sparePropSetsPerUnit}세트 (${tco.unitSpareBundle.toLocaleString()}원 × ${tco.qty}대)</td>
              <td class="num">${(tco.unitSpareBundle * tco.qty).toLocaleString()}</td>
            </tr>
            <tr class="tco-row-discount">
              <td><strong>여러 대 수량 할인 (-${tco.discountPct}%)</strong></td>
              <td>2~4대 5% · 5~7대 8% · 8~10대 12% 일괄 도입 할인</td>
              <td class="num">-${tco.discountAmount.toLocaleString()}</td>
            </tr>
            <tr class="tco-row-sub">
              <td><strong>초기 도입비 합계 (할인 적용)</strong></td>
              <td>일괄 발주 순도입비 (부가세 포함 기준)</td>
              <td class="num"><strong>${tco.capexNet.toLocaleString()}</strong></td>
            </tr>
            <tr>
              <td>연간 소모품 교체비</td>
              <td>대당 연 ${tco.annualHoursPerUnit}h 기준 — 프롭(${tco.propSetsPerYr}세트/년) · 베어링(100h 주기) · 배터리(${tco.cyclesPerYr}회 ≈ ${tco.batPacksPerYr}팩/년)</td>
              <td class="num">${tco.annualConsumables.toLocaleString()}</td>
            </tr>
            <tr>
              <td>연간 의무보험 · 안전성인증</td>
              <td>${escapeHtml(tco.regTierLabel)} 기준 배상책임보험 ${tco.annualInsurance.toLocaleString()}원${tco.annualKiast > 0 ? ` + 1종 KIAST 정기검사 ${tco.annualKiast.toLocaleString()}원` : ""}</td>
              <td class="num">${tco.annualInsuranceReg.toLocaleString()}</td>
            </tr>
            <tr class="tco-row-sub">
              <td><strong>연간 유지비 합계 (배터리·프롭·보험)</strong></td>
              <td>연간 소모품 + 보험·정기검사 합계</td>
              <td class="num"><strong>${tco.annualOpex.toLocaleString()}</strong></td>
            </tr>
            <tr class="tco-row-total">
              <td><strong>3년 총비용 (도입비 + 3년 유지비)</strong></td>
              <td>초기 도입비 + 3년 유지비 (대당 월 ${tco.monthlyPerUnit.toLocaleString()}원)</td>
              <td class="num"><strong>${tco.tco3Yr.toLocaleString()}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  const openTcoBtn = document.getElementById("btn-open-fleet-tco");
  if (openTcoBtn) {
    openTcoBtn.addEventListener("click", () => {
      renderFleetTcoModal();
      document.getElementById("fleet-tco-modal").classList.remove("hidden");
    });
  }
  const closeTcoBtn = document.getElementById("btn-close-fleet-tco");
  if (closeTcoBtn) {
    closeTcoBtn.addEventListener("click", () => {
      document.getElementById("fleet-tco-modal").classList.add("hidden");
    });
  }
  const tcoModalEl = document.getElementById("fleet-tco-modal");
  if (tcoModalEl) {
    tcoModalEl.addEventListener("click", (e) => {
      if (e.target === tcoModalEl) tcoModalEl.classList.add("hidden");
    });
  }
  [
    ["tco-qty", "qty"],
    ["tco-spare-bats", "spareBatsPerUnit"],
    ["tco-spare-props", "sparePropSetsPerUnit"],
    ["tco-hours", "annualHoursPerUnit"]
  ].forEach(([elId, key]) => {
    const inp = document.getElementById(elId);
    if (inp) {
      inp.addEventListener("input", () => {
        tcoOpts[key] = Number(inp.value) || 0;
        renderFleetTcoModal();
      });
    }
  });
  const printTcoBtn = document.getElementById("btn-print-fleet-tco");
  if (printTcoBtn) {
    printTcoBtn.addEventListener("click", () => {
      document.body.classList.add("printing-tco");
      window.print();
      setTimeout(() => document.body.classList.remove("printing-tco"), 400);
    });
    window.addEventListener("afterprint", () => document.body.classList.remove("printing-tco"));
  }

  // [3단계·5번] FC 초기 세팅 파라미터 & 조립 배선 체크리스트 모달
  let lastFcPkg = null;
  function renderFcSetupModal() {
    const bodyEl = document.getElementById("fc-setup-body");
    if (!bodyEl || !engine.generateFcSetupPackage) return;
    const ev = engine.evaluateBuild(data, state);
    const pkg = engine.generateFcSetupPackage(data, state, ev);
    lastFcPkg = pkg;
    const dlBtn = document.getElementById("btn-download-fc-param");
    if (dlBtn) dlBtn.textContent = `⬇ ${pkg.fileName}`;

    bodyEl.innerHTML = `
      <div class="fc-meta-bar">
        <span>펌웨어: <strong>${escapeHtml(pkg.firmware)}</strong></span>
        <span>기체 구조: <strong>${escapeHtml(pkg.frameDesc)}</strong></span>
        <span>배터리 페일세이프: <strong>${pkg.cells}S · 저전압 ${pkg.lowVolt}V / 위험 ${pkg.critVolt}V</strong></span>
        <span>초기 호버값: <strong>${Math.round(pkg.hoverFrac * 100)}%</strong></span>
      </div>
      <div class="fc-section">
        <h4>1. 초기 세팅 파라미터 (${escapeHtml(pkg.fileName)})</h4>
        <pre class="fc-param-pre">${escapeHtml(pkg.paramContent)}</pre>
      </div>
      <div class="fc-section">
        <h4>2. 9모듈 맞춤형 조립 · 배선 체크리스트</h4>
        <ol class="fc-check-list">
          ${pkg.checklist
            .map(
              (c) => `
            <li>
              <label class="fc-check-row">
                <input type="checkbox" />
                <div>
                  <strong>${escapeHtml(c.step)}</strong>
                  <p>${escapeHtml(c.detail)}</p>
                </div>
              </label>
            </li>`
            )
            .join("")}
        </ol>
      </div>
    `;
  }

  const openFcBtn = document.getElementById("btn-open-fc-setup");
  if (openFcBtn) {
    openFcBtn.addEventListener("click", () => {
      renderFcSetupModal();
      document.getElementById("fc-setup-modal").classList.remove("hidden");
    });
  }
  const quickFcBtn = document.getElementById("btn-quick-fc-setup");
  if (quickFcBtn) {
    quickFcBtn.addEventListener("click", () => {
      renderFcSetupModal();
      document.getElementById("fc-setup-modal").classList.remove("hidden");
    });
  }
  const closeFcBtn = document.getElementById("btn-close-fc-setup");
  if (closeFcBtn) {
    closeFcBtn.addEventListener("click", () => {
      document.getElementById("fc-setup-modal").classList.add("hidden");
    });
  }
  const fcModalEl = document.getElementById("fc-setup-modal");
  if (fcModalEl) {
    fcModalEl.addEventListener("click", (e) => {
      if (e.target === fcModalEl) fcModalEl.classList.add("hidden");
    });
  }
  const dlFcBtn = document.getElementById("btn-download-fc-param");
  if (dlFcBtn) {
    dlFcBtn.addEventListener("click", () => {
      if (!lastFcPkg) renderFcSetupModal();
      if (!lastFcPkg) return;
      const blob = new Blob([lastFcPkg.paramContent], { type: "text/plain;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = lastFcPkg.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`${lastFcPkg.fileName} 다운로드 완료`, "success");
    });
  }
  const copyFcBtn = document.getElementById("btn-copy-fc-checklist");
  if (copyFcBtn) {
    copyFcBtn.addEventListener("click", () => {
      if (!lastFcPkg) renderFcSetupModal();
      if (!lastFcPkg) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lastFcPkg.checklistText).catch(() => {});
      }
      showToast("맞춤형 배선 체크리스트가 복사되었습니다.", "success");
    });
  }
  const printFcBtn = document.getElementById("btn-print-fc-setup");
  if (printFcBtn) {
    printFcBtn.addEventListener("click", () => {
      document.body.classList.add("printing-fcsetup");
      window.print();
      setTimeout(() => document.body.classList.remove("printing-fcsetup"), 400);
    });
    window.addEventListener("afterprint", () => document.body.classList.remove("printing-fcsetup"));
  }

  const loadedShared = applySharedBuildFromUrl();
  if (!loadedShared) {
    applyQueryScene();
    if (state.stage === "interview") {
      restoreSavedState();
    }
  }
  syncThemeButton();
  render();
  renderSpareCartBar();
  if (state.camPreset !== "iso") {
    viewer3d.setCameraPreset(state.camPreset);
  }
})();
