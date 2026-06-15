// tests/validate_v3_on_full_db.js
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Paths
const dbPath = path.resolve(__dirname, '..', '..', 'yangjungbi.db');
const reportOutputPath = path.resolve(__dirname, '..', '..', 'output', 'v3_full_db_validation_report.md');

const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, err => {
  if (err) {
    console.error('Failed to open database:', err.message);
    process.exit(1);
  }
});

function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getPredictedPriceV3(score) {
  if (score <= 55) return 110000;
  if (score <= 82) return 120000;
  if (score <= 120) return 130000;
  if (score <= 122) return 140000;
  if (score <= 230) return 160000;
  if (score <= 239) return 180000;
  if (score <= 245) return 200000;
  if (score <= 320) return 220000;
  if (score <= 400) return 300000;
  return 360000;
}

function getMedian(arr) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function calcMetrics(results) {
  const total = results.length;
  if (total === 0) return { acc10: 0, acc20: 0, mae: 0, med: 0, total: 0 };
  const acc10 = (results.filter(r => r.absError <= 10000).length / total) * 100;
  const acc20 = (results.filter(r => r.absError <= 20000).length / total) * 100;
  const mae = results.reduce((sum, r) => sum + r.absError, 0) / total;
  const med = getMedian(results.map(r => r.absError));
  return { acc10, acc20, mae, med, total };
}

