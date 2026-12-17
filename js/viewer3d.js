(function (root) {
  let renderer = null;
  let scene = null;
  let camera = null;
  let droneGroup = null;
  let rotorGroups = [];
  let animId = null;
  let currentContainer = null;
  let isSpinning = true;
  let webglFailed = false;

  const camState = {
    theta: 0.68,
    phi: 0.92,
    radius: 8.2,
    dragging: false,
    lastX: 0,
    lastY: 0
  };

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

  function ensureScene(container) {
    if (webglFailed || typeof root.THREE === "undefined") return false;
    if (renderer && currentContainer === container && container.contains(renderer.domElement)) {
      return true;
    }

    try {
      const THREE = root.THREE;
      const width = Math.max(340, container.clientWidth || 560);
      const height = 410;

      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.setClearColor(0x0b192c, 1);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      updateCameraTransform();

      const amb = new THREE.AmbientLight(0xdbeafe, 0.72);
      scene.add(amb);
      const dir1 = new THREE.DirectionalLight(0xffffff, 0.85);
      dir1.position.set(5, 9, 6);
      scene.add(dir1);
      const dir2 = new THREE.DirectionalLight(0x38bdf8, 0.45);
      dir2.position.set(-6, 3, -5);
      scene.add(dir2);

      const grid = new THREE.GridHelper(12, 24, 0x1d4ed8, 0x1e293b);
      grid.position.y = -0.85;
      scene.add(grid);

      // Front arrow marker on grid (-Z is front)
      const arrowGeo = new THREE.ConeGeometry(0.18, 0.45, 3);
      arrowGeo.rotateX(-Math.PI / 2);
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const arrow = new THREE.Mesh(arrowGeo, arrowMat);
      arrow.position.set(0, -0.82, -3.55);
      scene.add(arrow);

      droneGroup = new THREE.Group();
      scene.add(droneGroup);

      container.innerHTML = "";
      container.appendChild(renderer.domElement);
      currentContainer = container;

      const dom = renderer.domElement;
      dom.style.width = "100%";
      dom.style.height = height + "px";
      dom.style.borderRadius = "12px";
      dom.style.cursor = "grab";

      dom.addEventListener("pointerdown", (e) => {
        camState.dragging = true;
        camState.lastX = e.clientX;
        camState.lastY = e.clientY;
        dom.style.cursor = "grabbing";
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

  function createRotorMesh(THREE, prop, propRadius, isErr, isCoaxLower) {
    const group = new THREE.Group();
    const rotorColor = isErr ? 0xef4444 : isCoaxLower ? 0xc084fc : 0x38bdf8;
    const bladeColor = isErr ? 0xfca5a5 : 0xe0f2fe;

    // Translucent rotor swept disc
    const ringGeo = new THREE.RingGeometry(propRadius * 0.88, propRadius, 40);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: rotorColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55
    });
    group.add(new THREE.Mesh(ringGeo, ringMat));

    const discGeo = new THREE.CircleGeometry(propRadius * 0.96, 36);
    discGeo.rotateX(-Math.PI / 2);
    const discMat = new THREE.MeshBasicMaterial({
      color: rotorColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isErr ? 0.22 : 0.08
    });
    group.add(new THREE.Mesh(discGeo, discMat));

    // Blades
    const blades = prop ? prop.blades : 2;
    const spinGroup = new THREE.Group();
    const bladeMat = new THREE.MeshStandardMaterial({ color: bladeColor, roughness: 0.35 });
    for (let i = 0; i < blades; i++) {
      const bGeo = new THREE.BoxGeometry(propRadius * 0.96, 0.02, 0.09);
      bGeo.translate(propRadius * 0.48, 0, 0);
      const bMesh = new THREE.Mesh(bGeo, bladeMat);
      bMesh.rotation.y = (i * Math.PI * 2) / blades;
      spinGroup.add(bMesh);
    }
    group.add(spinGroup);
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
    clearGroup(droneGroup);
    rotorGroups = [];

    const { frame, motor, prop, esc, power, fc, battery, nav, payload } = evalResult.selectedParts;
    const flags = evalResult.flags;
    if (!frame) return true;

    const isElecErr =
      flags.voltageMismatch || flags.currentOverload || flags.escChannelMismatch || flags.powerMissing;
    const isPropErr =
      flags.propCollision || flags.propMotorMismatch || flags.motorMountMismatch || flags.overpoweredTwr || flags.lowTwr;

    // 1. Center carbon plates (bottom + top)
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.35 });
    const botPlate = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 1.45), plateMat);
    botPlate.position.y = -0.06;
    droneGroup.add(botPlate);

    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 1.35), plateMat);
    topPlate.position.y = 0.42;
    droneGroup.add(topPlate);

    // 4 Standoff pillars
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 });
    [
      [-0.4, -0.58],
      [0.4, -0.58],
      [-0.4, 0.58],
      [0.4, 0.58]
    ].forEach(([px, pz]) => {
      const pMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 10), pillarMat);
      pMesh.position.set(px, 0.18, pz);
      droneGroup.add(pMesh);
    });

    // 2. Vertical Central Avionics Stack
    // PDB/Powerboard
    if (flags.powerExcluded) {
      const wMesh = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.56, 0.06, 0.56)),
        new THREE.LineBasicMaterial({ color: flags.powerMissing ? 0xef4444 : 0x38bdf8 })
      );
      wMesh.position.y = 0.02;
      droneGroup.add(wMesh);
    } else if (power) {
      const pdb = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.06, 0.56),
        new THREE.MeshStandardMaterial({ color: isElecErr ? 0xef4444 : 0xeab308, roughness: 0.4 })
      );
      pdb.position.y = 0.02;
      droneGroup.add(pdb);
    }

    // 4-in-1 ESC (or excluded wireframe)
    if (flags.escExcluded) {
      const wEsc = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.52, 0.07, 0.52)),
        new THREE.LineBasicMaterial({ color: 0x38bdf8 })
      );
      wEsc.position.y = 0.15;
      droneGroup.add(wEsc);
    } else if (esc && esc.escType === "4in1") {
      const escMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.07, 0.52),
        new THREE.MeshStandardMaterial({ color: isElecErr ? 0xef4444 : 0x0ea5e9, roughness: 0.4 })
      );
      escMesh.position.y = 0.15;
      droneGroup.add(escMesh);
    }

    // Flight Controller (FC)
    if (flags.fcExcluded) {
      const wFc = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.5, 0.1, 0.5)),
        new THREE.LineBasicMaterial({ color: 0x38bdf8 })
      );
      wFc.position.y = 0.29;
      droneGroup.add(wFc);
    } else if (fc) {
      const fcColor = flags.fcChannelShortage || flags.stackMountMismatch ? 0xef4444 : 0x22c55e;
      const fcMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.09, 0.5),
        new THREE.MeshStandardMaterial({ color: fcColor, roughness: 0.4 })
      );
      fcMesh.position.y = 0.29;
      droneGroup.add(fcMesh);
    }

    // 3. Battery underneath
    if (battery) {
      const batH = battery.cells >= 12 ? 0.36 : battery.cells >= 6 ? 0.28 : 0.2;
      const batMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, batH, 1.05),
        new THREE.MeshStandardMaterial({ color: isElecErr ? 0xef4444 : 0xfacc15, roughness: 0.5 })
      );
      batMesh.position.y = -0.11 - batH / 2;
      droneGroup.add(batMesh);
    }

    // 4. GPS Mast on Top Plate
    if (nav && nav.hasGps && !flags.navExcluded) {
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.38, 10),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
      );
      mast.position.set(0.18, 0.62, 0.18);
      droneGroup.add(mast);

      const puck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.06, 20),
        new THREE.MeshStandardMaterial({ color: 0x10b981 })
      );
      puck.position.set(0.18, 0.82, 0.18);
      droneGroup.add(puck);
    }

    // 5. Front Payload / Camera (-Z direction)
    if (flags.payloadExcluded) {
      const wPay = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.46, 0.28, 0.38)),
        new THREE.LineBasicMaterial({ color: 0x38bdf8 })
      );
      wPay.position.set(0, 0.08, -0.92);
      droneGroup.add(wPay);
    } else if (payload) {
      const payMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.26, 0.34),
        new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.45 })
      );
      payMesh.position.set(0, 0.08, -0.9);
      droneGroup.add(payMesh);
    }

    // Deadcat 3D FOV Cone
    if (frame.layoutType === "quad_deadcat") {
      const coneGeo = new THREE.ConeGeometry(1.15, 2.5, 24, 1, true);
      coneGeo.rotateX(Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(0, 0.08, -2.2);
      droneGroup.add(cone);
    }

    // 6. Arms, Individual ESCs, Motors, Coaxial Pairs & Propellers
    const arms = getArmPoints(frame);
    const propRadius = prop ? Math.max(0.38, Math.min(1.15, prop.diameterInch * 0.088)) : 0.55;
    const armMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.3 });

    arms.forEach((a) => {
      const len = Math.hypot(a.x, a.z);
      const armGeo = new THREE.BoxGeometry(0.11, 0.08, len);
      const armMesh = new THREE.Mesh(armGeo, armMat);
      armMesh.position.set(a.x / 2, 0.12, a.z / 2);
      armMesh.lookAt(a.x, 0.12, a.z);
      droneGroup.add(armMesh);

      // Individual ESC box on arm
      if (esc && esc.escType === "individual") {
        const indEsc = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.09, 0.28),
          new THREE.MeshStandardMaterial({ color: isElecErr ? 0xef4444 : 0x0284c7 })
        );
        indEsc.position.set(a.x * 0.52, 0.18, a.z * 0.52);
        indEsc.lookAt(a.x, 0.18, a.z);
        droneGroup.add(indEsc);
      }

      const motorColor = flags.motorMountMismatch || isElecErr ? 0xef4444 : 0xcbd5e1;
      const motorMat = new THREE.MeshStandardMaterial({ color: motorColor, metalness: 0.65, roughness: 0.3 });
      const statorMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.5, roughness: 0.4 });

      // Upper motor + prop
      if (motor) {
        const mBell = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 20), motorMat);
        mBell.position.set(a.x, 0.25, a.z);
        droneGroup.add(mBell);

        const mBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 20), statorMat);
        mBase.position.set(a.x, 0.16, a.z);
        droneGroup.add(mBase);
      }

      if (prop) {
        const rotor = createRotorMesh(THREE, prop, propRadius, isPropErr, false);
        rotor.outer.position.set(a.x, 0.36, a.z);
        droneGroup.add(rotor.outer);
        rotorGroups.push({ mesh: rotor.spinner, cw: a.cw });
      }

      // Lower Coaxial motor + prop (clearly separated on Y axis!)
      if (frame.coaxial) {
        if (motor) {
          const mLow = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 20), motorMat);
          mLow.position.set(a.x, -0.04, a.z);
          droneGroup.add(mLow);
        }
        if (prop) {
          const rotorLow = createRotorMesh(THREE, prop, propRadius * 0.94, isPropErr, true);
          rotorLow.outer.position.set(a.x, -0.16, a.z);
          droneGroup.add(rotorLow.outer);
          rotorGroups.push({ mesh: rotorLow.spinner, cw: !a.cw });
        }
      }
    });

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

  root.AEROBUILD_3D = { render3D, setCameraPreset };
})(typeof window !== "undefined" ? window : globalThis);
