(function (root) {
  function getArmGeometry(frame, center) {
    const scale = frame ? frame.svgScale : 0.9;
    const reach = Math.round(92 * scale);
    const layout = frame ? frame.layoutType : "quad_x";

    if (layout === "quad_deadcat") {
      // 전방 암을 넓고 약간 뒤로 뻗게 배치해 카메라 화각(FOV) 확보
      return [
        { id: "FL", x: center - Math.round(reach * 1.18), y: center - Math.round(reach * 0.72), cw: true },
        { id: "FR", x: center + Math.round(reach * 1.18), y: center - Math.round(reach * 0.72), cw: false },
        { id: "RL", x: center - Math.round(reach * 0.88), y: center + Math.round(reach * 1.04), cw: false },
        { id: "RR", x: center + Math.round(reach * 0.88), y: center + Math.round(reach * 1.04), cw: true }
      ];
    }

    if (layout === "coax_y6") {
      // Y6: 전방 좌/우(±55°), 후방 중앙(180°) 3암 동축
      const angles = [-55, 55, 180];
      return angles.map((deg, idx) => {
        const rad = ((deg - 90) * Math.PI) / 180;
        return {
          id: `A${idx + 1}`,
          x: Math.round(center + Math.cos(rad) * reach * 1.08),
          y: Math.round(center + Math.sin(rad) * reach * 1.08),
          cw: idx % 2 === 0
        };
      });
    }

    if (layout === "hexa_6") {
      const angles = [-60, 0, 60, 120, 180, -120];
      return angles.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        return {
          id: `M${idx + 1}`,
          x: Math.round(center + Math.cos(rad) * reach * 1.08),
          y: Math.round(center + Math.sin(rad) * reach * 1.08),
          cw: idx % 2 === 0
        };
      });
    }

    if (layout === "octa_8") {
      const list = [];
      for (let i = 0; i < 8; i++) {
        const rad = (((i * 45 + 22.5) - 90) * Math.PI) / 180;
        list.push({
          id: `M${i + 1}`,
          x: Math.round(center + Math.cos(rad) * reach * 1.12),
          y: Math.round(center + Math.sin(rad) * reach * 1.12),
          cw: i % 2 === 0
        });
      }
      return list;
    }

    // quad_x or coax_x8 (4 arms)
    const d = Math.round(reach * 0.92);
    return [
      { id: "FL", x: center - d, y: center - d, cw: true },
      { id: "FR", x: center + d, y: center - d, cw: false },
      { id: "RL", x: center - d, y: center + d, cw: false },
      { id: "RR", x: center + d, y: center + d, cw: true }
    ];
  }

  function renderDroneSvg(container, evalResult, options) {
    const opts = options || {};
    const spin = opts.spin !== false;
    const { frame, motor, prop, esc, power, fc, battery, nav, payload } = evalResult.selectedParts;
    const flags = evalResult.flags;
    const center = 220;
    const layout = frame ? frame.layoutType : "quad_x";
    const arms = getArmGeometry(frame, center);
    const avgArmPx =
      arms.reduce((acc, a) => acc + Math.hypot(a.x - center, a.y - center), 0) / Math.max(1, arms.length);

    // 프레임 휠베이스 대비 실제 프로펠러 직경 비율로 스케일링 (14·16·18·32인치 차이 명확 반영)
    const propRadius =
      prop && frame && frame.wheelbaseMm
        ? Math.max(16, Math.min(110, Math.round(avgArmPx * ((prop.diameterInch * 25.4) / frame.wheelbaseMm))))
        : prop
          ? Math.max(20, Math.min(96, Math.round(prop.diameterInch * 4.1)))
          : 30;
    const isElectricalError =
      flags.voltageMismatch || flags.currentOverload || flags.escChannelMismatch || flags.powerMissing;
    const isMechError =
      flags.propCollision || flags.propMotorMismatch || flags.motorMountMismatch;
    const canSpin =
      spin &&
      Boolean(frame && motor && prop) &&
      evalResult.errors.length === 0;

    const wireColor = isElectricalError ? "#ef4444" : "#38bdf8";
    const wireClass = isElectricalError ? "svg-pulse-red" : "";

    let svg = `<svg viewBox="0 0 440 440" class="drone-svg" xmlns="http://www.w3.org/2000/svg">`;

    svg += `
      <defs>
        <pattern id="bp-grid-sm" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.10)" stroke-width="0.7"/>
        </pattern>
        <pattern id="bp-grid-lg" width="100" height="100" patternUnits="userSpaceOnUse">
          <rect width="100" height="100" fill="url(#bp-grid-sm)"/>
          <path d="M 100 0 L 0 0 0 100" fill="none" stroke="rgba(148,163,184,0.20)" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="440" height="440" fill="#0B192C" rx="12"/>
      <rect width="440" height="440" fill="url(#bp-grid-lg)" rx="12"/>
    `;

    svg += `
      <text x="${center}" y="24" text-anchor="middle" fill="#93c5fd" font-size="11" font-weight="700" letter-spacing="1.4">▲ FRONT (기체 전방)</text>
      <line x1="28" y1="36" x2="412" y2="36" stroke="rgba(148,163,184,0.22)" stroke-dasharray="4 4"/>
    `;

    // Deadcat Camera FOV cone
    if (frame && layout === "quad_deadcat") {
      svg += `
        <path d="M ${center} ${center - 44} L ${center - 74} 44 L ${center + 74} 44 Z"
              fill="rgba(34,197,94,0.10)" stroke="#22c55e" stroke-width="1.3" stroke-dasharray="4 3"/>
        <text x="${center}" y="58" text-anchor="middle" fill="#86efac" font-size="9.5" font-weight="700">CAMERA FOV · 프롭 간섭 없음</text>
      `;
    }

    if (frame) {
      // Bottom metadata line
      const layoutBadge =
        frame.coaxial
          ? `${frame.layoutType === "coax_x8" ? "동축 X8" : "동축 Y6"} · ${frame.motorCount}모터 (효율 0.80)`
          : `${frame.armCount}암 · ${frame.motorCount}모터 · 휠베이스 ${frame.wheelbaseMm}mm`;

      svg += `
        <rect x="${center - 135}" y="402" width="270" height="22" rx="6" fill="rgba(15,23,42,0.88)" stroke="#334155"/>
        <text x="${center}" y="417" text-anchor="middle" fill="#93c5fd" font-size="11" font-weight="700">${layoutBadge}</text>
      `;

      // Arms
      arms.forEach((a) => {
        svg += `
          <line x1="${center}" y1="${center}" x2="${a.x}" y2="${a.y}" stroke="#475569" stroke-width="12" stroke-linecap="round"/>
          <line x1="${center}" y1="${center}" x2="${a.x}" y2="${a.y}" stroke="#94a3b8" stroke-width="1.8" stroke-linecap="round" opacity="0.55"/>
        `;
        if (battery || motor) {
          svg += `<line x1="${center}" y1="${center}" x2="${a.x}" y2="${a.y}" class="${wireClass}" stroke="${wireColor}" stroke-width="2" stroke-dasharray="5 4" opacity="0.85"/>`;
        }
        // Individual ESC on arm
        if (esc && esc.escType === "individual") {
          const mx = Math.round((center + a.x) / 2);
          const my = Math.round((center + a.y) / 2);
          svg += `<rect x="${mx - 8}" y="${my - 5}" width="16" height="10" rx="2" fill="#0f172a" stroke="${isElectricalError ? "#ef4444" : "#38bdf8"}" stroke-width="1.4"/>`;
        }
      });

      // Center body plate
      const plateW = 72;
      const plateH = 104;
      svg += `
        <rect x="${center - plateW / 2}" y="${center - plateH / 2}" width="${plateW}" height="${plateH}" rx="11"
              fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
      `;

      // Powerboard (PDB / PMU) layer
      if (flags.powerExcluded) {
        svg += `<rect x="${center - 28}" y="${center - 28}" width="56" height="56" rx="7" fill="none" stroke="${flags.powerMissing ? "#ef4444" : "#38bdf8"}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      } else if (power) {
        svg += `<rect x="${center - 28}" y="${center - 28}" width="56" height="56" rx="7" fill="#0f172a" stroke="#eab308" stroke-width="1.6"/>`;
      }

      // FC slot
      if (flags.fcExcluded) {
        svg += `
          <rect x="${center - 22}" y="${center - 22}" width="44" height="44" rx="5"
                fill="rgba(56,189,248,0.14)" stroke="#38bdf8" stroke-width="2" stroke-dasharray="5 3"/>
          <text x="${center}" y="${center - 3}" text-anchor="middle" fill="#7dd3fc" font-size="8" font-weight="700">CUSTOM</text>
          <text x="${center}" y="${center + 8}" text-anchor="middle" fill="#7dd3fc" font-size="8" font-weight="700">FC SLOT</text>
        `;
      } else if (fc) {
        const fcStroke = flags.fcChannelShortage || flags.stackMountMismatch ? "#ef4444" : "#22c55e";
        svg += `
          <rect x="${center - 21}" y="${center - 21}" width="42" height="42" rx="5"
                fill="#0f172a" stroke="${fcStroke}" stroke-width="2"/>
          <text x="${center}" y="${center + 3}" text-anchor="middle" fill="#e2e8f0" font-size="8.5" font-weight="700">FC ${fc.mountSizeMm}</text>
        `;
      }

      // Battery badge on rear
      if (battery) {
        const batStroke = isElectricalError ? "#ef4444" : "#facc15";
        svg += `
          <rect x="${center - 20}" y="${center + 30}" width="40" height="19" rx="4"
                fill="#0f172a" stroke="${batStroke}" stroke-width="1.6"/>
          <text x="${center}" y="${center + 43}" text-anchor="middle" fill="${batStroke}" font-size="9" font-weight="700">${battery.cells}S</text>
        `;
      }

      // Nav/GPS & Payload at front
      if (flags.payloadExcluded) {
        const label = evalResult.customPayloadG > 0 ? `${evalResult.customPayloadG}g` : "OPEN";
        svg += `
          <rect x="${center - 26}" y="${center - 68}" width="52" height="20" rx="5"
                fill="rgba(56,189,248,0.14)" stroke="#38bdf8" stroke-width="1.6" stroke-dasharray="4 3"/>
          <text x="${center}" y="${center - 55}" text-anchor="middle" fill="#7dd3fc" font-size="8.5" font-weight="700">PAY:${label}</text>
        `;
      } else if (payload) {
        svg += `
          <rect x="${center - 20}" y="${center - 66}" width="40" height="18" rx="4"
                fill="#0f172a" stroke="#a78bfa" stroke-width="1.6"/>
          <text x="${center}" y="${center - 54}" text-anchor="middle" fill="#ddd6fe" font-size="8" font-weight="700">CAM</text>
        `;
      }

      if (nav && nav.hasGps && !flags.navExcluded) {
        svg += `
          <circle cx="${center + 24}" cy="${center - 36}" r="7" fill="#0f172a" stroke="#34d399" stroke-width="1.6"/>
          <text x="${center + 24}" y="${center - 33.5}" text-anchor="middle" fill="#6ee7b7" font-size="6.5" font-weight="700">GPS</text>
        `;
      }

      // Rotors
      arms.forEach((a) => {
        if (prop) {
          const errDisc = flags.propCollision || flags.propMotorMismatch;
          const discFill = errDisc ? "rgba(239,68,68,0.20)" : "rgba(56,189,248,0.09)";
          const discStroke = errDisc ? "#ef4444" : "#38bdf8";
          const discClass = errDisc ? "svg-pulse-red" : "";

          svg += `
            <circle cx="${a.x}" cy="${a.y}" r="${propRadius}"
                    class="${discClass}" fill="${discFill}" stroke="${discStroke}"
                    stroke-width="${errDisc ? 2 : 1.3}" stroke-dasharray="${errDisc ? "6 3" : "4 4"}"/>
          `;

          if (frame.coaxial) {
            // Lower coaxial rotor indicator ring
            svg += `
              <circle cx="${a.x}" cy="${a.y}" r="${Math.max(14, propRadius - 8)}"
                      fill="none" stroke="#c084fc" stroke-width="1.4" stroke-dasharray="3 3" opacity="0.9"/>
            `;
          }

          const bladeClass = canSpin ? (a.cw ? "prop-spin-cw" : "prop-spin-ccw") : "";
          svg += `
            <g transform="translate(${a.x}, ${a.y})">
              <g class="${bladeClass}">
                <line x1="${-propRadius + 4}" y1="0" x2="${propRadius - 4}" y2="0" stroke="${errDisc ? "#fca5a5" : "#bae6fd"}" stroke-width="2.8" stroke-linecap="round" opacity="0.88"/>
                ${
                  prop.blades === 3
                    ? `<line x1="0" y1="0" x2="0" y2="${propRadius - 4}" stroke="${errDisc ? "#fca5a5" : "#bae6fd"}" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/>`
                    : ""
                }
              </g>
            </g>
          `;
        }

        if (motor) {
          const mStroke = flags.motorMountMismatch || isElectricalError ? "#ef4444" : "#cbd5e1";
          svg += `
            <circle cx="${a.x}" cy="${a.y}" r="11" fill="#0f172a" stroke="${mStroke}" stroke-width="2"/>
            <circle cx="${a.x}" cy="${a.y}" r="4" fill="${frame.coaxial ? "#c084fc" : "#38bdf8"}"/>
          `;
        }
      });

      // Top status overlay pill inside canvas
      if (isMechError) {
        const msg = flags.propMotorMismatch
          ? "⚠ 모터-프로펠러 규격 부적합"
          : flags.motorMountMismatch
          ? "⚠ 프레임-모터 마운트 불일치"
          : `⚠ 프로펠러 기구 간섭 (${prop.diameterInch}" > ${frame.maxPropInch}")`;
        svg += `
          <rect x="${center - 118}" y="46" width="236" height="23" rx="11" fill="rgba(220,38,38,0.92)"/>
          <text x="${center}" y="61" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">${msg}</text>
        `;
      } else if (isElectricalError) {
        svg += `
          <rect x="${center - 118}" y="46" width="236" height="23" rx="11" fill="rgba(220,38,38,0.92)"/>
          <text x="${center}" y="61" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">⚡ 전장·전압·ESC 채널 호환 오류</text>
        `;
      }
    } else {
      svg += `<text x="${center}" y="${center}" text-anchor="middle" fill="#94a3b8" font-size="13">프레임을 선택하거나 AI 설계를 실행하세요</text>`;
    }

    svg += `</svg>`;
    container.innerHTML = svg;
  }

  root.AEROBUILD_SVG = { renderDroneSvg };
})(typeof window !== "undefined" ? window : globalThis);
