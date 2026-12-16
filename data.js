/* ============================================================
   YMBike 내장 데이터 (자체 구축)
   - 브랜드 DB / 구동계 등급 / 비교·추천용 모델 / 공기압 기준표
   - 가격은 '참고 시세(대략)'입니다. 실제 판매가는 매장·시즌별로 다릅니다.
   ============================================================ */

/* ---------------- 1. 브랜드 DB ---------------- */
const BRANDS = [
  { name: "Colnago", ko: "콜나고", country: "이탈리아", since: 1954, tier: "프리미엄",
    specialty: "로드 레이싱 · 클래식", models: ["C68", "V4Rs", "C68 Allroad"],
    note: "클래식한 원형 튜브와 장인 생산. 상징은 클로버 엠블럼." },
  { name: "Pinarello", ko: "피나렐로", country: "이탈리아", since: 1952, tier: "프리미엄",
    specialty: "로드 레이싱 · 에어로", models: ["Dogma F", "X7", "Grevil"],
    note: "투르 우승 이력이 많은 브랜드. 비대칭 프레임 설계로 유명." },
  { name: "Specialized", ko: "스페셜라이즈드", country: "미국", since: 1974, tier: "1군",
    specialty: "로드 · MTB · 그래블", models: ["Tarmac SL8", "Roubaix", "Epic"],
    note: "Rider-First Engineered 설계, 자체 풍동 데이터로 유명. 국내 A/S망 넓음." },
  { name: "Trek", ko: "트렉", country: "미국", since: 1976, tier: "1군",
    specialty: "로드 · MTB · 통근", models: ["Madone", "Domane", "Émonda", "Marlin"],
    note: "OCLV 카본, IsoSpeed 댐핑. 전국 대리점망이 촘촘해 초보에게 무난." },
  { name: "Giant", ko: "자이언트", country: "대만", since: 1972, tier: "1군",
    specialty: "전 카테고리 · 생산", models: ["TCR", "Defy", "Contend", "Escape"],
    note: "세계 최대 자전거 생산 그룹. 동급 대비 가격 경쟁력이 강점." },
  { name: "Merida", ko: "메리다", country: "대만", since: 1972, tier: "1군",
    specialty: "로드 · MTB", models: ["Scultura", "Reacto", "Big Nine"],
    note: "Giant와 함께 대만 양대 생산 브랜드. 유럽 레이싱팀 스폰서." },
  { name: "Canyon", ko: "캐년", country: "독일", since: 2001, tier: "1군",
    specialty: "로드 · 그래블 (직판)", models: ["Ultimate", "Aeroad", "Grail"],
    note: "온라인 직판(소비자 직접 배송). 같은 예산에서 부품 등급이 높은 편." },
  { name: "Cannondale", ko: "캐논데일", country: "미국", since: 1971, tier: "1군",
    specialty: "로드 · 그래블", models: ["SuperSix EVO", "Synapse", "Topstone"],
    note: "알루 프레임 완성도가 높고 좌측 크랭크(Spidering)로 유명." },
  { name: "BMC", ko: "BMC", country: "스위스", since: 1986, tier: "프리미엄",
    specialty: "로드 · MTB", models: ["Teammachine", "Roadmachine", "Twostroke"],
    note: "스위스 정밀 설계. 단단하고 직진성이 좋은 승차감." },
  { name: "Cervélo", ko: "서벨로", country: "캐나다", since: 1995, tier: "프리미엄",
    specialty: "로드 에어로 · TT", models: ["S5", "R5", "Áspero"],
    note: "에어로 설계 원조격. 엔지니어 중심 브랜드." },
  { name: "Scott", ko: "스콧", country: "스위스", since: 1958, tier: "1군",
    specialty: "로드 · MTB", models: ["Addict RC", "Foil", "Spark"],
    note: "경량 카본과 MTB 서스펜션 통합 설계에 강점." },
  { name: "Bianchi", ko: "비앙키", country: "이탈리아", since: 1885, tier: "1군",
    specialty: "로드 · 클래식", models: ["Oltre", "Infinito", "Via Nirone 7"],
    note: "상징색 첼레스테(청록). 입문용 Via Nirone 라인이 인기." },
  { name: "Brompton", ko: "브롬톤", country: "영국", since: 1975, tier: "프리미엄",
    specialty: "폴딩", models: ["C Line", "P Line", "G Line"],
    note: "20초 폴딩, 영국 수제 조립. 대중교통 연계 통근에 최적." },
  { name: "Orbea", ko: "오르베아", country: "스페인", since: 1840, tier: "1군",
    specialty: "로드 · 그래블 · MTB", models: ["Orca", "Terra", "Rise"],
    note: "스페인 협동조합 기업. 커스텀 컬러(MyO) 주문 가능." },
  { name: "Factor", ko: "팩터", country: "영국", since: 2007, tier: "프리미엄",
    specialty: "로드 레이싱", models: ["O2 VAM", "Ostro VAM"],
    note: "경량·에어로 양쪽에 강한 레이스 지향 브랜드." },
  { name: "Wilier", ko: "윌리에", country: "이탈리아", since: 1906, tier: "프리미엄",
    specialty: "로드", models: ["Filante SLR", "Cento10", "Garda"],
    note: "이탈리아 3대 클래식 브랜드 중 하나로 꼽힘." },
  { name: "Look", ko: "룩", country: "프랑스", since: 1951, tier: "프리미엄",
    specialty: "로드 · 페달", models: ["795 Blade RS", "765 Optimum"],
    note: "클릿 페달 원조. 프레임도 자체 설계·생산." },
  { name: "Cube", ko: "큐브", country: "독일", since: 1993, tier: "2군",
    specialty: "가성비 로드 · MTB", models: ["Litening", "Attain", "Nuroad"],
    note: "독일 브랜드 중 가격 대비 사양이 좋아 유럽에서 판매량이 큼." },
  { name: "Santa Cruz", ko: "산타크루즈", country: "미국", since: 1994, tier: "프리미엄",
    specialty: "MTB 서스펜션", models: ["Bronson", "Hightower", "Blur"],
    note: "VPP 서스펜션. MTB만 만드는 전문 브랜드." },
  { name: "Marin", ko: "마린", country: "미국", since: 1986, tier: "2군",
    specialty: "MTB · 그래블 · 통근", models: ["Gestalt", "Nicasio", "Bolinas Ridge"],
    note: "1980년대 MTB 원조 중 하나. 그래블 입문 가성비 라인 강점." },
  { name: "GT", ko: "GT", country: "미국", since: 1972, tier: "2군",
    specialty: "MTB · 생활", models: ["Grade", "Avalanche", "Aggressor"],
    note: "트리플 트라이앵글 프레임 디자인으로 유명." },
  { name: "삼천리", ko: "삼천리자전거", country: "한국", since: 1944, tier: "생활",
    specialty: "생활 · 하이브리드 · 전기", models: ["PHAVE", "레스포", "벨로스"],
    note: "국내 유통망 1위. A/S와 부품 수급이 가장 편한 브랜드." },
  { name: "알톤", ko: "알톤", country: "한국", since: 1992, tier: "생활",
    specialty: "생활 · MTB 입문", models: ["라이더 700", "케이든", "이지 700"],
    note: "국내 조립 생산. 입문용 가격대가 넓고 대리점이 많음." },
  { name: "엘파마", ko: "엘파마", country: "한국", since: 1994, tier: "2군",
    specialty: "로드 · MTB", models: ["에포카", "에포카 크로스", "에어로"],
    note: "국산 카본 로드 라인. 국내 라이더 커뮤니티 인지도 높음." },
  { name: "첼로", ko: "첼로", country: "한국", since: 1996, tier: "2군",
    specialty: "로드 · 생활", models: ["XC 7000", "스텔라 700", "인디고"],
    note: "가성비 로드·하이브리드 라인. 국내 온라인 판매 비중 높음." },
  { name: "LIV", ko: "리브", country: "대만", since: 2011, tier: "1군",
    specialty: "여성 전용", models: ["Langma", "Avail", "Thrive"],
    note: "Giant의 여성 전용 브랜드. 지오메트리·안장·핸들을 여성 체형 기준 설계." }
];

