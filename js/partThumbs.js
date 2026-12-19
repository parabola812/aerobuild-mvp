(function (root) {
  function getPartIllustrationSvg(catId, part, size) {
    const p = part || {};
    const w = size || 200;
    const h = Math.round(w * 0.72);
    let inner = "";

    const bg = "var(--thumb-bg, #eef0f4)";
    const fill1 = "var(--thumb-fill, #ffffff)";
    const fill2 = "var(--thumb-fill-2, #dce1e8)";
    const stroke = "var(--thumb-stroke, #475569)";
    const ink = "var(--thumb-ink, #121821)";

    if (catId === "frame") {
      const c = "var(--c-frame, #64748b)";
      const fc = "var(--c-fc, #16a34a)";
      const coax = "var(--c-coax, #7dd3fc)";
      const layout = p.layoutType || "quad_x";

      if (layout === "quad_deadcat") {
        inner = `
          <line x1="100" y1="74" x2="36" y2="38" stroke="${c}" stroke-width="6.5" stroke-linecap="square"/>
          <line x1="100" y1="74" x2="164" y2="38" stroke="${c}" stroke-width="6.5" stroke-linecap="square"/>
          <line x1="100" y1="74" x2="54" y2="114" stroke="${c}" stroke-width="6.5" stroke-linecap="square"/>
          <line x1="100" y1="74" x2="146" y2="114" stroke="${c}" stroke-width="6.5" stroke-linecap="square"/>
          <polygon points="100,52 64,14 136,14" fill="${fc}" fill-opacity="0.16" stroke="${fc}" stroke-width="1.5" stroke-dasharray="3 2"/>
          <circle cx="36" cy="38" r="6" fill="${fill1}" stroke="${c}" stroke-width="2"/>
          <circle cx="164" cy="38" r="6" fill="${fill1}" stroke="${c}" stroke-width="2"/>
          <circle cx="54" cy="114" r="6" fill="${fill1}" stroke="${c}" stroke-width="2"/>
          <circle cx="146" cy="114" r="6" fill="${fill1}" stroke="${c}" stroke-width="2"/>
        `;
      } else if (layout === "hexa_6") {
        [0, 60, 120, 180, 240, 300].forEach((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x2 = Math.round(100 + Math.cos(rad) * 55);
          const y2 = Math.round(72 + Math.sin(rad) * 50);
          inner += `<line x1="100" y1="72" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="5.5" stroke-linecap="square"/>
                    <circle cx="${x2}" cy="${y2}" r="6.5" fill="${fill1}" stroke="${c}" stroke-width="2"/>`;
        });
      } else if (layout === "octa_8") {
        for (let i = 0; i < 8; i++) {
          const rad = (i * 45 * Math.PI) / 180;
          const x2 = Math.round(100 + Math.cos(rad) * 56);
          const y2 = Math.round(72 + Math.sin(rad) * 50);
          inner += `<line x1="100" y1="72" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="4.5" stroke-linecap="square"/>
                    <circle cx="${x2}" cy="${y2}" r="5.5" fill="${fill1}" stroke="${c}" stroke-width="1.8"/>`;
        }
      } else if (layout === "coax_y6") {
        [-55, 55, 180].forEach((deg) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          const x2 = Math.round(100 + Math.cos(rad) * 54);
          const y2 = Math.round(72 + Math.sin(rad) * 50);
          inner += `<line x1="100" y1="72" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="6.5" stroke-linecap="square"/>
                    <circle cx="${x2}" cy="${y2}" r="11" fill="none" stroke="${coax}" stroke-width="2" stroke-dasharray="3 2"/>
                    <circle cx="${x2}" cy="${y2}" r="6" fill="${fill1}" stroke="${c}" stroke-width="2"/>`;
        });
      } else {
        const isX8 = layout === "coax_x8";
        [
          [48, 28],
          [152, 28],
          [48, 116],
          [152, 116]
        ].forEach(([x2, y2]) => {
          inner += `<line x1="100" y1="72" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="6.5" stroke-linecap="square"/>
                    ${isX8 ? `<circle cx="${x2}" cy="${y2}" r="11" fill="none" stroke="${coax}" stroke-width="2" stroke-dasharray="3 2"/>` : ""}
                    <circle cx="${x2}" cy="${y2}" r="6.5" fill="${fill1}" stroke="${c}" stroke-width="2"/>`;
        });
      }
      inner += `<rect x="81" y="51" width="38" height="42" rx="2" fill="${fill1}" stroke="${stroke}" stroke-width="2"/>`;
    } else if (catId === "motor") {
      const c = "var(--c-motor, #ea580c)";
      inner = `
        <rect x="94" y="20" width="12" height="22" rx="1" fill="${fill2}" stroke="${stroke}" stroke-width="1.5"/>
        <polygon points="72,42 128,42 138,54 138,84 62,84 62,54" fill="${fill1}" stroke="${c}" stroke-width="2.4"/>
        <rect x="68" y="84" width="64" height="20" rx="2" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="1.8"/>
        <line x1="78" y1="86" x2="78" y2="102" stroke="${c}" stroke-width="2.2"/>
        <line x1="92" y1="86" x2="92" y2="102" stroke="${c}" stroke-width="2.2"/>
        <line x1="108" y1="86" x2="108" y2="102" stroke="${c}" stroke-width="2.2"/>
        <line x1="122" y1="86" x2="122" y2="102" stroke="${c}" stroke-width="2.2"/>
        <rect x="52" y="104" width="96" height="10" rx="2" fill="${fill2}" stroke="${stroke}" stroke-width="1.5"/>
        <text x="100" y="68" text-anchor="middle" fill="${ink}" font-size="11.5" font-weight="700">${p.mountPattern || 16}mm</text>
      `;
    } else if (catId === "prop") {
      const c = "var(--c-prop, #0ea5e9)";
      const blades = p.blades || 2;
      const angles = blades === 3 ? [-90, 30, 150] : [0, 180];
      const bladeSvg = angles
        .map(
          (deg) =>
            `<polygon points="100,66 154,62 158,70 152,75 100,74" fill="${fill1}" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="miter" transform="rotate(${deg} 100 70)"/>`
        )
        .join("");
      inner = `
        <circle cx="100" cy="70" r="46" fill="${c}" fill-opacity="0.1" stroke="${c}" stroke-width="1.5" stroke-dasharray="4 3"/>
        ${bladeSvg}
        <circle cx="100" cy="70" r="8.5" fill="${c}" stroke="${stroke}" stroke-width="2"/>
        <text x="100" y="133" text-anchor="middle" fill="${ink}" font-size="11.5" font-weight="700">${p.diameterInch || 5}" · ${blades}엽</text>
      `;
    } else if (catId === "esc") {
      const c = "var(--c-esc, #4f46e5)";
      if (p.escType === "individual") {
        inner = `
          <line x1="34" y1="62" x2="60" y2="62" stroke="var(--c-err, #dc2626)" stroke-width="4"/>
          <line x1="34" y1="80" x2="60" y2="80" stroke="${stroke}" stroke-width="4"/>
          <rect x="60" y="46" width="80" height="50" rx="2" fill="${fill1}" stroke="${c}" stroke-width="2.4"/>
          <rect x="60" y="46" width="80" height="12" fill="${c}" fill-opacity="0.18"/>
          <line x1="140" y1="58" x2="166" y2="58" stroke="${c}" stroke-width="3.5"/>
          <line x1="140" y1="72" x2="166" y2="72" stroke="${c}" stroke-width="3.5"/>
          <line x1="140" y1="86" x2="166" y2="86" stroke="${c}" stroke-width="3.5"/>
          <text x="100" y="79" text-anchor="middle" fill="${ink}" font-size="12" font-weight="700">${p.maxCurrentA || 40}A ESC</text>
        `;
      } else {
        inner = `
          <rect x="58" y="32" width="84" height="78" rx="3" fill="${fill1}" stroke="${c}" stroke-width="2.4"/>
          <rect x="74" y="48" width="52" height="46" rx="2" fill="${fill2}" stroke="${stroke}" stroke-width="1.5"/>
          <rect x="64" y="38" width="6" height="6" fill="${c}"/><rect x="130" y="38" width="6" height="6" fill="${c}"/>
          <rect x="64" y="98" width="6" height="6" fill="${c}"/><rect x="130" y="98" width="6" height="6" fill="${c}"/>
          <text x="100" y="75" text-anchor="middle" fill="${ink}" font-size="11" font-weight="700">${p.maxCurrentA || 45}A 4in1</text>
        `;
      }
    } else if (catId === "power") {
      const c = "var(--c-power, #db2777)";
      inner = `
        <rect x="52" y="38" width="96" height="68" rx="2" fill="${fill1}" stroke="${c}" stroke-width="2.4"/>
        <rect x="34" y="58" width="18" height="28" rx="2" fill="${c}"/>
        <rect x="70" y="50" width="26" height="16" rx="1" fill="${fill2}" stroke="${stroke}" stroke-width="1.4"/>
        <rect x="104" y="50" width="26" height="16" rx="1" fill="${fill2}" stroke="${c}" stroke-width="1.4"/>
        <text x="100" y="92" text-anchor="middle" fill="${ink}" font-size="11" font-weight="700">PDB ${(p.becOutputs || ["5V"]).join("/")}</text>
      `;
    } else if (catId === "fc") {
      const c = "var(--c-fc, #16a34a)";
      inner = `
        <rect x="56" y="32" width="88" height="72" rx="2" fill="${fill1}" stroke="${c}" stroke-width="2.4"/>
        <rect x="80" y="50" width="40" height="36" rx="2" fill="${c}" fill-opacity="0.18" stroke="${c}" stroke-width="1.6"/>
        <rect x="62" y="38" width="5" height="5" fill="${stroke}"/><rect x="133" y="38" width="5" height="5" fill="${stroke}"/>
        <rect x="62" y="93" width="5" height="5" fill="${stroke}"/><rect x="133" y="93" width="5" height="5" fill="${stroke}"/>
        <text x="100" y="72" text-anchor="middle" fill="${ink}" font-size="10.5" font-weight="700">${p.requiresPmu ? "PX4" : "MCU"}</text>
        <text x="100" y="126" text-anchor="middle" fill="${ink}" font-size="11" font-weight="700">${p.maxMotorChannels || 4}CH FC</text>
      `;
    } else if (catId === "battery") {
      const c = "var(--c-battery, #eab308)";
      inner = `
        <rect x="44" y="42" width="108" height="60" rx="2" fill="${fill1}" stroke="${c}" stroke-width="2.6"/>
        <rect x="44" y="42" width="108" height="14" fill="${c}" fill-opacity="0.24"/>
        <rect x="152" y="58" width="14" height="28" rx="1" fill="${c}" stroke="${stroke}" stroke-width="1.4"/>
        <text x="98" y="74" text-anchor="middle" fill="${ink}" font-size="13.5" font-weight="700">${p.cells || 4}S LiPo</text>
        <text x="98" y="92" text-anchor="middle" fill="${stroke}" font-size="10.5" font-weight="600">${(p.capacityMah || 4500).toLocaleString()}mAh</text>
      `;
    } else if (catId === "nav") {
      const c = "var(--c-nav, #0d9488)";
      inner = p.hasGps
        ? `
          <polygon points="100,28 128,42 128,74 100,88 72,74 72,42" fill="${fill1}" stroke="${c}" stroke-width="2.4"/>
          <circle cx="100" cy="58" r="13" fill="${c}" fill-opacity="0.2" stroke="${c}" stroke-width="1.5"/>
          <line x1="100" y1="88" x2="100" y2="118" stroke="${stroke}" stroke-width="4.5"/>
          <rect x="84" y="116" width="32" height="7" rx="1" fill="${fill2}" stroke="${stroke}" stroke-width="1.4"/>
          <text x="100" y="62" text-anchor="middle" fill="${ink}" font-size="10.5" font-weight="700">${p.hasRtk ? "RTK" : "GPS"}</text>
        `
        : `
          <rect x="64" y="52" width="72" height="44" rx="2" fill="${fill1}" stroke="${c}" stroke-width="2.2"/>
          <line x1="80" y1="52" x2="66" y2="24" stroke="${stroke}" stroke-width="2.5"/>
          <line x1="120" y1="52" x2="134" y2="24" stroke="${stroke}" stroke-width="2.5"/>
          <text x="100" y="78" text-anchor="middle" fill="${ink}" font-size="11" font-weight="700">ELRS RX</text>
        `;
    } else {
      const c = "var(--c-payload, #9333ea)";
      inner = `
        <rect x="58" y="42" width="84" height="58" rx="3" fill="${fill1}" stroke="${c}" stroke-width="2.4"/>
        <rect x="58" y="42" width="84" height="12" fill="${c}" fill-opacity="0.18"/>
        <polygon points="100,52 117,62 117,82 100,92 83,82 83,62" fill="${fill2}" stroke="${c}" stroke-width="2"/>
        <circle cx="100" cy="72" r="7" fill="${c}"/>
      `;
    }

    const gridLine = "var(--thumb-grid, rgba(17, 24, 39, 0.06))";
    const bgGrid = `
      <g stroke="${gridLine}" stroke-width="1">
        <line x1="40" y1="0" x2="40" y2="144"/><line x1="80" y1="0" x2="80" y2="144"/>
        <line x1="120" y1="0" x2="120" y2="144"/><line x1="160" y1="0" x2="160" y2="144"/>
        <line x1="0" y1="36" x2="200" y2="36"/><line x1="0" y1="72" x2="200" y2="72"/>
        <line x1="0" y1="108" x2="200" y2="108"/>
      </g>
    `;

    return `<svg viewBox="0 0 200 144" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;border-radius:2px;background:${bg};font-family:var(--mono,monospace);">
      ${bgGrid}
      ${inner}
    </svg>`;
  }

  function getCategoryIconSvg(catId) {
    const attrs =
      'viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"';
    switch (catId) {
      case "frame":
        return `<svg ${attrs}><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/><circle cx="5" cy="5" r="2.2"/><circle cx="19" cy="5" r="2.2"/><circle cx="5" cy="19" r="2.2"/><circle cx="19" cy="19" r="2.2"/><rect x="9.5" y="9.5" width="5" height="5" rx="0.8" fill="currentColor" fill-opacity="0.22"/></svg>`;
      case "motor":
        return `<svg ${attrs}><line x1="12" y1="3" x2="12" y2="6.5"/><rect x="6" y="6.5" width="12" height="11" rx="2"/><line x1="6" y1="11.5" x2="18" y2="11.5"/><line x1="9.5" y1="11.5" x2="9.5" y2="17.5"/><line x1="14.5" y1="11.5" x2="14.5" y2="17.5"/><line x1="8" y1="20.5" x2="16" y2="20.5"/></svg>`;
      case "prop":
        return `<svg ${attrs}><circle cx="12" cy="12" r="2.1" fill="currentColor" fill-opacity="0.25"/><path d="M12 9.9 C10.4 7.1 10.6 3.8 12 3.2 C13.4 3.8 13.6 7.1 12 9.9 Z"/><path d="M13.8 13.1 C16.9 12.9 19.6 14.6 19.6 16.1 C18.5 17.1 15.5 15.7 13.8 13.1 Z"/><path d="M10.2 13.1 C8.5 15.7 5.5 17.1 4.4 16.1 C4.4 14.6 7.1 12.9 10.2 13.1 Z"/></svg>`;
      case "esc":
        return `<svg ${attrs}><rect x="5" y="5" width="14" height="14" rx="2"/><rect x="8.5" y="8.5" width="7" height="7" rx="0.8" fill="currentColor" fill-opacity="0.2"/><line x1="9" y1="2.5" x2="9" y2="5"/><line x1="15" y1="2.5" x2="15" y2="5"/><line x1="9" y1="19" x2="9" y2="21.5"/><line x1="15" y1="19" x2="15" y2="21.5"/></svg>`;
      case "power":
        return `<svg ${attrs}><rect x="4" y="4.5" width="16" height="15" rx="2"/><polyline points="13 7.5 9.5 12.5 12.5 12.5 11 16.5"/></svg>`;
      case "fc":
        return `<svg ${attrs}><rect x="6" y="6" width="12" height="12" rx="1.8"/><circle cx="12" cy="12" r="2.2"/><line x1="9" y1="2.5" x2="9" y2="6"/><line x1="15" y1="2.5" x2="15" y2="6"/><line x1="9" y1="18" x2="9" y2="21.5"/><line x1="15" y1="18" x2="15" y2="21.5"/><line x1="2.5" y1="9" x2="6" y2="9"/><line x1="2.5" y1="15" x2="6" y2="15"/><line x1="18" y1="9" x2="21.5" y2="9"/><line x1="18" y1="15" x2="21.5" y2="15"/></svg>`;
      case "battery":
        return `<svg ${attrs}><rect x="3" y="7" width="16" height="10" rx="1.8"/><line x1="21" y1="10" x2="21" y2="14"/><polyline points="12 9.2 9.8 12.2 12.2 12.2 10.6 14.8"/></svg>`;
      case "nav":
        return `<svg ${attrs}><circle cx="12" cy="13" r="3.2"/><line x1="12" y1="16.2" x2="12" y2="20.5"/><line x1="8.5" y1="20.5" x2="15.5" y2="20.5"/><path d="M7.5 8.5a6.5 6.5 0 0 1 9 0"/><path d="M4.8 5.8a10.2 10.2 0 0 1 14.4 0"/></svg>`;
      case "payload":
        return `<svg ${attrs}><path d="M4 8.5h3l1.5-2h7l1.5 2h3a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5z"/><circle cx="12" cy="13.8" r="3.3"/></svg>`;
      default:
        return `<svg ${attrs}><rect x="5" y="5" width="14" height="14" rx="2"/></svg>`;
    }
  }

  const exported = { getPartIllustrationSvg, getCategoryIconSvg };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.AEROBUILD_THUMBS = exported;
})(typeof window !== "undefined" ? window : globalThis);