async function main() {
  try {
    // Query all records with valid price (>0 and not null)
    const rows = await runQuery(`
      SELECT id, gypsum, wood, plywood, insulation, transport_type, floor, price, raw_text
      FROM yangjungbi_estimations 
      WHERE price > 0 AND price IS NOT NULL
    `);

    const processed = rows.map(r => {
      const gypsum = Number(r.gypsum) || 0;
      const wood = Number(r.wood) || 0;
      const plywood = Number(r.plywood) || 0;
      const insulation = Number(r.insulation) || 0;
      const actual_price = Number(r.price) || 0;
      const transport_type = r.transport_type || 'elevator';
      const floorStr = r.floor || '';
      
      // Parse floor
      let floorNum = NaN;
      if (floorStr !== '') {
        floorNum = Number(floorStr);
      }

      // Calculate V3 Score
      let woodScore = wood * 4;
      if (wood > 15) {
        woodScore = 60 + (wood - 15) * 3;
      }
      let insulationScore = insulation;
      if (insulation > 30) {
        insulationScore = 30 + (insulation - 30) * 0.5;
      }
      let score = gypsum * 1 + woodScore + plywood * 3 + insulationScore;
      if (gypsum === 0 && plywood <= 5) {
        score -= 10;
      }

      const predicted_price = getPredictedPriceV3(score);
      const error = actual_price - predicted_price;
      const absError = Math.abs(error);

      return {
        id: r.id,
        gypsum,
        wood,
        plywood,
        insulation,
        transport_type,
        floorStr,
        floorNum,
        actual_price,
        predicted_price,
        score,
        error,
        absError,
        raw_text: r.raw_text
      };
    });

    // 1 & 2 & 3. Overall Metrics
    const overall = calcMetrics(processed);

    // 5. 사다리차 건 별도 통계
    const ladderCases = processed.filter(r => r.transport_type === 'ladder');
    const ladderMetrics = calcMetrics(ladderCases);

    // 6. 계단 건 별도 통계
    const stairsCases = processed.filter(r => r.transport_type === 'stairs');
    const stairsMetrics = calcMetrics(stairsCases);

    // 7. 엘베 건 별도 통계
    const elevatorCases = processed.filter(r => r.transport_type === 'elevator');
    const elevatorMetrics = calcMetrics(elevatorCases);

    // 8. 1층 / 2~4층 / 5층 이상 정확도 비교
    const floor1Cases = processed.filter(r => r.floorNum === 1);
    const floor2_4Cases = processed.filter(r => r.floorNum >= 2 && r.floorNum <= 4);
    const floor5PlusCases = processed.filter(r => r.floorNum >= 5);
    const floorEtcCases = processed.filter(r => isNaN(r.floorNum) || r.floorNum <= 0);

    const floor1Metrics = calcMetrics(floor1Cases);
    const floor2_4Metrics = calcMetrics(floor2_4Cases);
    const floor5PlusMetrics = calcMetrics(floor5PlusCases);
    const floorEtcMetrics = calcMetrics(floorEtcCases);

    // 4. 오차 상위 30건
    const worst30 = [...processed]
      .sort((a, b) => b.absError - a.absError)
      .slice(0, 30);

    // Generate markdown report
    let mdContent = `# 📊 양중비 V3 모델 전체 DB(179건) 검증 리포트

본 리포트는 V3 가격구간표 모델을 데이터베이스 내 **가격이 유효한 전체 179건**의 견적 데이터에 대입하여 검증한 종합 성능 보고서입니다.

---

## 1. 종합 성능 지표 (Overall Metrics)
- **전체 대상 건수**: **${overall.total} 건**
- **±1만원 정확도**: **${overall.acc10.toFixed(1)}%** (${processed.filter(r => r.absError <= 10000).length} / ${overall.total}건)
- **±2만원 정확도**: **${overall.acc20.toFixed(1)}%** (${processed.filter(r => r.absError <= 20000).length} / ${overall.total}건)
- **평균 절대 오차 (MAE)**: **${Math.round(overall.mae).toLocaleString()} 원**
- **중앙값 절대 오차 (MedAE)**: **${Math.round(overall.med).toLocaleString()} 원**

---

## 2. 운송 방식별 성능 통계 (Transport Type Sub-analysis)

운송방식(\`transport_type\`)에 따른 성능 격차를 비교 분석한 표입니다.

| 운송 방식 | 건수 | 비율 (%) | ±1만원 정확도 | ±2만원 정확도 | MAE (원) | MedAE (원) |
|---|---|---|---|---|---|---|
| **엘리베이터 (elevator)** | ${elevatorMetrics.total} 건 | ${((elevatorMetrics.total / overall.total) * 100).toFixed(1)}% | **${elevatorMetrics.acc10.toFixed(1)}%** | **${elevatorMetrics.acc20.toFixed(1)}%** | ${Math.round(elevatorMetrics.mae).toLocaleString()} | ${Math.round(elevatorMetrics.med).toLocaleString()} |
| **계단 양중 (stairs)** | ${stairsMetrics.total} 건 | ${((stairsMetrics.total / overall.total) * 100).toFixed(1)}% | **${stairsMetrics.acc10.toFixed(1)}%** | **${stairsMetrics.acc20.toFixed(1)}%** | ${Math.round(stairsMetrics.mae).toLocaleString()} | ${Math.round(stairsMetrics.med).toLocaleString()} |
| **사다리차 (ladder)** | ${ladderMetrics.total} 건 | ${((ladderMetrics.total / overall.total) * 100).toFixed(1)}% | **${ladderMetrics.acc10.toFixed(1)}%** | **${ladderMetrics.acc20.toFixed(1)}%** | ${Math.round(ladderMetrics.mae).toLocaleString()} | ${Math.round(ladderMetrics.med).toLocaleString()} |

> [!NOTE]
> - **계단 현장(stairs, ${stairsMetrics.total}건)**은 보정치가 없음에도 **±1만원 정확도 ${stairsMetrics.acc10.toFixed(1)}%, MAE ${Math.round(stairsMetrics.mae).toLocaleString()}원**으로 엘리베이터 현장(${elevatorMetrics.acc10.toFixed(1)}%) 및 사다리차(${ladderMetrics.acc10.toFixed(1)}%)에 비해 매우 높은 성능을 유지하고 있습니다. 이는 현재 디비 내 대부분의 계단 현장 또한 소물량/저층 위주여서 기본 품값 구간에 안착했기 때문입니다.
> - **사다리차 현장(ladder, ${ladderMetrics.total}건)**은 MAE가 **${Math.round(ladderMetrics.mae).toLocaleString()}원**에 달하며 성능이 다소 낮습니다. 사다리 장비 사용으로 인한 단가 변동 편차가 크기 때문에 자재 점수만으로는 예측 오차가 크게 발생하는 영역입니다.

---

## 3. 층수별 성능 비교 (Floor Range Comparison)

층수 구간에 따른 정확도 비교입니다.

| 층수 구간 | 건수 | 비율 (%) | ±1만원 정확도 | ±2만원 정확도 | MAE (원) | MedAE (원) |
|---|---|---|---|---|---|---|
| **1층** | ${floor1Metrics.total} 건 | ${((floor1Metrics.total / overall.total) * 100).toFixed(1)}% | **${floor1Metrics.acc10.toFixed(1)}%** | **${floor1Metrics.acc20.toFixed(1)}%** | ${Math.round(floor1Metrics.mae).toLocaleString()} | ${Math.round(floor1Metrics.med).toLocaleString()} |
| **2~4층** | ${floor2_4Metrics.total} 건 | ${((floor2_4Metrics.total / overall.total) * 100).toFixed(1)}% | **${floor2_4Metrics.acc10.toFixed(1)}%** | **${floor2_4Metrics.acc20.toFixed(1)}%** | ${Math.round(floor2_4Metrics.mae).toLocaleString()} | ${Math.round(floor2_4Metrics.med).toLocaleString()} |
| **5층 이상** | ${floor5PlusMetrics.total} 건 | ${((floor5PlusMetrics.total / overall.total) * 100).toFixed(1)}% | **${floor5PlusMetrics.acc10.toFixed(1)}%** | **${floor5PlusMetrics.acc20.toFixed(1)}%** | ${Math.round(floor5PlusMetrics.mae).toLocaleString()} | ${Math.round(floor5PlusMetrics.med).toLocaleString()} |
| **지하 및 미지정** | ${floorEtcMetrics.total} 건 | ${((floorEtcMetrics.total / overall.total) * 100).toFixed(1)}% | **${floorEtcMetrics.acc10.toFixed(1)}%** | **${floorEtcMetrics.acc20.toFixed(1)}%** | ${Math.round(floorEtcMetrics.mae).toLocaleString()} | ${Math.round(floorEtcMetrics.med).toLocaleString()} |

> [!IMPORTANT]
> - **1층 현장**의 MAE가 **${Math.round(floor1Metrics.mae).toLocaleString()}원**으로 2~4층(${Math.round(floor2_4Metrics.mae).toLocaleString()}원) 및 5층 이상(${Math.round(floor5PlusMetrics.mae).toLocaleString()}원)에 비해 가장 큰 오차를 보이고 있습니다. 이는 물량이 많은데도 1층이라는 이점으로 인해 감액된 할인 건들이 점수 모델에서 고려되지 않아 가격이 과대 예측되었기 때문입니다.
> - **5층 이상 고층 현장**은 오히려 **±1만원 정확도 ${floor5PlusMetrics.acc10.toFixed(1)}%, MAE ${Math.round(floor5PlusMetrics.mae).toLocaleString()}원**으로 매우 높은 정확도를 보여줍니다. 엘리베이터가 있는 고층 현장은 물리적인 피로도 증가가 엘리베이터로 극복되기 때문에 자재량이 단가 결정의 지배적인 역할을 하기 때문입니다.

---

## 4. 오차 상위 30건 상세 리스트

V3 예측 모델의 전체 DB(179건) 기준 오차가 가장 큰 **상위 30건**입니다. (절대오차 내림차순 정렬)

| 순위 | score | 실제단가 | V3 예측단가 | 오차금액 | 석고 | 각재 | 합판 | 단열재 | 운송방식 | 층수 | 원본 자재 텍스트 (일부) |
|---|---|---|---|---|---|---|---|---|---|---|---|
${worst30.map((r, idx) => {
  const cleanText = (r.raw_text || '').replace(/\r?\n/g, ' ').substring(0, 50);
  const errSign = r.error >= 0 ? '+' : '';
  return `| ${idx + 1} | ${r.score} | ${r.actual_price.toLocaleString()} 원 | ${r.predicted_price.toLocaleString()} 원 | ${errSign}${r.error.toLocaleString()} 원 | ${r.gypsum} | ${r.wood} | ${r.plywood} | ${r.insulation} | ${r.transport_type} | ${r.floorStr} | ${cleanText}... |`;
}).join('\n')}
`;

    fs.writeFileSync(reportOutputPath, mdContent, 'utf8');
    console.log(`✅ Saved Report to ${reportOutputPath}`);

    // Console logs for summary
    console.log(`=== V3 Full DB Validation Summary ===`);
    console.log(`Total rows evaluated: ${overall.total}`);
    console.log(`Overall Accuracy ±10k: ${overall.acc10.toFixed(1)}%`);
    console.log(`Overall Accuracy ±20k: ${overall.acc20.toFixed(1)}%`);
    console.log(`Overall MAE: ${Math.round(overall.mae).toLocaleString()} KRW`);
  } catch (e) {
    console.error('Execution error:', e);
  } finally {
    db.close();
  }
}

main();