/* ---------------- 2. 구동계 등급 ---------------- */
const GROUPSETS = [
  /* Shimano 로드 */
  { brand: "Shimano", family: "로드", name: "Tourney A070", tier: 1, speeds: 7, drive: "기계식", weight: 1050, price: 6, use: "입문·생활", note: "7단. 스램·클라리스보다 아래 등급." },
  { brand: "Shimano", family: "로드", name: "Claris R2000", tier: 2, speeds: 8, drive: "기계식", weight: 930, price: 9, use: "입문", note: "8단. 입문 로드의 사실상 표준." },
  { brand: "Shimano", family: "로드", name: "Sora R3000", tier: 3, speeds: 9, drive: "기계식", weight: 800, price: 13, use: "입문·통근", note: "9단. 가성비 구간에서 가장 많이 쓰임." },
  { brand: "Shimano", family: "로드", name: "Tiagra 4700", tier: 4, speeds: 10, drive: "기계식", weight: 740, price: 20, use: "중급 입문", note: "10단. 11단 로드와 같은 케이블 풀 비율이라 업그레이드 여지가 큼(단, 단수는 별개)." },
  { brand: "Shimano", family: "로드", name: "105 R7100", tier: 5, speeds: 12, drive: "기계식", weight: 620, price: 38, use: "중급·훈련", note: "12단 기계식. 105 Di2(R7150)와는 별개 모델." },
  { brand: "Shimano", family: "로드", name: "105 Di2 R7150", tier: 5, speeds: 12, drive: "전자식", weight: 560, price: 60, use: "중급·전자식", note: "12단 전자식. 배터리·정션 필요." },
  { brand: "Shimano", family: "로드", name: "Ultegra R8000", tier: 6, speeds: 11, drive: "기계식", weight: 540, price: 55, use: "상급", note: "11단 기계식. 지금은 단종 수순, 중고 수요 많음." },
  { brand: "Shimano", family: "로드", name: "Ultegra Di2 R8150", tier: 6, speeds: 12, drive: "전자식", weight: 500, price: 85, use: "상급·전자식", note: "12단 전자식. 유선 배선 방식." },
  { brand: "Shimano", family: "로드", name: "Dura-Ace R9100", tier: 7, speeds: 11, drive: "기계식", weight: 480, price: 95, use: "레이스", note: "11단 기계식. 마지막 기계식 듀라에이스." },
  { brand: "Shimano", family: "로드", name: "Dura-Ace Di2 R9250", tier: 7, speeds: 12, drive: "전자식", weight: 450, price: 140, use: "레이스", note: "12단 반무선(시프터 무선)." },
  /* Shimano 그래블 */
  { brand: "Shimano", family: "그래블", name: "GRX RX400", tier: 4, speeds: 10, drive: "기계식", weight: 760, price: 22, use: "그래블 입문", note: "클러치 뒤변속기 기본. 1x·2x 선택." },
  { brand: "Shimano", family: "그래블", name: "GRX RX600", tier: 5, speeds: 11, drive: "기계식", weight: 700, price: 32, use: "그래블 중급", note: "11단. 105급과 동급 위치." },
  { brand: "Shimano", family: "그래블", name: "GRX RX810", tier: 6, speeds: 11, drive: "기계식", weight: 660, price: 48, use: "그래블 상급", note: "11단. 유압 브레이크 조합이 일반적." },
  /* Shimano CUES */
  { brand: "Shimano", family: "CUES", name: "CUES U4000", tier: 2, speeds: 9, drive: "기계식", weight: 900, price: 10, use: "생활·출퇴근", note: "LINKGLIDE. CUES 안에서 9/10/11단 시프터·변속기 호환 설계." },
  { brand: "Shimano", family: "CUES", name: "CUES U6000", tier: 3, speeds: 10, drive: "기계식", weight: 850, price: 15, use: "생활·MTB 입문", note: "LINKGLIDE. 체인·스프라켓 내구성 강조." },
  { brand: "Shimano", family: "CUES", name: "CUES U8000", tier: 5, speeds: 11, drive: "기계식", weight: 780, price: 25, use: "MTB·투어링", note: "LINKGLIDE. 11단까지 CUES 계열로 통합." },
  /* Shimano MTB */
  { brand: "Shimano", family: "MTB", name: "Tourney TX", tier: 1, speeds: 7, drive: "기계식", weight: 1100, price: 5, use: "생활 MTB", note: "7/8단. 보급형 MTB 기본." },
  { brand: "Shimano", family: "MTB", name: "Altus M2000", tier: 2, speeds: 9, drive: "기계식", weight: 950, price: 8, use: "입문 MTB", note: "9단." },
  { brand: "Shimano", family: "MTB", name: "Acera M3000", tier: 2, speeds: 9, drive: "기계식", weight: 920, price: 10, use: "입문 MTB", note: "9단. Altus 상위." },
  { brand: "Shimano", family: "MTB", name: "Alivio M4000", tier: 3, speeds: 9, drive: "기계식", weight: 880, price: 12, use: "입문·투어", note: "9단. Dyna-Sys 계열." },
  { brand: "Shimano", family: "MTB", name: "Deore M6100", tier: 4, speeds: 12, drive: "기계식", weight: 780, price: 20, use: "MTB 중급", note: "12단. 10-51T 카세트와 조합. 가성비 12단의 기준." },
  { brand: "Shimano", family: "MTB", name: "SLX M7100", tier: 5, speeds: 12, drive: "기계식", weight: 720, price: 30, use: "MTB 상급", note: "12단. Deore와 구조 유사, 무게·마감 상향." },
  { brand: "Shimano", family: "MTB", name: "XT M8100", tier: 6, speeds: 12, drive: "기계식", weight: 680, price: 45, use: "MTB 레이스", note: "12단. 내구성·변속감 균형." },
  { brand: "Shimano", family: "MTB", name: "XTR M9100", tier: 7, speeds: 12, drive: "기계식", weight: 610, price: 80, use: "MTB 레이스", note: "12단. 최상급 경량." },
  /* SRAM 로드 */
  { brand: "SRAM", family: "로드", name: "Apex 1", tier: 3, speeds: 11, drive: "기계식", weight: 900, price: 18, use: "그래블 입문", note: "1x11. 클러치 뒤변속기." },
  { brand: "SRAM", family: "로드", name: "Rival 22", tier: 4, speeds: 11, drive: "기계식", weight: 820, price: 26, use: "중급 입문", note: "2x11 기계식." },
  { brand: "SRAM", family: "로드", name: "Force 22", tier: 6, speeds: 11, drive: "기계식", weight: 700, price: 50, use: "상급", note: "2x11 기계식." },
  { brand: "SRAM", family: "로드", name: "Red 22", tier: 7, speeds: 11, drive: "기계식", weight: 620, price: 85, use: "레이스", note: "2x11 기계식. 마지막 기계식 Red." },
  { brand: "SRAM", family: "로드", name: "Apex AXS", tier: 3, speeds: 12, drive: "전자식", weight: 1050, price: 45, use: "그래블 입문", note: "12단 무선 전자식. 배터리 방식." },
  { brand: "SRAM", family: "로드", name: "Rival AXS", tier: 4, speeds: 12, drive: "전자식", weight: 980, price: 55, use: "중급", note: "12단 무선. 전자식 입문 가성비." },
  { brand: "SRAM", family: "로드", name: "Force AXS", tier: 6, speeds: 12, drive: "전자식", weight: 860, price: 90, use: "상급", note: "12단 무선." },
  { brand: "SRAM", family: "로드", name: "Red AXS", tier: 7, speeds: 12, drive: "전자식", weight: 700, price: 160, use: "레이스", note: "12단 무선 최상급." },
  /* SRAM MTB */
  { brand: "SRAM", family: "MTB", name: "SX Eagle", tier: 3, speeds: 12, drive: "기계식", weight: 1150, price: 15, use: "입문 12단", note: "12단. 무게는 무겁지만 가격이 낮음." },
  { brand: "SRAM", family: "MTB", name: "NX Eagle", tier: 4, speeds: 12, drive: "기계식", weight: 1000, price: 22, use: "MTB 중급", note: "12단. 11단 NX와는 다른 계열." },
  { brand: "SRAM", family: "MTB", name: "GX Eagle", tier: 5, speeds: 12, drive: "기계식", weight: 900, price: 32, use: "MTB 상급", note: "12단. 가장 널리 쓰이는 Eagle 등급." },
  { brand: "SRAM", family: "MTB", name: "X01 Eagle", tier: 6, speeds: 12, drive: "기계식", weight: 820, price: 55, use: "MTB 레이스", note: "12단." },
  { brand: "SRAM", family: "MTB", name: "XX1 Eagle", tier: 7, speeds: 12, drive: "기계식", weight: 760, price: 85, use: "MTB 레이스", note: "12단 최상급." },
  { brand: "SRAM", family: "MTB", name: "XX SL Eagle Transmission", tier: 7, speeds: 12, drive: "전자식", weight: 700, price: 140, use: "MTB 레이스", note: "12단 무선. 행어 마운트 일체형(T-Type)." },
  { brand: "SRAM", family: "MTB", name: "GX AXS Transmission", tier: 5, speeds: 12, drive: "전자식", weight: 950, price: 60, use: "MTB 중급", note: "12단 무선 T-Type. 프레임 호환 확인 필요." }
];

