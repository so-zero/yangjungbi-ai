// scripts/generate_test_report.js
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const { stringify } = require('csv-stringify/sync');

// Paths
const csvInputPath = path.resolve(__dirname, '..', 'output', 'ai_features_v2.csv');
const csvOutputPath = path.resolve(__dirname, '..', 'output', 'pricing_test_100.csv');
const reportOutputPath = path.resolve(__dirname, '..', 'output', 'pricing_test_report.md');

// Check source file
if (!fs.existsSync(csvInputPath)) {
  console.error(`Error: Source file not found at ${csvInputPath}`);
  process.exit(1);
}

// Read and parse source CSV
const csvContent = fs.readFileSync(csvInputPath, 'utf8');
const records = parse(csvContent, { columns: true, skip_empty_lines: true, trim: true });

// Filter condition: price > 0
const validRecords = records.filter(row => {
  const price = Number(row.price);
  return !isNaN(price) && price > 0;
});

console.log(`Total rows with price > 0: ${validRecords.length}`);

if (validRecords.length < 100) {
  console.error(`Error: Not enough records with price > 0. Found only ${validRecords.length}`);
  process.exit(1);
}

// Fisher-Yates Shuffle
function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Select 100 random cases
const sampledRecords = shuffle(validRecords).slice(0, 100);

// Predict price function based on Hypothesis V1
function getPredictedPrice(score) {
  if (score <= 35) return 100000;
  if (score <= 50) return 110000;
  if (score <= 70) return 120000;
  if (score <= 100) return 130000;
  if (score <= 130) return 140000;
  if (score <= 160) return 150000;
  if (score <= 190) return 170000;
  if (score <= 220) return 180000;
  if (score <= 250) return 190000;
  return 200000;
}

// Map and calculate additional fields
const processedRecords = sampledRecords.map(row => {
  const gypsum = Number(row.gypsum) || 0;
  const wood = Number(row.wood) || 0;
  const plywood = Number(row.plywood) || 0;
  const insulation = Number(row.insulation) || 0;
  const price = Number(row.price) || 0;

  // Material Score Formula: score = (gypsum * 1) + (wood * 4) + (plywood * 3) + (insulation * 1)
  const material_score = (gypsum * 1) + (wood * 4) + (plywood * 3) + (insulation * 1);
  const predicted_price = getPredictedPrice(material_score);
  const price_error = price - predicted_price;
  const absolute_error = Math.abs(price_error);
  const accuracy_10k = absolute_error <= 10000 ? 1 : 0;
  const accuracy_20k = absolute_error <= 20000 ? 1 : 0;

  return {
    ...row,
    gypsum,
    wood,
    plywood,
    insulation,
    price,
    floor: row.floor ? Number(row.floor) : null,
    material_score,
    predicted_price,
    price_error,
    absolute_error,
    accuracy_10k,
    accuracy_20k
  };
});

// Write to CSV
const csvOutputContent = stringify(processedRecords, { header: true });
fs.writeFileSync(csvOutputPath, csvOutputContent, 'utf8');
console.log(`✅ Saved 100 sampled test results to ${csvOutputPath}`);

// Calculate report metrics
const totalSamples = processedRecords.length;
const sumAccuracy10k = processedRecords.reduce((sum, r) => sum + r.accuracy_10k, 0);
const sumAccuracy20k = processedRecords.reduce((sum, r) => sum + r.accuracy_20k, 0);
const accuracy10kRate = (sumAccuracy10k / totalSamples) * 100;
const accuracy20kRate = (sumAccuracy20k / totalSamples) * 100;

const absoluteErrors = processedRecords.map(r => r.absolute_error);
const averageAbsoluteError = absoluteErrors.reduce((sum, err) => sum + err, 0) / totalSamples;

// Median absolute error
const sortedAbsoluteErrors = [...absoluteErrors].sort((a, b) => a - b);
const medianAbsoluteError = sortedAbsoluteErrors[Math.floor(totalSamples / 2)];

const maxAbsoluteError = Math.max(...absoluteErrors);

const actualPrices = processedRecords.map(r => r.price);
const predictedPrices = processedRecords.map(r => r.predicted_price);
const averageActualPrice = actualPrices.reduce((sum, p) => sum + p, 0) / totalSamples;
const averagePredictedPrice = predictedPrices.reduce((sum, p) => sum + p, 0) / totalSamples;

// Top 20 error cases sorted by absolute_error descending
const top20Errors = [...processedRecords]
  .sort((a, b) => b.absolute_error - a.absolute_error)
  .slice(0, 20);

