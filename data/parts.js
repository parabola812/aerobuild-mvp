window.AEROBUILD_DATA = {
  categories: [
    { id: "frame", label: "1. 프레임", required: true },
    { id: "motor", label: "2. 모터 (4EA)", required: true },
    { id: "prop", label: "3. 프로펠러 (4EA)", required: true },
    { id: "fcEsc", label: "4. FC · ESC 스택", required: true },
    { id: "battery", label: "5. 배터리", required: true },
    { id: "payload", label: "6. GPS · 임무장비", required: true }
  ],
  parts: {
    frame: [
      {
        id: "frame_m180",
        name: "Aero-M180 초소형 3인치 프레임",
        price: 38000,
        weightG: 45,
        specText: "휠베이스 180mm · 최대 3인치 · 20x20 마운트",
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
        specText: "휠베이스 250mm · 최대 5인치 · 20/30.5 마운트",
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
        specText: "휠베이스 500mm · 최대 10인치 · 30.5 마운트",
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
        specText: "휠베이스 800mm · 최대 16인치 · 30.5 마운트",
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
        specText: "2S~4S 지원 · 개당 최대추력 260g · 최대 10A",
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
        specText: "3S~4S 지원 · 개당 최대추력 650g · 최대 12A",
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
        specText: "4S~6S 지원 · 개당 최대추력 1,650g · 최대 18A",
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
        specText: "6S 전용 · 개당 최대추력 3,200g · 최대 35A",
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
        specText: "직경 3인치 · 초소형 기체용",
        diameterInch: 3
      },
      {
        id: "prop_5",
        name: "5인치 저소음 3엽 프로펠러 (4EA)",
        price: 14000,
        weightG: 18,
        specText: "직경 5인치 · 범용 촬영·FPV용",
        diameterInch: 5
      },
      {
        id: "prop_10",
        name: "10인치 카본 고효율 프로펠러 (4EA)",
        price: 38000,
        weightG: 48,
        specText: "직경 10인치 · 연구·산업용 고효율",
        diameterInch: 10
      },
      {
        id: "prop_15",
        name: "15인치 대형 카본 프로펠러 (4EA)",
        price: 78000,
        weightG: 120,
        specText: "직경 15인치 · 고중량 페이로드용",
        diameterInch: 15
      }
    ],
    fcEsc: [
      {
        id: "fc_mini",
        name: "Mini F4 + 20A 4in1 스택",
        price: 72000,
        weightG: 12,
        specText: "2S~4S · 연속 20A · 20x20 마운트",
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
        specText: "3S~6S · 연속 45A · 30.5x30.5 마운트",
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
        specText: "4S~6S · 연속 50A · PX4/ArduPilot · 30.5 마운트",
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
        cells: 3,
        capacityMah: 1500
      },
      {
        id: "bat_4s_4500",
        name: "LiPo 4S 14.8V 4500mAh 배터리",
        price: 68000,
        weightG: 340,
        specText: "4S (14.8V) · 4,500mAh",
        cells: 4,
        capacityMah: 4500
      },
      {
        id: "bat_6s_6000",
        name: "LiPo 6S 22.2V 6000mAh 배터리",
        price: 145000,
        weightG: 640,
        specText: "6S (22.2V) · 6,000mAh",
        cells: 6,
        capacityMah: 6000
      },
      {
        id: "bat_6s_10000",
        name: "LiPo 6S 22.2V 10000mAh 고용량 배터리",
        price: 230000,
        weightG: 920,
        specText: "6S (22.2V) · 10,000mAh",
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
        specText: "초경량 고정형 카메라 (25g)"
      },
      {
        id: "pay_gimbal_gps",
        name: "FHD 짐벌 액션캠 + 미니 GPS",
        price: 165000,
        weightG: 145,
        specText: "2축 짐벌 촬영 + GNSS 모듈 (145g)"
      },
      {
        id: "pay_thermal_rtk",
        name: "RTK GPS + 열화상·광학 듀얼 카메라",
        price: 540000,
        weightG: 480,
        specText: "정밀 측위 RTK + 시설점검용 듀얼센서 (480g)"
      }
    ]
  }
};