/* ---------------- 3. 비교·추천용 모델 ---------------- */
/* price: 만원 단위 참고 시세 / weight: kg(대략) */
const BIKES = [
  { id: "escape3", brand: "Giant", name: "Escape 3", cat: "hybrid", price: 45, groupset: "Shimano Tourney/Altus 7~8단", speeds: 7, frame: "알루미늄", weight: 11.5, wheel: "700c", brake: "V브레이크", clearance: "35c", use: "출퇴근·생활", note: "가격 대비 완성도 높은 하이브리드. 국내 판매량 최상위." },
  { id: "fx2", brand: "Trek", name: "FX 2", cat: "hybrid", price: 75, groupset: "Shimano Acera 9단", speeds: 9, frame: "알루미늄", weight: 11.2, wheel: "700c", brake: "유압 디스크", clearance: "38c", use: "출퇴근·생활", note: "유압 디스크 기본. 통근용 완성도 좋음." },
  { id: "sirrus", brand: "Specialized", name: "Sirrus X 2.0", cat: "hybrid", price: 85, groupset: "Shimano CUES 9단", speeds: 9, frame: "알루미늄", weight: 11.4, wheel: "700c", brake: "유압 디스크", clearance: "42c", use: "출퇴근·생활", note: "넓은 타이어로 노면 흡수력 좋음." },
  { id: "phave", brand: "삼천리", name: "PHAVE 700", cat: "hybrid", price: 40, groupset: "Shimano Tourney 7단", speeds: 7, frame: "알루미늄", weight: 12.2, wheel: "700c", brake: "V브레이크", clearance: "35c", use: "생활·입문", note: "국산 가성비. A/S 접근성 최고." },
  { id: "rider700", brand: "알톤", name: "라이더 700", cat: "hybrid", price: 42, groupset: "Shimano 7~8단", speeds: 8, frame: "알루미늄", weight: 12.0, wheel: "700c", brake: "V브레이크", clearance: "35c", use: "생활·입문", note: "입문 가격대 대표 모델." },
  { id: "domaneal2", brand: "Trek", name: "Domane AL 2", cat: "road", price: 130, groupset: "Shimano Claris R2000 8단", speeds: 8, frame: "알루미늄", weight: 10.6, wheel: "700c", brake: "기계식 디스크", clearance: "32c", use: "로드 입문", note: "편안한 지오메트리. 장거리 입문에 무난." },
  { id: "allezsport", brand: "Specialized", name: "Allez Sport", cat: "road", price: 165, groupset: "Shimano Sora R3000 9단", speeds: 9, frame: "알루미늄", weight: 9.6, wheel: "700c", brake: "기계식 디스크", clearance: "30c", use: "로드 입문", note: "가벼운 알루 프레임. 레이스 지향 지오메트리." },
  { id: "contendar3", brand: "Giant", name: "Contend AR 3", cat: "road", price: 155, groupset: "Shimano Sora R3000 9단", speeds: 9, frame: "알루미늄", weight: 9.9, wheel: "700c", brake: "유압 디스크", clearance: "38c", use: "로드·그래블 겸용", note: "넓은 타이어 클리어런스로 겸용성 좋음." },
  { id: "scultura100", brand: "Merida", name: "Scultura 100", cat: "road", price: 140, groupset: "Shimano Sora 9단", speeds: 9, frame: "알루미늄", weight: 9.8, wheel: "700c", brake: "기계식 디스크", clearance: "28c", use: "로드 입문", note: "가성비 좋은 경량 알루 로드." },
  { id: "vianirone", brand: "Bianchi", name: "Via Nirone 7", cat: "road", price: 150, groupset: "Shimano Sora 9단", speeds: 9, frame: "알루미늄", weight: 10.0, wheel: "700c", brake: "기계식 디스크", clearance: "30c", use: "로드 입문", note: "브랜드 감성 + 입문 사양. 첼레스테 컬러 인기." },
  { id: "enduraceal6", brand: "Canyon", name: "Endurace AL 6", cat: "road", price: 190, groupset: "Shimano Tiagra 4700 10단", speeds: 10, frame: "알루미늄", weight: 9.4, wheel: "700c", brake: "유압 디스크", clearance: "35c", use: "로드 중급", note: "직판이라 동급 대비 부품 등급이 높음." },
  { id: "synapseal3", brand: "Cannondale", name: "Synapse AL 3", cat: "road", price: 185, groupset: "Shimano Tiagra 10단", speeds: 10, frame: "알루미늄", weight: 9.7, wheel: "700c", brake: "유압 디스크", clearance: "32c", use: "로드 중급", note: "편안한 엔듀런스 지오메트리." },
  { id: "topstone3", brand: "Cannondale", name: "Topstone 3", cat: "gravel", price: 180, groupset: "Shimano Sora 9단", speeds: 9, frame: "알루미늄", weight: 10.4, wheel: "700c", brake: "유압 디스크", clearance: "45c", use: "그래블 입문", note: "그래블 입문 표준 모델." },
  { id: "grailal7", brand: "Canyon", name: "Grail AL 7", cat: "gravel", price: 260, groupset: "Shimano GRX RX810 11단", speeds: 11, frame: "알루미늄", weight: 9.6, wheel: "700c", brake: "유압 디스크", clearance: "50c", use: "그래블 중급", note: "GRX 상급 조합. 자갈길 안정감 우수." },
  { id: "talon3", brand: "Giant", name: "Talon 3", cat: "mtb", price: 62, groupset: "Shimano 8단", speeds: 8, frame: "알루미늄", weight: 14.2, wheel: "27.5", brake: "기계식 디스크", clearance: "2.2\"", use: "MTB 입문", note: "입문 MTB 스테디셀러. 에어 서스펜션." },
  { id: "marlin5", brand: "Trek", name: "Marlin 5", cat: "mtb", price: 68, groupset: "Shimano 8단", speeds: 8, frame: "알루미늄", weight: 14.5, wheel: "29", brake: "기계식 디스크", clearance: "2.2\"", use: "MTB 입문", note: "29인치 휠, 안정적인 하드테일." },
  { id: "bignine20", brand: "Merida", name: "Big Nine 20", cat: "mtb", price: 75, groupset: "Shimano 9단", speeds: 9, frame: "알루미늄", weight: 14.0, wheel: "29", brake: "유압 디스크", clearance: "2.25\"", use: "MTB 입문", note: "29er 입문. 유압 브레이크 기본." },
  { id: "epoca", brand: "엘파마", name: "에포카 카본", cat: "road", price: 210, groupset: "Shimano 105 11단", speeds: 11, frame: "카본", weight: 8.6, wheel: "700c", brake: "유압 디스크", clearance: "30c", use: "로드 중급", note: "국산 카본. 동급 대비 가격 경쟁력." },
  { id: "tcr", brand: "Giant", name: "TCR Advanced 2", cat: "road", price: 250, groupset: "Shimano 105 11단", speeds: 11, frame: "카본", weight: 8.2, wheel: "700c", brake: "유압 디스크", clearance: "32c", use: "로드 상급", note: "레이스 지오메트리 카본. 등반에 강함." },
  { id: "emondasl5", brand: "Trek", name: "Émonda SL 5", cat: "road", price: 300, groupset: "Shimano 105 12단", speeds: 12, frame: "카본", weight: 8.0, wheel: "700c", brake: "유압 디스크", clearance: "32c", use: "로드 상급", note: "경량 등반형 카본 로드." },
  { id: "brompton", brand: "Brompton", name: "C Line", cat: "folding", price: 200, groupset: "자체 6단", speeds: 6, frame: "스틸", weight: 12.5, wheel: "16\"", brake: "림 브레이크", clearance: "16\"", use: "폴딩·대중교통", note: "20초 폴딩. 지하철·버스 연계 통근 최적." }
];

