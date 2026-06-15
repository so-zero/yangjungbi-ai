// tests/analyze_prices.js
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const { stringify } = require('csv-stringify/sync');

const dbPath = path.resolve(__dirname, '..', '..', 'yangjungbi.db');
const csvOutputPath = path.resolve(__dirname, '..', '..', 'output', 'amount_distribution.csv');
const reportOutputPath = path.resolve(__dirname, '..', '..', 'output', 'amount_distribution_report.md');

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

function getSingleVal(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

async function main() {
  try {
    // 7. 전체 DB 건수
    const totalCountRow = await getSingleVal('SELECT COUNT(*) AS cnt FROM yangjungbi_estimations');
    const totalCount = totalCountRow.cnt;

    // Total with price > 0 (valid prices)
    const validPriceCountRow = await getSingleVal('SELECT COUNT(*) AS cnt FROM yangjungbi_estimations WHERE price > 0 AND price IS NOT NULL');
    const validPriceCount = validPriceCountRow.cnt;

    // 1. 실제 금액 빈도표
    const frequencies = await runQuery(`
      SELECT price, COUNT(*) AS count 
      FROM yangjungbi_estimations 
      GROUP BY price 
      ORDER BY price ASC
    `);

    // Let's compute percentages and cumulative counts
    let cumulative = 0;
    const processedFreq = frequencies.map(f => {
      const price = f.price;
      const count = f.count;
      const pct = (count / totalCount) * 100;
      const validPct = price > 0 ? (count / validPriceCount) * 100 : 0;
      
      cumulative += count;
      return {
        price: price === null ? 'NULL' : price,
        count,
        pct,
        validPct,
        cumulative
      };
    });

    // 3. 상위 20개 빈도 금액
    const top20 = await runQuery(`
      SELECT price, COUNT(*) AS count 
      FROM yangjungbi_estimations 
      GROUP BY price 
      ORDER BY count DESC, price DESC
      LIMIT 20
    `);

    // 4. 170000원 건수
    const count170kRow = await getSingleVal('SELECT COUNT(*) AS cnt FROM yangjungbi_estimations WHERE price = 170000');
    const count170k = count170kRow.cnt;

    // 5. 190000원 건수
    const count190kRow = await getSingleVal('SELECT COUNT(*) AS cnt FROM yangjungbi_estimations WHERE price = 190000');
    const count190k = count190kRow.cnt;

    // 6. 150000~200000 구간 상세 분석
    const range150_200 = [150000, 160000, 170000, 180000, 190000, 200000];
    const rangeDetails = [];
    for (const p of range150_200) {
      const row = await getSingleVal('SELECT COUNT(*) AS cnt FROM yangjungbi_estimations WHERE price = ?', [p]);
      const cnt = row.cnt;
      const pct = (cnt / totalCount) * 100;
      const validPct = (cnt / validPriceCount) * 100;
      rangeDetails.push({ price: p, count: cnt, pct, validPct });
    }

    // Write CSV output: amount_distribution.csv
    // Columns: price, count, percentage_of_total, cumulative_count
    const csvHeaders = ['price', 'count', 'percentage_of_total', 'cumulative_count'];
    const csvRows = processedFreq.map(f => ({
      price: f.price,
      count: f.count,
      percentage_of_total: f.pct.toFixed(2),
      cumulative_count: f.cumulative
    }));
    const csvContent = stringify(csvRows, { header: true });
    fs.writeFileSync(csvOutputPath, csvContent, 'utf8');
    console.log(`✅ Saved CSV to ${csvOutputPath}`);

    // Generate markdown report: amount_distribution_report.md
    let mdContent = `# 📊 양중비 실제 금액 분포 분석 리포트

본 리포트는 SQLite 데이터베이스(\`yangjungbi.db\`)에 적재된 실제 양중비 금액 데이터를 토대로 주파수 빈도, 누적 건수 및 주요 관심 구간(15만~20만 원)에 대해 분석한 결과입니다.

---

## 1. 요약 정보
- **전체 DB 건수**: **${totalCount} 건**
- **가격 파싱 성공 건수 (실제 분석 대상)**: **${validPriceCount} 건** (누락/파싱실패 등 제외)

---

## 2. 실제 금액 전체 빈도표 및 누적 건수

전체 데이터셋을 기준으로 가격 오름차순으로 정렬한 빈도표입니다. (비율은 전체 DB 건수인 **${totalCount} 건**을 분모로 산출되었습니다.)

| 금액 (원) | 건수 | 비율 (%) | 누적 건수 | 누적 비율 (%) |
|---|---|---|---|---|
${processedFreq.map(f => {
  const priceStr = f.price === 'NULL' ? '미추출(NULL/0)' : f.price.toLocaleString();
  const pctStr = f.pct.toFixed(1) + '%';
  const cumPct = ((f.cumulative / totalCount) * 100).toFixed(1) + '%';
  return `| ${priceStr} | ${f.count} 건 | ${pctStr} | ${f.cumulative} 건 | ${cumPct} |`;
}).join('\n')}

---

## 3. 상위 20개 빈도 금액

가장 많이 등장한 금액 순서로 정렬된 상위 20개 빈도표입니다.

| 순위 | 금액 (원) | 건수 | 비율 (%) |
|---|---|---|---|
${top20.map((f, idx) => {
  const priceStr = f.price === null ? '미추출(NULL/0)' : f.price.toLocaleString() + ' 원';
  const pct = ((f.count / totalCount) * 100).toFixed(1) + '%';
  return `| ${idx + 1} | ${priceStr} | ${f.count} 건 | ${pct} |`;
}).join('\n')}

---

## 4. 특정 금액 건수 분석
- **170,000원 건수**: **${count170k} 건** (전체 대비 **${((count170k / totalCount) * 100).toFixed(1)}%**)
- **190,000원 건수**: **${count190k} 건** (전체 대비 **${((count190k / totalCount) * 100).toFixed(1)}%**)

---

## 5. 150,000원 ~ 200,000원 구간 상세 분석

구간 내 특정 단위별 금액 건수와 비율입니다. 

| 금액 (원) | 건수 | 전체 대비 비율 (%) | 가격 성공 대비 비율 (%) |
|---|---|---|---|
${rangeDetails.map(d => {
  const priceStr = d.price.toLocaleString() + ' 원';
  const pctStr = d.pct.toFixed(1) + '%';
  const validPctStr = d.validPct.toFixed(1) + '%';
  return `| ${priceStr} | ${d.count} 건 | ${pctStr} | ${validPctStr} |`;
}).join('\n')}

> [!NOTE]
> - **150,000원 ~ 200,000원 구간**은 총 **${rangeDetails.reduce((sum, d) => sum + d.count, 0)}건**으로, 전체 가격 추출 성공 건수(${validPriceCount}건)의 약 **${((rangeDetails.reduce((sum, d) => sum + d.count, 0) / validPriceCount) * 100).toFixed(1)}%**를 차지하는 주 밀집 구간 중 하나입니다.
> - 특히 **170,000원과 190,000원 구간은 각각 ${count170k}건, ${count190k}건**으로 나타났습니다.
`;

    fs.writeFileSync(reportOutputPath, mdContent, 'utf8');
    console.log(`✅ Saved Report to ${reportOutputPath}`);

    // Print summary console log
    console.log(`\n=== Summary ===`);
    console.log(`Total Rows: ${totalCount}`);
    console.log(`170,000 KRW Rows: ${count170k}`);
    console.log(`190,000 KRW Rows: ${count190k}`);
  } catch (e) {
    console.error('Execution error:', e);
  } finally {
    db.close();
  }
}

main();
