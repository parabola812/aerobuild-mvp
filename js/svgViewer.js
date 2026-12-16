(function (root) {
  function renderDroneSvg(container, evalResult, options) {
    const opts = options || {};
    const spin = opts.spin !== false;
    const { frame, motor, prop, fcEsc, battery, payload } = evalResult.selectedParts;
    const flags = evalResult.flags;

    const scale = frame ? frame.svgScale : 0.9;
    const armReach = Math.round(92 * scale);
    const center = 210;

    const motorPositions = [
      { id: "FL", x: center - armReach, y: center - armReach, cw: true },
      { id: "FR", x: center + armReach, y: center - armReach, cw: false },
      { id: "RL", x: center - armReach, y: center + armReach, cw: false },
      { id: "RR", x: center + armReach, y: center + armReach, cw: true }
    ];

    const propRadius = prop ? Math.round(prop.diameterInch * 7.1) : 34;
    const isElectricalError = flags.voltageMismatch || flags.currentOverload;
    const isPropCollision = flags.propCollision;
    const canSpin =
      spin &&
      Boolean(frame && motor && prop) &&
      evalResult.errors.length === 0;

    const wireColor = isElectricalError ? "#ef4444" : "#38bdf8";
    const wireClass = isElectricalError ? "svg-pulse-red" : "";

    let svg = `<svg viewBox="0 0 420 420" class="drone-svg" xmlns="http://www.w3.org/2000/svg">`;

    // Defs: blueprint grid & glow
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
      <rect width="420" height="420" fill="#0B192C" rx="12"/>
      <rect width="420" height="420" fill="url(#bp-grid-lg)" rx="12"/>
    `;

    // Orientation & wheelbase header
    svg += `
      <text x="210" y="24" text-anchor="middle" fill="#93c5fd" font-size="11" font-weight="700" letter-spacing="1.5">▲ FRONT (기체 전방)</text>
      <line x1="28" y1="36" x2="392" y2="36" stroke="rgba(148,163,184,0.22)" stroke-dasharray="4 4"/>
    `;

    if (frame) {
      // Wheelbase dimension line on bottom
      const leftX = center - armReach;
      const rightX = center + armReach;
      const dimY = 392;
      svg += `
        <line x1="${leftX}" y1="${dimY}" x2="${rightX}" y2="${dimY}" stroke="#60a5fa" stroke-width="1.2"/>
        <line x1="${leftX}" y1="${dimY - 6}" x2="${leftX}" y2="${dimY + 6}" stroke="#60a5fa" stroke-width="1.2"/>
        <line x1="${rightX}" y1="${dimY - 6}" x2="${rightX}" y2="${dimY + 6}" stroke="#60a5fa" stroke-width="1.2"/>
        <rect x="${center - 54}" y="${dimY - 10}" width="108" height="20" rx="4" fill="#0B192C"/>
        <text x="${center}" y="${dimY + 4}" text-anchor="middle" fill="#93c5fd" font-size="11" font-weight="700">휠베이스 ${frame.wheelbaseMm}mm</text>
      `;

      // Frame Arms (X-frame)
      motorPositions.forEach((m) => {
        svg += `
          <line x1="${center}" y1="${center}" x2="${m.x}" y2="${m.y}" stroke="#475569" stroke-width="14" stroke-linecap="round"/>
          <line x1="${center}" y1="${center}" x2="${m.x}" y2="${m.y}" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
        `;
      });

      // Power wires along arms when battery or motor exists
      if (battery || motor) {
        motorPositions.forEach((m) => {
          svg += `<line x1="${center}" y1="${center}" x2="${m.x}" y2="${m.y}" class="${wireClass}" stroke="${wireColor}" stroke-width="2.2" stroke-dasharray="5 4" opacity="0.85"/>`;
        });
      }

      // Center frame plate
      const plateW = Math.round(64 * scale);
      const plateH = Math.round(88 * scale);
      svg += `
        <rect x="${center - plateW / 2}" y="${center - plateH / 2}" width="${plateW}" height="${plateH}" rx="10"
              fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
      `;
    } else {
      svg += `<text x="210" y="210" text-anchor="middle" fill="#94a3b8" font-size="14">프레임을 선택하면 2D 설계도가 생성됩니다</text>`;
    }

    // Center FC / ESC slot
    if (frame) {
      if (flags.fcExcluded) {
        svg += `
          <rect x="${center - 24}" y="${center - 24}" width="48" height="48" rx="6"
                fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="2" stroke-dasharray="5 3"/>
          <text x="${center}" y="${center - 3}" text-anchor="middle" fill="#7dd3fc" font-size="8.5" font-weight="700">CUSTOM</text>
          <text x="${center}" y="${center + 9}" text-anchor="middle" fill="#7dd3fc" font-size="8.5" font-weight="700">FC SLOT</text>
        `;
      } else if (fcEsc) {
        const stackStroke = flags.mountMismatch ? "#f59e0b" : isElectricalError ? "#ef4444" : "#22c55e";
        svg += `
          <rect x="${center - 22}" y="${center - 22}" width="44" height="44" rx="5"
                fill="#0f172a" stroke="${stackStroke}" stroke-width="2.2"/>
          <circle cx="${center - 15}" cy="${center - 15}" r="2.5" fill="${stackStroke}"/>
          <circle cx="${center + 15}" cy="${center - 15}" r="2.5" fill="${stackStroke}"/>
          <circle cx="${center - 15}" cy="${center + 15}" r="2.5" fill="${stackStroke}"/>
          <circle cx="${center + 15}" cy="${center + 15}" r="2.5" fill="${stackStroke}"/>
          <text x="${center}" y="${center + 3}" text-anchor="middle" fill="#e2e8f0" font-size="9" font-weight="700">${fcEsc.mountSizeMm}mm</text>
        `;
      }
    }

    // Battery visual on rear/center-bottom plate
    if (frame && battery) {
      const batStroke = isElectricalError ? "#ef4444" : "#facc15";
      svg += `
        <rect x="${center - 18}" y="${center + 28}" width="36" height="22" rx="4"
              fill="#1e293b" stroke="${batStroke}" stroke-width="1.8"/>
        <text x="${center}" y="${center + 42}" text-anchor="middle" fill="${batStroke}" font-size="9.5" font-weight="700">${battery.cells}S</text>
      `;
    }

    // Payload / GPS visual at front
    if (frame) {
      if (flags.payloadExcluded) {
        const label = evalResult.customPayloadG > 0 ? `${evalResult.customPayloadG}g` : "OPEN";
        svg += `
          <rect x="${center - 24}" y="${center - 56}" width="48" height="22" rx="5"
                fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="4 3"/>
          <text x="${center}" y="${center - 42}" text-anchor="middle" fill="#7dd3fc" font-size="9" font-weight="700">PAY: ${label}</text>
        `;
      } else if (payload) {
        svg += `
          <rect x="${center - 20}" y="${center - 55}" width="40" height="20" rx="5"
                fill="#0f172a" stroke="#a78bfa" stroke-width="1.8"/>
          <circle cx="${center}" cy="${center - 45}" r="4.5" fill="#a78bfa"/>
        `;
      }
    }

    // Motors and Propellers
    if (frame) {
      motorPositions.forEach((m) => {
        // Propeller disc
        if (prop) {
          const discFill = isPropCollision ? "rgba(239,68,68,0.22)" : "rgba(56,189,248,0.10)";
          const discStroke = isPropCollision ? "#ef4444" : "#38bdf8";
          const discClass = isPropCollision ? "svg-pulse-red" : "";

          svg += `
            <circle cx="${m.x}" cy="${m.y}" r="${propRadius}"
                    class="${discClass}" fill="${discFill}" stroke="${discStroke}"
                    stroke-width="${isPropCollision ? 2.2 : 1.4}" stroke-dasharray="${isPropCollision ? "6 3" : "4 4"}"/>
          `;

          // Rotating blades
          const bladeClass = canSpin ? (m.cw ? "prop-spin-cw" : "prop-spin-ccw") : "";
          svg += `
            <g transform="translate(${m.x}, ${m.y})">
              <g class="${bladeClass}">
                <line x1="${-propRadius + 4}" y1="0" x2="${propRadius - 4}" y2="0" stroke="${isPropCollision ? "#fca5a5" : "#bae6fd"}" stroke-width="3.2" stroke-linecap="round" opacity="0.85"/>
                <line x1="0" y1="${-propRadius + 4}" x2="0" y2="${propRadius - 4}" stroke="${isPropCollision ? "#fca5a5" : "#bae6fd"}" stroke-width="2.2" stroke-linecap="round" opacity="0.5"/>
              </g>
            </g>
          `;
        }

        // Motor bell
        if (motor) {
          svg += `
            <circle cx="${m.x}" cy="${m.y}" r="14" fill="#0f172a" stroke="${isElectricalError ? "#ef4444" : "#cbd5e1"}" stroke-width="2.2"/>
            <circle cx="${m.x}" cy="${m.y}" r="5" fill="${isElectricalError ? "#ef4444" : "#38bdf8"}"/>
          `;
        } else {
          svg += `
            <circle cx="${m.x}" cy="${m.y}" r="12" fill="none" stroke="#64748b" stroke-width="1.5" stroke-dasharray="3 3"/>
          `;
        }
      });

      // Collision indicator overlay between adjacent motors if propCollision
      if (isPropCollision) {
        svg += `
          <rect x="${center - 92}" y="46" width="184" height="24" rx="12" fill="rgba(220,38,38,0.92)"/>
          <text x="${center}" y="62" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">⚠ 프로펠러 기구 간섭 (${prop.diameterInch}" &gt; ${frame.maxPropInch}")</text>
        `;
      } else if (isElectricalError) {
        svg += `
          <rect x="${center - 92}" y="46" width="184" height="24" rx="12" fill="rgba(220,38,38,0.92)"/>
          <text x="${center}" y="62" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">⚡ 전기적 호환성 오류 (전압·전류)</text>
        `;
      }
    }

    svg += `</svg>`;
    container.innerHTML = svg;
  }

  root.AEROBUILD_SVG = { renderDroneSvg };
})(typeof window !== "undefined" ? window : globalThis);