/* ---------------- 4. 공기압 기준표 ---------------- */
/* 기준: 총중량 75kg(라이더+자전거), 마른 노면, 클린처, 표준 림 */
const PRESSURE_BASE = {
  road:   [ { w: 23, f: 95, r: 100 }, { w: 25, f: 85, r: 90 }, { w: 28, f: 75, r: 80 }, { w: 30, f: 68, r: 72 }, { w: 32, f: 60, r: 65 } ],
  gravel: [ { w: 32, f: 52, r: 56 }, { w: 35, f: 45, r: 48 }, { w: 38, f: 40, r: 43 }, { w: 40, f: 36, r: 39 }, { w: 45, f: 30, r: 33 }, { w: 50, f: 26, r: 29 } ],
  hybrid: [ { w: 28, f: 65, r: 70 }, { w: 32, f: 60, r: 64 }, { w: 35, f: 55, r: 60 }, { w: 38, f: 50, r: 55 }, { w: 40, f: 45, r: 50 }, { w: 42, f: 42, r: 46 } ],
  mtb:    [ { w: 2.1, f: 24, r: 26 }, { w: 2.25, f: 22, r: 24 }, { w: 2.35, f: 20, r: 22 }, { w: 2.4, f: 19, r: 21 }, { w: 2.6, f: 17, r: 19 }, { w: 2.8, f: 14, r: 16 } ]
};

