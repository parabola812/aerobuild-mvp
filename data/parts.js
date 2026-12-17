window.AEROBUILD_DATA = {
  windProfiles: {
    calm: {
      id: "calm",
      label: "약풍 · 실내 (<4 m/s)",
      shortLabel: "약풍·실내",
      minTwr: 1.8,
      optMaxTwr: 2.8,
      warnMaxTwr: 3.5,
      desc: "실내·무풍 환경: 호버 스로틀 36~55%(TWR 1.8~2.8)가 가장 부드럽습니다."
    },
    moderate: {
      id: "moderate",
      label: "보통 야외 (4~8 m/s)",
      shortLabel: "보통 야외",
      minTwr: 2.0,
      optMaxTwr: 3.2,
      warnMaxTwr: 4.0,
      desc: "일반 야외 비행: 외란 대응을 위해 TWR 2.0~3.2 구간을 권장합니다."
    },
    strong: {
      id: "strong",
      label: "강풍 · 해안·산악 (8~14 m/s)",
      shortLabel: "강풍·해안",
      minTwr: 2.5,
      optMaxTwr: 4.2,
      warnMaxTwr: 5.0,
      desc: "강풍 환경: 자세 복원력과 측풍 저항을 위해 TWR 2.5~4.2 여유가 필요합니다."
    },
    chase: {
      id: "chase",
      label: "고속 추격 · 기동 (차량·액션)",
      shortLabel: "고속 추격",
      minTwr: 3.0,
      optMaxTwr: 5.5,
      warnMaxTwr: 6.5,
      desc: "차량 추격·액션 촬영·고속 기동: 급가속과 고속 순항을 위해 TWR 3.0~5.5의 고출력이 적합합니다."
    }
  },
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
    quad_x: "True-X 쿼드 (4암 · 4모터)",
    quad_deadcat: "데드캣 쿼드 (4암 · 화각확보)",
    hexa_6: "헥사콥터 (6암 · 6모터 이중화)",
    coax_y6: "동축반전 Y6 (3암 · 6모터)",
    coax_x8: "동축반전 X8 (4암 · 8모터)",
    octa_8: "옥타콥터 (8암 · 8모터 대형)"
  },
  interviewStarters: [
    {
      label: "촬영용 드론 맞추고 싶어 (모호한 질문 → 3턴 구체화)",
      text: "여행이나 야외 풍경 찍을 촬영용 드론 맞추고 싶어"
    },
    {
      label: "강풍 해안 시설점검 드론 (환경 명시)",
      text: "바닷가 강풍 환경에서 열화상 카메라 달고 안전하게 시설물 점검할 사업용 드론 짜줘"
    },
    {
      label: "연구실 실내 베어본 (FC/GPS 제외)",
      text: "대학 연구실 실내 모션캡처용이라 GPS 빼고 보유 중인 Pixhawk랑 Jetson 450g 올릴 베어본 견적 내줘"
    },
    {
      label: "250g 이하 무자격 초경량",
      text: "자격증 없이 가볍게 날릴 250g 이하 초경량 드론 추천해줘"
    }
  ],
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
        miscWeightG: 12,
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
        summary: "250g 이하 무자격·신고 면제 규격에 맞춘 초경량 카본 3인치 프레임",
        detail: {
          useCase: "실내 비행, 입문 연습, 250g 미만 비영리 항공 촬영",
          pros: "45g 초경량 설계로 배터리·카메라 포함 250g 이하 구성 가능",
          caution: "20×20mm 소형 스택과 9/12mm 소형 모터만 장착 가능",
          dims: "대각 180mm · 2mm 카본 하판 · 기타 전선/나사 추정 +12g"
        },
        badges: ["True-X 4모터", "250g급", "최대 3.5\"", "전선+12g"]
      },
      {
        id: "frame_f250_x",
        name: "Aero-F250 컴팩트 5인치 True-X 프레임",
        price: 59000,
        weightG: 115,
        miscWeightG: 35,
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
        summary: "정대칭 X-암 구조로 기동성과 내구성이 균형 잡힌 표준 5인치 프레임",
        detail: {
          useCase: "표준 야외 비행, FPV 연습, 경량 액션캠 촬영",
          pros: "무게중심이 대칭이라 PID 튜닝이 쉽고 강성이 높음",
          caution: "전방 암이 좁아 광각 카메라 촬영 시 화면 모서리에 프롭이 보일 수 있음",
          dims: "대각 250mm · 4mm 암 · 기타 전선/커넥터 추정 +35g"
        },
        badges: ["True-X 4모터", "최대 5.5\"", "16mm홀", "전선+35g"]
      },
      {
        id: "frame_f260_dc",
        name: "Aero-DC5 5인치 데드캣 시네마틱 프레임",
        price: 76000,
        weightG: 128,
        miscWeightG: 35,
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
        summary: "전방 암을 뒤로 넓혀 4K 광각 촬영 시 프로펠러가 화면에 걸리지 않는 데드캣 구조",
        detail: {
          useCase: "여행·풍경 4K 짐벌 촬영, 부동산·홍보 시네마틱 영상",
          pros: "전방 시야각(FOV) 내 프로펠러 간섭 0%, 2kg 이하(4종) 유지 용이",
          caution: "앞·뒤 암 각도가 달라 True-X 대비 급선회 민첩성은 소폭 감소",
          dims: "대각 260mm · 전방 광각 데드캣 · 기타 전선 추정 +35g"
        },
        badges: ["데드캣 4모터", "화각간섭 0%", "최대 5.5\"", "전선+35g"]
      },
      {
        id: "frame_f320_dc7",
        name: "Aero-DC7 7인치 데드캣 롱레인지 프레임",
        price: 105000,
        weightG: 195,
        miscWeightG: 35,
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
        summary: "7인치 고효율 프롭과 대용량 6S 배터리를 수용해 장거리 순항에 특화된 데드캣",
        detail: {
          useCase: "산악·해안 장거리 순항 촬영, 중거리 항공 매핑",
          pros: "프롭 간섭 없는 화각 + 7인치 저소음·장시간 순항 효율",
          caution: "기체 크기가 커 휴대성이 5인치보다 낮음",
          dims: "대각 320mm · 5mm 암 · 기타 전선 추정 +35g"
        },
        badges: ["데드캣 4모터", "장거리", "최대 7.5\"", "전선+35g"]
      },
      {
        id: "frame_x500_quad",
        name: "Aero-X500 카본 연구·산업용 쿼드 프레임",
        price: 125000,
        weightG: 420,
        miscWeightG: 50,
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
        summary: "Pixhawk·Jetson 등 연구용 컴패니언 컴퓨터 탑재가 쉬운 상하판 레일형 500급 플랫폼",
        detail: {
          useCase: "대학 연구실 자율비행 R&D, 실내 모션캡처, 경량 센서 테스트",
          pros: "상하판 공간이 넓어 자체 FC·온보드 PC·센서 마운팅이 매우 편리",
          caution: "4모터 구조이므로 모터 1개 고장 시 이중화 추락 방지는 불가",
          dims: "대각 500mm · 16mm 카본 튜브 · 기타 전선 추정 +50g"
        },
        badges: ["True-X 4모터", "연구용 레일", "최대 11\"", "전선+50g"]
      },
      {
        id: "frame_y6_550",
        name: "Aero-Y6 550급 동축반전 Y6 프레임",
        price: 195000,
        weightG: 510,
        miscWeightG: 110,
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
        summary: "3개 암 위아래에 6모터를 동축 배치해 전방 개방성과 6모터 안전성을 겸비한 구조",
        detail: {
          useCase: "중형 짐벌 촬영, 협소 공간 점검(3암으로 전방 가림 최소화)",
          pros: "로터 1개 이상 시에도 비상 착륙 가능한 이중화 + 컴팩트 수납",
          caution: "동축 상·하 로터 후류 간섭으로 단면 배치 대비 약 20% 추력 손실 발생",
          dims: "대각 550mm · 3암 동축(6모터) · 기타 전선 추정 +110g"
        },
        badges: ["동축 Y6 (6모터)", "이중화", "최대 13\"", "전선+110g"]
      },
      {
        id: "frame_h680_hexa",
        name: "Aero-H680 카본 접이식 헥사콥터 프레임",
        price: 260000,
        weightG: 680,
        miscWeightG: 110,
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
        summary: "6개 암이 방사형으로 뻗어 모터 1개 정지 시에도 안정 착륙하는 산업 점검 표준 헥사",
        detail: {
          useCase: "해안가·강풍 시설물 점검, 열화상 관측, 안전 중시 사업용 임무",
          pros: "후류 손실 없는 6로터 독립 추력 + 강풍 안정성 + 폴딩 암 수납",
          caution: "모터·프롭·ESC가 6개씩 필요하며 총중량 2kg 초과(3종 자격/신고) 대상",
          dims: "대각 680mm · 6암 폴딩 · 기타 전선 추정 +110g"
        },
        badges: ["헥사 6모터", "강풍·이중화", "최대 13.5\"", "전선+110g"]
      },
      {
        id: "frame_x650_coax8",
        name: "Aero-X8 650급 동축반전 X8 산업 프레임",
        price: 310000,
        weightG: 790,
        miscWeightG: 160,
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
        summary: "4암 크기에 8로터를 상하 동축 탑재해 좁은 공간에서도 LiDAR 등 고중량을 띄우는 X8",
        detail: {
          useCase: "도심·협소 공간 고중량 3D LiDAR 매핑, 산업용 화물 테스트",
          pros: "옥타콥터급 페이로드 및 8모터 이중화를 650급 컴팩트 풋프린트로 구현",
          caution: "동축 효율 0.80 적용으로 배터리 소모가 크며 25mm 대형 모터 전용",
          dims: "대각 650mm · 4암 동축(8모터) · 기타 전선 추정 +160g"
        },
        badges: ["동축 X8 (8모터)", "컴팩트 고추력", "최대 15.5\"", "전선+160g"]
      },
      {
        id: "frame_o900_octa",
        name: "Aero-O900 대형 방제·물류 옥타콥터 프레임",
        price: 450000,
        weightG: 1380,
        miscWeightG: 160,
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
        summary: "8개 독립 암으로 후류 손실 없이 초대형 페이로드를 운반하는 900급 옥타 플랫폼",
        detail: {
          useCase: "초고중량 물류 운송, 대형 측량·방제, 12S 고전압 산업 기체",
          pros: "동축 손실 없는 최대 순수 추력 + 최고 수준의 모터 고장 안전성",
          caution: "기체 직경이 매우 크고 고중량(7kg↑)으로 2종 이상 자격 필요",
          dims: "대각 900mm · 8암 방사형 · 기타 전선 추정 +160g"
        },
        badges: ["옥타 8모터", "초고중량", "최대 18.5\"", "전선+160g"]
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
        maxThrustG: 175,
        maxCurrentA: 8,
        minPropInch: 2.5,
        maxPropInch: 3.5,
        allowedBlades: [2, 3],
        mountPattern: 9,
        shaftType: "tmount",
        summary: "250g 미만 3인치 초경량 기체에 맞춘 저전류·고회전 소형 브러시리스 모터",
        detail: {
          useCase: "3인치 250g 이하 초경량 쿼드 전용",
          pros: "개당 9g으로 극단적 경량화 가능, T-Mount로 프롭 헛돔 방지",
          caution: "3.5인치 초과 프롭이나 무거운 짐벌 탑재 시 과열 발생",
          dims: "9×9mm 마운트 · 1.5mm T-Mount 샤프트 · 개당 최대추력 175g"
        },
        badges: ["9mm홀", "T-Mount", "2.5~3.5\"프롭", "2~4S", "175g/개"]
      },
      {
        id: "motor_2306_cine",
        name: "Cine 2306 1350KV 저진동 촬영용 모터",
        unitPrice: 23000,
        unitWeightG: 31,
        minCells: 3,
        maxCells: 4,
        maxThrustG: 590,
        maxCurrentA: 11,
        minPropInch: 4.5,
        maxPropInch: 5.5,
        allowedBlades: [2, 3],
        mountPattern: 16,
        shaftType: "m5",
        summary: "5인치 촬영·데드캣 기체에서 호버링 스로틀 35~45%(최적 TWR)를 만드는 저진동 모터",
        detail: {
          useCase: "5인치 데드캣/True-X 4K 영상 촬영 및 장시간 호버링",
          pros: "낮은 KV로 진동이 적고 4S 4500mAh 조합에서 비행 효율·제어 안정성 최고",
          caution: "고속 아크로바틱 FPV 레이싱 용도로는 출력이 차분한 편",
          dims: "16×16mm 마운트 · M5 샤프트 · 개당 최대추력 590g"
        },
        badges: ["16mm홀", "M5", "4.5~5.5\"프롭", "3~4S", "590g/개"]
      },
      {
        id: "motor_2207",
        name: "Race 2207 1950KV 고출력 기동 모터",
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
        summary: "5인치 고기동·강풍 돌파용 고KV 모터 (경량 기체 장착 시 과추력 주의)",
        detail: {
          useCase: "강풍 환경 5인치 기체, 고중량 5인치 시네리프터, 고기동 비행",
          pros: "개당 1.1kg의 강력한 순간 추력으로 강한 바람이나 무거운 배터리도 거뜬함",
          caution: "800g대 경량 촬영 기체에 장착 시 TWR 5.0 이상의 과추력으로 호버링이 예민해짐",
          dims: "16×16mm 마운트 · M5 샤프트 · 개당 최대추력 1,100g"
        },
        badges: ["16mm홀", "M5", "4.5~5.5\"프롭", "4~6S", "1,100g/개"]
      },
      {
        id: "motor_2212",
        name: "Camera 2212 920KV 범용 모터",
        unitPrice: 21000,
        unitWeightG: 52,
        minCells: 3,
        maxCells: 4,
        maxThrustG: 650,
        maxCurrentA: 13,
        minPropInch: 5,
        maxPropInch: 9,
        allowedBlades: [2, 3],
        mountPattern: 16,
        shaftType: "m5",
        summary: "입문 교육·다목적 촬영에 폭넓게 검증된 가성비 3~4S 범용 모터",
        detail: {
          useCase: "가성비 중심 5~8인치 입문 촬영·교육용 드론",
          pros: "부품 단가가 저렴하고 5~9인치까지 폭넓은 프롭 수용",
          caution: "6S 고전압 배터리는 지원하지 않음",
          dims: "16×16mm 마운트 · M5 샤프트 · 개당 최대추력 650g"
        },
        badges: ["16mm홀", "M5", "5~9\"프롭", "3~4S", "650g/개"]
      },
      {
        id: "motor_2806",
        name: "LongRange 2806.5 1300KV 순항 모터",
        unitPrice: 36000,
        unitWeightG: 48,
        minCells: 4,
        maxCells: 6,
        maxThrustG: 1050,
        maxCurrentA: 24,
        minPropInch: 6,
        maxPropInch: 7.5,
        allowedBlades: [2, 3],
        mountPattern: 19,
        shaftType: "m5",
        summary: "7인치 장거리 데드캣에서 고효율 순항 비행을 내도록 설계된 중형 모터",
        detail: {
          useCase: "7인치 롱레인지 산악·해안 촬영, 장시간 크루징",
          pros: "6S 전압에서 7인치 2엽 프롭과 조합 시 최고의 순항 효율(g/W) 발휘",
          caution: "19mm 마운트 홀 프레임 필요 (5인치 전용 16mm 프레임 장착 불가)",
          dims: "19×19mm 마운트 · M5 샤프트 · 개당 최대추력 1,050g"
        },
        badges: ["19mm홀", "M5", "6~7.5\"프롭", "4~6S", "1,050g/개"]
      },
      {
        id: "motor_3508",
        name: "T-Pro 3508 580KV 중형 고효율 팬케이크 모터",
        unitPrice: 54000,
        unitWeightG: 90,
        minCells: 4,
        maxCells: 6,
        maxThrustG: 1450,
        maxCurrentA: 18,
        minPropInch: 9,
        maxPropInch: 13.5,
        allowedBlades: [2],
        mountPattern: 19,
        shaftType: "bolton",
        summary: "500급 연구용 쿼드부터 680급 헥사까지 표준으로 쓰이는 고효율 산업용 모터",
        detail: {
          useCase: "대학 연구실 R&D 기체(X500), 시설 점검 헥사콥터(H680), 동축 Y6",
          pros: "대형 스테이터 토크로 10~13인치 카본 2엽 프롭을 저전류로 안정 회전",
          caution: "볼트온(T-Style) 2엽 카본 프롭 전용이며 9인치 미만 소형 프롭 사용 불가",
          dims: "19×19mm 마운트 · 볼트온 허브 · 개당 최대추력 1,450g"
        },
        badges: ["19mm홀", "볼트온(2엽)", "9~13.5\"프롭", "4~6S", "1,450g/개"]
      },
      {
        id: "motor_4114",
        name: "Industrial 4114 340KV 고토크 모터",
        unitPrice: 82000,
        unitWeightG: 135,
        minCells: 6,
        maxCells: 6,
        maxThrustG: 2250,
        maxCurrentA: 24,
        minPropInch: 12,
        maxPropInch: 16,
        allowedBlades: [2],
        mountPattern: 25,
        shaftType: "bolton",
        summary: "동축반전 X8 및 15인치급 고중량 센서(LiDAR) 운반을 위한 저KV 고토크 모터",
        detail: {
          useCase: "650급 동축 X8 산업 기체, 고중량 LiDAR·정사영상 측량 드론",
          pros: "낮은 340KV와 넓은 토크 밴드로 15인치 대형 프롭의 발열 억제",
          caution: "6S 배터리 전용이며 25mm 대형 마운트 프레임만 장착 가능",
          dims: "25×25mm 마운트 · 볼트온 허브 · 개당 최대추력 2,250g"
        },
        badges: ["25mm홀", "볼트온(2엽)", "12~16\"프롭", "6S전용", "2,250g/개"]
      },
      {
        id: "motor_5010",
        name: "Heavy 5010 300KV 대형 산업 리프트 모터",
        unitPrice: 110000,
        unitWeightG: 195,
        minCells: 6,
        maxCells: 12,
        maxThrustG: 2900,
        maxCurrentA: 32,
        minPropInch: 14,
        maxPropInch: 18.5,
        allowedBlades: [2],
        mountPattern: 25,
        shaftType: "bolton",
        summary: "12S 고전압과 18인치 폴딩 프롭을 구동하는 대형 옥타·방제·물류용 모터",
        detail: {
          useCase: "900급 옥타콥터, 초고중량 화물·방제·장시간 체공 플랫폼",
          pros: "6S~12S 광대역 전압 대응 및 개당 2.9kg의 묵직한 리프트 성능",
          caution: "소형 프레임 장착 시 기구 간섭 및 중량 초과 주의",
          dims: "25×25mm 마운트 · 볼트온 허브 · 개당 최대추력 2,900g"
        },
        badges: ["25mm홀", "볼트온(2엽)", "14~18.5\"프롭", "6~12S", "2,900g/개"]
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
        summary: "250g 이하 초경량 3인치 기체에서 민첩한 반응성과 저소음을 제공하는 T-Mount 프롭",
        detail: { useCase: "3인치 250g급 쿼드", pros: "초경량 2g", caution: "1404 등 T-Mount 전용", dims: "직경 3\" · 3엽 · T-Mount" },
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
        summary: "5인치 촬영·데드캣 기체에서 부드러운 양력과 정교한 고도 제어를 내는 표준 3엽 프롭",
        detail: { useCase: "5인치 촬영·데드캣", pros: "부드러운 호버링과 저진동", caution: "M5 너트 체결식", dims: "직경 5\" · 3엽 · M5" },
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
        summary: "3엽보다 공기저항이 적어 체공 시간을 소폭 늘려주는 경량 5인치 2엽 프롭",
        detail: { useCase: "5인치 장시간 호버링", pros: "전류 소모 절감", caution: "급가속 응답성은 3엽 대비 낮음", dims: "직경 5\" · 2엽 · M5" },
        badges: ["5인치", "2엽", "M5 너트"]
      },
      {
        id: "prop_7_3b",
        name: "7인치 장거리 고추력 3엽 프로펠러",
        unitPrice: 6000,
        unitWeightG: 9.5,
        diameterInch: 7,
        blades: 3,
        hubType: "m5",
        summary: "7인치 기체에서 강풍 돌파력과 무거운 짐벌 탑재 안정성을 높이는 3엽 프롭",
        detail: { useCase: "7인치 강풍·고중량 촬영", pros: "강한 추력 반응", caution: "2엽 대비 전류 소모 다소 증가", dims: "직경 7\" · 3엽 · M5" },
        badges: ["7인치", "3엽", "M5 너트"]
      },
      {
        id: "prop_7_2b",
        name: "7인치 크루즈 고효율 2엽 프로펠러",
        unitPrice: 5500,
        unitWeightG: 8,
        diameterInch: 7,
        blades: 2,
        hubType: "m5",
        summary: "7인치 롱레인지 기체에서 비행시간을 극대화하는 저부하 2엽 프롭",
        detail: { useCase: "7인치 장거리 순항", pros: "최고 수준의 비행시간 효율", caution: "M5 너트 체결 확인 필수", dims: "직경 7\" · 2엽 · M5" },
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
        summary: "500급 연구용 쿼드와 매칭되는 고강성 카본 2엽 볼트온 프로펠러",
        detail: { useCase: "500급 연구·자율비행 R&D", pros: "뒤틀림 없는 카본 강성으로 센서 진동 최소화", caution: "볼트온 직결 허브 전용", dims: "직경 10\" · 2엽 카본 · 볼트온" },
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
        summary: "680급 헥사 및 동축 Y6에서 높은 양력 효율을 내는 정밀 밸런싱 카본 프롭",
        detail: { useCase: "680급 헥사·Y6 시설점검", pros: "정밀 밸런싱으로 열화상/광학 카메라 떨림 억제", caution: "13인치 이상 허용 프레임 전용", dims: "직경 13\" · 2엽 카본 · 볼트온" },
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
        summary: "동축 X8 및 산업용 기체의 이동·보관이 편리한 접이식 카본 15인치 프롭",
        detail: { useCase: "동축 X8 LiDAR·산업용", pros: "폴딩 구조로 현장 이동 편리 + 높은 정지 추력", caution: "원심력 풀림 방지를 위해 볼트 토크 점검 필수", dims: "직경 15\" · 2엽 폴딩 · 볼트온" },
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
        summary: "900급 옥타콥터 전용 초대형 고추력 폴딩 카본 프로펠러",
        detail: { useCase: "900급 옥타 방제·물류", pros: "초대형 페이로드 양력 확보", caution: "5010급 이상 고토크 모터 전용", dims: "직경 18\" · 2엽 폴딩 · 볼트온" },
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
        summary: "4개 변속기를 20×20mm 보드 1장에 통합한 초경량 250g급 전용 ESC",
        detail: { useCase: "3인치 250g 이하 쿼드", pros: "배선이 깔끔하고 8g 초경량", caution: "4모터 전용(헥사·옥타 사용 불가), 4S 한계", dims: "20×20mm · 4채널 · 2~4S · 20A" },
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
        summary: "5~7인치 데드캣 및 500급 쿼드에서 넉넉한 전류 여유를 제공하는 통합 4-in-1 ESC",
        detail: { useCase: "5인치·7인치·500급 쿼드", pros: "DShot600·RPM 필터링 지원으로 부드러운 비행감", caution: "6모터(헥사) 이상 기체에는 채널 부족으로 사용 불가", dims: "30.5×30.5mm · 4채널 · 3~6S · 45A" },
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
        summary: "프레임 암에 분산 장착되어 방열이 우수하고 4/6/8모터 기체에 모두 대응하는 개별 ESC",
        detail: { useCase: "헥사(6)·동축 Y6/X8(6~8모터) 산업용 기체", pros: "모터 개수에 맞춰 자동 수량 확장, 1개 고장 시 해당 ESC만 교체 가능", caution: "파워보드(PDB)를 통한 전원 분배 배선 필요", dims: "모터수 × 22g · 개별 장착 · 4~6S · 40A" },
        badges: ["개별 ESC(모터수 연동)", "4~6S", "40A", "4/6/8기체"]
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
        summary: "12S 고전압·60A 대전류와 방수 코팅으로 대형 옥타·강풍 임무를 버티는 산업용 ESC",
        detail: { useCase: "12S 옥타콥터·대형 고중량 플랫폼", pros: "고전압 방수·고방열 알루미늄 히트싱크", caution: "6S~12S 전용(4S 이하 저전압 사용 불가)", dims: "모터수 × 36g · 개별 방수 · 6~12S · 60A" },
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
        summary: "소형 2~4S 기체에 5V 정전압과 배터리 전원을 안정적으로 분배하는 초경량 전원보드",
        detail: { useCase: "250g 이하 초경량 3인치 쿼드", pros: "6g 초경량, 노이즈 필터 내장", caution: "총 피크 60A 이하·4S 이하 소형 기체 전용", dims: "2~4S · 60A · 5V BEC · 6g" },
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
        summary: "FC용 5V와 짐벌·영상송신기용 12V를 동시에 안정 공급하는 5~7인치 표준 PDB",
        detail: { useCase: "데드캣 촬영용, 500급 경량 연구 드론", pros: "전류 센서 내장 + 5V/12V 듀얼 레귤레이터", caution: "Pixhawk 6C 정밀 전류 센싱에는 PM02D 권장", dims: "3~6S · 180A · 5V/12V · 14g" },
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
        summary: "Pixhawk과 디지털 통신으로 실시간 배터리 전압·전류를 보고하는 산업용 PMU 일체형 보드",
        detail: { useCase: "Pixhawk 기반 헥사(H680), 동축 X8, 정밀 연구 플랫폼", pros: "고정밀 전압/전류 I2C 모니터링 + 6~8모터 전원 분배 버스", caution: "4S~12S 지원, 총 전류 240A 한계 확인", dims: "4~12S · 240A · Pixhawk PMU · 48g" },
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
        summary: "12S 360A 대전류와 온보드 PC(19V)·짐벌(12V)·FC(5V) 전원을 동시 공급하는 대형 버스바",
        detail: { useCase: "900급 옥타콥터, 고출력 LiDAR·온보드 컴퓨터 기체", pros: "5V/12V/19V 3중 레귤레이터 + 이중 PMU 리던던시", caution: "무게 95g으로 소형 기체에는 과스펙", dims: "6~12S · 360A · 5/12/19V · 95g" },
        badges: ["6~12S", "최대 360A", "19V PC전원"]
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
        summary: "20×20mm 소형 프레임에 맞춘 6g 초경량 4채널 비행제어기",
        detail: { useCase: "250g 이하 초경량·소형 쿼드", pros: "6g 초경량, 자이로·OSD 내장", caution: "4모터 전용이며 자동항법(미션 비행) 기능 제한적", dims: "20×20mm · 4채널 · Betaflight · 6g" },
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
        summary: "기압계·블랙박스·8모터 출력을 갖춰 촬영·GPS 자동귀환(RTH)에 적합한 가성비 FC",
        detail: { useCase: "5~7인치 데드캣 촬영용, 일반 자동귀환 기체", pros: "기압계·UART 6포트로 GPS·짐벌·수신기 확장 우수", caution: "ROS/PX4 자율비행 연구용으로는 Pixhawk 권장", dims: "30.5×30.5mm · 8채널 · INAV · 10g" },
        badges: ["30.5×30.5", "최대 8모터", "INAV/기압계"]
      },
      {
        id: "fc_pixhawk_6c",
        name: "Pixhawk 6C 오픈소스 FC (16채널 · PX4)",
        price: 265000,
        weightG: 58,
        mountSizeMm: 30.5,
        maxMotorChannels: 16,
        requiresPmu: true,
        summary: "이중 IMU와 PX4/ArduPilot을 지원해 산업 점검·자율비행 연구의 표준이 되는 고신뢰 FC",
        detail: { useCase: "헥사·동축 X8·옥타 산업용, ROS/Jetson 자율비행 R&D", pros: "이중화 센서·RTK·모터 1개 고장 시 헥사/X8 믹싱 복구 지원", caution: "PMU 일체형 파워보드(PM02D 이상) 연결 필수", dims: "30.5×30.5mm · 16채널 · PX4 · 58g" },
        badges: ["30.5×30.5", "최대 16모터", "PX4·이중IMU", "PMU필수"]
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
        summary: "기체 총중량을 250g 이하로 맞추기 위한 68g 초경량 3셀 배터리",
        detail: { useCase: "250g 미만 3인치 초경량 드론", pros: "68g으로 무자격 기준(250g) 준수에 최적", caution: "중·대형 기체에는 전압·용량 부족", dims: "3S 11.1V · 850mAh · 68g" },
        badges: ["3S (11.1V)", "850mAh", "250g급"]
      },
      {
        id: "bat_4s_1500",
        name: "LiPo 4S 14.8V 1500mAh 고방전 배터리",
        price: 36000,
        weightG: 175,
        cells: 4,
        capacityMah: 1500,
        summary: "가볍고 순간 출력이 높아 5인치 민첩한 비행이나 짧은 테스트에 적합한 배터리",
        detail: { useCase: "5인치 단시간 기동·테스트 비행", pros: "가벼워 민첩성 우수", caution: "대용량 4500mAh 대비 비행시간은 짧음(약 7~9분)", dims: "4S 14.8V · 1,500mAh · 175g" },
        badges: ["4S (14.8V)", "1,500mAh", "단시간 기동"]
      },
      {
        id: "bat_4s_4500",
        name: "LiPo 4S 14.8V 4500mAh 장시간 촬영 팩",
        price: 68000,
        weightG: 340,
        cells: 4,
        capacityMah: 4500,
        summary: "5인치 데드캣 촬영 기체에서 15~20분 이상 안정적으로 체공할 수 있는 표준 고용량 팩",
        detail: { useCase: "5인치 데드캣 4K 영상 촬영", pros: "4S 저전압 모터와 조합 시 2kg 이하(4종) 유지 + 긴 비행시간", caution: "총중량 여유가 적은 프레임에서는 중량 확인 필요", dims: "4S 14.8V · 4,500mAh · 340g" },
        badges: ["4S (14.8V)", "4,500mAh", "장시간 촬영"]
      },
      {
        id: "bat_6s_6000",
        name: "LiPo 6S 22.2V 6000mAh 산업·연구 표준 팩",
        price: 145000,
        weightG: 640,
        cells: 6,
        capacityMah: 6000,
        summary: "7인치 롱레인지·500급 연구용·680급 헥사에서 전류 손실을 줄이는 6S 표준 팩",
        detail: { useCase: "7인치 순항, X500 연구용, H680 헥사 시설점검", pros: "22.2V 고전압으로 전선 발열 감소 및 안정적 체공", caution: "4S 전용 모터(2306/2212)에 연결 시 소손 주의", dims: "6S 22.2V · 6,000mAh · 640g" },
        badges: ["6S (22.2V)", "6,000mAh", "산업·연구"]
      },
      {
        id: "bat_6s_10000",
        name: "LiPo 6S 22.2V 10000mAh 대용량 팩",
        price: 230000,
        weightG: 920,
        cells: 6,
        capacityMah: 10000,
        summary: "동축반전 X8 및 장시간 산업 점검 임무를 위한 10Ah 대용량 6S 배터리",
        detail: { useCase: "동축 X8 고중량 임무, 장시간 헥사 점검", pros: "10,000mAh 용량으로 6~8모터 다로터 기체의 비행시간 확보", caution: "920g으로 중량이 크므로 추력비(TWR) 확인 필수", dims: "6S 22.2V · 10,000mAh · 920g" },
        badges: ["6S (22.2V)", "10,000mAh", "장시간 산업"]
      },
      {
        id: "bat_12s_16000",
        name: "LiPo 12S 44.4V 16000mAh 대형 산업 팩",
        price: 580000,
        weightG: 2650,
        cells: 12,
        capacityMah: 16000,
        summary: "900급 대형 옥타콥터 전용 44.4V 고전압·초고용량 파워 팩",
        detail: { useCase: "900급 옥타 물류·방제·대형 측량", pros: "초대형 기체의 전류 부하를 절반으로 낮추는 12S 구조", caution: "6S 이하 전장 부품에 연결 절대 금지", dims: "12S 44.4V · 16,000mAh · 2,650g" },
        badges: ["12S (44.4V)", "16,000mAh", "대형 산업"]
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
        summary: "GPS 신호가 잡히지 않는 실내·모션캡처·근거리 조종 전용 초경량 수신기",
        detail: { useCase: "실내 비행, 모션캡처 연구, 수동 FPV", pros: "6g 초경량·초저지연 제어 링크", caution: "GPS가 없어 야외 자동귀환(RTH) 및 위치 고정 불가", dims: "2.4GHz ELRS · GPS 없음 · 6g" },
        badges: ["수신기만", "실내/수동", "GPS 없음"]
      },
      {
        id: "nav_m10_elrs",
        name: "M10 GPS/나침반 + ELRS 수신기 세트",
        price: 68000,
        weightG: 18,
        hasGps: true,
        hasRtk: false,
        summary: "빠른 위성 수신과 자동귀환(RTH)·위치 고정을 제공하는 야외 촬영 표준 항법 세트",
        detail: { useCase: "야외 250g/5인치/7인치 촬영 및 일반 임무", pros: "통신 두절 시 출발점 자동 복귀(RTH) 안전 기능", caution: "실내 비행 시에는 GPS 잠금 해제 필요", dims: "M10 GNSS + 나침반 + ELRS · 18g" },
        badges: ["M10 GPS", "RTH 자동귀환", "ELRS"]
      },
      {
        id: "nav_rtk_telem",
        name: "RTK 정밀 GPS + 915MHz 텔레메트리 + 이중수신기",
        price: 245000,
        weightG: 62,
        hasGps: true,
        hasRtk: true,
        summary: "cm급 정밀 측위와 지상관제국(GCS) 실시간 텔레메트리를 제공하는 산업용 항법 패키지",
        detail: { useCase: "시설물 정밀 점검, 3D LiDAR 측량, 사업용 자율임무", pros: "강풍 시 정밀 호버링 유지 + 2중 수신 링크로 안전성 극대화", caution: "Pixhawk/INAV 등 텔레메트리 포트 지원 FC 권장", dims: "RTK GNSS + 915MHz + 이중RX · 62g" },
        badges: ["cm급 RTK", "GCS 텔레메트리", "이중화"]
      }
    ],
    payload: [
      {
        id: "pay_micro_hd",
        name: "초경량 HD FPV · 기록 카메라",
        price: 42000,
        weightG: 18,
        summary: "250g 이하 초경량 드론이나 테스트 비행용으로 적합한 18g 고정형 HD 카메라",
        detail: { useCase: "250g급 초경량 촬영, 연구용 1차 테스트", pros: "18g 초경량으로 기동성·무게 제한 영향 최소화", caution: "기계식 2축 짐벌이 없어 강풍 시 수평 보정 제한", dims: "1080p HD · 고정 마운트 · 18g" },
        badges: ["18g", "초경량 250g급"]
      },
      {
        id: "pay_action_gimbal",
        name: "4K 액션캠 + 2축 브러시리스 짐벌",
        price: 185000,
        weightG: 165,
        summary: "기체 기울어짐에도 흔들림 없는 4K 영상을 담아내는 촬영용 표준 짐벌 카메라",
        detail: { useCase: "데드캣 4K 풍경·여행·홍보 영상 촬영", pros: "2축 브러시리스 안정화로 매끄러운 시네마틱 영상 확보", caution: "12V 또는 5V BEC 전원 공급 필요", dims: "4K 60fps · 2축 짐벌 · 165g" },
        badges: ["165g", "4K 손떨림보정"]
      },
      {
        id: "pay_thermal_dual",
        name: "열화상 · 30배 광학 듀얼 점검 짐벌",
        price: 540000,
        weightG: 420,
        summary: "태양광 패널·송전선·외벽 균열과 발열 이상을 동시에 탐지하는 산업 점검 듀얼 센서",
        detail: { useCase: "시설물 안전진단, 태양광·배관·화재 점검", pros: "열화상+광학 동시 녹화 및 원거리 줌으로 안전거리 확보", caution: "420g 중량이므로 680급 헥사 이상 권장", dims: "LWIR 열화상 + 30x 줌 · 420g" },
        badges: ["420g", "열화상", "시설물 점검"]
      },
      {
        id: "pay_lidar_map",
        name: "3D LiDAR + 정사영상 매핑 센서 모듈",
        price: 920000,
        weightG: 980,
        summary: "산림·토목·구조물의 3차원 점군(Point Cloud) 데이터를 정밀 스캔하는 고중량 센서",
        detail: { useCase: "3D 지형 측량, 디지털 트윈 매핑, 자율주행 SLAM", pros: "야간·수풀 아래 지형까지 투과 스캔 가능", caution: "980g 고중량으로 동축 X8 또는 옥타콥터 필수", dims: "3D LiDAR + IMU · 980g" },
        badges: ["980g", "3D 측량", "고중량"]
      }
    ]
  }
};