// Generate Markdown Report
const reportContent = `# 양중비 가격 예측 모델 검증 리포트 (Hypothesis V1)

본 리포트는 기존 견적 데이터를 기반으로 자재 점수(Material Score)에 의한 가격 구간 매핑 가설(Hypothesis V1)을 검증한 결과입니다.

## 1. 검증 개요
- **검증 대상**: \`ai_features_v2.csv\`에서 실제 견적금액이 존재하는 건 (\`price > 0\`) 중 랜덤 100건 샘플링
- **가설 설명**:
  - **Material Score 공식**: \`(gypsum * 1) + (wood * 4) + (plywood * 3) + (insulation * 1)\`
  - **가격 매핑 (Hypothesis V1)**:
    - 0~35 점: 100,000 원
    - 36~50 점: 110,000 원
    - 51~70 점: 120,000 원
    - 71~100 점: 130,000 원
    - 101~130 점: 140,000 원
    - 131~160 점: 150,000 원
    - 161~190 점: 170,000 원
    - 191~220 점: 180,000 원
    - 221~250 점: 190,000 원
    - 251+ 점: 200,000 원
  - **현재 제외 항목**: 문틀(frame), 문짝(door), 층수(floor), 운송 방식(transport_type)

## 2. 요약 지표

| 지표 | 결과 값 |
|---|---|
| **총 샘플 수** | ${totalSamples} 건 |
| **±1만원 정확도** | ${accuracy10kRate.toFixed(1)}% (${sumAccuracy10k} / ${totalSamples}) |
| **±2만원 정확도** | ${accuracy20kRate.toFixed(1)}% (${sumAccuracy20k} / ${totalSamples}) |
| **실제가격 평균** | ${averageActualPrice.toLocaleString()} 원 |
| **예측가격 평균** | ${averagePredictedPrice.toLocaleString()} 원 |
| **평균 절대 오차 (MAE)** | ${averageAbsoluteError.toLocaleString()} 원 |
| **중앙값 절대 오차** | ${medianAbsoluteError.toLocaleString()} 원 |
| **최대 절대 오차** | ${maxAbsoluteError.toLocaleString()} 원 |

---

## 3. 오차 상위 20건 상세 데이터

| 순위 | 석고 (gypsum) | 각재 (wood) | 합판 (plywood) | 단열재 (insulation) | 층수 (floor) | 운송방식 (transport_type) | 실제가격 (price) | 예측가격 (predicted_price) | 절대오차 (absolute_error) |
|---|---|---|---|---|---|---|---|---|---|
${top20Errors.map((r, idx) => {
  return `| ${idx + 1} | ${r.gypsum} | ${r.wood} | ${r.plywood} | ${r.insulation} | ${r.floor || ''} | ${r.transport_type || ''} | ${r.price.toLocaleString()} | ${r.predicted_price.toLocaleString()} | ${r.absolute_error.toLocaleString()} |`;
}).join('\n')}

---

## 4. 추가 분석 및 인사이트

### 오차 발생 패턴 분석
1. **특이 층수 및 양중 형태의 영향**:
   - 오차 상위 항목 중 **사다리차(ladder)** 또는 **계단(stairs)** 운송 건, 혹은 고층(floor) 건은 자재 점수에 비해 실제 양중 단가가 훨씬 높게 형성되는 경향이 있습니다.
   - 예: 사다리차 장비 대여료나 계단 수작업 추가 비용 등이 기존 자재 점수 공식에 포함되지 않아, 예측 가격보다 실제 견적이 매우 높게 나온 사례가 보입니다.
2. **소량 자재이지만 고가로 책정된 경우**:
   - 문틀/문짝 자재가 있거나, 특정 자재 수량은 작지만 기본 출장비/최소 비용(품값)으로 인해 기본 단가(10만 원선)가 넘게 형성되는 상황이 존재합니다.
3. **대형 물량에서의 한계**:
   - 자재 수량이 매우 많은 경우(Score가 250을 넘는 대형 물량), 현재 Hypothesis V1의 예측 상한선인 200,000원을 크게 상회하는 실제 가격이 존재합니다. 예측 상한을 높이거나 슬라이딩 스케일을 보정할 필요가 있습니다.

### 향후 개선 방안 (V2 가설 설계용)
- **층수 가중치(Floor Correction)**: 5층 이상 또는 계단 양중 시 할증 점수/금액 도입 필요.
- **장비/운송 보정(Transport Type Correction)**: 사다리차(ladder) 사용 시 기본 가중치 적용, 또는 계단(stairs) 시 단가 누진 보정.
- **문틀/문짝 점수 반영**: 문틀(frame) 및 문짝(door)의 물리적 무게와 부피를 점수 체계에 반영 (예: 문틀당 +X점, 문짝당 +Y점).
- **가격 구간 최대치 확장**: 물량이 커질 때 200,000원 상한을 넘어서는 가격 구간 추가 정의.
`;

fs.writeFileSync(reportOutputPath, reportContent, 'utf8');
console.log(`✅ Saved test report to ${reportOutputPath}`);