const PRESSURE_META = {
  road:   { label: "로드", unit: "c", minW: 23, maxW: 32, step: 1, minPsi: 45, maxPsi: 110, widthLabel: "타이어 폭 (c)" },
  gravel: { label: "그래블", unit: "c", minW: 32, maxW: 50, step: 1, minPsi: 20, maxPsi: 65, widthLabel: "타이어 폭 (c)" },
  hybrid: { label: "하이브리드·생활", unit: "c", minW: 28, maxW: 45, step: 1, minPsi: 28, maxPsi: 75, widthLabel: "타이어 폭 (c)" },
  mtb:    { label: "MTB", unit: "\"", minW: 1.9, maxW: 2.8, step: 0.05, minPsi: 12, maxPsi: 35, widthLabel: "타이어 폭 (인치)" }
};

/* ---------------- 5. 라이딩 날씨 가이드(자체 작성) ---------------- */
const RIDING_GUIDE = {
  temp: [
    { range: "28℃ 이상", drink: "물 750ml 이상 + 전해질", wear: "통풍 저지·숏", note: "한낮(12~15시) 회피. 두통·어지럼 시 즉시 중단." },
    { range: "20~27℃", drink: "물 500~750ml/h", wear: "숏저지·숏빕", note: "라이딩 최적 구간. 자외선 차단 필수." },
    { range: "12~19℃", drink: "물 400~600ml/h", wear: "숏저지 + 암워머·니워머", note: "출발 시 춥고 30분 뒤 더움. 탈부착 가능한 워머." },
    { range: "5~11℃", drink: "물 300~500ml/h", wear: "롱저지 + 조끼·장갑", note: "손·발끝이 먼저 시림. 윈드 조끼 권장." },
    { range: "0~4℃", drink: "따뜻한 물 권장", wear: "윈터 자켓·윈터 장갑·슈커버", note: "블랙아이스 주의. 그늘·교량 위 결빙 위험." },
    { range: "0℃ 미만", drink: "짧게 자주", wear: "방한 풀세트", note: "타이어 경화로 접지력 저하. 되도록 실내 훈련 권장." }
  ],
  wind: [
    { range: "5m/s 미만", level: "좋음", note: "일반 라이딩 무리 없음." },
    { range: "5~8m/s", level: "보통", note: "맞바람 구간에서 페이스 10~15% 저하. 코스 단축 고려." },
    { range: "8~12m/s", level: "주의", note: "측풍에 핸들 흔들림. 딥림 휠은 위험. 강변·교량 회피." },
    { range: "12m/s 이상", level: "위험", note: "라이딩 비권장. 낙하물·차량 흔들림 위험." }
  ],
  rain: [
    { range: "강수 없음", note: "평소대로. 그래도 젖은 그늘은 접지력 저하." },
    { range: "약한 비(1mm/h 미만)", note: "공기압 5~10% 낮추고 제동 거리 2배 확보. 림브레이크는 특히 주의." },
    { range: "보통 비", note: "제동·코너링 여유 확보. 페달링 중 워터 해저드(맨홀·차선 도색) 회피." },
    { range: "강한 비", note: "라이딩 비권장. 시야·제동 모두 위험." }
  ]
};

