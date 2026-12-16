(function () {
  const data = window.AEROBUILD_DATA;
  const state = {
    selected: {
      frame: "frame_f250",
      motor: "motor_2212",
      prop: "prop_5",
      fcEsc: "fc_speedy",
      battery: "bat_4s_4500",
      payload: "pay_gimbal_gps"
    },
    quoteChecked: false
  };

  function applyQueryPreset() {
    const params = new URLSearchParams(window.location.search);
    const demo = params.get("demo");
    if (demo === "v1_problem") {
      // 비호환 부품 조합(5인치 프레임 + 10인치 프로펠러 + 6S 배터리 + 4S 모터) + FC 미선택 상태
      state.selected = {
        frame: "frame_f250",
        motor: "motor_2212",
        prop: "prop_10",
        fcEsc: null,
        battery: "bat_6s_6000",
        payload: "pay_mini_cam"
      };
      state.quoteChecked = true;
    } else if (demo === "v1_basic") {
      state.quoteChecked = true;
    }
  }

  function findPart(catId, partId) {
    if (!partId) return null;
    return data.parts[catId].find((p) => p.id === partId) || null;
  }

  function renderCategories() {
    const container = document.getElementById("category-list");
    container.innerHTML = "";

    data.categories.forEach((cat) => {
      const box = document.createElement("div");
      box.className = "cat-box";

      const title = document.createElement("div");
      title.className = "cat-title";
      title.textContent = cat.label + " (필수)";
      box.appendChild(title);

      data.parts[cat.id].forEach((part) => {
        const isSelected = state.selected[cat.id] === part.id;
        const label = document.createElement("label");
        label.className = "part-option" + (isSelected ? " selected" : "");

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "cat-" + cat.id;
        radio.checked = isSelected;
        radio.addEventListener("change", () => {
          state.selected[cat.id] = part.id;
          state.quoteChecked = false;
          render();
        });

        const info = document.createElement("div");
        info.className = "part-info";
        info.innerHTML =
          '<div class="part-name">' + part.name + "</div>" +
          '<div class="part-meta">' + part.price.toLocaleString() + "원 · " + part.weightG + "g</div>";

        label.appendChild(radio);
        label.appendChild(info);
        box.appendChild(label);
      });

      container.appendChild(box);
    });
  }

  function renderSummary() {
    const table = document.getElementById("selected-table");
    table.innerHTML = "";

    let totalWeight = 0;
    let totalPrice = 0;
    const missing = [];

    data.categories.forEach((cat) => {
      const part = findPart(cat.id, state.selected[cat.id]);
      const row = document.createElement("div");
      row.className = "sel-row";

      const catSpan = document.createElement("span");
      catSpan.className = "sel-cat";
      catSpan.textContent = cat.label;

      const valSpan = document.createElement("span");
      if (part) {
        totalWeight += part.weightG;
        totalPrice += part.price;
        valSpan.className = "sel-val";
        valSpan.textContent = part.name + " (" + part.price.toLocaleString() + "원)";
      } else {
        missing.push(cat.label);
        valSpan.className = "sel-missing";
        valSpan.textContent = "미선택 (필수 항목 누락)";
      }

      row.appendChild(catSpan);
      row.appendChild(valSpan);
      table.appendChild(row);
    });

    document.getElementById("total-weight").textContent = totalWeight.toLocaleString() + " g";
    document.getElementById("total-price").textContent = totalPrice.toLocaleString() + " 원";

    const statusBox = document.getElementById("status-box");
    if (missing.length > 0) {
      statusBox.className = "status-box status-error";
      statusBox.innerHTML =
        "<strong>견적 발행 불가:</strong> 모든 6개 필수 항목을 선택해야 합니다.<br>" +
        "누락 항목: " + missing.join(", ") +
        "<br><small>※ 연구용 자체 보유 부품 제외 기능 미지원</small>";
    } else if (state.quoteChecked) {
      statusBox.className = "status-box status-ok";
      statusBox.innerHTML =
        "<strong>선택 완료 (단순 합산):</strong> 6개 부품 선택이 완료되었습니다.<br>" +
        "<small>※ 주의: v1.0은 부품 간 물리적·전기적 호환성 검증, 비행성능(TWR), 국내 법규 판별을 제공하지 않습니다.</small>";
    } else {
      statusBox.className = "status-box status-ok";
      statusBox.textContent = "부품 6종 선택 완료 — [견적 확인] 버튼을 눌러주세요.";
    }
  }

  function render() {
    renderCategories();
    renderSummary();
  }

  document.getElementById("btn-quote").addEventListener("click", () => {
    state.quoteChecked = true;
    renderSummary();
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    state.selected = {
      frame: null,
      motor: null,
      prop: null,
      fcEsc: null,
      battery: null,
      payload: null
    };
    state.quoteChecked = false;
    render();
  });

  applyQueryPreset();
  render();
})();
