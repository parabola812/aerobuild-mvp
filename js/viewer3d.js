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
    frame: "#64748b",
    motor: "#ea580c",
    prop: "#0ea5e9",
    esc: "#4f46e5",
    power: "#db2777",
    fc: "#16a34a",
    battery: "#eab308",
    nav: "#65a30d",
    payload: "#9333ea",
    coax: "#7dd3fc",
    custom: "#2563eb",
    err: "#dc2626"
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

    return {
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
      err: toThreeColor(THREE, readCssVar(styles, "--c-err", DEFAULT_COLORS.err), DEFAULT_COLORS.err)
    };
  }

  function makeFlatMat(THREE, color, extra) {
    return new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
      roughness: 0.86,
      metalness: 0.04,
      ...(extra || {})
    });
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
    camera.position.set(
      radius * sinPhi * Math.sin(theta),
      radius * Math.cos(phi),
      radius * sinPhi * Math.cos(theta)
    );
    camera.lookAt(0, 0.1, 0);
  }

  function applyTheme() {
    if (!renderer || !scene || typeof root.THREE === "undefined") return;
    const THREE = root.THREE;
    const palette = getThemeColors(THREE);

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
      if (!child.isMesh || !child.material) return;
      const mat = child.material;
      const isMatch = highlightedCat && child.userData && child.userData.catId === highlightedCat;

      if (mat.emissive && typeof mat.emissive.copy === "function") {
        if (isMatch) {
          mat.emissive.copy(mat.color);
          mat.emissiveIntensity = 0.42;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      } else if (mat.transparent && typeof child.userData.baseOpacity === "number") {
        mat.opacity = isMatch ? Math.min(0.95, child.userData.baseOpacity + 0.32) : child.userData.baseOpacity;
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
          const catId = h.object && h.object.userData ? h.object.userData.catId : null;
          if (catId) return catId;
        }
        return null;
      }

      dom.addEventListener("pointerdown", (e) => {
        camState.dragging = true;
        camState.lastX = e.clientX;
        camState.lastY = e.clientY;
        camState.downX = e.clientX;
        camState.downY = e.clientY;
        dom.style.cursor = "grabbing";
      });
      dom.addEventListener("pointermove", (e) => {
        if (camState.dragging) return;
        const cat = pickPartCategory(e.clientX, e.clientY);
        dom.style.cursor = cat ? "pointer" : "grab";
      });
      dom.addEventListener("pointerup", (e) => {
        const moved = Math.hypot(e.clientX - camState.downX, e.clientY - camState.downY);
        if (moved <= 5 && typeof onPartClickCallback === "function") {
          const cat = pickPartCategory(e.clientX, e.clientY);
          if (cat) onPartClickCallback(cat);
        }
      });
      window.addEventListener("pointerup", () => {
        camState.dragging = false;
        if (dom) dom.style.cursor = "grab";
      });
      window.addEventListener("pointermove", (e) => {
        if (!camState.dragging) return;
        const dx = e.clientX - camState.lastX;
        const dy = e.clientY - camState.lastY;
        camState.lastX = e.clientX;
        camState.lastY = e.clientY;
        camState.theta -= dx * 0.01;
        camState.phi = Math.max(0.12, Math.min(1.52, camState.phi - dy * 0.01));
        updateCameraTransform();
      });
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

  function createRotorMesh(THREE, prop, propRadius, isErr, isCoaxLower, palette) {
    const group = new THREE.Group();
    const rotorColor = isErr ? palette.err : isCoaxLower ? palette.coax : palette.prop;

    // Low-poly 16-sided swept rotor ring & disc
    const ringGeo = new THREE.RingGeometry(propRadius * 0.87, propRadius, 16);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: rotorColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.62
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.userData.baseOpacity = 0.62;
    group.add(ringMesh);

    const discGeo = new THREE.CircleGeometry(propRadius * 0.95, 16);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      color: rotorColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isErr ? 0.24 : 0.1
    });
    const discMesh = new THREE.Mesh(discGeo, discMat);
    discMesh.userData.baseOpacity = isErr ? 0.24 : 0.1;
    group.add(discMesh);

    // Low-poly flat blades
    const blades = prop ? prop.blades : 2;
    const spinGroup = new THREE.Group();
    const bladeMat = makeFlatMat(THREE, rotorColor);
    for (let i = 0; i < blades; i++) {
      const bGeo = new THREE.BoxGeometry(propRadius * 0.96, 0.025, 0.095);
      bGeo.translate(propRadius * 0.48, 0, 0);
      const bMesh = new THREE.Mesh(bGeo, bladeMat);
      bMesh.rotation.y = (i * Math.PI * 2) / blades;
      spinGroup.add(bMesh);
    }
    group.add(spinGroup);
    tagCat(group, "prop");
    return { outer: group, spinner: spinGroup };
  }

  function rebuildFloorGrid(THREE, palette) {
    if (!scene) return;
    if (gridHelper) {
      scene.remove(gridHelper);
      if (gridHelper.geometry) gridHelper.geometry.dispose();
    }
    gridHelper = new THREE.GridHelper(gridSpec.size, gridSpec.divisions, palette.gridMajor, palette.gridMinor);
    gridHelper.position.y = -0.85;
    scene.add(gridHelper);
  }

  function clearGroup(grp) {
    while (grp.children.length > 0) {
      grp.remove(grp.children[0]);
    }
  }

  function render3D(container, evalResult, options) {
    const opts = options || {};
    isSpinning = opts.spin !== false && evalResult.errors.length === 0;

    if (!ensureScene(container)) {
      if (root.AEROBUILD_SVG) {
        root.AEROBUILD_SVG.renderDroneSvg(container, evalResult, opts);
      }
      return false;
    }

    const THREE = root.THREE;
    const palette = getThemeColors(THREE);
    clearGroup(droneGroup);
    rotorGroups = [];

    const { frame, motor, prop, esc, power, fc, battery, nav, payload } = evalResult.selectedParts;
    const flags = evalResult.flags;
    if (!frame) return true;

    const isElecErr =
      flags.voltageMismatch || flags.currentOverload || flags.escChannelMismatch || flags.powerMissing;
    const isPropErr =
      flags.propCollision || flags.propMotorMismatch || flags.motorMountMismatch || flags.overpoweredTwr || flags.lowTwr;

    // 1. Frame: Center carbon plates (boxy low-poly) & 6-sided standoff pillars
    const plateMat = makeFlatMat(THREE, palette.frame);
    const botPlate = tagCat(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 1.45), plateMat), "frame");
    botPlate.position.y = -0.06;
    droneGroup.add(botPlate);

    const topPlate = tagCat(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 1.35), plateMat), "frame");
    topPlate.position.y = 0.42;
    droneGroup.add(topPlate);

    const pillarMat = makeFlatMat(THREE, palette.frame);
    [
      [-0.4, -0.58],
      [0.4, -0.58],
      [-0.4, 0.58],
      [0.4, 0.58]
    ].forEach(([px, pz]) => {
      const pMesh = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.46, 6), pillarMat), "frame");
      pMesh.position.set(px, 0.18, pz);
      droneGroup.add(pMesh);
    });

    // 2. Vertical Central Avionics Stack
    // PDB/Powerboard (--c-power)
    if (flags.powerExcluded) {
      const wMesh = tagCat(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(0.56, 0.06, 0.56)),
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
      const pSize = isMicroPwr ? 0.36 : isHeavyBus ? 0.72 : 0.56;
      const pThick = isHeavyBus ? 0.1 : 0.07;
      const pdb = tagCat(new THREE.Mesh(new THREE.BoxGeometry(pSize, pThick, pSize), pMat), "power");
      pdb.position.y = 0.02;
      droneGroup.add(pdb);
      if (isHeavyBus || power.forPixhawk) {
        const pmuMat = makeFlatMat(THREE, palette.frame);
        const pmu1 = tagCat(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.24), pmuMat), "power");
        pmu1.position.set(pSize * 0.55, 0.03, 0);
        droneGroup.add(pmu1);
        if (isHeavyBus) {
          const pmu2 = tagCat(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.24), pmuMat), "power");
          pmu2.position.set(-pSize * 0.55, 0.03, 0);
          droneGroup.add(pmu2);
        }
      }
    }

    // 4-in-1 ESC (--c-esc)
    if (flags.escExcluded) {
      const wEsc = tagCat(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(0.52, 0.07, 0.52)),
          new THREE.LineBasicMaterial({ color: palette.custom })
        ),
        "esc"
      );
      wEsc.position.y = 0.15;
      droneGroup.add(wEsc);
    } else if (esc && esc.escType === "4in1") {
      const escSize = esc.id === "esc_4in1_20a" ? 0.35 : 0.52;
      const escMesh = tagCat(
        new THREE.Mesh(
          new THREE.BoxGeometry(escSize, 0.08, escSize),
          makeFlatMat(THREE, isElecErr ? palette.err : palette.esc)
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
          new THREE.EdgesGeometry(new THREE.BoxGeometry(0.5, 0.1, 0.5)),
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
        const carrier = tagCat(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.72), makeFlatMat(THREE, palette.frame)), "fc");
        carrier.position.y = 0.26;
        droneGroup.add(carrier);
        const cube = tagCat(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.38), fcMat), "fc");
        cube.position.y = 0.36;
        droneGroup.add(cube);
      } else if (fc.id === "fc_pixhawk_6c") {
        const pxMesh = tagCat(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.66), fcMat), "fc");
        pxMesh.position.y = 0.3;
        droneGroup.add(pxMesh);
      } else {
        const fcSize = fc.id === "fc_f4_mini" ? 0.34 : 0.5;
        const fcMesh = tagCat(new THREE.Mesh(new THREE.BoxGeometry(fcSize, 0.08, fcSize), fcMat), "fc");
        fcMesh.position.y = 0.28;
        droneGroup.add(fcMesh);
      }
    }

    // 3. Battery underneath (--c-battery)
    if (battery) {
      const batH = battery.cells >= 12 ? 0.36 : battery.cells >= 6 ? 0.28 : 0.2;
      const batMesh = tagCat(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.56, batH, 1.05),
          makeFlatMat(THREE, isElecErr ? palette.err : palette.battery)
        ),
        "battery"
      );
      batMesh.position.y = -0.11 - batH / 2;
      droneGroup.add(batMesh);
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
        addElrsT(0.68);
      } else if (nav.id === "nav_m10_dual_telem") {
        // Dual GPS pucks (left/right) + 915MHz telemetry whip
        addGpsMast(-0.26, 0.16, 0.36, 0.16, false);
        addGpsMast(0.26, 0.16, 0.36, 0.16, false);
        addTelemWhip(0, 0.52);
      } else if (nav.id === "nav_rtk_telem") {
        // Precision RTK helical dome + secondary backup GPS + 915MHz telemetry whip + dual Rx
        addGpsMast(0.24, 0.14, 0.46, 0.22, true);
        addGpsMast(-0.26, 0.26, 0.28, 0.14, false);
        addTelemWhip(-0.26, -0.34);
        addElrsT(0.68);
      } else if (nav.hasGps) {
        // Standard single M10 GPS mast + compact ELRS T-antenna
        addGpsMast(0.18, 0.18, 0.36, 0.18, false);
        addElrsT(0.66);
      }
    }

    // 5. Payload / Camera / LiDAR / Cargo / Agri Tank (--c-payload)
    if (flags.payloadExcluded) {
      if (evalResult && Number(evalResult.customPayloadG) > 0) {
        const wPay = tagCat(
          new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(0.46, 0.28, 0.38)),
            new THREE.LineBasicMaterial({ color: palette.custom })
          ),
          "payload"
        );
        wPay.position.set(0, 0.08, -0.92);
        droneGroup.add(wPay);
      }
    } else if (payload) {
      const payGroup = new THREE.Group();
      const payMat = makeFlatMat(THREE, palette.payload);
      const darkMat = makeFlatMat(THREE, palette.frame);
      const pid = payload.id;

      if (pid === "pay_micro_hd") {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.18), payMat);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.09, 8), darkMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, 0, -0.11);
        payGroup.add(body, lens);
        payGroup.position.set(0, 0.12, -0.82);
      } else if (pid === "pay_thermal_dual") {
        // Underslung dual EO/IR gimbal pod
        const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 8), darkMat);
        mount.position.set(0, 0.14, 0);
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.3), payMat);
        const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 8), darkMat);
        l1.rotation.x = Math.PI / 2;
        l1.position.set(-0.1, 0, -0.18);
        const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 8), darkMat);
        l2.rotation.x = Math.PI / 2;
        l2.position.set(0.11, 0, -0.17);
        payGroup.add(mount, pod, l1, l2);
        payGroup.position.set(0, -0.34, -0.68);
      } else if (pid === "pay_mirrorless_cine") {
        // 3-axis cinema gimbal + mirrorless body + long cine lens
        const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.14), darkMat);
        yoke.position.set(0, 0.2, 0.04);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.3), payMat);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.32, 10), darkMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, -0.01, -0.28);
        payGroup.add(yoke, body, barrel);
        payGroup.position.set(0, -0.28, -0.78);
      } else if (pid === "pay_lidar_map" || pid === "pay_survey_multi") {
        // Underslung 3D LiDAR rotating puck + mapping sensor array
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.42), darkMat);
        housing.position.set(0, 0.06, 0);
        const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12), payMat);
        puck.position.set(0, -0.11, 0);
        payGroup.add(housing, puck);
        if (pid === "pay_survey_multi") {
          const msBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.22), payMat);
          msBox.position.set(0, -0.12, -0.3);
          payGroup.add(msBox);
        }
        payGroup.position.set(0, -0.44, -0.18);
      } else if (pid === "pay_cargo_5kg" || pid === "pay_cargo_15kg") {
        // Underslung cargo winch drop box
        const isLarge = pid === "pay_cargo_15kg";
        const bw = isLarge ? 0.92 : 0.68;
        const bh = isLarge ? 0.56 : 0.42;
        const bd = isLarge ? 0.92 : 0.68;
        const box = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), payMat);
        const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.04, 0.07, bd + 0.04), darkMat);
        band.position.y = bh * 0.25;
        payGroup.add(box, band);
        payGroup.position.set(0, -0.62 - bh * 0.35, 0);
      } else if (pid === "pay_agri_10l" || pid === "pay_agri_20l") {
        // Agricultural spray tank + side spray booms + 4 downward nozzles
        const isLarge = pid === "pay_agri_20l";
        const tw = isLarge ? 0.96 : 0.74;
        const th = isLarge ? 0.54 : 0.42;
        const td = isLarge ? 0.84 : 0.68;
        const tank = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), payMat);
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
        payGroup.position.set(0, -0.6 - th * 0.3, 0);
      } else {
        // Default 4K Action Cam + 2-axis gimbal
        const payBody = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.3), payMat);
        const lensGeo = new THREE.CylinderGeometry(0.095, 0.12, 0.14, 8);
        lensGeo.rotateX(Math.PI / 2);
        const lensMesh = new THREE.Mesh(lensGeo, darkMat);
        lensMesh.position.set(0, -0.01, -0.19);
        payGroup.add(payBody, lensMesh);
        payGroup.position.set(0, 0.08, -0.9);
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
        color: palette.fc,
        transparent: true,
        opacity: 0.14,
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

    arms.forEach((a) => {
      const len = Math.hypot(a.x, a.z);
      const armGeo = new THREE.BoxGeometry(0.12, 0.09, len);
      const armMesh = tagCat(new THREE.Mesh(armGeo, armMat), "frame");
      armMesh.position.set(a.x / 2, 0.12, a.z / 2);
      armMesh.lookAt(a.x, 0.12, a.z);
      droneGroup.add(armMesh);

      // Individual ESC box on arm (--c-esc)
      if (esc && esc.escType === "individual") {
        const indEsc = tagCat(
          new THREE.Mesh(
            new THREE.BoxGeometry(0.19, 0.1, 0.28),
            makeFlatMat(THREE, isElecErr ? palette.err : palette.esc)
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
        const mBell = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 8), motorMat), "motor");
        mBell.position.set(a.x, 0.25, a.z);
        droneGroup.add(mBell);

        const mBase = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 8), statorMat), "motor");
        mBase.position.set(a.x, 0.16, a.z);
        droneGroup.add(mBase);
      }

      if (prop) {
        const rotor = createRotorMesh(THREE, prop, propRadius, isPropErr, false, palette);
        rotor.outer.position.set(a.x, 0.36, a.z);
        droneGroup.add(rotor.outer);
        rotorGroups.push({ mesh: rotor.spinner, cw: a.cw });
      }

      // Low-poly Prop Guard (Integrated Duct vs Detachable Guard Ring)
      if (evalResult.propGuard && evalResult.propGuard.active && !frame.coaxial) {
        const guardR = propRadius * 1.12;
        const isGuardErr = Boolean(
          flags.propCollision || flags.propGuardInterference || flags.propMotorMismatch
        );
        const guardColor = isGuardErr ? palette.err : palette.frame;
        const guardMat = makeFlatMat(THREE, guardColor);
        const guardGroup = new THREE.Group();

        if (evalResult.propGuard.mode === "integrated") {
          // 16-sided open cylinder duct shroud + top bevel rim + 3 radial struts
          const ductMat = new THREE.MeshLambertMaterial({
            color: guardColor,
            flatShading: true,
            side: THREE.DoubleSide
          });
          const wallGeo = new THREE.CylinderGeometry(guardR, guardR * 0.96, 0.24, 16, 1, true);
          const wallMesh = new THREE.Mesh(wallGeo, ductMat);
          wallMesh.position.y = 0.31;
          guardGroup.add(wallMesh);

          const rimGeo = new THREE.RingGeometry(guardR * 0.92, guardR * 1.03, 16);
          rimGeo.rotateX(-Math.PI / 2);
          const rimMesh = new THREE.Mesh(rimGeo, ductMat);
          rimMesh.position.y = 0.43;
          guardGroup.add(rimMesh);

          for (let si = 0; si < 3; si++) {
            const ang = (si * Math.PI * 2) / 3 + Math.PI / 6;
            const sGeo = new THREE.BoxGeometry(guardR * 0.95, 0.032, 0.045);
            sGeo.translate(guardR * 0.475, 0, 0);
            const sMesh = new THREE.Mesh(sGeo, guardMat);
            sMesh.position.y = 0.19;
            sMesh.rotation.y = ang;
            guardGroup.add(sMesh);
          }
        } else {
          // Detachable guard: 4-sided faceted Torus ring (16 radial segments) + 3 angled struts
          const torusGeo = new THREE.TorusGeometry(guardR, 0.036, 4, 16);
          torusGeo.rotateX(Math.PI / 2);
          const torusMesh = new THREE.Mesh(torusGeo, guardMat);
          torusMesh.position.y = 0.36;
          guardGroup.add(torusMesh);

          for (let si = 0; si < 3; si++) {
            const ang = (si * Math.PI * 2) / 3;
            const sLen = Math.hypot(guardR * 0.95, 0.18);
            const sGeo = new THREE.BoxGeometry(sLen, 0.024, 0.036);
            const sMesh = new THREE.Mesh(sGeo, guardMat);
            sMesh.position.set(
              Math.cos(ang) * guardR * 0.47,
              0.27,
              -Math.sin(ang) * guardR * 0.47
            );
            sMesh.rotation.order = "YXZ";
            sMesh.rotation.y = ang;
            sMesh.rotation.z = Math.atan2(0.18, guardR * 0.95);
            guardGroup.add(sMesh);
          }
        }

        guardGroup.position.set(a.x, 0, a.z);
        tagCat(guardGroup, "frame");
        droneGroup.add(guardGroup);
      }

      // Lower Coaxial motor + prop
      if (frame.coaxial) {
        if (motor) {
          const mLow = tagCat(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 8), motorMat), "motor");
          mLow.position.set(a.x, -0.04, a.z);
          droneGroup.add(mLow);
        }
        if (prop) {
          const rotorLow = createRotorMesh(THREE, prop, propRadius * 0.94, isPropErr, true, palette);
          rotorLow.outer.position.set(a.x, -0.16, a.z);
          droneGroup.add(rotorLow.outer);
          rotorGroups.push({ mesh: rotorLow.spinner, cw: !a.cw });
        }
      }
    });

    // 바닥 격자 1칸 = 실제 100mm(10cm) 고정: 큰 기체는 촘촘하게, 작은 기체는 넓게 보여 체급을 직관적으로 체감
    const wbMm = Math.max(80, Number(frame.wheelbaseMm) || 500);
    const unitPerMm = (2 * avgArmRadius) / wbMm;
    const cellUnits = 100 * unitPerMm;
    let divisions = Math.max(6, Math.min(60, Math.round(12 / cellUnits)));
    if (divisions % 2 !== 0) divisions += 1;
    gridSpec = { size: divisions * cellUnits, divisions };
    rebuildFloorGrid(THREE, palette);

    // v5.8 무게중심(CG) 3축 십자 마커 + 바닥 투영선
    if (overlayOptions.showCg && evalResult && evalResult.cg) {
      const cg = evalResult.cg;
      const cgColor = cg.status === "warn" ? 0xef4444 : 0xf97316;
      const cgMat = new THREE.MeshBasicMaterial({ color: cgColor });
      const cgX = (Number(cg.cgYmm) || 0) * unitPerMm;
      const cgY = Math.max(-0.5, Math.min(1.4, 0.08 + (Number(cg.cgZmm) || 0) * unitPerMm));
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
        new THREE.Vector3(cgX, cgY, cgZ), new THREE.Vector3(cgX, -0.82, cgZ)
      ];
      const crossGeo = new THREE.BufferGeometry().setFromPoints(crossPts);
      const crossMat = new THREE.LineBasicMaterial({ color: cgColor, transparent: true, opacity: 0.85 });
      cgGroup.add(new THREE.LineSegments(crossGeo, crossMat));

      const ringGeo = new THREE.RingGeometry(0.11, 0.16, 16);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: cgColor, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }));
      ringMesh.position.set(cgX, -0.815, cgZ);
      cgGroup.add(ringMesh);
      droneGroup.add(cgGroup);
    }

    // v5.8 외곽 치수 박스 (프로펠러 + 가드 +24mm 포함 실측 가로×세로 투영)
    if (overlayOptions.showBounds && frame) {
      const propMm = prop ? Number(prop.diameterInch) * 25.4 : 254;
      const isQuad = (Number(frame.motorCount) || 4) === 4;
      const guardExtraMm = evalResult && evalResult.propGuard && evalResult.propGuard.active ? 24 : 0;
      const spanMm = (isQuad ? wbMm * 0.707 : wbMm) + propMm + guardExtraMm;
      const halfSpan = Math.min(5.6, (spanMm * unitPerMm) / 2);
      const yFloor = -0.825;
      const boundColor = evalResult && evalResult.propGuard && evalResult.propGuard.active ? 0xf59e0b : 0x38bdf8;
      const bPts = [
        new THREE.Vector3(-halfSpan, yFloor, -halfSpan), new THREE.Vector3(halfSpan, yFloor, -halfSpan),
        new THREE.Vector3(halfSpan, yFloor, -halfSpan), new THREE.Vector3(halfSpan, yFloor, halfSpan),
        new THREE.Vector3(halfSpan, yFloor, halfSpan), new THREE.Vector3(-halfSpan, yFloor, halfSpan),
        new THREE.Vector3(-halfSpan, yFloor, halfSpan), new THREE.Vector3(-halfSpan, yFloor, -halfSpan)
      ];
      const bGeo = new THREE.BufferGeometry().setFromPoints(bPts);
      const bMat = new THREE.LineBasicMaterial({ color: boundColor, transparent: true, opacity: 0.55 });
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
    setOverlayOptions
  };
})(typeof window !== "undefined" ? window : globalThis);