/* ---------------- 6. 업그레이드 우선순위 가이드 ---------------- */
const UPGRADE_GUIDE = [
  { step: 1, item: "타이어", cost: "3~12만원", gain: "★★★★★", note: "접지·승차감·구름성 모두 개선. 가장 체감 큰 업그레이드." },
  { step: 2, item: "안장·그립·페달(접점)", cost: "3~15만원", gain: "★★★★☆", note: "장거리 피로 직결. 안장은 본인 골반 폭 기준으로." },
  { step: 3, item: "휠셋", cost: "30~150만원", gain: "★★★★☆", note: "가속·승차감 개선 폭 큼. 단, 프레임 등급 대비 과투자 주의." },
  { step: 4, item: "브레이크 패드·로터", cost: "2~10만원", gain: "★★★☆☆", note: "안전 직결. 마모됐다면 최우선." },
  { step: 5, item: "구동계(변속기·카세트)", cost: "10~80만원", gain: "★★★☆☆", note: "단수·변속감 개선. 호환성 확인 필수." },
  { step: 6, item: "핸들바·스템·싯포스트", cost: "5~40만원", gain: "★★☆☆☆", note: "피팅 목적이면 가치 큼, 미관 목적이면 후순위." },
  { step: 7, item: "프레임 교체", cost: "100만원~", gain: "★★★☆☆", note: "사실상 새 자전거 구매와 동급. 예산 대비 효율 재검토." }
];

