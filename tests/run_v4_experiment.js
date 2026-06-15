// tests/run_v4_experiment.js
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const sqlite3 = require('sqlite3').verbose();

// Paths
const csvInputPath = path.resolve(__dirname, '..', '..', 'output', 'pricing_test_100.csv');
const dbPath = path.resolve(__dirname, '..', '..', 'yangjungbi.db');

if (!fs.existsSync(csvInputPath)) {
  console.error(`Error: Source file not found at ${csvInputPath}`);
  process.exit(1);
}

// Open SQLite DB
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, err => {
  if (err) {
    console.error('Failed to open SQLite database:', err.message);
    process.exit(1);
  }
});

// Read and parse current 100-sample CSV
const csvContent = fs.readFileSync(csvInputPath, 'utf8');
const records = parse(csvContent, { columns: true, skip_empty_lines: true, trim: true });

function queryRowDetails(r) {
  return new Promise((resolve) => {
    const gypsum = Number(r.gypsum) || 0;
    const wood = Number(r.wood) || 0;
    const plywood = Number(r.plywood) || 0;
    const insulation = Number(r.insulation) || 0;
    const price = Number(r.actual_price) || 0;

    const sql = `
      SELECT raw_text, wood_original, plywood_original, door, frame 
      FROM yangjungbi_estimations 
      WHERE gypsum = ? AND wood = ? AND plywood = ? AND insulation = ? AND price = ?
      LIMIT 1;
    `;
    db.get(sql, [gypsum, wood, plywood, insulation, price], (err, row) => {
      if (err || !row) {
        resolve({
          raw_text: '',
          wood_original: 0,
          plywood_original: 0,
          door: 0,
          frame: 0
        });
      } else {
        resolve(row);
      }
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

async function run() {
  const dataset = [];

  for (const r of records) {
    const details = await queryRowDetails(r);
    dataset.push({
      ...r,
      gypsum: Number(r.gypsum) || 0,
      wood: Number(r.wood) || 0,
      plywood: Number(r.plywood) || 0,
      insulation: Number(r.insulation) || 0,
      actual_price: Number(r.actual_price) || 0,
      floor: r.floor || '',
      transport_type: r.transport_type || '',
      wood_original: details.wood_original,
      plywood_original: details.plywood_original,
      door: details.door || 0,
      frame: details.frame || 0,
      raw_text: details.raw_text
    });
  }

  db.close();

  // Run V3 Baseline Evaluation
  const v3Results = dataset.map(r => {
    let woodScore = r.wood * 4;
    if (r.wood > 15) {
      woodScore = 60 + (r.wood - 15) * 3;
    }
    let insulationScore = r.insulation;
    if (r.insulation > 30) {
      insulationScore = 30 + (r.insulation - 30) * 0.5;
    }
    let score = r.gypsum * 1 + woodScore + r.plywood * 3 + insulationScore;
    if (r.gypsum === 0 && r.plywood <= 5) {
      score -= 10;
    }
    const pred = getPredictedPriceV3(score);
    const error = r.actual_price - pred;
    return { ...r, score, pred, error, absError: Math.abs(error) };
  });

  // Helper for metrics
  function calcMetrics(results) {
    const total = results.length;
    const acc10 = (results.filter(r => r.absError <= 10000).length / total) * 100;
    const acc20 = (results.filter(r => r.absError <= 20000).length / total) * 100;
    const mae = results.reduce((sum, r) => sum + r.absError, 0) / total;
    const med = getMedian(results.map(r => r.absError));
    return { acc10, acc20, mae, med };
  }

  const v3Metrics = calcMetrics(v3Results);

  // Run V4 (Option A: wood excess weight kept at 3)
  const v4ResultsOptA = dataset.map(r => {
    // 1. Wood
    let woodScore = 0;
    if (r.wood_original === 1) { // 원장
      woodScore = r.wood > 15 ? (15 * 5) + (r.wood - 15) * 3 : r.wood * 5;
    } else { // 재단
      woodScore = r.wood > 15 ? (15 * 4) + (r.wood - 15) * 3 : r.wood * 4;
    }

    // 2. Plywood
    const plywoodScore = r.plywood_original === 1 ? r.plywood * 4 : r.plywood * 3;

    // 3. Insulation
    let insulationScore = r.insulation;
    if (r.insulation > 30) {
      insulationScore = 30 + (r.insulation - 30) * 0.5;
    }

    // 4. Frame/Door
    const fdScore = r.frame * 0.5 + r.door * 0.5;

    // Total Score
    let score = r.gypsum * 1 + woodScore + plywoodScore + insulationScore + fdScore;
    if (r.gypsum === 0 && r.plywood <= 5) {
      score -= 10;
    }

    // Base predicted price
    let pred = getPredictedPriceV3(score);

    // Stairs adjustment
    if (r.transport_type === 'stairs') {
      pred += 33000;
    }

    const error = r.actual_price - pred;
    return { ...r, score, pred, error, absError: Math.abs(error) };
  });

  const v4MetricsOptA = calcMetrics(v4ResultsOptA);

  // Run V4 (Option B: wood excess weight scaled proportionally: 3.75)
  const v4ResultsOptB = dataset.map(r => {
    // 1. Wood
    let woodScore = 0;
    if (r.wood_original === 1) { // 원장
      woodScore = r.wood > 15 ? (15 * 5) + (r.wood - 15) * 3.75 : r.wood * 5;
    } else { // 재단
      woodScore = r.wood > 15 ? (15 * 4) + (r.wood - 15) * 3 : r.wood * 4;
    }

    // 2. Plywood
    const plywoodScore = r.plywood_original === 1 ? r.plywood * 4 : r.plywood * 3;

    // 3. Insulation
    let insulationScore = r.insulation;
    if (r.insulation > 30) {
      insulationScore = 30 + (r.insulation - 30) * 0.5;
    }

    // 4. Frame/Door
    const fdScore = r.frame * 0.5 + r.door * 0.5;

    // Total Score
    let score = r.gypsum * 1 + woodScore + plywoodScore + insulationScore + fdScore;
    if (r.gypsum === 0 && r.plywood <= 5) {
      score -= 10;
    }

    // Base predicted price
    let pred = getPredictedPriceV3(score);

    // Stairs adjustment
    if (r.transport_type === 'stairs') {
      pred += 33000;
    }

    const error = r.actual_price - pred;
    return { ...r, score, pred, error, absError: Math.abs(error) };
  });

  const v4MetricsOptB = calcMetrics(v4ResultsOptB);

  // Output Overall Metrics Comparison
  console.log('## 📈 V3 vs V4 Overall Comparison');
  console.log('| Metric | V3 (Baseline) | V4 (Option A: Wood Excess 3.0) | V4 (Option B: Wood Excess 3.75) |');
  console.log('|---|---|---|---|');
  console.log(`| **±1만원 정확도** | ${v3Metrics.acc10.toFixed(1)}% | **${v4MetricsOptA.acc10.toFixed(1)}%** | **${v4MetricsOptB.acc10.toFixed(1)}%** |`);
  console.log(`| **±2만원 정확도** | ${v3Metrics.acc20.toFixed(1)}% | **${v4MetricsOptA.acc20.toFixed(1)}%** | **${v4MetricsOptB.acc20.toFixed(1)}%** |`);
  console.log(`| **평균 오차 (MAE)** | ${Math.round(v3Metrics.mae).toLocaleString()}원 | **${Math.round(v4MetricsOptA.mae).toLocaleString()}원** | **${Math.round(v4MetricsOptB.mae).toLocaleString()}원** |`);
  console.log(`| **중앙 오차 (MedAE)** | ${Math.round(v3Metrics.med).toLocaleString()}원 | **${Math.round(v4MetricsOptA.med).toLocaleString()}원** | **${Math.round(v4MetricsOptB.med).toLocaleString()}원** |`);

  // Analyze Stairs Cases
  console.log('\n## 🪜 Stairs Cases Sub-analysis (계단 현장 분석 - 총 10건)');
  const stairsV3 = v3Results.filter(r => r.transport_type === 'stairs');
  const stairsV4NoAdjustmentOptA = v4ResultsOptA.map(r => {
    // V4 but no +33000 for stairs
    if (r.transport_type === 'stairs') {
      const basePred = getPredictedPriceV3(r.score);
      const err = r.actual_price - basePred;
      return { ...r, pred: basePred, error: err, absError: Math.abs(err) };
    }
    return r;
  }).filter(r => r.transport_type === 'stairs');
  
  const stairsV4WithAdjustmentOptA = v4ResultsOptA.filter(r => r.transport_type === 'stairs');

  const stairsV3Metrics = calcMetrics(stairsV3);
  const stairsV4NoAdjMetrics = calcMetrics(stairsV4NoAdjustmentOptA);
  const stairsV4WithAdjMetrics = calcMetrics(stairsV4WithAdjustmentOptA);

  console.log('| Stairs Config | ±1만원 정확도 | ±2만원 정확도 | MAE | MedAE |');
  console.log('|---|---|---|---|---|');
  console.log(`| **V3 (보정 없음)** | ${stairsV3Metrics.acc10.toFixed(1)}% | ${stairsV3Metrics.acc20.toFixed(1)}% | ${Math.round(stairsV3Metrics.mae).toLocaleString()}원 | ${Math.round(stairsV3Metrics.med).toLocaleString()}원 |`);
  console.log(`| **V4 (계단 보정 전 - 33k 미적용)** | ${stairsV4NoAdjMetrics.acc10.toFixed(1)}% | ${stairsV4NoAdjMetrics.acc20.toFixed(1)}% | ${Math.round(stairsV4NoAdjMetrics.mae).toLocaleString()}원 | ${Math.round(stairsV4NoAdjMetrics.med).toLocaleString()}원 |`);
  console.log(`| **V4 (계단 보정 후 - 33k 적용)** | ${stairsV4WithAdjMetrics.acc10.toFixed(1)}% | ${stairsV4WithAdjMetrics.acc20.toFixed(1)}% | ${Math.round(stairsV4WithAdjMetrics.mae).toLocaleString()}원 | ${Math.round(stairsV4WithAdjMetrics.med).toLocaleString()}원 |`);

  console.log('\n### 🪜 계단 개별 건 상세 데이터');
  console.log('| 실제단가 | V3 예측 (오차) | V4 보정 전 (오차) | V4 보정 후 (오차) | 석고 | 각재 | 합판 | 단열재 | 문틀 | 문짝 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  stairsV4WithAdjustmentOptA.forEach((r, idx) => {
    const v3 = stairsV3[idx];
    const noAdj = stairsV4NoAdjustmentOptA[idx];
    console.log(`| ${r.actual_price.toLocaleString()}원 | ${v3.pred.toLocaleString()}원 (${v3.error >= 0 ? '+' : ''}${v3.error.toLocaleString()}) | ${noAdj.pred.toLocaleString()}원 (${noAdj.error >= 0 ? '+' : ''}${noAdj.error.toLocaleString()}) | ${r.pred.toLocaleString()}원 (${r.error >= 0 ? '+' : ''}${r.error.toLocaleString()}) | ${r.gypsum} | ${r.wood} (${r.wood_original?'원장':'재단'}) | ${r.plywood} (${r.plywood_original?'원장':'재단'}) | ${r.insulation} | ${r.frame} | ${r.door} |`);
  });

  // Find Worst 20 Errors for V3 vs V4 Comparison
  console.log('\n## 🚨 V3 vs V4 오차 상위 20건 변화');
  const worst20V3 = v3Results.sort((a,b) => b.absError - a.absError).slice(0, 20);
  const worst20V4 = v4ResultsOptA.sort((a,b) => b.absError - a.absError).slice(0, 20);

  // Compare actual rank positions or list them side by side
  // Let's print the V4 worst 20 errors ranked by error amount
  console.log('### [V4 worst 20 errors]');
  console.log('| 순위 | 실제단가 | V4 예측 | 오차금액 | Score | 석고 | 각재 | 합판 | 단열재 | 운송방식 | 층수 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  worst20V4.forEach((r, idx) => {
    console.log(`| ${idx+1} | ${r.actual_price.toLocaleString()}원 | ${r.pred.toLocaleString()}원 | ${r.error.toLocaleString()}원 | ${r.score} | ${r.gypsum} | ${r.wood} | ${r.plywood} | ${r.insulation} | ${r.transport_type} | ${r.floor} |`);
  });
}

run();
