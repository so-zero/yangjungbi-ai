// tests/run_v4_1_experiment.js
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

  // Run V4 (Option A from previous experiment: flat +33k for stairs)
  const v4Results = dataset.map(r => {
    let woodScore = 0;
    if (r.wood_original === 1) { // 원장
      woodScore = r.wood > 15 ? (15 * 5) + (r.wood - 15) * 3 : r.wood * 5;
    } else { // 재단
      woodScore = r.wood > 15 ? (15 * 4) + (r.wood - 15) * 3 : r.wood * 4;
    }
    const plywoodScore = r.plywood_original === 1 ? r.plywood * 4 : r.plywood * 3;
    let insulationScore = r.insulation;
    if (r.insulation > 30) {
      insulationScore = 30 + (r.insulation - 30) * 0.5;
    }
    const fdScore = r.frame * 0.5 + r.door * 0.5;
    let score = r.gypsum * 1 + woodScore + plywoodScore + insulationScore + fdScore;
    if (r.gypsum === 0 && r.plywood <= 5) {
      score -= 10;
    }
    let pred = getPredictedPriceV3(score);
    if (r.transport_type === 'stairs') {
      pred += 33000;
    }
    const error = r.actual_price - pred;
    return { ...r, score, pred, error, absError: Math.abs(error) };
  });

  // Run V4.1 (Conditional stairs premium: floor >= 3 AND score >= 50 => +20k)
  const v4_1Results = dataset.map(r => {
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

    // Stairs adjustment: transport_type = stairs AND floor >= 3 AND score >= 50
    const floorNum = Number(r.floor) || 0;
    let appliedStairsPremium = 0;
    if (r.transport_type === 'stairs' && floorNum >= 3 && score >= 50) {
      pred += 20000;
      appliedStairsPremium = 20000;
    }

    const error = r.actual_price - pred;
    return { ...r, score, pred, error, absError: Math.abs(error), appliedStairsPremium };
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
  const v4Metrics = calcMetrics(v4Results);
  const v4_1Metrics = calcMetrics(v4_1Results);

  // Output Overall Metrics Comparison
  console.log('## 📈 V3 vs V4 vs V4.1 Overall Comparison');
  console.log('| Metric | V3 (Baseline) | V4 (Stairs +33k) | V4.1 (Conditional +20k) |');
  console.log('|---|---|---|---|');
  console.log(`| **±1만원 정확도** | ${v3Metrics.acc10.toFixed(1)}% | ${v4Metrics.acc10.toFixed(1)}% | **${v4_1Metrics.acc10.toFixed(1)}%** |`);
  console.log(`| **±2만원 정확도** | ${v3Metrics.acc20.toFixed(1)}% | ${v4Metrics.acc20.toFixed(1)}% | **${v4_1Metrics.acc20.toFixed(1)}%** |`);
  console.log(`| **평균 오차 (MAE)** | ${Math.round(v3Metrics.mae).toLocaleString()}원 | ${Math.round(v4Metrics.mae).toLocaleString()}원 | **${Math.round(v4_1Metrics.mae).toLocaleString()}원** |`);
  console.log(`| **중앙 오차 (MedAE)** | ${Math.round(v3Metrics.med).toLocaleString()}원 | ${Math.round(v4Metrics.med).toLocaleString()}원 | **${Math.round(v4_1Metrics.med).toLocaleString()}원** |`);

  // Analyze Stairs Cases
  console.log('\n## 🪜 Stairs Cases Sub-analysis (계단 현장 분석 - 총 10건)');
  const stairsV3 = v3Results.filter(r => r.transport_type === 'stairs');
  const stairsV4 = v4Results.filter(r => r.transport_type === 'stairs');
  const stairsV4_1 = v4_1Results.filter(r => r.transport_type === 'stairs');

  const stairsV3Metrics = calcMetrics(stairsV3);
  const stairsV4Metrics = calcMetrics(stairsV4);
  const stairsV4_1Metrics = calcMetrics(stairsV4_1);

  console.log('| Stairs Config | ±1만원 정확도 | ±2만원 정확도 | MAE | MedAE |');
  console.log('|---|---|---|---|---|');
  console.log(`| **V3 (보정 없음)** | ${stairsV3Metrics.acc10.toFixed(1)}% | ${stairsV3Metrics.acc20.toFixed(1)}% | ${Math.round(stairsV3Metrics.mae).toLocaleString()}원 | ${Math.round(stairsV3Metrics.med).toLocaleString()}원 |`);
  console.log(`| **V4 (계단 일괄 +33k)** | ${stairsV4Metrics.acc10.toFixed(1)}% | ${stairsV4Metrics.acc20.toFixed(1)}% | ${Math.round(stairsV4Metrics.mae).toLocaleString()}원 | ${Math.round(stairsV4Metrics.med).toLocaleString()}원 |`);
  console.log(`| **V4.1 (계단 조건부 +20k)** | ${stairsV4_1Metrics.acc10.toFixed(1)}% | ${stairsV4_1Metrics.acc20.toFixed(1)}% | ${Math.round(stairsV4_1Metrics.mae).toLocaleString()}원 | ${Math.round(stairsV4_1Metrics.med).toLocaleString()}원 |`);

  console.log('\n### 🪜 계단 개별 건 상세 데이터');
  console.log('| 실제단가 | V3 예측 (오차) | V4 예측 (오차) | V4.1 예측 (오차) | 보정금액 | 층수 | Score | 석고 | 각재 | 합판 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  stairsV4_1.forEach((r, idx) => {
    const v3 = stairsV3[idx];
    const v4 = stairsV4[idx];
    console.log(`| ${r.actual_price.toLocaleString()}원 | ${v3.pred.toLocaleString()}원 (${v3.error >= 0 ? '+' : ''}${v3.error.toLocaleString()}) | ${v4.pred.toLocaleString()}원 (${v4.error >= 0 ? '+' : ''}${v4.error.toLocaleString()}) | ${r.pred.toLocaleString()}원 (${r.error >= 0 ? '+' : ''}${r.error.toLocaleString()}) | +${r.appliedStairsPremium.toLocaleString()}원 | ${r.floor}층 | ${r.score} | ${r.gypsum} | ${r.wood} | ${r.plywood} |`);
  });

  // Find Worst 20 Errors for V4.1
  console.log('\n## 🚨 V4.1 오차 상위 20건 상세 목록');
  const worst20V4_1 = v4_1Results.sort((a,b) => b.absError - a.absError).slice(0, 20);

  console.log('| 순위 | 실제단가 | V4.1 예측 | 오차금액 | Score | 석고 | 각재 | 합판 | 단열재 | 운송방식 | 층수 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  worst20V4_1.forEach((r, idx) => {
    console.log(`| ${idx+1} | ${r.actual_price.toLocaleString()}원 | ${r.pred.toLocaleString()}원 | ${r.error.toLocaleString()}원 | ${r.score} | ${r.gypsum} | ${r.wood} | ${r.plywood} | ${r.insulation} | ${r.transport_type} | ${r.floor}층 |`);
  });
}

run();
