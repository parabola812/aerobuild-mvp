(function (root) {
  let renderer = null;
  let scene = null;
  let camera = null;
  let droneGroup = null;
  let gridHelper = null;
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
    nav: "#0d9488",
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

    if (gridHelper) {
      scene.remove(gridHelper);
      if (gridHelper.geometry) gridHelper.geometry.dispose();
    }
    gridHelper = new THREE.GridHelper(12, 24, palette.gridMajor, palette.gridMinor);
    gridHelper.position.y = -0.85;
    scene.add(gridHelper);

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

      gridHelper = new THREE.GridHelper(12, 24, palette.gridMajor, palette.gridMinor);
      gridHelper.position.y = -0.85;
      scene.add(gridHelper);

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
      const pdb = tagCat(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.07, 0.56),
          makeFlatMat(THREE, isElecErr ? palette.err : palette.power)
        ),
        "power"
      );
      pdb.position.y = 0.02;
      droneGroup.add(pdb);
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
      const escMesh = tagCat(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.52, 0.08, 0.52),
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
      const fcMesh = tagCat(
        new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), makeFlatMat(THREE, fcColor)),
        "fc"
      );
      fcMesh.position.y = 0.29;
      droneGroup.add(fcMesh);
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

    // 4. Low-poly GPS Mast & 8-sided Puck on Top Plate (--c-nav)
    if (nav && nav.hasGps && !flags.navExcluded) {
      const mast = tagCat(
        new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 6), makeFlatMat(THREE, palette.frame)),
        "nav"
      );
      mast.position.set(0.18, 0.62, 0.18);
      droneGroup.add(mast);

      const puck = tagCat(
        new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 8), makeFlatMat(THREE, palette.nav)),
        "nav"
      );
      puck.position.set(0.18, 0.82, 0.18);
      droneGroup.add(puck);
    }

    // 5. Front Payload / Camera (--c-payload)
    if (flags.payloadExcluded) {
      const wPay = tagCat(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(0.46, 0.28, 0.38)),
          new THREE.LineBasicMaterial({ color: palette.custom })
        ),
        "payload"
      );
      wPay.position.set(0, 0.08, -0.92);
      droneGroup.add(wPay);
    } else if (payload) {
      const payGroup = new THREE.Group();
      const payMat = makeFlatMat(THREE, palette.payload);
      const payBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.32), payMat);
      payGroup.add(payBody);

      // 8-sided low-poly camera lens cone facing -Z
      const lensGeo = new THREE.CylinderGeometry(0.1, 0.13, 0.14, 8);
      lensGeo.rotateX(Math.PI / 2);
      const lensMesh = new THREE.Mesh(lensGeo, payMat);
      lensMesh.position.set(0, -0.01, -0.2);
      payGroup.add(lensMesh);

      payGroup.position.set(0, 0.08, -0.9);
      tagCat(payGroup, "payload");
      droneGroup.add(payGroup);
    }

    // Deadcat 3D FOV Cone
    if (frame.layoutType === "quad_deadcat") {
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
    const propRadius = prop ? Math.max(0.38, Math.min(1.15, prop.diameterInch * 0.088)) : 0.55;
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

  root.AEROBUILD_3D = { render3D, setCameraPreset, applyTheme, setHighlightCategory, setOnPartClick };
})(typeof window !== "undefined" ? window : globalThis);
