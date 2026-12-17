window.AEROBUILD_DATA = {
  categories: [
    { id: "frame", label: "1. 프레임 (기체 구조)", skippable: false, qtyMode: "single" },
    { id: "motor", label: "2. 모터", skippable: false, qtyMode: "motorCount" },
    { id: "prop", label: "3. 프로펠러", skippable: false, qtyMode: "motorCount" },
    { id: "esc", label: "4. ESC (변속기)", skippable: true, qtyMode: "esc" },
    { id: "power", label: "5. 파워보드 (PDB/PMU·BEC)", skippable: true, qtyMode: "single" },
    { id: "fc", label: "6. 비행제어기 (FC)", skippable: true, qtyMode: "single" },
    { id: "battery", label: "7. 배터리", skippable: false, qtyMode: "single" },
    { id: "nav", label: "8. GPS · 수신기 · 텔레메트리", skippable: true, qtyMode: "single" },
    { id: "payload", label: "9. 임무장비 (카메라·센서)", skippable: true, qtyMode: "single" }
  ],
  layoutLabels: {
    quad_x: "True-X 쿼드콥터 (4암 · 4모터)",
    quad_deadcat: "데드캣 쿼드 (4암 · 화각확보)",
    hexa_6: "헥사콥터 (6암 · 6모터 이중화)",
    coax_y6: "동축반전 Y6 (3암 · 6모터)",
    coax_x8: "동축반전 X8 (4암 · 8모터)",
    octa_8: "옥타콥터 (8암 · 8모터 대형)"
  },
  examplePrompts: [
    {
      id: "ex_deadcat",
      label: "영상 촬영 데드캣 (4종)",
      text: "여행·풍경 4K 영상 찍을 건데 화면에 프로펠러가 안 걸리게 해주고 2kg 이하 4종 자격증으로 맞춰줘"
    },
    {
      id: "ex_hexa",
      label: "강풍 시설점검 헥사 (사업용)",
      text: "해안가 바람 부는 곳에서 열화상 카메라 달고 안전하게 시설물 점검할 사업용 드론 추천해줘"
    },
    {
      id: "ex_coax",
      label: "동축 X8 고중량 라이다",
      text: "900g급 LiDAR 센서 달고 좁은 공간에서도 이착륙 가능한 고중량 동축반전 X8 산업용 드론 짜줘"
    },
    {
      id: "ex_rd",
      label: "연구실 베어본 (FC/GPS 제외)",
      text: "대학 연구실 실내 모션캡처용이라 GPS 빼고 보유 중인 Pixhawk랑 Jetson 450g 올릴 베어본 견적 내줘"
    }
  ],
  presets: {
    ai_deadcat: {
      label: "데드캣 촬영",
      desc: "5인치 데드캣 · 화각 확보 (4종)",
      purpose: "nonprofit",
      labor: "rtf",
      customPayloadG: 0,
      selected: {
        frame: "frame_f260_dc",
        motor: "motor_2207",
        prop: "prop_5_3b",
        esc: "esc_4in1_45a",
        power: "pwr_pdb_5v12v",
        fc: "fc_f405_std",
        battery: "bat_4s_4500",
        nav: "nav_m10_elrs",
        payload: "pay_action_gimbal"
      },
      excluded: { esc: false, power: false, fc: false, nav: false, payload: false }
    },
    hexa_industrial: {
      label: "헥사 점검",
      desc: "680급 헥사 · 열화상·RTK (3종)",
      purpose: "commercial",
      labor: "rtf",
      customPayloadG: 0,
      selected: {
        frame: "frame_h680_hexa",
        motor: "motor_3508",
        prop: "prop_13_2b",
        esc: "esc_ind_40a",
        power: "pwr_pm02d",
        fc: "fc_pixhawk_6c",
        battery: "bat_6s_6000",
        nav: "nav_rtk_telem",
        payload: "pay_thermal_dual"
      },
      excluded: { esc: false, power: false, fc: false, nav: false, payload: false }
    },
    coax_x8: {
      label: "동축 X8",
      desc: "650급 동축반전 8로터 · LiDAR",
      purpose: "commercial",
      labor: "rtf",
      customPayloadG: 0,
      selected: {
        frame: "frame_x650_coax8",
        motor: "motor_4114",
        prop: "prop_15_2b",
        esc: "esc_ind_40a",
        power: "pwr_pm02d",
        fc: "fc_pixhawk_6c",
        battery: "bat_6s_10000",
        nav: "nav_rtk_telem",
        payload: "pay_lidar_map"
      },
      excluded: { esc: false, power: false, fc: false, nav: false, payload: false }
    },
    rd_barebone: {
      label: "연구 베어본",
      desc: "FC·GPS 제외 + 450g Jetson",
      purpose: "nonprofit",
      labor: "barebone",
      customPayloadG: 450,
      selected: {
        frame: "frame_x500_quad",
        motor: "motor_3508",
        prop: "prop_10_2b",
        esc: "esc_4in1_45a",
        power: "pwr_pdb_5v12v",
        fc: "fc_pixhawk_6c",
        battery: "bat_6s_6000",
        nav: "nav_elrs_only",
        payload: "pay_micro_hd"
      },
      excluded: { esc: false, power: false, fc: true, nav: true, payload: true }
    },
    conflict_v3: {
      label: "충돌 테스트",
      desc: "중형모터+3인치프롭 · 마운트오류",
      purpose: "nonprofit",
      labor: "rtf",
      customPayloadG: 0,
      selected: {
        frame: "frame_f250_x",
        motor: "motor_3508",
        prop: "prop_3_3b",
        esc: "esc_4in1_20a",
        power: "pwr_micro_bec",
        fc: "fc_pixhawk_6c",
        battery: "bat_6s_6000",
        nav: "nav_m10_elrs",
        payload: "pay_micro_hd"
      },
      excluded: { esc: false, power: false, fc: false, nav: false, payload: false }
    }
  },
  laborOptions: [
    {
      id: "rtf",
      label: "완조립 + 비행 세팅 (RTF)",
      price: 140000,
      desc: "전장 납땜·ESC 캘리브레이션·FC 튜닝 및 호버링 테스트 출고"
    },
    {
      id: "barebone",
      label: "연구용 반조립 (Barebone/ARF)",
      price: 80000,
      desc: "프레임·모터·ESC·파워보드까지 조립 (FC·센서 슬롯 개방)"
    },
    {
      id: "diy",
      label: "부품만 수령 (DIY 키트)",
      price: 0,
      desc: "호환 검증된 부품 일괄 발송 (조립 공임 없음)"
    }
  ],
  parts: {
    frame: [
      {
        id: "frame_m180_whoop",
        name: "Aero-M180 초소형 3인치 쿼드 프레임",
        price: 38000,
        weightG: 45,
        layoutType: "quad_x",
        armCount: 4,
        motorCount: 4,
        coaxial: false,
        coaxialEffFactor: 1.0,
        redundancy: false,
        wheelbaseMm: 180,
        maxPropInch: 3.5,
        motorMounts: [9, 12],
        stackMounts: [20],
        svgScale: 0.68,
        badges: ["True-X 4모터", "250g급", "최대 3.5\"", "9/12mm홀"]
      },
      {
        id: "frame_f250_x",
        name: "Aero-F250 컴팩트 5인치 True-X 프레임",
        price: 59000,
        weightG: 115,
        layoutType: "quad_x",
        armCount: 4,
        motorCount: 4,
        coaxial: false,
        coaxialEffFactor: 1.0,
        redundancy: false,
        wheelbaseMm: 250,
        maxPropInch: 5.5,
        motorMounts: [16],
        stackMounts: [20, 30.5],
        svgScale: 0.84,
        badges: ["True-X 4모터", "최대 5.5\"", "16mm홀"]
      },
      {
        id: "frame_f260_dc",
        name: "Aero-DC5 5인치 데드캣 시네마틱 프레임",
        price: 76000,
        weightG: 128,
        layoutType: "quad_deadcat",
        armCount: 4,
        motorCount: 4,
        coaxial: false,
        coaxialEffFactor: 1.0,
        redundancy: false,
        wheelbaseMm: 260,
        maxPropInch: 5.5,
        motorMounts: [16],
        stackMounts: [20, 30.5],
        svgScale: 0.86,
        badges: ["데드캣 4모터", "프롭 화각간섭 0%", "최대 5.5\""]
      },
      {
        id: "frame_f320_dc7",
        name: "Aero-DC7 7인치 데드캣 롱레인지 프레임",
        price: 105000,
        weightG: 195,
        layoutType: "quad_deadcat",
        armCount: 4,
        motorCount: 4,
        coaxial: false,
        coaxialEffFactor: 1.0,
        redundancy: false,
        wheelbaseMm: 320,
        maxPropInch: 7.5,
        motorMounts: [16, 19],
        stackMounts: [20, 30.5],
        svgScale: 0.94,
        badges: ["데드캣 4모터", "장거리 촬영", "최대 7.5\""]
      },
      {
        id: "frame_x500_quad",
        name: "Aero-X500 카본 연구·산업용 쿼드 프레임",
        price: 125000,
        weightG: 420,
        layoutType: "quad_x",
        armCount: 4,
        motorCount: 4,
        coaxial: false,
        coaxialEffFactor: 1.0,
        redundancy: false,
        wheelbaseMm: 500,
        maxPropInch: 11,
        motorMounts: [19, 25],
        stackMounts: [30.5],
        svgScale: 1.02,
        badges: ["True-X 4모터", "연구용 레일", "최대 11\""]
      },
      {
        id: "frame_y6_550",
        name: "Aero-Y6 550급 동축반전 Y6 프레임",
        price: 195000,
        weightG: 510,
        layoutType: "coax_y6",
        armCount: 3,
        motorCount: 6,
        coaxial: true,
        coaxialEffFactor: 0.8,
        redundancy: true,
        wheelbaseMm: 550,
        maxPropInch: 13,
        motorMounts: [19, 25],
        stackMounts: [30.5],
        svgScale: 1.04,
        badges: ["동축 Y6 (6모터)", "모터 이중화", "최대 13\""]
      },
      {
        id: "frame_h680_hexa",
        name: "Aero-H680 카본 접이식 헥사콥터 프레임",
        price: 260000,
        weightG: 680,
        layoutType: "hexa_6",
        armCount: 6,
        motorCount: 6,
        coaxial: false,
        coaxialEffFactor: 1.0,
        redundancy: true,
        wheelbaseMm: 680,
        maxPropInch: 13.5,
        motorMounts: [19, 25],
        stackMounts: [30.5],
        svgScale: 1.12,
        badges: ["헥사 6모터", "강풍·모터고장 안전", "최대 13.5\""]
      },
      {
        id: "frame_x650_coax8",
        name: "Aero-X8 650급 동축반전 X8 산업 프레임",
        price: 310000,
        weightG: 790,
        layoutType: "coax_x8",
        armCount: 4,
        motorCount: 8,
        coaxial: true,
        coaxialEffFactor: 0.8,
        redundancy: true,
        wheelbaseMm: 650,
        maxPropInch: 15.5,
        motorMounts: [25],
        stackMounts: [30.5],
        svgScale: 1.12,
        badges: ["동축 X8 (8모터)", "컴팩트 고추력", "최대 15.5\""]
      },
      {
        id: "frame_o900_octa",
        name: "Aero-O900 대형 방제·물류 옥타콥터 프레임",
        price: 450000,
        weightG: 1380,
        layoutType: "octa_8",
        armCount: 8,
        motorCount: 8,
        coaxial: false,
        coaxialEffFactor: 1.0,
        redundancy: true,
        wheelbaseMm: 900,
        maxPropInch: 18.5,
        motorMounts: [25],
        stackMounts: [30.5],
        svgScale: 1.2,
        badges: ["옥타 8모터", "초고중량", "최대 18.5\""]
      }
    ],
    motor: [
      {
        id: "motor_1404",
        name: "Micro 1404 3800KV 초경량 모터",
        unitPrice: 17000,
        unitWeightG: 9,
        minCells: 2,
        maxCells: 4,
        maxThrustG: 260,
        maxCurrentA: 10,
        minPropInch: 2.5,
        maxPropInch: 3.5,
        allowedBlades: [2, 3],
        mountPattern: 9,
        shaftType: "tmount",
        badges: ["9mm홀", "T-Mount", "2.5~3.5\"프롭", "2~4S", "260g/개"]
      },
      {
        id: "motor_2207",
        name: "Cine 2207 1950KV 고속 모터",
        unitPrice: 24000,
        unitWeightG: 34,
        minCells: 4,
        maxCells: 6,
        maxThrustG: 1100,
        maxCurrentA: 32,
        minPropInch: 4.5,
        maxPropInch: 5.5,
        allowedBlades: [2, 3],
        mountPattern: 16,
        shaftType: "m5",
        badges: ["16mm홀", "M5샤프트", "4.5~5.5\"프롭", "4~6S", "1,100g/개"]
      },
      {
        id: "motor_2212",
        name: "Camera 2212 920KV 범용 모터",
        unitPrice: 21000,
        unitWeightG: 52,
        minCells: 3,
        maxCells: 4,
        maxThrustG: 720,
        maxCurrentA: 14,
        minPropInch: 5,
        maxPropInch: 9,
        allowedBlades: [2, 3],
        mountPattern: 16,
        shaftType: "m5",
        badges: ["16mm홀", "M5샤프트", "5~9\"프롭", "3~4S", "720g/개"]
      },
      {
        id: "motor_2806",
        name: "LongRange 2806.5 1300KV 모터",
        unitPrice: 36000,
        unitWeightG: 48,
        minCells: 4,
        maxCells: 6,
        maxThrustG: 1450,
        maxCurrentA: 30,
        minPropInch: 6,
        maxPropInch: 7.5,
        allowedBlades: [2, 3],
        mountPattern: 19,
        shaftType: "m5",
        badges: ["19mm홀", "M5샤프트", "6~7.5\"프롭", "4~6S", "1,450g/개"]
      },
      {
        id: "motor_3508",
        name: "T-Pro 3508 580KV 중형 고효율 모터",
        unitPrice: 54000,
        unitWeightG: 90,
        minCells: 4,
        maxCells: 6,
        maxThrustG: 1650,
        maxCurrentA: 18,
        minPropInch: 9,
        maxPropInch: 13.5,
        allowedBlades: [2],
        mountPattern: 19,
        shaftType: "bolton",
        badges: ["19mm홀", "볼트온(2엽)", "9~13.5\"프롭", "4~6S", "1,650g/개"]
      },
      {
        id: "motor_4114",
        name: "Industrial 4114 340KV 고토크 모터",
        unitPrice: 82000,
        unitWeightG: 135,
        minCells: 6,
        maxCells: 6,
        maxThrustG: 2600,
        maxCurrentA: 24,
        minPropInch: 12,
        maxPropInch: 16,
        allowedBlades: [2],
        mountPattern: 25,
        shaftType: "bolton",
        badges: ["25mm홀", "볼트온(2엽)", "12~16\"프롭", "6S전용", "2,600g/개"]
      },
      {
        id: "motor_5010",
        name: "Heavy 5010 300KV 대형 토크 모터",
        unitPrice: 110000,
        unitWeightG: 195,
        minCells: 6,
        maxCells: 12,
        maxThrustG: 3400,
        maxCurrentA: 32,
        minPropInch: 14,
        maxPropInch: 18.5,
        allowedBlades: [2],
        mountPattern: 25,
        shaftType: "bolton",
        badges: ["25mm홀", "볼트온(2엽)", "14~18.5\"프롭", "6~12S", "3,400g/개"]
      },
      {
        id: "motor_6215",
        name: "Ultra 6215 170KV 초중량 리프트 모터",
        unitPrice: 168000,
        unitWeightG: 310,
        minCells: 12,
        maxCells: 12,
        maxThrustG: 5800,
        maxCurrentA: 45,
        minPropInch: 17,
        maxPropInch: 22,
        allowedBlades: [2],
        mountPattern: 25,
        shaftType: "bolton",
        badges: ["25mm홀", "볼트온(2엽)", "17~22\"프롭", "12S전용", "5,800g/개"]
      }
    ],
    prop: [
      {
        id: "prop_3_3b",
        name: "3인치 초경량 3엽 프로펠러",
        unitPrice: 2300,
        unitWeightG: 2,
        diameterInch: 3,
        blades: 3,
        hubType: "tmount",
        badges: ["3인치", "3엽", "T-Mount"]
      },
      {
        id: "prop_5_3b",
        name: "5인치 저소음 3엽 프로펠러",
        unitPrice: 3500,
        unitWeightG: 4.5,
        diameterInch: 5,
        blades: 3,
        hubType: "m5",
        badges: ["5인치", "3엽", "M5 너트"]
      },
      {
        id: "prop_5_2b",
        name: "5인치 고효율 2엽 프로펠러",
        unitPrice: 3200,
        unitWeightG: 3.5,
        diameterInch: 5,
        blades: 2,
        hubType: "m5",
        badges: ["5인치", "2엽", "M5 너트"]
      },
      {
        id: "prop_7_3b",
        name: "7인치 장거리 3엽 프로펠러",
        unitPrice: 6000,
        unitWeightG: 9.5,
        diameterInch: 7,
        blades: 3,
        hubType: "m5",
        badges: ["7인치", "3엽", "M5 너트"]
      },
      {
        id: "prop_7_2b",
        name: "7인치 크루즈 2엽 프로펠러",
        unitPrice: 5500,
        unitWeightG: 8,
        diameterInch: 7,
        blades: 2,
        hubType: "m5",
        badges: ["7인치", "2엽", "M5 너트"]
      },
      {
        id: "prop_10_2b",
        name: "10인치 카본 2엽 산업용 프로펠러",
        unitPrice: 9500,
        unitWeightG: 12,
        diameterInch: 10,
        blades: 2,
        hubType: "bolton",
        badges: ["10인치", "2엽 카본", "볼트온"]
      },
      {
        id: "prop_13_2b",
        name: "13인치 카본 2엽 고효율 프로펠러",
        unitPrice: 14500,
        unitWeightG: 19,
        diameterInch: 13,
        blades: 2,
        hubType: "bolton",
        badges: ["13인치", "2엽 카본", "볼트온"]
      },
      {
        id: "prop_15_2b",
        name: "15인치 폴딩 카본 2엽 프로펠러",
        unitPrice: 21000,
        unitWeightG: 30,
        diameterInch: 15,
        blades: 2,
        hubType: "bolton",
        badges: ["15인치", "2엽 폴딩", "볼트온"]
      },
      {
        id: "prop_18_2b",
        name: "18인치 대형 폴딩 카본 2엽 프로펠러",
        unitPrice: 32000,
        unitWeightG: 48,
        diameterInch: 18,
        blades: 2,
        hubType: "bolton",
        badges: ["18인치", "2엽 대형", "볼트온"]
      }
    ],
    esc: [
      {
        id: "esc_4in1_20a",
        name: "Mini 20A 4-in-1 통합 ESC",
        escType: "4in1",
        channels: 4,
        price: 38000,
        weightG: 8,
        minCells: 2,
        maxCells: 4,
        maxCurrentA: 20,
        mountSizeMm: 20,
        badges: ["4채널 통합", "2~4S", "20A", "20×20mm"]
      },
      {
        id: "esc_4in1_45a",
        name: "BLHeli32 45A 4-in-1 통합 ESC",
        escType: "4in1",
        channels: 4,
        price: 62000,
        weightG: 15,
        minCells: 3,
        maxCells: 6,
        maxCurrentA: 45,
        mountSizeMm: 30.5,
        badges: ["4채널 통합", "3~6S", "45A", "30.5×30.5"]
      },
      {
        id: "esc_ind_40a",
        name: "Industrial 40A 개별 암-마운트 ESC",
        escType: "individual",
        channels: 1,
        unitPrice: 26000,
        unitWeightG: 22,
        minCells: 4,
        maxCells: 6,
        maxCurrentA: 40,
        mountSizeMm: null,
        badges: ["개별 ESC(모터수 연동)", "4~6S", "40A", "4/6/8기체 지원"]
      },
      {
        id: "esc_ind_60a",
        name: "Heavy HV 60A 개별 방수 ESC",
        escType: "individual",
        channels: 1,
        unitPrice: 44000,
        unitWeightG: 36,
        minCells: 6,
        maxCells: 12,
        maxCurrentA: 60,
        mountSizeMm: null,
        badges: ["개별 ESC(모터수 연동)", "6~12S", "60A", "고전압 방수"]
      }
    ],
    power: [
      {
        id: "pwr_micro_bec",
        name: "Micro PDB + 5V 2A BEC 전원보드",
        price: 12000,
        weightG: 6,
        minCells: 2,
        maxCells: 4,
        maxTotalCurrentA: 60,
        becOutputs: ["5V"],
        forPixhawk: false,
        badges: ["2~4S", "최대 60A", "5V BEC"]
      },
      {
        id: "pwr_pdb_5v12v",
        name: "Matek FCHUB PDB + 듀얼 BEC (5V/12V)",
        price: 24000,
        weightG: 14,
        minCells: 3,
        maxCells: 6,
        maxTotalCurrentA: 180,
        becOutputs: ["5V", "12V"],
        forPixhawk: false,
        badges: ["3~6S", "최대 180A", "5V/12V BEC"]
      },
      {
        id: "pwr_pm02d",
        name: "PM02D 산업용 파워보드 + 디지털 PMU/BEC",
        price: 58000,
        weightG: 48,
        minCells: 4,
        maxCells: 12,
        maxTotalCurrentA: 240,
        becOutputs: ["5V", "12V"],
        forPixhawk: true,
        badges: ["4~12S", "최대 240A", "Pixhawk PMU"]
      },
      {
        id: "pwr_heavy_pdb",
        name: "Heavy 360A 버스바 PDB + 다중 PMU/BEC",
        price: 115000,
        weightG: 95,
        minCells: 6,
        maxCells: 12,
        maxTotalCurrentA: 360,
        becOutputs: ["5V", "12V", "19V"],
        forPixhawk: true,
        badges: ["6~12S", "최대 360A", "대형/온보드PC 전원"]
      }
    ],
    fc: [
      {
        id: "fc_f4_mini",
        name: "Mini F411 비행제어기 (4채널 · Betaflight)",
        price: 42000,
        weightG: 6,
        mountSizeMm: 20,
        maxMotorChannels: 4,
        requiresPmu: false,
        badges: ["20×20mm", "최대 4모터", "Betaflight"]
      },
      {
        id: "fc_f405_std",
        name: "Speedy F405 v4 비행제어기 (8채널 · INAV)",
        price: 56000,
        weightG: 10,
        mountSizeMm: 30.5,
        maxMotorChannels: 8,
        requiresPmu: false,
        badges: ["30.5×30.5", "최대 8모터", "INAV/Betaflight"]
      },
      {
        id: "fc_pixhawk_6c",
        name: "Pixhawk 6C 오픈소스 FC (16채널 · PX4)",
        price: 265000,
        weightG: 58,
        mountSizeMm: 30.5,
        maxMotorChannels: 16,
        requiresPmu: true,
        badges: ["30.5×30.5", "최대 16모터", "PX4·ArduPilot", "PMU필요"]
      }
    ],
    battery: [
      {
        id: "bat_3s_850",
        name: "LiPo 3S 11.1V 850mAh 초경량 배터리",
        price: 21000,
        weightG: 68,
        cells: 3,
        capacityMah: 850,
        badges: ["3S (11.1V)", "850mAh", "250g급"]
      },
      {
        id: "bat_4s_1500",
        name: "LiPo 4S 14.8V 1500mAh 고방전 배터리",
        price: 36000,
        weightG: 175,
        cells: 4,
        capacityMah: 1500,
        badges: ["4S (14.8V)", "1,500mAh", "5인치 기동"]
      },
      {
        id: "bat_4s_4500",
        name: "LiPo 4S 14.8V 4500mAh 촬영용 배터리",
        price: 68000,
        weightG: 340,
        cells: 4,
        capacityMah: 4500,
        badges: ["4S (14.8V)", "4,500mAh", "장시간 촬영"]
      },
      {
        id: "bat_6s_6000",
        name: "LiPo 6S 22.2V 6000mAh 산업·연구용",
        price: 145000,
        weightG: 640,
        cells: 6,
        capacityMah: 6000,
        badges: ["6S (22.2V)", "6,000mAh", "중형 표준"]
      },
      {
        id: "bat_6s_10000",
        name: "LiPo 6S 22.2V 10000mAh 고용량 팩",
        price: 230000,
        weightG: 920,
        cells: 6,
        capacityMah: 10000,
        badges: ["6S (22.2V)", "10,000mAh", "고중량 장시간"]
      },
      {
        id: "bat_12s_16000",
        name: "LiPo 12S 44.4V 16000mAh 대형 산업 팩",
        price: 580000,
        weightG: 2650,
        cells: 12,
        capacityMah: 16000,
        badges: ["12S (44.4V)", "16,000mAh", "방제·물류"]
      }
    ],
    nav: [
      {
        id: "nav_elrs_only",
        name: "ELRS 2.4GHz 수신기 단독 (GPS 미포함)",
        price: 28000,
        weightG: 6,
        hasGps: false,
        hasRtk: false,
        badges: ["수신기만", "실내/FPV용", "GPS 없음"]
      },
      {
        id: "nav_m10_elrs",
        name: "M10 GPS/나침반 + ELRS 수신기 세트",
        price: 68000,
        weightG: 18,
        hasGps: true,
        hasRtk: false,
        badges: ["M10 GPS", "RTH 자동귀환", "ELRS"]
      },
      {
        id: "nav_rtk_telem",
        name: "RTK 정밀 GPS + 915MHz 텔레메트리 + 이중수신기",
        price: 245000,
        weightG: 62,
        hasGps: true,
        hasRtk: true,
        badges: ["cm급 RTK", "GCS 텔레메트리", "이중화 수신"]
      }
    ],
    payload: [
      {
        id: "pay_micro_hd",
        name: "초경량 HD FPV · 기록 카메라",
        price: 42000,
        weightG: 18,
        badges: ["18g", "초경량 250g급"]
      },
      {
        id: "pay_action_gimbal",
        name: "4K 액션캠 + 2축 브러시리스 짐벌",
        price: 185000,
        weightG: 165,
        badges: ["165g", "4K 손떨림보정"]
      },
      {
        id: "pay_thermal_dual",
        name: "열화상 · 30배 광학 듀얼 점검 짐벌",
        price: 540000,
        weightG: 420,
        badges: ["420g", "열화상", "시설물 점검"]
      },
      {
        id: "pay_lidar_map",
        name: "3D LiDAR + 정사영상 매핑 센서 모듈",
        price: 920000,
        weightG: 980,
        badges: ["980g", "3D 측량", "고중량"]
      }
    ]
  }
};
