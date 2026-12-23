(function (root) {
  let renderer = null;
  let scene = null;
  let camera = null;
  let droneGroup = null;
  let gridHelper = null;
  let gridSpec = { size: 12, divisions: 24 };
  let hemiLight = null;
  let frontArrow = null;
  let rotorGroups = [];
  let animId = null;
  let currentContainer = null;
  let resizeObserver = null;
  let lastViewportW = 0;
  let lastViewportH = 0;
  let isSpinning = true;
  let webglFailed = false;
  let highlightedCat = null;
  let onPartClickCallback = null;
  let overlayOptions = { showCg: true, showBounds: true };
  let lastRenderContainer = null;
  let lastEvalResult = null;
  let lastRenderOptions = null;
  let lastDimColor = null;

  const camState = {
    theta: 0.68,
    phi: 0.92,
    radius: 8.2,
    dragging: false,
    lastX: 0,
    lastY: 0,
    downX: 0,
    downY: 0
  };

  const DEFAULT_COLORS = {
    viewerBg: "#f2f0eb",
    gridMajor: "#c3c8d0",
    gridMinor: "#dcdfe4",
    hemiSky: "#ffffff",
    hemiGround: "#b9b3a6",
    frame: "#526071",
    motor: "#c85a24",
    prop: "#1d84b5",
    esc: "#4e52a6",
    power: "#b83b6d",
    fc: "#23864b",
    battery: "#9e7410",
    nav: "#1b7f8c",
    payload: "#7c49a8",
    coax: "#6cb8dc",
    custom: "#2563eb",
    err: "#c81e1e",
    warn: "#b45309",
    cg: "#c026d3",
    bounds: "#475569",
    edge: "#1e293b"
  };

  function readCssVar(styles, name, fallback) {
    if (!styles) return fallback;
    const val = styles.getPropertyValue(name);
    return val && val.trim() ? val.trim() : fallback;
  }

  function toThreeColor(THREE, cssStr, fallback) {
    try {
      return new THREE.Color(cssStr || fallback);
    } catch (_) {
      return new THREE.Color(fallback);
    }
  }

  function getThemeColors(THREE) {
    const styles =
      typeof window !== "undefined" && window.getComputedStyle
        ? window.getComputedStyle(document.documentElement)
        : null;
    const isDark =
      typeof document !== "undefined" &&
      document.documentElement &&
      document.documentElement.getAttribute("data-theme") === "dark";

    return {
      isDark,
      viewerBg: toThreeColor(THREE, readCssVar(styles, "--viewer-bg", DEFAULT_COLORS.viewerBg), DEFAULT_COLORS.viewerBg),
      gridMajor: toThreeColor(THREE, readCssVar(styles, "--viewer-grid-major", DEFAULT_COLORS.gridMajor), DEFAULT_COLORS.gridMajor),
      gridMinor: toThreeColor(THREE, readCssVar(styles, "--viewer-grid-minor", DEFAULT_COLORS.gridMinor), DEFAULT_COLORS.gridMinor),
      hemiSky: toThreeColor(THREE, readCssVar(styles, "--viewer-hemi-sky", DEFAULT_COLORS.hemiSky), DEFAULT_COLORS.hemiSky),
      hemiGround: toThreeColor(THREE, readCssVar(styles, "--viewer-hemi-ground", DEFAULT_COLORS.hemiGround), DEFAULT_COLORS.hemiGround),
      frame: toThreeColor(THREE, readCssVar(styles, "--c-frame", DEFAULT_COLORS.frame), DEFAULT_COLORS.frame),
      motor: toThreeColor(THREE, readCssVar(styles, "--c-motor", DEFAULT_COLORS.motor), DEFAULT_COLORS.motor),
      prop: toThreeColor(THREE, readCssVar(styles, "--c-prop", DEFAULT_COLORS.prop), DEFAULT_COLORS.prop),
      esc: toThreeColor(THREE, readCssVar(styles, "--c-esc", DEFAULT_COLORS.esc), DEFAULT_COLORS.esc),
      power: toThreeColor(THREE, readCssVar(styles, "--c-power", DEFAULT_COLORS.power), DEFAULT_COLORS.power),
      fc: toThreeColor(THREE, readCssVar(styles, "--c-fc", DEFAULT_COLORS.fc), DEFAULT_COLORS.fc),
      battery: toThreeColor(THREE, readCssVar(styles, "--c-battery", DEFAULT_COLORS.battery), DEFAULT_COLORS.battery),
      nav: toThreeColor(THREE, readCssVar(styles, "--c-nav", DEFAULT_COLORS.nav), DEFAULT_COLORS.nav),
      payload: toThreeColor(THREE, readCssVar(styles, "--c-payload", DEFAULT_COLORS.payload), DEFAULT_COLORS.payload),
      coax: toThreeColor(THREE, readCssVar(styles, "--c-coax", DEFAULT_COLORS.coax), DEFAULT_COLORS.coax),
      custom: toThreeColor(THREE, readCssVar(styles, "--c-custom", DEFAULT_COLORS.custom), DEFAULT_COLORS.custom),
      err: toThreeColor(THREE, readCssVar(styles, "--c-err", DEFAULT_COLORS.err), DEFAULT_COLORS.err),
      warn: toThreeColor(THREE, readCssVar(styles, "--warn", DEFAULT_COLORS.warn), DEFAULT_COLORS.warn),
      cg: toThreeColor(THREE, readCssVar(styles, "--c-cg", DEFAULT_COLORS.cg), DEFAULT_COLORS.cg),
      bounds: toThreeColor(THREE, readCssVar(styles, "--c-bounds", DEFAULT_COLORS.bounds), DEFAULT_COLORS.bounds),
      edge: toThreeColor(THREE, readCssVar(styles, "--c-edge", DEFAULT_COLORS.edge), DEFAULT_COLORS.edge)
    };
  }

  function makeFlatMat(THREE, color, extra) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
      roughness: 0.84,
      metalness: 0.06,
      ...(extra || {})
    });
    mat.userData.origColor = mat.color.clone();
    return mat;
  }

  function addTechEdges(THREE, mesh, edgeColor, opacity) {
    if (!mesh || !mesh.geometry) return mesh;
    const eGeo = new THREE.EdgesGeometry(mesh.geometry, 28);
    const eMat = new THREE.LineBasicMaterial({
      color: edgeColor,
      transparent: true,
      opacity: typeof opacity === "number" ? opacity : 0.26
    });
    const line = new THREE.LineSegments(eGeo, eMat);
    line.userData.isEdge = true;
    line.userData.baseOpacity = eMat.opacity;
    mesh.add(line);
    return mesh;
  }

  function tagCat(obj, catId) {
    if (!obj) return obj;
    obj.userData.catId = catId;
    if (obj.traverse) {
      obj.traverse((child) => {
        child.userData.catId = catId;
      });
    }
    return obj;
  }

  function getArmPoints(frame) {
    const reach = frame ? 1.85 * (frame.svgScale || 0.9) : 1.7;
    const layout = frame ? frame.layoutType : "quad_x";

    if (layout === "quad_deadcat") {
      return [
        { x: -reach * 1.18, z: -reach * 0.68, cw: true },
        { x: reach * 1.18, z: -reach * 0.68, cw: false },
        { x: -reach * 0.86, z: reach * 1.05, cw: false },
        { x: reach * 0.86, z: reach * 1.05, cw: true }
      ];
    }
    if (layout === "coax_y6") {
      return [-55, 55, 180].map((deg, idx) => {
        const rad = ((deg - 90) * Math.PI) / 180;
        return {
          x: Math.cos(rad) * reach * 1.08,
          z: Math.sin(rad) * reach * 1.08,
          cw: idx % 2 === 0
        };
      });
    }
    if (layout === "hexa_6") {
      return [-60, 0, 60, 120, 180, -120].map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        return {
          x: Math.cos(rad) * reach * 1.08,
          z: Math.sin(rad) * reach * 1.08,
          cw: idx % 2 === 0
        };
      });
    }
    if (layout === "octa_8") {
      const pts = [];
      for (let i = 0; i < 8; i++) {
        const rad = (((i * 45 + 22.5) - 90) * Math.PI) / 180;
        pts.push({
          x: Math.cos(rad) * reach * 1.14,
          z: Math.sin(rad) * reach * 1.14,
          cw: i % 2 === 0
        });
      }
      return pts;
    }

    const d = reach * 0.92;
    return [
      { x: -d, z: -d, cw: true },
      { x: d, z: -d, cw: false },
      { x: -d, z: d, cw: false },
      { x: d, z: d, cw: true }
    ];
  }

  function updateCameraTransform() {
    if (!camera) return;
    const { theta, phi, radius } = camState;
    const sinPhi = Math.sin(phi);
    const ty = typeof camState.targetY === "number" ? camState.targetY : 0.1;
    camera.position.set(
      radius * sinPhi * Math.sin(theta),
      ty + radius * Math.cos(phi),
      radius * sinPhi * Math.cos(theta)
    );
    camera.lookAt(0, ty, 0);
  }

  function applyTheme() {
    if (!renderer || !scene || typeof root.THREE === "undefined") return;
    if (lastRenderContainer && lastEvalResult) {
      render3D(lastRenderContainer, lastEvalResult, lastRenderOptions || {});
      return;
    }
    const THREE = root.THREE;
    const palette = getThemeColors(THREE);
    lastDimColor = palette.frame;

    renderer.setClearColor(palette.viewerBg, 1);

    if (hemiLight) {
      hemiLight.color.copy(palette.hemiSky);
      hemiLight.groundColor.copy(palette.hemiGround);
    }

    rebuildFloorGrid(THREE, palette);

    if (frontArrow && frontArrow.material) {
      frontArrow.material.color.copy(palette.prop);
    }

    if (camera) {
      renderer.render(scene, camera);
    }
  }

  function applyHighlightToScene() {
    if (!droneGroup) return;
    droneGroup.traverse((child) => {
      if (child.userData && child.userData.isEdge && child.material) {
        const baseOp = typeof child.userData.baseOpacity === "number" ? child.userData.baseOpacity : 0.24;
        const isMatch = highlightedCat && child.userData.catId === highlightedCat;
        child.material.opacity = highlightedCat ? (isMatch ? Math.min(0.65, baseOp + 0.25) : baseOp * 0.45) : baseOp;
        return;
      }
      if (!child.isMesh || !child.material) return;
      const mat = child.material;
      const catId = child.userData ? child.userData.catId : null;
      const isMatch = highlightedCat && catId === highlightedCat;

      if (mat.userData && mat.userData.origColor && mat.color) {
        if (!highlightedCat) {
          mat.color.copy(mat.userData.origColor);
        } else if (isMatch) {
          mat.color.copy(mat.userData.origColor);
        } else if (catId && lastDimColor) {
          mat.color.copy(mat.userData.origColor).lerp(lastDimColor, 0.42);
        }
      }

      if (mat.emissive && typeof mat.emissive.copy === "function") {
        if (isMatch) {
          mat.emissive.copy(mat.color);
          mat.emissiveIntensity = 0.36;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      } else if (mat.transparent && typeof child.userData.baseOpacity === "number") {
        mat.opacity = !highlightedCat
          ? child.userData.baseOpacity
          : isMatch
            ? Math.min(0.95, child.userData.baseOpacity + 0.32)
            : child.userData.baseOpacity * 0.45;
      }
    });
  }

  function setHighlightCategory(catId) {
    highlightedCat = catId || null;
    applyHighlightToScene();
    if (renderer && scene && camera) {
      renderer.render(scene, camera);
    }
  }

  function syncRendererSize() {
    if (!renderer || !camera || !currentContainer) return;
    const rect = currentContainer.getBoundingClientRect();
    const w = Math.round(rect.width || currentContainer.clientWidth || 0);
    const h = Math.round(rect.height || currentContainer.clientHeight || 430);
    if (w < 50 || h < 50) return;
    if (w === lastViewportW && h === lastViewportH) return;

    lastViewportW = w;
    lastViewportH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (scene) {
      renderer.render(scene, camera);
    }
  }

  function ensureScene(container) {
    if (webglFailed || typeof root.THREE === "undefined") return false;
    if (renderer && currentContainer === container && container.contains(renderer.domElement)) {
      syncRendererSize();
      return true;
    }

    try {
      const THREE = root.THREE;
      const palette = getThemeColors(THREE);
      const rect = container.getBoundingClientRect();
      const width = Math.max(260, Math.round(rect.width || container.clientWidth || 560));
      const height = Math.max(320, Math.round(rect.height || container.clientHeight || 430));

      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      renderer.setClearColor(palette.viewerBg, 1);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      lastViewportW = width;
      lastViewportH = height;
      updateCameraTransform();

      hemiLight = new THREE.HemisphereLight(palette.hemiSky, palette.hemiGround, 0.92);
      scene.add(hemiLight);

      const dir1 = new THREE.DirectionalLight(0xffffff, 0.9);
      dir1.position.set(5, 9, 6);
      scene.add(dir1);

      const dir2 = new THREE.DirectionalLight(0xcbd5e1, 0.35);
      dir2.position.set(-6, 3, -5);
      scene.add(dir2);

      rebuildFloorGrid(THREE, palette);

      // Front arrow marker on grid (-Z is front)
      const arrowGeo = new THREE.ConeGeometry(0.18, 0.42, 3);
      arrowGeo.rotateX(-Math.PI / 2);
      const arrowMat = new THREE.MeshBasicMaterial({ color: palette.prop });
      frontArrow = new THREE.Mesh(arrowGeo, arrowMat);
      frontArrow.position.set(0, -0.82, -3.55);
      scene.add(frontArrow);

      droneGroup = new THREE.Group();
      scene.add(droneGroup);

      container.innerHTML = "";
      container.appendChild(renderer.domElement);
      currentContainer = container;

      const dom = renderer.domElement;
      dom.style.display = "block";
      dom.style.width = "100%";
      dom.style.height = "100%";
      dom.style.borderRadius = "2px";
      dom.style.cursor = "grab";
      dom.style.touchAction = "none";
      dom.style.userSelect = "none";
      dom.style.webkitUserSelect = "none";

      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => syncRendererSize());
        resizeObserver.observe(container);
      } else {
        window.addEventListener("resize", syncRendererSize);
      }

      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();

      function pickPartCategory(clientX, clientY) {
        if (!droneGroup || !camera || !dom) return null;
        const r = dom.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return null;
        pointerNdc.x = ((clientX - r.left) / r.width) * 2 - 1;
        pointerNdc.y = -((clientY - r.top) / r.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(droneGroup.children, true);
        for (const h of hits) {
          if (!h.object || !h.object.isMesh || (h.object.userData && h.object.userData.isEdge)) continue;
          const catId = h.object.userData ? h.object.userData.catId : null;
          if (catId) return catId;
        }
        return null;
      }

      const activePointers = new Map();
      let lastPinchDist = 0;
      let didPinch = false;

      function getPinchDist() {
        if (activePointers.size < 2) return 0;
        const pts = Array.from(activePointers.values());
        return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }

      dom.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try {
          if (dom.setPointerCapture) dom.setPointerCapture(e.pointerId);
        } catch (_) {}

        if (activePointers.size === 1) {
          camState.dragging = true;
          didPinch = false;
          lastPinchDist = 0;
          camState.lastX = e.clientX;
          camState.lastY = e.clientY;
          camState.downX = e.clientX;
          camState.downY = e.clientY;
          dom.style.cursor = "grabbing";
        } else {
          camState.dragging = false;
          didPinch = true;
          lastPinchDist = getPinchDist();
        }
      });

      dom.addEventListener("pointermove", (e) => {
        if (!activePointers.has(e.pointerId)) {
          if (e.pointerType === "mouse" && activePointers.size === 0) {
            const cat = pickPartCategory(e.clientX, e.clientY);
            dom.style.cursor = cat ? "pointer" : "grab";
          }
          return;
        }
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activePointers.size >= 2) {
          const dist = getPinchDist();
          if (lastPinchDist > 0 && dist > 0) {
            camState.radius = Math.max(4.5, Math.min(14, camState.radius * (lastPinchDist / dist)));
            updateCameraTransform();
          }
          lastPinchDist = dist;
        } else if (camState.dragging) {
          const dx = e.clientX - camState.lastX;
          const dy = e.clientY - camState.lastY;
          camState.lastX = e.clientX;
          camState.lastY = e.clientY;
          const rotSpeed = e.pointerType === "touch" ? 0.012 : 0.01;
          camState.theta -= dx * rotSpeed;
          camState.phi = Math.max(0.12, Math.min(1.52, camState.phi - dy * rotSpeed));
          updateCameraTransform();
        }
      });

      function endPointer(e, isUp) {
        if (!activePointers.has(e.pointerId)) return;
        if (isUp && !didPinch && activePointers.size === 1) {
          const moved = Math.hypot(e.clientX - camState.downX, e.clientY - camState.downY);
          if (moved <= 6 && typeof onPartClickCallback === "function") {
            const cat = pickPartCategory(e.clientX, e.clientY);
            if (cat) onPartClickCallback(cat);
          }
        }
        activePointers.delete(e.pointerId);
        try {
          if (dom.hasPointerCapture && dom.hasPointerCapture(e.pointerId)) {
            dom.releasePointerCapture(e.pointerId);
          }
        } catch (_) {}

        if (activePointers.size === 1) {
          const rem = activePointers.values().next().value;
          camState.lastX = rem.x;
          camState.lastY = rem.y;
          camState.dragging = true;
          lastPinchDist = 0;
        } else if (activePointers.size >= 2) {
          lastPinchDist = getPinchDist();
        } else {
          camState.dragging = false;
          lastPinchDist = 0;
          didPinch = false;
          dom.style.cursor = "grab";
        }
      }

      dom.addEventListener("pointerup", (e) => endPointer(e, true));
      dom.addEventListener("pointercancel", (e) => endPointer(e, false));
      dom.addEventListener("lostpointercapture", (e) => endPointer(e, false));

      const blockTouchDefault = (e) => {
        if (e.cancelable) e.preventDefault();
      };
      dom.addEventListener("touchstart", blockTouchDefault, { passive: false });
      dom.addEventListener("touchmove", blockTouchDefault, { passive: false });

      dom.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          camState.radius = Math.max(4.5, Math.min(14, camState.radius + e.deltaY * 0.005));
          updateCameraTransform();
        },
        { passive: false }
      );

      if (!animId) {
        const tick = () => {
          animId = requestAnimationFrame(tick);
          if (isSpinning) {
            rotorGroups.forEach((rg) => {
              rg.mesh.rotation.y += rg.cw ? 0.24 : -0.24;
            });
          }
          if (renderer && scene && camera) {
            renderer.render(scene, camera);
          }
        };
        tick();
      }
      return true;
    } catch (_) {
      webglFailed = true;
      return false;
    }
  }

  function createRotorMesh(THREE, prop, propRadius, isErr, isCoaxLower, palette, spinning, cw) {
    const group = new THREE.Group();
    const rotorColor = isErr ? palette.err : isCoaxLower ? palette.coax : palette.prop;
    const spinActive = spinning !== false;

    // Low-poly 16-sided swept rotor ring & disc (clearer blades when stopped)
    const ringOpacity = isErr ? 0.65 : spinActive ? 0.5 : 0.24;
    const ringGeo = new THREE.RingGeometry(propRadius * 0.87, propRadius, 16);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: rotorColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: ringOpacity
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.userData.baseOpacity = ringOpacity;
    group.add(ringMesh);

    const discOpacity = isErr ? 0.22 : spinActive ? 0.08 : 0.03;
    const discGeo = new THREE.CircleGeometry(propRadius * 0.95, 16);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      color: rotorColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: discOpacity
    });
    const discMesh = new THREE.Mesh(discGeo, discMat);
    discMesh.userData.baseOpacity = discOpacity;
    group.add(discMesh);

    // Tapered pitched low-poly blades + hex spinner hub nut
    const blades = prop ? prop.blades : 2;
    const spinGroup = new THREE.Group();
    const bladeMat = makeFlatMat(THREE, rotorColor);
    const chordRoot = Math.max(0.036, Math.min(0.075, propRadius * 0.11));
    const chordTip = chordRoot * 0.52;
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0.02, -chordRoot * 0.45);
    bladeShape.lineTo(propRadius * 0.58, -chordRoot * 0.88);
    bladeShape.lineTo(propRadius * 0.96, -chordTip);
    bladeShape.lineTo(propRadius * 0.98, chordTip * 0.72);
    bladeShape.lineTo(propRadius * 0.58, chordRoot * 0.75);
    bladeShape.lineTo(0.02, chordRoot * 0.45);
    bladeShape.closePath();

    const baseBladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.022, bevelEnabled: false });
    baseBladeGeo.rotateX(Math.PI / 2);
    baseBladeGeo.translate(0, 0.011, 0);
    baseBladeGeo.rotateX(cw ? 0.14 : -0.14);

    for (let i = 0; i < blades; i++) {
      const bMesh = new THREE.Mesh(baseBladeGeo, bladeMat);
      bMesh.rotation.y = (i * Math.PI * 2) / blades;
      spinGroup.add(bMesh);
    }

    const hubMat = makeFlatMat(THREE, palette.frame);
    const spinnerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.052, 0.064, 6), hubMat);
    spinnerCap.position.y = 0.022;
    spinGroup.add(spinnerCap);

    group.add(spinGroup);
    tagCat(group, "prop");
    return { outer: group, spinner: spinGroup };
  }

  function rebuildFloorGrid(THREE, palette, floorY) {
    if (!scene) return;
    if (gridHelper) {
      scene.remove(gridHelper);
      if (gridHelper.geometry) gridHelper.geometry.dispose();
    }
    gridHelper = new THREE.GridHelper(gridSpec.size, gridSpec.divisions, palette.gridMajor, palette.gridMinor);
    gridHelper.position.y = typeof floorY === "number" ? floorY : -0.85;
    scene.add(gridHelper);
  }

  function clearGroup(grp) {
    while (grp.children.length > 0) {
      grp.remove(grp.children[0]);
    }
  }

  function render3D(container, evalResult, options) {
    const opts = options || {};
    lastRenderContainer = container;
    lastEvalResult = evalResult;
    lastRenderOptions = opts;
    isSpinning = opts.spin !== false && evalResult.errors.length === 0;

    if (!ensureScene(container)) {
      if (root.AEROBUILD_SVG) {
        root.AEROBUILD_SVG.renderDroneSvg(container, evalResult, opts);
      }
      return false;
    }

    const THREE = root.THREE;
    const palette = getThemeColors(THREE);
    lastDimColor = palette.frame;
    const edgeOpacity = palette.isDark ? 0.22 : 0.28;
    renderer.setClearColor(palette.viewerBg, 1);
    if (hemiLight) {
      hemiLight.color.copy(palette.hemiSky);
      hemiLight.groundColor.copy(palette.hemiGround);
    }
    if (frontArrow && frontArrow.material) {
      frontArrow.material.color.copy(palette.prop);
    }

    clearGroup(droneGroup);
    rotorGroups = [];

    const { frame, motor, prop, esc, power, fc, battery, nav, payload } = evalResult.selectedParts;
    const flags = evalResult.flags;
    if (!frame) return true;

    const isElecErr =
      flags.voltageMismatch || flags.currentOverload || flags.escChannelMismatch || flags.powerMissing;
    const isPropErr =
      flags.propCollision || flags.propMotorMismatch || flags.motorMountMismatch || flags.overpoweredTwr || flags.lowTwr;

    const wbMm = Math.max(80, Number(frame.wheelbaseMm) || 500);
    const isMicro =
      wbMm <= 200 || Boolean(evalResult.propGuard && evalResult.propGuard.mode === "integrated");
    const isRadialHub = frame.layoutType === "hexa_6" || frame.layoutType === "octa_8";
    const isIndustrial = wbMm >= 450 || isRadialHub || Boolean(frame.coaxial);
    const stackScale = isMicro ? 0.72 : 1;

    // 1. Frame: Scale-adaptive center plates / radial polygonal hubs & standoffs
    const plateMat = makeFlatMat(THREE, palette.frame);
    const pillarMat = makeFlatMat(THREE, palette.frame);

    if (isRadialHub) {
      const sides = frame.layoutType === "octa_8" ? 8 : 6;
      const hubR = wbMm >= 900 ? 0.88 : 0.74;
      const botPlate = tagCat(
        addTechEdges(THREE, new THREE.Mesh(new THREE.CylinderGeometry(hubR, hubR, 0.06, sides), plateMat), palette.edge, edgeOpacity),
        "frame"
      );
      botPlate.position.y = -0.06;
      droneGroup.add(botPlate);

      const topPlate = tagCat(
        addTechEdges(THREE, new THREE.Mesh(new THREE.CylinderGeometry(hubR * 0.9, hubR * 0.9, 0.05, sides), plateMat), palette.edge, edgeOpacity),
        "frame"
      );
      topPlate.position.y = 0.42;
      droneGroup.add(topPlate);

      for (let i = 0; i < sides; i++) {
        const ang = (i * Math.PI * 2) / sides;
        const pMesh = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.46, 6), pillarMat), "frame");
        pMesh.position.set(Math.cos(ang) * (hubR * 0.72), 0.18, Math.sin(ang) * (hubR * 0.72));
        droneGroup.add(pMesh);
      }
    } else {
      const plateW = isMicro ? 0.66 : isIndustrial ? 1.12 : 1.02;
      const plateD = isMicro ? 0.84 : isIndustrial ? 1.50 : 1.40;
      const botPlate = tagCat(
        addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(plateW, 0.06, plateD), plateMat), palette.edge, edgeOpacity),
        "frame"
      );
      botPlate.position.y = -0.06;
      droneGroup.add(botPlate);

      const topPlate = tagCat(
        addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(plateW * 0.91, 0.05, plateD * 0.93), plateMat), palette.edge, edgeOpacity),
        "frame"
      );
      topPlate.position.y = 0.42;
      droneGroup.add(topPlate);

      const sx = plateW * 0.37;
      const sz = plateD * 0.39;
      [
        [-sx, -sz],
        [sx, -sz],
        [-sx, sz],
        [sx, sz]
      ].forEach(([px, pz]) => {
        const pMesh = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.46, 6), pillarMat), "frame");
        pMesh.position.set(px, 0.18, pz);
        droneGroup.add(pMesh);
      });
    }

    // 2. Vertical Central Avionics Stack
    // PDB/Powerboard (--c-power)
    if (flags.powerExcluded) {
      const wMesh = tagCat(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(0.56 * stackScale, 0.06, 0.56 * stackScale)),
          new THREE.LineBasicMaterial({ color: flags.powerMissing ? palette.err : palette.custom })
        ),
        "power"
      );
      wMesh.position.y = 0.02;
      droneGroup.add(wMesh);
    } else if (power) {
      const pColor = isElecErr ? palette.err : palette.power;
      const pMat = makeFlatMat(THREE, pColor);
      const isMicroPwr = power.id === "pwr_micro_bec";
      const isHeavyBus =
        power.id === "pwr_heavy_pdb" || power.id === "pwr_bus_500a" || power.id === "pwr_titan_800a";
      const pSize = (isMicroPwr ? 0.36 : isHeavyBus ? 0.72 : 0.56) * stackScale;
      const pThick = isHeavyBus ? 0.1 : 0.07;
      const pdb = tagCat(addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(pSize, pThick, pSize), pMat), palette.edge, edgeOpacity), "power");
      pdb.position.y = 0.02;
      droneGroup.add(pdb);
      if (isHeavyBus || power.forPixhawk) {
        const pmuMat = makeFlatMat(THREE, palette.frame);
        const pmu1 = tagCat(addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.24), pmuMat), palette.edge, edgeOpacity), "power");
        pmu1.position.set(pSize * 0.55, 0.03, 0);
        droneGroup.add(pmu1);
        if (isHeavyBus) {
          const pmu2 = tagCat(addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.24), pmuMat), palette.edge, edgeOpacity), "power");
          pmu2.position.set(-pSize * 0.55, 0.03, 0);
          droneGroup.add(pmu2);
        }
      }
    }

    // 4-in-1 ESC (--c-esc)
    if (flags.escExcluded) {
      const wEsc = tagCat(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(0.52 * stackScale, 0.07, 0.52 * stackScale)),
          new THREE.LineBasicMaterial({ color: palette.custom })
        ),
        "esc"
      );
      wEsc.position.y = 0.15;
      droneGroup.add(wEsc);
    } else if (esc && esc.escType === "4in1") {
      const escSize = (esc.id === "esc_4in1_20a" ? 0.35 : 0.52) * stackScale;
      const escMesh = tagCat(
        addTechEdges(
          THREE,
          new THREE.Mesh(
            new THREE.BoxGeometry(escSize, 0.08, escSize),
            makeFlatMat(THREE, isElecErr ? palette.err : palette.esc)
          ),
          palette.edge,
          edgeOpacity
        ),
        "esc"
      );
      escMesh.position.y = 0.15;
      droneGroup.add(escMesh);
    }

    // Flight Controller (--c-fc)
    if (flags.fcExcluded) {
      const wFc = tagCat(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(0.5 * stackScale, 0.1, 0.5 * stackScale)),
          new THREE.LineBasicMaterial({ color: palette.custom })
        ),
        "fc"
      );
      wFc.position.y = 0.29;
      droneGroup.add(wFc);
    } else if (fc) {
      const fcColor = flags.fcChannelShortage || flags.stackMountMismatch ? palette.err : palette.fc;
      const fcMat = makeFlatMat(THREE, fcColor);
      if (fc.id === "fc_cube_orange") {
        // Carrier board + raised iconic Cube block
        const carrier = tagCat(addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.72), makeFlatMat(THREE, palette.frame)), palette.edge, edgeOpacity), "fc");
        carrier.position.y = 0.26;
        droneGroup.add(carrier);
        const cube = tagCat(addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.38), fcMat), palette.edge, edgeOpacity), "fc");
        cube.position.y = 0.36;
        droneGroup.add(cube);
      } else if (fc.id === "fc_pixhawk_6c") {
        const pxMesh = tagCat(addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.66), fcMat), palette.edge, edgeOpacity), "fc");
        pxMesh.position.y = 0.3;
        droneGroup.add(pxMesh);
      } else {
        const fcSize = (fc.id === "fc_f4_mini" ? 0.34 : 0.5) * stackScale;
        const fcMesh = tagCat(addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(fcSize, 0.08, fcSize), fcMat), palette.edge, edgeOpacity), "fc");
        fcMesh.position.y = 0.28;
        droneGroup.add(fcMesh);
      }
    }

    // 3. Battery underneath (--c-battery)
    let lowestY = isMicro ? -0.10 : -0.12;
    let batMeshRef = null;
    if (battery) {
      const batH = (battery.cells >= 12 ? 0.36 : battery.cells >= 6 ? 0.28 : 0.2) * (isMicro ? 0.85 : 1);
      const batMesh = tagCat(
        addTechEdges(
          THREE,
          new THREE.Mesh(
            new THREE.BoxGeometry(0.56 * stackScale, batH, 1.05 * (isMicro ? 0.62 : 1)),
            makeFlatMat(THREE, isElecErr ? palette.err : palette.battery)
          ),
          palette.edge,
          edgeOpacity
        ),
        "battery"
      );
      batMesh.position.y = -0.11 - batH / 2;
      batMeshRef = batMesh;
      droneGroup.add(batMesh);
      lowestY = Math.min(lowestY, -0.11 - batH);
    }

    // 4. Navigation / GPS / Dual GPS / RTK / ELRS (--c-nav)
    if (nav && !flags.navExcluded) {
      const navMat = makeFlatMat(THREE, palette.nav);
      const mastMat = makeFlatMat(THREE, palette.frame);
      const addGpsMast = (x, z, height, puckR, isRtk) => {
        const mast = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, height, 6), mastMat), "nav");
        mast.position.set(x, 0.44 + height / 2, z);
        droneGroup.add(mast);

        const puck = tagCat(
          new THREE.Mesh(new THREE.CylinderGeometry(puckR, puckR * (isRtk ? 1.08 : 1), isRtk ? 0.11 : 0.07, 10), navMat),
          "nav"
        );
        puck.position.set(x, 0.44 + height + (isRtk ? 0.05 : 0.03), z);
        droneGroup.add(puck);

        if (isRtk) {
          // RTK ground-plane dish ring & helical top cap
          const dish = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(puckR * 1.35, puckR * 1.35, 0.02, 12), mastMat), "nav");
          dish.position.set(x, 0.44 + height - 0.01, z);
          droneGroup.add(dish);
          const cap = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(puckR * 0.55, puckR * 0.72, 0.08, 8), navMat), "nav");
          cap.position.set(x, 0.44 + height + 0.13, z);
          droneGroup.add(cap);
        }
      };
      const addTelemWhip = (x, z) => {
        const base = tagCat(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.18), mastMat), "nav");
        base.position.set(x, 0.47, z);
        droneGroup.add(base);
        const whip = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.52, 6), navMat), "nav");
        whip.position.set(x, 0.74, z);
        droneGroup.add(whip);
      };
      const addElrsT = (zPos) => {
        const stem = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 6), mastMat), "nav");
        stem.rotation.x = Math.PI / 2;
        stem.position.set(0, 0.43, zPos);
        droneGroup.add(stem);
        const bar = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), navMat), "nav");
        bar.rotation.z = Math.PI / 2;
        bar.position.set(0, 0.43, zPos + 0.08);
        droneGroup.add(bar);
      };

      if (nav.id === "nav_elrs_only") {
        // ELRS 2.4GHz T-antenna only (no GPS dome)
        addElrsT(isMicro ? 0.36 : 0.68);
      } else if (nav.id === "nav_m10_dual_telem") {
        // Dual GPS pucks (left/right) + 915MHz telemetry whip
        addGpsMast(-0.26 * stackScale, 0.16 * stackScale, 0.36, 0.16 * stackScale, false);
        addGpsMast(0.26 * stackScale, 0.16 * stackScale, 0.36, 0.16 * stackScale, false);
        addTelemWhip(0, 0.52 * stackScale);
      } else if (nav.id === "nav_rtk_telem") {
        // Precision RTK helical dome + secondary backup GPS + 915MHz telemetry whip + dual Rx
        addGpsMast(0.24 * stackScale, 0.14 * stackScale, 0.46, 0.22 * stackScale, true);
        addGpsMast(-0.26 * stackScale, 0.26 * stackScale, 0.28, 0.14 * stackScale, false);
        addTelemWhip(-0.26 * stackScale, -0.34 * stackScale);
        addElrsT(isMicro ? 0.36 : 0.68);
      } else if (nav.hasGps) {
        // Standard single M10 GPS mast + compact ELRS T-antenna
        addGpsMast(0.18 * stackScale, 0.18 * stackScale, 0.32 * (isMicro ? 0.85 : 1), 0.16 * (isMicro ? 0.85 : 1), false);
        addElrsT(isMicro ? 0.35 : 0.66);
      }
    }

    // 5. Payload / Camera / LiDAR / Cargo / Agri Tank (--c-payload)
    if (flags.payloadExcluded) {
      if (evalResult && Number(evalResult.customPayloadG) > 0) {
        const wPay = tagCat(
          new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(0.46 * stackScale, 0.28 * stackScale, 0.38 * stackScale)),
            new THREE.LineBasicMaterial({ color: palette.custom })
          ),
          "payload"
        );
        wPay.position.set(0, 0.08, isMicro ? -0.45 : -0.92);
        droneGroup.add(wPay);
      }
    } else if (payload) {
      const payGroup = new THREE.Group();
      const payMat = makeFlatMat(THREE, palette.payload);
      const darkMat = makeFlatMat(THREE, palette.frame);
      const pid = payload.id;

      if (pid === "pay_micro_hd") {
        const body = addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.18), payMat), palette.edge, edgeOpacity);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.09, 8), darkMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, 0, -0.11);
        payGroup.add(body, lens);
        payGroup.position.set(0, 0.12, isMicro ? -0.44 : -0.82);
      } else if (pid === "pay_thermal_dual") {
        // Underslung dual EO/IR gimbal pod
        const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 8), darkMat);
        mount.position.set(0, 0.14, 0);
        const pod = addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.3), payMat), palette.edge, edgeOpacity);
        const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 8), darkMat);
        l1.rotation.x = Math.PI / 2;
        l1.position.set(-0.1, 0, -0.18);
        const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 8), darkMat);
        l2.rotation.x = Math.PI / 2;
        l2.position.set(0.11, 0, -0.17);
        payGroup.add(mount, pod, l1, l2);
        payGroup.position.set(0, -0.34, -0.68);
        lowestY = Math.min(lowestY, -0.48);
      } else if (pid === "pay_mirrorless_cine") {
        // 3-axis cinema gimbal + mirrorless body + long cine lens
        const yoke = addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.14), darkMat), palette.edge, edgeOpacity);
        yoke.position.set(0, 0.2, 0.04);
        const body = addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.3), payMat), palette.edge, edgeOpacity);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.32, 10), darkMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, -0.01, -0.28);
        payGroup.add(yoke, body, barrel);
        payGroup.position.set(0, -0.28, -0.78);
        lowestY = Math.min(lowestY, -0.44);
      } else if (pid === "pay_lidar_map" || pid === "pay_survey_multi") {
        // Underslung 3D LiDAR rotating puck + mapping sensor array
        const housing = addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.42), darkMat), palette.edge, edgeOpacity);
        housing.position.set(0, 0.06, 0);
        const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12), payMat);
        puck.position.set(0, -0.11, 0);
        payGroup.add(housing, puck);
        if (pid === "pay_survey_multi") {
          const msBox = addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.22), payMat), palette.edge, edgeOpacity);
          msBox.position.set(0, -0.12, -0.3);
          payGroup.add(msBox);
        }
        payGroup.position.set(0, -0.44, -0.18);
        lowestY = Math.min(lowestY, -0.65);
      } else if (pid === "pay_cargo_5kg" || pid === "pay_cargo_15kg") {
        // Underslung cargo winch drop box
        const isLarge = pid === "pay_cargo_15kg";
        const bw = isLarge ? 0.92 : 0.68;
        const bh = isLarge ? 0.56 : 0.42;
        const bd = isLarge ? 0.92 : 0.68;
        const box = addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), payMat), palette.edge, edgeOpacity);
        const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.04, 0.07, bd + 0.04), darkMat);
        band.position.y = bh * 0.25;
        payGroup.add(box, band);
        const cy = -0.62 - bh * 0.35;
        payGroup.position.set(0, cy, 0);
        lowestY = Math.min(lowestY, cy - bh * 0.5);
      } else if (pid === "pay_agri_10l" || pid === "pay_agri_20l") {
        // Agricultural spray tank + side spray booms + 4 downward nozzles
        const isLarge = pid === "pay_agri_20l";
        const tw = isLarge ? 0.96 : 0.74;
        const th = isLarge ? 0.54 : 0.42;
        const td = isLarge ? 0.84 : 0.68;
        const tank = addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), payMat), palette.edge, edgeOpacity);
        const boomW = isLarge ? 2.6 : 2.0;
        const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, boomW, 6), darkMat);
        boom.rotation.z = Math.PI / 2;
        boom.position.set(0, -th * 0.35, 0.15);
        payGroup.add(tank, boom);
        [-0.45, -0.2, 0.2, 0.45].forEach((frac) => {
          const noz = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 6), darkMat);
          noz.position.set(boomW * frac, -th * 0.35 - 0.08, 0.15);
          payGroup.add(noz);
        });
        const ty = -0.6 - th * 0.3;
        payGroup.position.set(0, ty, 0);
        lowestY = Math.min(lowestY, ty - th * 0.5);
      } else {
        // Default 4K Action Cam + 2-axis gimbal
        const payBody = addTechEdges(THREE, new THREE.Mesh(new THREE.BoxGeometry(0.4 * stackScale, 0.24 * stackScale, 0.3 * stackScale), payMat), palette.edge, edgeOpacity);
        const lensGeo = new THREE.CylinderGeometry(0.095 * stackScale, 0.12 * stackScale, 0.14 * stackScale, 8);
        lensGeo.rotateX(Math.PI / 2);
        const lensMesh = new THREE.Mesh(lensGeo, darkMat);
        lensMesh.position.set(0, -0.01, -0.19 * stackScale);
        payGroup.add(payBody, lensMesh);
        payGroup.position.set(0, 0.08, isMicro ? -0.46 : -0.88);
      }

      tagCat(payGroup, "payload");
      droneGroup.add(payGroup);
    }

    // Forward FOV Cone (Deadcat or Y6 with optical camera mounted)
    const hasOpticalCam =
      !flags.payloadExcluded &&
      payload &&
      ["pay_micro_hd", "pay_action_gimbal", "pay_thermal_dual", "pay_mirrorless_cine"].includes(payload.id);
    if ((frame.layoutType === "quad_deadcat" || frame.layoutType === "coax_y6") && hasOpticalCam) {
      const coneGeo = new THREE.ConeGeometry(1.15, 2.5, 12, 1, true);
      coneGeo.rotateX(Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: palette.payload,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(0, 0.08, -2.2);
      droneGroup.add(cone);
    }

    // 6. Arms, Individual ESCs, Low-poly Motors, Coaxial Pairs & Propellers
    const arms = getArmPoints(frame);
    const avgArmRadius =
      arms.reduce((acc, a) => acc + Math.hypot(a.x, a.z), 0) / Math.max(1, arms.length);
    const propRadius =
      prop && frame && frame.wheelbaseMm
        ? Math.max(0.28, Math.min(2.6, avgArmRadius * ((prop.diameterInch * 25.4) / frame.wheelbaseMm)))
        : prop
          ? Math.max(0.35, Math.min(2.2, prop.diameterInch * 0.088))
          : 0.55;
    const armMat = makeFlatMat(THREE, palette.frame);
    const armW = isMicro ? 0.075 : isIndustrial ? 0.14 : 0.115;
    const armH = isMicro ? 0.055 : isIndustrial ? 0.095 : 0.085;
    const motorR = isMicro ? 0.12 : wbMm >= 900 ? 0.21 : isIndustrial ? 0.185 : 0.165;
    const motorH = isMicro ? 0.11 : isIndustrial ? 0.18 : 0.15;

    arms.forEach((a) => {
      const len = Math.hypot(a.x, a.z);
      const armGeo = new THREE.BoxGeometry(armW, armH, len);
      const armMesh = tagCat(addTechEdges(THREE, new THREE.Mesh(armGeo, armMat), palette.edge, edgeOpacity * 0.8), "frame");
      armMesh.position.set(a.x / 2, 0.12, a.z / 2);
      armMesh.lookAt(a.x, 0.12, a.z);
      droneGroup.add(armMesh);

      // Individual ESC box on arm (--c-esc)
      if (esc && esc.escType === "individual") {
        const indEsc = tagCat(
          addTechEdges(
            THREE,
            new THREE.Mesh(
              new THREE.BoxGeometry(0.19, 0.1, 0.28),
              makeFlatMat(THREE, isElecErr ? palette.err : palette.esc)
            ),
            palette.edge,
            edgeOpacity
          ),
          "esc"
        );
        indEsc.position.set(a.x * 0.52, 0.18, a.z * 0.52);
        indEsc.lookAt(a.x, 0.18, a.z);
        droneGroup.add(indEsc);
      }

      const mColor = flags.motorMountMismatch || isElecErr ? palette.err : palette.motor;
      const motorMat = makeFlatMat(THREE, mColor);
      const statorMat = makeFlatMat(THREE, palette.frame);

      // Upper 8-sided low-poly motor + prop
      if (motor) {
        const mBell = tagCat(
          addTechEdges(THREE, new THREE.Mesh(new THREE.CylinderGeometry(motorR, motorR, motorH, 8), motorMat), palette.edge, edgeOpacity * 0.7),
          "motor"
        );
        mBell.position.set(a.x, 0.18 + motorH * 0.45, a.z);
        droneGroup.add(mBell);

        const mBase = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(motorR * 0.88, motorR * 0.88, 0.05, 8), statorMat), "motor");
        mBase.position.set(a.x, 0.15, a.z);
        droneGroup.add(mBase);
      }

      if (prop) {
        const rotor = createRotorMesh(THREE, prop, propRadius, isPropErr, false, palette, isSpinning, a.cw);
        rotor.outer.position.set(a.x, 0.36, a.z);
        droneGroup.add(rotor.outer);
        rotorGroups.push({ mesh: rotor.spinner, cw: a.cw });
      }

      // Low-poly Prop Guard (Integrated Thick Shroud Duct vs Detachable L-Strut Bumper Ring)
      if (evalResult.propGuard && evalResult.propGuard.active && !frame.coaxial) {
        const guardR = propRadius * 1.12;
        const isGuardErr = Boolean(
          flags.propCollision || flags.propGuardInterference || flags.propMotorMismatch
        );
        const guardColor = isGuardErr ? palette.err : palette.frame;
        const guardMat = makeFlatMat(THREE, guardColor);
        const guardGroup = new THREE.Group();

        if (evalResult.propGuard.mode === "integrated") {
          // Thick double-walled 16-sided shroud duct anchored flush at arm height (y = 0.11..0.43)
          const ductInnerR = guardR;
          const ductOuterR = guardR + 0.055;
          const ductBotScale = 0.96;
          const outerWallMat = makeFlatMat(THREE, guardColor, { side: THREE.FrontSide });
          const innerWallMat = makeFlatMat(THREE, guardColor, { side: THREE.BackSide });

          const outerWall = addTechEdges(
            THREE,
            new THREE.Mesh(new THREE.CylinderGeometry(ductOuterR, ductOuterR * ductBotScale, 0.32, 16, 1, true), outerWallMat),
            palette.edge,
            edgeOpacity * 0.85
          );
          outerWall.position.y = 0.27;
          guardGroup.add(outerWall);

          const innerWall = new THREE.Mesh(
            new THREE.CylinderGeometry(ductInnerR, ductInnerR * ductBotScale, 0.32, 16, 1, true),
            innerWallMat
          );
          innerWall.position.y = 0.27;
          guardGroup.add(innerWall);

          const topRimGeo = new THREE.RingGeometry(ductInnerR, ductOuterR, 16);
          topRimGeo.rotateX(-Math.PI / 2);
          const topRim = new THREE.Mesh(topRimGeo, guardMat);
          topRim.position.y = 0.43;
          guardGroup.add(topRim);

          const botRimGeo = new THREE.RingGeometry(ductInnerR * ductBotScale, ductOuterR * ductBotScale, 16);
          botRimGeo.rotateX(Math.PI / 2);
          const botRim = new THREE.Mesh(botRimGeo, guardMat);
          botRim.position.y = 0.11;
          guardGroup.add(botRim);

          for (let si = 0; si < 3; si++) {
            const ang = (si * Math.PI * 2) / 3 + Math.PI / 6;
            const sLen = ductInnerR * ductBotScale * 0.97;
            const sGeo = new THREE.BoxGeometry(sLen, 0.032, 0.042);
            sGeo.translate(sLen * 0.5, 0, 0);
            const sMesh = new THREE.Mesh(sGeo, guardMat);
            sMesh.position.y = 0.14;
            sMesh.rotation.y = ang;
            guardGroup.add(sMesh);
          }
        } else {
          // Detachable guard: L-shaped under-prop horizontal struts + outer vertical posts + vertical bumper band
          const bandInR = guardR - 0.012;
          const bandOutR = guardR + 0.032;
          const bandH = 0.13;
          const bandY = 0.355;

          const outerBand = addTechEdges(
            THREE,
            new THREE.Mesh(new THREE.CylinderGeometry(bandOutR, bandOutR, bandH, 16, 1, true), makeFlatMat(THREE, guardColor, { side: THREE.FrontSide })),
            palette.edge,
            edgeOpacity * 0.85
          );
          outerBand.position.y = bandY;
          guardGroup.add(outerBand);

          const innerBand = new THREE.Mesh(
            new THREE.CylinderGeometry(bandInR, bandInR, bandH, 16, 1, true),
            makeFlatMat(THREE, guardColor, { side: THREE.BackSide })
          );
          innerBand.position.y = bandY;
          guardGroup.add(innerBand);

          const capTopGeo = new THREE.RingGeometry(bandInR, bandOutR, 16);
          capTopGeo.rotateX(-Math.PI / 2);
          const capTop = new THREE.Mesh(capTopGeo, guardMat);
          capTop.position.y = bandY + bandH / 2;
          guardGroup.add(capTop);

          const capBotGeo = new THREE.RingGeometry(bandInR, bandOutR, 16);
          capBotGeo.rotateX(Math.PI / 2);
          const capBot = new THREE.Mesh(capBotGeo, guardMat);
          capBot.position.y = bandY - bandH / 2;
          guardGroup.add(capBot);

          // 3 L-shaped struts running horizontally beneath blades (y=0.14) then straight up along outer perimeter
          for (let si = 0; si < 3; si++) {
            const ang = (si * Math.PI * 2) / 3;
            const hLen = bandOutR * 0.98;
            const hGeo = new THREE.BoxGeometry(hLen, 0.026, 0.034);
            hGeo.translate(hLen * 0.5, 0, 0);
            const hMesh = new THREE.Mesh(hGeo, guardMat);
            hMesh.position.y = 0.14;
            hMesh.rotation.y = ang;
            guardGroup.add(hMesh);

            const postH = bandY - 0.14;
            const vGeo = new THREE.BoxGeometry(0.032, postH, 0.034);
            const vMesh = new THREE.Mesh(vGeo, guardMat);
            vMesh.position.set(
              Math.cos(ang) * (bandOutR - 0.014),
              0.14 + postH * 0.5,
              -Math.sin(ang) * (bandOutR - 0.014)
            );
            vMesh.rotation.y = ang;
            guardGroup.add(vMesh);
          }
        }

        guardGroup.position.set(a.x, 0, a.z);
        tagCat(guardGroup, "frame");
        droneGroup.add(guardGroup);
      }

      // Lower Coaxial motor + prop
      if (frame.coaxial) {
        if (motor) {
          const mLow = tagCat(
            addTechEdges(THREE, new THREE.Mesh(new THREE.CylinderGeometry(motorR, motorR, motorH, 8), motorMat), palette.edge, edgeOpacity * 0.7),
            "motor"
          );
          mLow.position.set(a.x, -0.04, a.z);
          droneGroup.add(mLow);
        }
        if (prop) {
          const rotorLow = createRotorMesh(THREE, prop, propRadius * 0.94, isPropErr, true, palette, isSpinning, !a.cw);
          rotorLow.outer.position.set(a.x, -0.16, a.z);
          droneGroup.add(rotorLow.outer);
          rotorGroups.push({ mesh: rotorLow.spinner, cw: !a.cw });
        }
        lowestY = Math.min(lowestY, -0.22);
      }
    });

    // 7. Landing Gear (Industrial T-Skids or Compact Quad Feet) + Dynamic Ground Height (yFloor)
    const gearMat = makeFlatMat(THREE, palette.frame);
    let skidY = isMicro ? Math.min(-0.34, lowestY - 0.07) : Math.min(-0.46, lowestY - 0.09);

    if (isIndustrial || lowestY < -0.42) {
      skidY = Math.min(-0.74, lowestY - 0.14);
      const skidX = isRadialHub ? 0.58 : 0.46;
      const skidLen = isRadialHub ? 1.56 : 1.26;
      const attachX = isRadialHub ? 0.34 : 0.28;
      const attachZ = isRadialHub ? 0.38 : 0.34;
      const legYTop = -0.06;

      [-1, 1].forEach((side) => {
        const rail = tagCat(
          addTechEdges(THREE, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, skidLen, 6), gearMat), palette.edge, edgeOpacity * 0.8),
          "frame"
        );
        rail.rotation.x = Math.PI / 2;
        rail.position.set(side * skidX, skidY, 0);
        droneGroup.add(rail);

        [-1, 1].forEach((fb) => {
          const pTop = new THREE.Vector3(side * attachX, legYTop, fb * attachZ);
          const pBot = new THREE.Vector3(side * skidX, skidY, fb * attachZ);
          const legLen = pTop.distanceTo(pBot);
          const leg = tagCat(
            addTechEdges(THREE, new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, legLen, 6), gearMat), palette.edge, edgeOpacity * 0.7),
            "frame"
          );
          leg.position.copy(pTop).add(pBot).multiplyScalar(0.5);
          leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pBot.clone().sub(pTop).normalize());
          droneGroup.add(leg);
        });
      });
    } else {
      const fx = isMicro ? 0.24 : 0.38;
      const fz = isMicro ? 0.30 : 0.48;
      const footH = Math.max(0.14, -0.06 - skidY);
      [
        [-fx, -fz],
        [fx, -fz],
        [-fx, fz],
        [fx, fz]
      ].forEach(([px, pz]) => {
        const foot = tagCat(
          addTechEdges(THREE, new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, footH, 6), gearMat), palette.edge, edgeOpacity * 0.7),
          "frame"
        );
        foot.position.set(px, skidY + footH * 0.5, pz);
        droneGroup.add(foot);
      });
    }

    const yFloor = skidY - 0.03;
    camState.targetY = Math.max(-0.4, Math.min(0.12, (0.42 + skidY) * 0.35 + 0.1));
    updateCameraTransform();

    // 바닥 격자 1칸 = 실제 100mm(10cm) 고정 + 동적 바닥 높이 적용
    const unitPerMm = (2 * avgArmRadius) / wbMm;
    if (batMeshRef && evalResult && evalResult.cg && Number.isFinite(evalResult.cg.batOffsetXmm)) {
      const maxVisualShift = isMicro ? 0.24 : 0.34;
      batMeshRef.position.z = Math.max(
        -maxVisualShift,
        Math.min(maxVisualShift, -evalResult.cg.batOffsetXmm * unitPerMm)
      );
    }
    const cellUnits = 100 * unitPerMm;
    let divisions = Math.max(6, Math.min(60, Math.round(12 / cellUnits)));
    if (divisions % 2 !== 0) divisions += 1;
    gridSpec = { size: divisions * cellUnits, divisions };
    rebuildFloorGrid(THREE, palette, yFloor - 0.015);

    // Subtle ground contact shadow disc
    const propMm = prop ? Number(prop.diameterInch) * 25.4 : 254;
    const isQuad = (Number(frame.motorCount) || 4) === 4;
    const guardExtraMm = evalResult && evalResult.propGuard && evalResult.propGuard.active ? 24 : 0;
    const spanMm = (isQuad ? wbMm * 0.707 : wbMm) + propMm + guardExtraMm;
    const halfSpan = Math.min(5.6, (spanMm * unitPerMm) / 2);

    const shadowGeo = new THREE.CircleGeometry(Math.max(0.7, halfSpan * 0.72), 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMesh = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({
        color: palette.isDark ? 0x000000 : 0x1e293b,
        transparent: true,
        opacity: palette.isDark ? 0.22 : 0.065
      })
    );
    shadowMesh.position.y = yFloor - 0.008;
    droneGroup.add(shadowMesh);

    // Dynamic front direction arrow outside drone bounding span
    if (frontArrow) {
      frontArrow.position.set(0, yFloor + 0.008, -(halfSpan + 0.42));
    }

    // v5.8 / v6.0 무게중심(CG) 3축 십자 마커 + 항공공학 표준 흑백 4분원 바닥 심볼
    if (overlayOptions.showCg && evalResult && evalResult.cg) {
      const cg = evalResult.cg;
      const cgColor = cg.status === "warn" ? palette.err : palette.cg;
      const cgMat = new THREE.MeshBasicMaterial({ color: cgColor });
      const cgX = (Number(cg.cgYmm) || 0) * unitPerMm;
      const cgY = Math.max(skidY + 0.12, Math.min(1.4, 0.08 + (Number(cg.cgZmm) || 0) * unitPerMm));
      const cgZ = -(Number(cg.cgXmm) || 0) * unitPerMm;

      const cgGroup = new THREE.Group();
      const sphere = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), cgMat);
      sphere.position.set(cgX, cgY, cgZ);
      cgGroup.add(sphere);

      const armLen = 0.28;
      const crossPts = [
        new THREE.Vector3(cgX - armLen, cgY, cgZ), new THREE.Vector3(cgX + armLen, cgY, cgZ),
        new THREE.Vector3(cgX, cgY - armLen, cgZ), new THREE.Vector3(cgX, cgY + armLen, cgZ),
        new THREE.Vector3(cgX, cgY, cgZ - armLen), new THREE.Vector3(cgX, cgY, cgZ + armLen),
        new THREE.Vector3(cgX, cgY, cgZ), new THREE.Vector3(cgX, yFloor + 0.006, cgZ)
      ];
      const crossGeo = new THREE.BufferGeometry().setFromPoints(crossPts);
      const crossMat = new THREE.LineBasicMaterial({ color: cgColor, transparent: true, opacity: 0.85 });
      cgGroup.add(new THREE.LineSegments(crossGeo, crossMat));

      // Aerospace standard alternating black/white quadrant CG target on floor
      const cgR = 0.15;
      for (let q = 0; q < 4; q++) {
        const qGeo = new THREE.CircleGeometry(cgR, 6, q * (Math.PI / 2), Math.PI / 2);
        qGeo.rotateX(-Math.PI / 2);
        const qMat = new THREE.MeshBasicMaterial({
          color: q % 2 === 0 ? 0x121821 : 0xffffff,
          side: THREE.DoubleSide
        });
        const qMesh = new THREE.Mesh(qGeo, qMat);
        qMesh.position.set(cgX, yFloor + 0.004, cgZ);
        cgGroup.add(qMesh);
      }

      const ringGeo = new THREE.RingGeometry(cgR, cgR + 0.035, 16);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: cgColor, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
      ringMesh.position.set(cgX, yFloor + 0.006, cgZ);
      cgGroup.add(ringMesh);
      droneGroup.add(cgGroup);
    }

    // v5.8 외곽 치수 박스 (프로펠러 + 가드 +24mm 포함 실측 가로×세로 투영, 프롭 하늘색과 분리된 --c-bounds)
    if (overlayOptions.showBounds && frame) {
      const boundColor = evalResult && evalResult.propGuard && evalResult.propGuard.active ? palette.warn : palette.bounds;
      const bPts = [
        new THREE.Vector3(-halfSpan, yFloor, -halfSpan), new THREE.Vector3(halfSpan, yFloor, -halfSpan),
        new THREE.Vector3(halfSpan, yFloor, -halfSpan), new THREE.Vector3(halfSpan, yFloor, halfSpan),
        new THREE.Vector3(halfSpan, yFloor, halfSpan), new THREE.Vector3(-halfSpan, yFloor, halfSpan),
        new THREE.Vector3(-halfSpan, yFloor, halfSpan), new THREE.Vector3(-halfSpan, yFloor, -halfSpan)
      ];
      const bGeo = new THREE.BufferGeometry().setFromPoints(bPts);
      const bMat = new THREE.LineBasicMaterial({ color: boundColor, transparent: true, opacity: 0.58 });
      droneGroup.add(new THREE.LineSegments(bGeo, bMat));
    }

    applyHighlightToScene();
    syncRendererSize();
    renderer.render(scene, camera);
    return true;
  }

  function setCameraPreset(preset) {
    if (preset === "top") {
      camState.theta = 0;
      camState.phi = 0.08;
      camState.radius = 9.0;
    } else if (preset === "side") {
      camState.theta = Math.PI / 2;
      camState.phi = 1.42;
      camState.radius = 8.2;
    } else {
      camState.theta = 0.68;
      camState.phi = 0.92;
      camState.radius = 8.2;
    }
    updateCameraTransform();
    if (renderer && scene && camera) {
      renderer.render(scene, camera);
    }
  }

  function setOnPartClick(cb) {
    onPartClickCallback = typeof cb === "function" ? cb : null;
  }

  function setOverlayOptions(opts) {
    if (opts && typeof opts === "object") {
      if (typeof opts.showCg === "boolean") overlayOptions.showCg = opts.showCg;
      if (typeof opts.showBounds === "boolean") overlayOptions.showBounds = opts.showBounds;
    }
    return { ...overlayOptions };
  }

  root.AEROBUILD_3D = {
    render3D,
    setCameraPreset,
    applyTheme,
    setHighlightCategory,
    setOnPartClick,
    setOverlayOptions,
    getCameraState: () => ({ theta: camState.theta, phi: camState.phi, radius: camState.radius })
  };
})(typeof window !== "undefined" ? window : globalThis);