/* ---------------- 7. 매장 대표 모델 (오프라인 안내용 소수) ----------------
   앱은 전체 재고를 내려받지 않습니다. 실시간 추천은 시트(Apps Script)가
   '재고관리표 ver2'의 총재고>0 차량 중 조건에 맞는 최대 15대(더 보기 30대)를 골라 보냅니다.
   여기에는 시트에 연결되지 않을 때만 쓰는 카테고리별 대표 모델(공개 스펙)만 둡니다.
   (연식·재고수량·공급가·상태 같은 내부 정보 없음) */
const SHOP_CATALOG = [
  {"c":"로드","b":"삼천리","n":"700C 아팔란치아R16","k":"블랙","s":"440","p":635000,"f":"700C 알루미늄 프레임","d":"시마노(클라리스)16단 변속시스템","r":"알루미늄 듀얼피벗 캘리퍼브레이크","w":"10.6kg","h":"150~160cm / ±5cm"},
  {"c":"로드","b":"스마트","n":"700C  밀로드","k":"화이트","s":"440","p":640000,"f":"700C 알루미늄 프레임","d":"시마노(A070)14단 변속시스템","r":"텍트로 MD-C400 기계식디스크 브레이크","w":"13.1kg","h":"150~160cm / ±5cm"},
  {"c":"로드","b":"알톤","n":"인피자 이노사이클 18","k":"글램 블랙","s":"520","p":1010000,"f":"알로이 프레임","d":"시마노 (소라) 18단","r":"텍트로 기계식 디스크브레이크","w":"12.27","h":"170-180"},
  {"c":"MTB","b":"삼천리","n":"스팅거 100D","k":"블랙","s":"26","p":445000,"f":"26 알루미늄 프레임 (사이즈: M)","d":"시마노 원터치 21단 변속시스템","r":"기계식 디스크브레이크","w":"14.2","h":"165~175cm"},
  {"c":"MTB","b":"삼천리","n":"칼라스 40","k":"블랙","s":"27.5 (L)","p":650000,"f":"버티드 알루미늄 MTB프레임(스무스웰딩)","d":"시마노(알투스)27단 변속시스템","r":"시마노 알투스 유압식 디스크브레이크","w":"14.4kg","h":"172~182cm"},
  {"c":"MTB","b":"스마트","n":"스매시","k":"블랙 오렌지","s":"26(M)","p":550000,"f":"26 알루미늄 프레임 (사이즈:17/19)","d":"시마노 원터치 24단 변속시스템","r":"기계식 디스크브레이크","w":"19.3","h":"165-180"},
  {"c":"하이브리드","b":"삼천리","n":"펠릭스","k":"블루","s":"22","p":230000,"f":"스틸 프레임","d":"원터치 7단 변속시스템","r":"스틸 V-브레이크","w":"13.5kg","h":"155~170cm"},
  {"c":"하이브리드","b":"VLLU","n":"솔리더스","k":"그레이","p":355000,"r":"알로이 V-브레이크","w":"12.5","h":"43  150-165 / 47 165-180"},
  {"c":"여성용","b":"스마트","n":"클로이","k":"라이트베이지","s":"22","p":275000,"f":"22인치 스틸프레임& 스틸 리지드 포크","d":"그립시트프 7단 변속시스템","r":"스틸V-브레이크","w":"16.0kg","h":"155~170cm / ±5cm"},
  {"c":"여성용","b":"삼천리","n":"선데이","k":"라이트민트","s":"22","p":265000,"f":"22 스틸 프레임","d":"그립시프트 7단 변속 시스템","r":"스틸 V-브레이크","w":"17.9kg","h":"150~165cm / ±5cm"},
  {"c":"접이식","b":"삼천리","n":"프리즘","k":"브라운","s":"20","p":235000,"f":"20 스틸 폴딩 프레임","d":"시마노 레보시프트 7단 변속시스템","r":"스틸 V-브레이크","w":"14.6kg","h":"140~170cm"},
  {"c":"접이식","b":"삼천리","n":"퓨리티","k":"블랙","s":"20","p":345000,"f":"20 알루미늄 폴딩 프레임","d":"시마노&마이크로시프트 원터치 7단 변속시스템","r":"알루미늄 V-브레이크","w":"11.9kg","h":"135~160cm"},
  {"c":"접이식","b":"삼천리","n":"엑스존 GS","k":"블루","s":"26","p":325000,"f":"26 알루미늄 폴딩 프레임,스틸 리지드 포크","d":"시마노 7단 변속시스템","r":"알루미늄 V-브레이크","w":"11.9kg","h":"155~175cm"},
  {"c":"아동용","b":"로얄베이비","n":"셔틀","k":"펄 블루","s":"14","p":378000,"f":"마그네슘 합금 소재, 스무스웰딩, 인터널루팅","r":"기계식 디스크 브레이크","w":"8kg","h":"90~100cm"},
  {"c":"아동용","b":"로얄베이비","n":"프리스타일 7","k":"블루","s":"16","p":278000,"f":"고강도 스틸 프레임,고강도 스틸 포크","r":"앞/뒤 밴드 브레이크","w":"10.5kg","h":"105~120cm"},
  {"c":"주니어","b":"삼천리","n":"태풍GS","k":"레드","s":"24","p":200000,"f":"24 스틸 프레임, 스틸 리지드 포크","d":"그립시프트 21단 변속시스템","r":"스틸 V-브레이크","w":"14kg","h":"130-155"},
  {"c":"주니어","b":"삼천리","n":"칼라스 JR DISC","k":"블랙","s":"24","p":475000,"f":"24 알루미늄 프레임","d":"시마노 원터치 21단 변속시스템","r":"시마노 [알투스] MT200 유압식 디스크브레이크","w":"13.7","h":"130-155"},
  {"c":"주니어","b":"삼천리","n":"스팅거SF","k":"다크 블루","s":"22","p":320000,"f":"22 알루미늄 프레임, 22 서스펜션 포크","d":"시마노 레보시프트 7단 변속시스템","r":"스틸 V-브레이크","w":"12.6kg","h":"125-145"},
  {"c":"전기자전거","b":"삼천리","n":"팬텀 베스티아 플러스","k":"그레이","s":"16","p":990000,"f":"PAS(3단) / 스로틀(3단)(크루즈) 겸용","d":"PAS 1단계 : 약80km 스로틀 1단계 : 약70km","r":"28.5  /  150-175","w":"48V 350W BLDC 후륜 허브모터"},
  {"c":"전기자전거","b":"스마트","n":"이-볼트 베럴SE","k":"블랙","s":"20","p":990000,"f":"PAS(3단) / 스로틀(크루즈) 겸용","d":"PAS 1단계:약80km / 스로틀 1단계:약70km","r":"28.5  /  145-180","w":"48V 350W BLDC 후륜 허브모터"},
  {"c":"픽시","b":"스마트","n":"이노센트","k":"블랙","s":"440","p":459000,"f":"700c 알루미늄 프레임","d":"16T 픽시 전용 고정기","r":"알루미늄 듀얼피벗 캘리퍼 브레이크","h":"140~160cm"},
  {"c":"픽시","b":"K2","n":"블랙타이판 브레이즌 700C","k":"블랙라임","s":"470(S),380","p":550000,"f":"6061-T6 경량 알루미늄 픽시 프레임","d":"SUNRUN 16T 싱글기어/FIXED 고정기어","r":"알루미늄 듀얼피벗 캘리퍼 브레이크","h":"155~165cm"}
];

/* ---------------- 8. 정비 공임표 (기본 틀 — 사장님이 시트에서 채우는 값) ---------------- */
/* 공임(원)이 비어 있으면 앱에는 "매장 문의"로 표시됩니다. (임의 가격을 만들지 않습니다) */
const SHOP_FEES = [
  { item: "기본 점검", fee: 0, time: "약 20~30분", note: "입고 점검 · 공기압/브레이크/변속 확인" },
  { item: "튜브/타이어 교환", fee: 0, time: "약 20~40분", note: "타이어 1본 기준. 튜블리스 세팅은 별도" },
  { item: "변속기 세팅", fee: 0, time: "약 30~40분", note: "앞/뒤 인덱싱 · 리밋 · B텐션" },
  { item: "브레이크 블리딩/패드", fee: 0, time: "약 40~60분", note: "유압 블리딩 1회 · 패드 교환 포함 여부 표기" },
  { item: "휠 트루잉", fee: 0, time: "약 30~60분", note: "휠 1본 기준 · 스포크 장력 확인" },
  { item: "BB/헤드셋 정비", fee: 0, time: "약 40~60분", note: "분해 세척 · 그리스 재주입 · 규격 확인" }
];
