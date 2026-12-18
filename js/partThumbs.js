(function (root) {
  function getPartIllustrationSvg(catId, part, size) {
    const p = part || {};
    const w = size || 200;
    const h = Math.round(w * 0.72);
    let inner = "";

    if (catId === "frame") {
      const layout = p.layoutType || "quad_x";
      if (layout === "quad_deadcat") {
        inner = `
          <line x1="100" y1="72" x2="38" y2="38" stroke="#64748b" stroke-width="7" stroke-linecap="round"/>
          <line x1="100" y1="72" x2="162" y2="38" stroke="#64748b" stroke-width="7" stroke-linecap="round"/>
          <line x1="100" y1="72" x2="54" y2="114" stroke="#64748b" stroke-width="7" stroke-linecap="round"/>
          <line x1="100" y1="72" x2="146" y2="114" stroke="#64748b" stroke-width="7" stroke-linecap="round"/>
          <path d="M100 50 L62 12 L138 12 Z" fill="rgba(34,197,94,0.22)" stroke="#22c55e" stroke-dasharray="3 2"/>
        `;
      } else if (layout === "hexa_6") {
        const angles = [0, 60, 120, 180, 240, 300];
        inner = angles
          .map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x2 = Math.round(100 + Math.cos(rad) * 55);
            const y2 = Math.round(72 + Math.sin(rad) * 52);
            return `<line x1="100" y1="72" x2="${x2}" y2="${y2}" stroke="#64748b" stroke-width="6" stroke-linecap="round"/>
                    <circle cx="${x2}" cy="${y2}" r="7" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>`;
          })
          .join("");
      } else if (layout === "octa_8") {
        for (let i = 0; i < 8; i++) {
          const rad = ((i * 45) * Math.PI) / 180;
          const x2 = Math.round(100 + Math.cos(rad) * 56);
          const y2 = Math.round(72 + Math.sin(rad) * 52);
          inner += `<line x1="100" y1="72" x2="${x2}" y2="${y2}" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>
                    <circle cx="${x2}" cy="${y2}" r="6" fill="#0f172a" stroke="#38bdf8" stroke-width="1.8"/>`;
        }
      } else if (layout === "coax_y6") {
        [-55, 55, 180].forEach((deg) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          const x2 = Math.round(100 + Math.cos(rad) * 54);
          const y2 = Math.round(72 + Math.sin(rad) * 52);
          inner += `<line x1="100" y1="72" x2="${x2}" y2="${y2}" stroke="#64748b" stroke-width="7" stroke-linecap="round"/>
                    <circle cx="${x2}" cy="${y2}" r="11" fill="none" stroke="#c084fc" stroke-width="2" stroke-dasharray="3 2"/>
                    <circle cx="${x2}" cy="${y2}" r="6" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>`;
        });
      } else {
        const isX8 = layout === "coax_x8";
        [
          [48, 28],
          [152, 28],
          [48, 116],
          [152, 116]
        ].forEach(([x2, y2]) => {
          inner += `<line x1="100" y1="72" x2="${x2}" y2="${y2}" stroke="#64748b" stroke-width="7" stroke-linecap="round"/>
                    ${isX8 ? `<circle cx="${x2}" cy="${y2}" r="11" fill="none" stroke="#c084fc" stroke-width="2" stroke-dasharray="3 2"/>` : ""}
                    <circle cx="${x2}" cy="${y2}" r="7" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>`;
        });
      }
      inner += `<rect x="80" y="50" width="40" height="44" rx="7" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>`;
    } else if (catId === "motor") {
      inner = `
        <rect x="94" y="22" width="12" height="22" rx="2" fill="#cbd5e1"/>
        <rect x="64" y="42" width="72" height="42" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="2.2"/>
        <rect x="70" y="84" width="60" height="22" rx="4" fill="#b45309" stroke="#f59e0b" stroke-width="1.5"/>
        <line x1="78" y1="86" x2="78" y2="104" stroke="#fbbf24" stroke-width="2"/>
        <line x1="90" y1="86" x2="90" y2="104" stroke="#fbbf24" stroke-width="2"/>
        <line x1="110" y1="86" x2="110" y2="104" stroke="#fbbf24" stroke-width="2"/>
        <line x1="122" y1="86" x2="122" y2="104" stroke="#fbbf24" stroke-width="2"/>
        <rect x="54" y="106" width="92" height="10" rx="4" fill="#475569"/>
        <text x="100" y="67" text-anchor="middle" fill="#e2e8f0" font-size="11" font-weight="700">${p.mountPattern || 16}mm</text>
      `;
    } else if (catId === "prop") {
      const blades = p.blades || 2;
      inner = `
        <circle cx="100" cy="72" r="46" fill="rgba(56,189,248,0.08)" stroke="#38bdf8" stroke-dasharray="4 3"/>
        <ellipse cx="64" cy="72" rx="34" ry="8" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
        <ellipse cx="136" cy="72" rx="34" ry="8" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
        ${blades === 3 ? `<ellipse cx="100" cy="36" rx="8" ry="34" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>` : ""}
        <circle cx="100" cy="72" r="9" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
        <text x="100" y="128" text-anchor="middle" fill="#7dd3fc" font-size="11" font-weight="700">${p.diameterInch || 5}" · ${blades}엽</text>
      `;
    } else if (catId === "esc") {
      if (p.escType === "individual") {
        inner = `
          <line x1="36" y1="64" x2="62" y2="64" stroke="#ef4444" stroke-width="4"/>
          <line x1="36" y1="80" x2="62" y2="80" stroke="#94a3b8" stroke-width="4"/>
          <rect x="60" y="48" width="80" height="48" rx="8" fill="#0284c7" stroke="#7dd3fc" stroke-width="2"/>
          <line x1="140" y1="58" x2="166" y2="58" stroke="#38bdf8" stroke-width="3.5"/>
          <line x1="140" y1="72" x2="166" y2="72" stroke="#38bdf8" stroke-width="3.5"/>
          <line x1="140" y1="86" x2="166" y2="86" stroke="#38bdf8" stroke-width="3.5"/>
          <text x="100" y="76" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${p.maxCurrentA || 40}A ESC</text>
        `;
      } else {
        inner = `
          <rect x="60" y="34" width="80" height="76" rx="8" fill="#0f172a" stroke="#22c55e" stroke-width="2.2"/>
          <rect x="74" y="48" width="52" height="48" rx="4" fill="#1e293b" stroke="#38bdf8"/>
          <circle cx="68" cy="42" r="3" fill="#22c55e"/><circle cx="132" cy="42" r="3" fill="#22c55e"/>
          <circle cx="68" cy="102" r="3" fill="#22c55e"/><circle cx="132" cy="102" r="3" fill="#22c55e"/>
          <text x="100" y="76" text-anchor="middle" fill="#7dd3fc" font-size="11" font-weight="700">4-in-1 ${p.maxCurrentA || 45}A</text>
        `;
      }
    } else if (catId === "power") {
      inner = `
        <rect x="52" y="38" width="96" height="68" rx="8" fill="#1e293b" stroke="#eab308" stroke-width="2.2"/>
        <rect x="34" y="58" width="22" height="28" rx="3" fill="#eab308"/>
        <rect x="72" y="52" width="26" height="16" rx="3" fill="#0f172a" stroke="#facc15"/>
        <rect x="106" y="52" width="26" height="16" rx="3" fill="#0f172a" stroke="#38bdf8"/>
        <text x="100" y="92" text-anchor="middle" fill="#fde047" font-size="10.5" font-weight="700">PDB · ${(p.becOutputs || ["5V"]).join("/")}</text>
      `;
    } else if (catId === "fc") {
      inner = `
        <rect x="56" y="34" width="88" height="76" rx="8" fill="#0f172a" stroke="#34d399" stroke-width="2.2"/>
        <rect x="82" y="54" width="36" height="36" rx="4" fill="#334155" stroke="#94a3b8"/>
        <text x="100" y="76" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${p.requiresPmu ? "PX4" : "MCU"}</text>
        <text x="100" y="128" text-anchor="middle" fill="#6ee7b7" font-size="10.5" font-weight="700">${p.maxMotorChannels || 4}CH FC</text>
      `;
    } else if (catId === "battery") {
      inner = `
        <rect x="46" y="42" width="108" height="60" rx="8" fill="#1e293b" stroke="#facc15" stroke-width="2.4"/>
        <rect x="154" y="58" width="14" height="28" rx="3" fill="#eab308"/>
        <text x="100" y="69" text-anchor="middle" fill="#fde047" font-size="14" font-weight="800">${p.cells || 4}S LiPo</text>
        <text x="100" y="88" text-anchor="middle" fill="#cbd5e1" font-size="10.5">${(p.capacityMah || 4500).toLocaleString()}mAh</text>
      `;
    } else if (catId === "nav") {
      inner = p.hasGps
        ? `
          <circle cx="100" cy="64" r="32" fill="#0f172a" stroke="#34d399" stroke-width="2.2"/>
          <circle cx="100" cy="64" r="14" fill="rgba(52,211,153,0.18)" stroke="#6ee7b7"/>
          <line x1="100" y1="96" x2="100" y2="118" stroke="#94a3b8" stroke-width="4"/>
          <text x="100" y="68" text-anchor="middle" fill="#6ee7b7" font-size="11" font-weight="700">${p.hasRtk ? "RTK" : "GPS"}</text>
        `
        : `
          <rect x="64" y="50" width="72" height="44" rx="6" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
          <line x1="80" y1="50" x2="68" y2="26" stroke="#94a3b8" stroke-width="2.5"/>
          <line x1="120" y1="50" x2="132" y2="26" stroke="#94a3b8" stroke-width="2.5"/>
          <text x="100" y="76" text-anchor="middle" fill="#7dd3fc" font-size="11" font-weight="700">ELRS RX</text>
        `;
    } else {
      inner = `
        <rect x="62" y="42" width="76" height="58" rx="10" fill="#1e293b" stroke="#a78bfa" stroke-width="2.2"/>
        <circle cx="100" cy="71" r="17" fill="#0f172a" stroke="#c4b5fd" stroke-width="2"/>
        <circle cx="100" cy="71" r="7" fill="#8b5cf6"/>
      `;
    }

    return `<svg viewBox="0 0 200 144" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;border-radius:3px;background:var(--thumb-bg, #1e2632);">
      ${inner}
    </svg>`;
  }

  const exported = { getPartIllustrationSvg };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  root.AEROBUILD_THUMBS = exported;
})(typeof window !== "undefined" ? window : globalThis);
