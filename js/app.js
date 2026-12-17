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
    windLevel: "moderate",
    purpose: "nonprofit",
    labor: "rtf",
    customPayloadG: 0,
    spin: true,
    camPreset: "iso",
    openCategory: "frame",
    detailTarget: null,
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
    state.messages = [
      {
        role: "assistant",
        stageTitle: "AI 설계 시작 (1/3단계)",
        text: "안녕하세요! 원하시는 드론의 용도나 비행 환경(예: 영상 촬영, 강풍 점검, 연구실 실내, 250g 이하 등)을 편하게 적어주세요."
      }
    ];
  }

  function applySynthesizedResult(res) {
    state.stage = "builder";
    state.scopeMode = "narrow";
    state.allowedScope = res.allowedScope || null;
    state.aiMeta = {
      source: res.source,
      model: res.model,
      spec: res.spec
    };
    state.purpose = res.build.purpose;
    state.windLevel = res.build.windLevel || "moderate";
    state.labor = res.build.labor;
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

      if (res.status === "error") {
        state.lastEngineSource = "error";
        state.lastEngineInfo = res.errorReason || "API 연결 지연";
        state.retryError = res.errorReason || "일시적 응답 지연이 발생했습니다.";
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
          text: res.assistantMessage
        });
        state.pendingQuestions = res.questions || [];
        renderInterview();
      } else {
        applySynthesizedResult(res);
        render();
      }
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
      engPill.textContent = "✦ Gemini API / 동적 문맥 엔진 대기 중";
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
    } else if (state.pendingQuestions.length === 0) {
      clarify.classList.add("hidden");
    } else {
      clarify.classList.remove("hidden");
      clarify.innerHTML = "";

      state.pendingQuestions.forEach((q) => {
        const block = document.createElement("div");
        const label = document.createElement("div");
        label.className = "clarify-q-label";
        label.textContent = q.label;
        block.appendChild(label);

        const opts = document.createElement("div");
        opts.className = "clarify-opts";
        (q.options || []).forEach((optText) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "opt-chip" + (state.pickedOptions[q.id] === optText ? " picked" : "");
          btn.textContent = optText;
          btn.addEventListener("click", () => {
            state.pickedOptions[q.id] = optText;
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

  function renderAiSummaryBar() {
    const titleEl = document.getElementById("ai-sum-title");
    const srcEl = document.getElementById("ai-sum-source");
    const ratEl = document.getElementById("ai-sum-rationale");
    const ptsEl = document.getElementById("ai-sum-points");

    if (!state.aiMeta || !state.aiMeta.spec) {
      titleEl.textContent = "수동 3D 드론 설계 모드";
      srcEl.textContent = "직접 구성";
      ratEl.textContent = "9모듈 부품을 직접 조합하거나 [AI 다시 질문하기]로 맞춤 추천을 받을 수 있습니다.";
      ptsEl.innerHTML = "";
      return;
    }

    const { spec, source, model } = state.aiMeta;
    titleEl.textContent = `◈ ${spec.summaryTitle}`;
    srcEl.textContent = source === "gemini" ? `Gemini API (${model})` : "내장 3턴 설계 엔진";
    ratEl.textContent = spec.rationale;
    ptsEl.innerHTML = (spec.designPoints || []).map((pt) => `<li>${pt}</li>`).join("");
  }

  function renderCategories(evalResult) {
    const list = document.getElementById("category-list");
    list.innerHTML = "";

    const isNarrow = state.scopeMode === "narrow" && state.allowedScope;
    document.getElementById("scope-narrow").classList.toggle("active", isNarrow);
    document.getElementById("scope-all").classList.toggle("active", !isNarrow);
    document.getElementById("scope-subtitle").textContent = isNarrow
      ? "AI 추천 범주 내 비교 후보만 표시 중"
      : "전체 48종 부품 표시 (자유·과추력 테스트 가능)";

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
        renderBuilder();
      });

      const titleWrap = document.createElement("div");
      titleWrap.className = "cat-title-wrap";
      const title = document.createElement("span");
      title.className = "cat-title";
      title.textContent = cat.label + (lineTotal && lineTotal.qty > 1 ? ` (×${lineTotal.qty})` : "");

      const chosen = document.createElement("span");
      chosen.className = "cat-chosen" + (isExcluded ? " is-excluded" : !chosenPart ? " is-missing" : "");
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
          renderBuilder();
        });
        actions.appendChild(skipBtn);
      }
      const chev = document.createElement("span");
      chev.style.fontSize = "10px";
      chev.style.color = "#64748b";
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
          "<strong>연구용 자체 보유 활성화:</strong> 0원/0g 처리되며 3D 설계도에 파란 와이어프레임 슬롯으로 표시됩니다.";
        body.appendChild(notice);
      } else {
        const allParts = data.parts[cat.id];
        const scopedIds = isNarrow ? state.allowedScope[cat.id] || [] : null;
        let hiddenCount = 0;

        allParts.forEach((part, idx) => {
          const isSel = state.selected[cat.id] === part.id;
          const compat = engine.checkPartCompatibility(data, state, cat.id, part);

          if (isNarrow && scopedIds && !scopedIds.includes(part.id) && !isSel) {
            hiddenCount++;
            return;
          }

          const lt = engine.getQtyAndUnit(cat.id, part, evalResult.motorCount);
          const item = document.createElement("div");
          item.className =
            "part-item" + (isSel ? " selected" : "") + (!compat.compatible ? " incompat" : "");
          item.addEventListener("click", (e) => {
            if (e.target.closest(".btn-detail")) return;
            state.selected[cat.id] = part.id;
            renderBuilder();
          });

          const thumbHtml = `<div class="part-thumb">${thumbs.getPartIllustrationSvg(cat.id, part, 54)}</div>`;
          const recTag =
            isNarrow && scopedIds && scopedIds[0] === part.id
              ? `<span class="mini-badge rec">AI 추천</span>`
              : isNarrow && scopedIds && scopedIds.includes(part.id)
              ? `<span class="mini-badge">비교 대안</span>`
              : "";
          const compatBadge = !compat.compatible
            ? `<span class="mini-badge bad">⛔ ${compat.reason}</span>`
            : "";
          const badgesHtml = (part.badges || [])
            .slice(0, 3)
            .map((b) => `<span class="mini-badge">${b}</span>`)
            .join("");

          item.innerHTML = `
            ${thumbHtml}
            <div class="part-main">
              <div class="part-top">
                <span>${part.name}${lt.qty > 1 ? ` ×${lt.qty}` : ""}</span>
                <span class="part-price">${lt.price.toLocaleString()}원</span>
              </div>
              <div class="part-summary">${part.summary || ""}</div>
              <div class="part-bottom">
                <div class="part-badges">
                  ${recTag}
                  <span class="mini-badge">${lt.weightG}g</span>
                  ${badgesHtml}
                  ${compatBadge}
                </div>
                <button class="btn-detail" type="button">상세</button>
              </div>
            </div>
          `;
          item.querySelector(".btn-detail").addEventListener("click", () => openDetailModal(cat, part));
          body.appendChild(item);
        });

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

    document.getElementById("custom-payload-badge").textContent = `${state.customPayloadG.toLocaleString()} g`;
    document.getElementById("custom-payload-input").value = state.customPayloadG;
    document.getElementById("custom-payload-range").value = Math.min(30000, state.customPayloadG);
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
      div.textContent = "ℹ " + msg;
      feed.appendChild(div);
    });
    if (evalResult.errors.length === 0 && evalResult.warnings.length === 0) {
      const div = document.createElement("div");
      div.className = "alert-item alert-ok";
      div.textContent = `✓ ${evalResult.windProfile.label} 기준 TWR·기구·전장 호환성 모두 최적 범위입니다.`;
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

    document.getElementById("label-weight-misc").textContent = `총 이륙중량 (전선 +${evalResult.miscWeightG}g)`;
    document.getElementById("metric-weight").textContent = `${evalResult.totalWeightG.toLocaleString()} g`;

    const twrEl = document.getElementById("metric-twr");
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
      twrEl.textContent = `${evalResult.twr.toFixed(2)}:1 (호버 ${evalResult.hoverThrottlePct}% · ${
        tagMap[evalResult.twrStatus] || ""
      })`;
      twrEl.className = "metric-value " + (clsMap[evalResult.twrStatus] || "");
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
        renderBuilder();
      });
      const info = document.createElement("div");
      info.className = "labor-info";
      info.innerHTML = `
        <div class="labor-top"><span>${opt.label}</span><span>+${opt.price.toLocaleString()}원</span></div>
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

  function openDetailModal(cat, part) {
    state.detailTarget = { catId: cat.id, partId: part.id };
    document.getElementById("detail-title").textContent = part.name;
    document.getElementById("detail-cat").textContent = cat.label;
    const d = part.detail || {};
    document.getElementById("detail-body").innerHTML = `
      <div class="detail-hero">
        <div>${thumbs.getPartIllustrationSvg(cat.id, part, 190)}</div>
        <div class="detail-hero-info">
          <h3>${part.name}</h3>
          <p>${part.summary || ""}</p>
        </div>
      </div>
      <div class="detail-grid">
        <div class="detail-box"><strong>주요 권장 용도</strong>${d.useCase || "-"}</div>
        <div class="detail-box"><strong>핵심 장점</strong>${d.pros || "-"}</div>
        <div class="detail-box"><strong>선택 시 유의사항</strong>${d.caution || "-"}</div>
        <div class="detail-box"><strong>상세 규격 / 제원</strong>${d.dims || "-"}</div>
      </div>
    `;
    document.getElementById("detail-modal").classList.remove("hidden");
  }

  function openQuoteModal() {
    const evalResult = engine.evaluateBuild(data, state);
    const nowStr = new Date().toLocaleDateString("ko-KR");
    const purposeLabel = state.purpose === "commercial" ? "영리 · 사업용" : "비영리 · 연구용";
    document.getElementById("modal-meta").textContent =
      `발행일 ${nowStr} · ${evalResult.windProfile.label} · ${purposeLabel} · ${evalResult.overallLabel}`;

    let rowsHtml = "";
    data.categories.forEach((cat) => {
      const isEx = cat.skippable && state.excluded[cat.id];
      const part = evalResult.selectedParts[cat.id];
      const lt = evalResult.lineTotals[cat.id];
      if (isEx) {
        rowsHtml += `<tr><td>${cat.label}</td><td><strong>[자체 보유 / 미포함]</strong> 연구용 제외 슬롯</td><td class="num">0 g</td><td class="num">0원</td></tr>`;
      } else if (part) {
        rowsHtml += `<tr><td>${cat.label}</td><td>${part.name}${lt.qty > 1 ? ` (×${lt.qty})` : ""}</td><td class="num">${lt.weightG} g</td><td class="num">${lt.price.toLocaleString()}원</td></tr>`;
      }
    });

    rowsHtml += `<tr><td>기타 전장·체결류</td><td>실리콘 배선, XT60/90 커넥터, 볼트·너트 추정 중량</td><td class="num">${evalResult.miscWeightG} g</td><td class="num">포함</td></tr>`;

    if (evalResult.customPayloadG > 0) {
      rowsHtml += `<tr><td>자체 임무장비</td><td>사용자 보유 커스텀 페이로드</td><td class="num">${evalResult.customPayloadG} g</td><td class="num">0원</td></tr>`;
    }

    rowsHtml += `<tr><td>조립 공임</td><td>${evalResult.laborOption.label}</td><td class="num">-</td><td class="num">${evalResult.laborOption.price.toLocaleString()}원</td></tr>`;

    const reg = evalResult.regulation;
    const twrStr = evalResult.twr ? `${evalResult.twr.toFixed(2)}:1 (호버 ${evalResult.hoverThrottlePct}%)` : "-";
    const hoverStr = evalResult.hoverTimeMin ? `약 ${evalResult.hoverTimeMin.toFixed(1)}분` : "-";

    document.getElementById("modal-body").innerHTML = `
      <table class="quote-table">
        <thead><tr><th>구분</th><th>선택 부품 및 수량</th><th class="num">중량</th><th class="num">금액</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr>
            <th colspan="2">총 이륙 중량 (MTOW, 전선 포함) / 최종 견적 합계</th>
            <th class="num">${evalResult.totalWeightG.toLocaleString()} g</th>
            <th class="num" style="color:#1d4ed8;font-size:15px">${evalResult.totalPrice.toLocaleString()}원</th>
          </tr>
        </tfoot>
      </table>
      <div class="quote-summary-grid">
        <div class="quote-box">
          <h4>비행 성능 (${evalResult.windProfile.shortLabel})</h4>
          <div>• 총 이륙중량: <strong>${evalResult.totalWeightG.toLocaleString()} g</strong></div>
          <div>• TWR / 호버 스로틀: <strong>${twrStr}</strong></div>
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

  function renderBuilder() {
    document.getElementById("stage-interview").classList.toggle("hidden", state.stage !== "interview");
    document.getElementById("stage-builder").classList.toggle("hidden", state.stage !== "builder");
    if (state.stage !== "builder") return;

    renderAiSummaryBar();
    const evalResult = engine.evaluateBuild(data, state);
    renderCategories(evalResult);

    const spinBtn = document.getElementById("btn-toggle-spin");
    spinBtn.classList.toggle("active", state.spin);
    spinBtn.textContent = state.spin ? "회전 ON" : "회전 OFF";
    document.querySelectorAll(".cam-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.cam === state.camPreset);
    });

    viewer3d.render3D(document.getElementById("viewer-stage"), evalResult, { spin: state.spin });
    renderAlerts(evalResult);
    renderRightPanel(evalResult);
  }

  function render() {
    if (state.stage === "interview") renderInterview();
    else renderBuilder();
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

  // Event bindings
  resetInterview();
  renderStarterChips();

  document.getElementById("btn-new-design").addEventListener("click", () => {
    resetInterview();
    render();
  });
  document.getElementById("btn-reinterview").addEventListener("click", () => {
    resetInterview();
    render();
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
    renderBuilder();
  });
  document.getElementById("scope-all").addEventListener("click", () => {
    state.scopeMode = "all";
    renderBuilder();
  });

  document.querySelectorAll(".wind-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.windLevel = btn.dataset.wind;
      renderBuilder();
    });
  });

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

  document.getElementById("btn-open-quote").addEventListener("click", openQuoteModal);
  document.getElementById("btn-close-modal").addEventListener("click", () => {
    document.getElementById("quote-modal").classList.add("hidden");
  });
  document.getElementById("quote-modal").addEventListener("click", (e) => {
    if (e.target.id === "quote-modal") document.getElementById("quote-modal").classList.add("hidden");
  });
  document.getElementById("btn-print-quote").addEventListener("click", () => window.print());
  document.getElementById("btn-copy-quote").addEventListener("click", () => {
    const evalResult = engine.evaluateBuild(data, state);
    const lines = [
      "[AeroBuild v4 가상 조립 견적서]",
      `풍량 조건: ${evalResult.windProfile.label}`,
      `총 중량(전선류 +${evalResult.miscWeightG}g 포함): ${evalResult.totalWeightG}g`,
      `TWR: ${evalResult.twr ? evalResult.twr.toFixed(2) : "-"}(호버 ${evalResult.hoverThrottlePct}%)`,
      `법규: ${evalResult.regulation.tier} / ${evalResult.regulation.license}`,
      `최종 견적: ${evalResult.totalPrice.toLocaleString()}원`
    ];
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(lines.join("\n"));
    const btn = document.getElementById("btn-copy-quote");
    btn.textContent = "복사 완료!";
    setTimeout(() => { btn.textContent = "견적 내용 복사"; }, 1400);
  });

  applyQueryScene();
  render();
  if (state.camPreset !== "iso") {
    viewer3d.setCameraPreset(state.camPreset);
  }
})();
