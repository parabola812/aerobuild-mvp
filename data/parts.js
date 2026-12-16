window.AEROBUILD_DATA = {
  categories: [
    { id: "frame", label: "1. 프레임", skippable: false },
    { id: "motor", label: "2. 모터 (4EA)", skippable: false },
    { id: "prop", label: "3. 프로펠러 (4EA)", skippable: false },
    { id: "fcEsc", label: "4. FC · ESC 스택", skippable: true },
    { id: "battery", label: "5. 배터리", skippable: false },
    { id: "payload", label: "6. GPS · 임무장비", skippable: true }
  ],
  presets: {
    starter: {
      label: "입문 촬영용",
      desc: "5인치 경량 촬영 기체 (4종)",
      purpose: "nonprofit",
      labor: "rtf",
      customPayloadG: 0,
      selected: {
        frame: "frame_f250",
        motor: "motor_2212",
        prop: "prop_5",
        fcEsc: "fc_speedy",
        battery: "bat_4s_4500",
        payload: "pay_gimbal_gps"
      },
      excluded: { fcEsc: false, payload: false }
    },
    industrial: {
      label: "산업 · 점검용",
      desc: "열화상·RTK 정밀 점검 (3종)",
      purpose: "commercial",
      labor: "rtf",
      customPayloadG: 0,
      selected: {
        frame: "frame_x500",
        motor: "motor_3508",
        prop: "prop_10",
        fcEsc: "fc_pixhawk",
        battery: "bat_6s_6000",
        payload: "pay_thermal_rtk"
      },
      excluded: { fcEsc: false, payload: false }
    },
    barebone: {
      label: "연구용 베어본",
      desc: "FC·GPS 제외 + 450g 페이로드",
      purpose: "nonprofit",
      labor: "barebone",
      customPayloadG: 450,
      selected: {
        frame: "frame_x500",
        motor: "motor_3508",
        prop: "prop_10",
        fcEsc: "fc_pixhawk",
        battery: "bat_6s_6000",
        payload: "pay_gimbal_gps"
      },
      excluded: { fcEsc: true, payload: true }
    },
    conflict: {
      label: "비호환 테스트",
      desc: "프로펠러 간섭 + 전압 불일치",
      purpose: "nonprofit",
      labor: "rtf",
      customPayloadG: 0,
      selected: {
        frame: "frame_f250",
        motor: "motor_2212",
        prop: "prop_10",
        fcEsc: "fc_mini",
        battery: "bat_6s_6000",
        payload: "pay_thermal_rtk"
      },
      excluded: { fcEsc: false, payload: false }
    }
  },
  laborOptions: [
    {
      id: "rtf",
      label: "완조립 + 비행 세팅 (RTF)",
      price: 120000,
      desc: "납땜·배선·펌웨어 세팅 및 호버링 테스트 출고"
    },
    {
      id: "barebone",
      label: "연구용 반조립 (Barebone/ARF)",
      price: 70000,
      desc: "프레임·모터·배선만 조립 출고 (FC·센서 슬롯 개방)"
    },
    {
      id: "diy",
      label: "부품만 수령 (DIY 키트)",
      price: 0,
      desc: "개별 부품 포장 발송 (조립 공임 없음)"
    }
  ],
  parts: {
    frame: [
      {
        id: "frame_m180",
        name: "Aero-M180 초소형 3인치 프레임",
        price: 38000,
        weightG: 45,
        specText: "휠베이스 180mm · 최대 3\" · 20×20",
        badges: ["초경량", "최대 3인치", "20×20mm"],
        wheelbaseMm: 180,
        maxPropInch: 3,
        mountSizesMm: [20],
        svgScale: 0.72
      },
      {
        id: "frame_f250",
        name: "Aero-F250 컴팩트 5인치 프레임",
        price: 59000,
        weightG: 115,
        specText: "휠베이스 250mm · 최대 5\" · 20/30.5",
        badges: ["범용 5인치", "최대 5인치", "듀얼 마운트"],
        wheelbaseMm: 250,
        maxPropInch: 5,
        mountSizesMm: [20, 30.5],
        svgScale: 0.88
      },
      {
        id: "frame_x500",
        name: "Aero-X500 카본 연구·산업용 프레임",
        price: 115000,
        weightG: 420,
        specText: "휠베이스 500mm · 최대 10\" · 30.5",
        badges: ["연구·산업용", "최대 10인치", "상하판 레일"],
        wheelbaseMm: 500,
        maxPropInch: 10,
        mountSizesMm: [30.5],
        svgScale: 1.06
      },
      {
        id: "frame_h800",
        name: "Aero-H800 대형 방제·물류 프레임",
        price: 290000,
        weightG: 1450,
        specText: "휠베이스 800mm · 최대 16\" · 30.5",
        badges: ["고중량", "최대 16인치", "접이식 암"],
        wheelbaseMm: 800,
        maxPropInch: 16,
        mountSizesMm: [30.5],
        svgScale: 1.24
      }
    ],
    motor: [
      {
        id: "motor_1404",
        name: "Micro 1404 3800KV 모터 (4EA)",
        price: 68000,
        weightG: 36,
        specText: "2S~4S · 추력 260g/개 · 10A",
        badges: ["2S~4S", "총추력 1,040g", "10A"],
        minCells: 2,
        maxCells: 4,
        maxThrustG: 260,
        maxCurrentA: 10
      },
      {
        id: "motor_2212",
        name: "Camera 2212 1000KV 모터 (4EA)",
        price: 84000,
        weightG: 140,
        specText: "3S~4S · 추력 650g/개 · 12A",
        badges: ["3S~4S", "총추력 2,600g", "12A"],
        minCells: 3,
        maxCells: 4,
        maxThrustG: 650,
        maxCurrentA: 12
      },
      {
        id: "motor_3508",
        name: "T-Pro 3508 580KV 모터 (4EA)",
        price: 210000,
        weightG: 360,
        specText: "4S~6S · 추력 1,650g/개 · 18A",
        badges: ["4S~6S", "총추력 6,600g", "18A"],
        minCells: 4,
        maxCells: 6,
        maxThrustG: 1650,
        maxCurrentA: 18
      },
      {
        id: "motor_5010",
        name: "Heavy 5010 360KV 모터 (4EA)",
        price: 340000,
        weightG: 680,
        specText: "6S 전용 · 추력 3,200g/개 · 35A",
        badges: ["6S 전용", "총추력 12,800g", "35A"],
        minCells: 6,
        maxCells: 6,
        maxThrustG: 3200,
        maxCurrentA: 35
      }
    ],
    prop: [
      {
        id: "prop_3",
        name: "3인치 경량 3엽 프로펠러 (4EA)",
        price: 9000,
        weightG: 8,
        specText: "직경 3인치 · 소형 기체용",
        badges: ["3인치", "3엽", "초경량"],
        diameterInch: 3
      },
      {
        id: "prop_5",
        name: "5인치 저소음 3엽 프로펠러 (4EA)",
        price: 14000,
        weightG: 18,
        specText: "직경 5인치 · 촬영·범용",
        badges: ["5인치", "저소음", "밸런싱"],
        diameterInch: 5
      },
      {
        id: "prop_10",
        name: "10인치 카본 고효율 프로펠러 (4EA)",
        price: 38000,
        weightG: 48,
        specText: "직경 10인치 · 산업·연구용",
        badges: ["10인치", "풀카본", "고효율"],
        diameterInch: 10
      },
      {
        id: "prop_15",
        name: "15인치 대형 카본 프로펠러 (4EA)",
        price: 78000,
        weightG: 120,
        specText: "직경 15인치 · 고중량 운반용",
        badges: ["15인치", "대형", "고추력"],
        diameterInch: 15
      }
    ],
    fcEsc: [
      {
        id: "fc_mini",
        name: "Mini F4 + 20A 4in1 스택",
        price: 72000,
        weightG: 12,
        specText: "2S~4S · 20A · 20×20mm",
        badges: ["2S~4S", "20A", "20×20"],
        minCells: 2,
        maxCells: 4,
        maxCurrentA: 20,
        mountSizeMm: 20
      },
      {
        id: "fc_speedy",
        name: "Speedy F405 + 45A 4in1 스택",
        price: 98000,
        weightG: 24,
        specText: "3S~6S · 45A · 30.5×30.5mm",
        badges: ["3S~6S", "45A", "30.5×30.5"],
        minCells: 3,
        maxCells: 6,
        maxCurrentA: 45,
        mountSizeMm: 30.5
      },
      {
        id: "fc_pixhawk",
        name: "Pixhawk 6C + 50A 연구용 세트",
        price: 320000,
        weightG: 115,
        specText: "4S~6S · 50A · PX4/ArduPilot",
        badges: ["4S~6S", "PX4 호환", "30.5×30.5"],
        minCells: 4,
        maxCells: 6,
        maxCurrentA: 50,
        mountSizeMm: 30.5
      }
    ],
    battery: [
      {
        id: "bat_3s_1500",
        name: "LiPo 3S 11.1V 1500mAh 배터리",
        price: 29000,
        weightG: 118,
        specText: "3S (11.1V) · 1,500mAh",
        badges: ["3S", "1,500mAh", "경량"],
        cells: 3,
        capacityMah: 1500
      },
      {
        id: "bat_4s_4500",
        name: "LiPo 4S 14.8V 4500mAh 배터리",
        price: 68000,
        weightG: 340,
        specText: "4S (14.8V) · 4,500mAh",
        badges: ["4S", "4,500mAh", "촬영 표준"],
        cells: 4,
        capacityMah: 4500
      },
      {
        id: "bat_6s_6000",
        name: "LiPo 6S 22.2V 6000mAh 배터리",
        price: 145000,
        weightG: 640,
        specText: "6S (22.2V) · 6,000mAh",
        badges: ["6S", "6,000mAh", "산업·연구"],
        cells: 6,
        capacityMah: 6000
      },
      {
        id: "bat_6s_10000",
        name: "LiPo 6S 22.2V 10000mAh 고용량",
        price: 230000,
        weightG: 920,
        specText: "6S (22.2V) · 10,000mAh",
        badges: ["6S", "10,000mAh", "장시간"],
        cells: 6,
        capacityMah: 10000
      }
    ],
    payload: [
      {
        id: "pay_mini_cam",
        name: "기본 경량 HD 미니 카메라",
        price: 35000,
        weightG: 25,
        specText: "초경량 고정형 (25g)",
        badges: ["25g", "입문 촬영"]
      },
      {
        id: "pay_gimbal_gps",
        name: "FHD 짐벌 액션캠 + 미니 GPS",
        price: 165000,
        weightG: 145,
        specText: "2축 짐벌 + GNSS (145g)",
        badges: ["145g", "2축 짐벌", "GPS"]
      },
      {
        id: "pay_thermal_rtk",
        name: "RTK GPS + 열화상·광학 듀얼 카메라",
        price: 540000,
        weightG: 480,
        specText: "센티미터급 RTK + 열화상 (480g)",
        badges: ["480g", "RTK 정밀측위", "열화상"]
      }
    ]
  }
};
