// load_data_v2.js – PostgreSQL bulk ingestion with feature extraction
// ---------------------------------------------------------------
// Prerequisites (install via npm):
//   npm install pg csv-parse
// ---------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Pool } = require('pg');
const parse = require('csv-parse/sync'); // synchronous CSV parser
const { extractFeatures } = require('./feature_extractor');

// ---------------------------------------------------------------
// Configuration (override with environment variables when needed)
// ---------------------------------------------------------------
const CSV_PATH = path.join(__dirname, '..', '..', 'output', 'yangjungbi_db.csv');
const DB_URL = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/yangjungbi';
const BATCH_SIZE = parseInt(process.env.BATCH_SIZE, 10) || 1000; // rows per INSERT

// ---------------------------------------------------------------
// Helper: build INSERT statement for a batch of rows
// ---------------------------------------------------------------
function buildInsertStatement(rows) {
  const columns = [
    'gypsum', 'wood', 'wood_original', 'plywood', 'plywood_original',
    'insulation', 'door', 'frame', 'price', 'raw_text', 'source_id', 'import_batch',
    'address', 'province', 'city', 'district', 'building_number', 'unit_number',
    'floor', 'floor_confidence', 'vehicle_count', 'transport_type',
    'site_name', 'extraction_version', 'extraction_confidence',
    'special_note'
  ];
  const placeholders = [];
  const values = [];
  rows.forEach((r, idx) => {
    const base = idx * columns.length;
    const ph = columns.map((_, i) => `$${base + i + 1}`);
    placeholders.push(`(${ph.join(',')})`);
    // push values in column order
    columns.forEach(col => values.push(r[col] !== undefined ? r[col] : null));
  });
  const sql = `INSERT INTO yangjungbi_estimations (${columns.join(',')}) VALUES ${placeholders.join(',')} ON CONFLICT (source_id) DO NOTHING`;
  return { sql, values };
}

// ---------------------------------------------------------------
// Main ingestion flow
// ---------------------------------------------------------------
async function runIngestion() {
  console.log('=== 시작: PostgreSQL bulk ingestion (STEP 3‑B) ===');

  // 1️⃣ Load CSV file
  if (!fs.existsSync(CSV_PATH)) {
    console.error('CSV not found at', CSV_PATH);
    process.exit(1);
  }
  const csvContent = fs.readFileSync(CSV_PATH, 'utf8');
  const records = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true
  });
  console.log(`CSV loaded – ${records.length} records`);

  // 2️⃣ Transform each record – material columns + extraction
  const processed = records.map(rec => {
    const num = name => rec[name] ? Number(rec[name].replace(/,/g, '')) : 0;
    const bool = name => rec[name] === 'Y' ? true : false; // store as true/false
    const row = {
      gypsum: num('gypsum'),
      wood: num('wood'),
      wood_original: bool('wood_original'),
      plywood: num('plywood'),
      plywood_original: bool('plywood_original'),
      insulation: num('insulation'),
      door: num('door'),
      frame: num('frame'),
      price: num('price'),
      raw_text: rec['raw_text'] || ''
    };
    // derived fields
    row.total_material = row.gypsum + row.wood + row.plywood + row.insulation + row.door + row.frame;
    // source_id generated from raw_text (deterministic hash)
    row.source_id = crypto.createHash('md5').update(row.raw_text).digest('hex');

    // Feature extraction
    const feats = extractFeatures(row.raw_text);
    Object.assign(row, {
      address: feats.address || null,
      province: feats.province || null,
      city: feats.city || null,
      district: feats.district || null,
      building_number: feats.building_number || null,
      unit_number: feats.unit_number || null,
      floor: feats.floor !== undefined ? feats.floor : null,
      floor_confidence: feats.floor_confidence !== undefined ? feats.floor_confidence : null,
      vehicle_count: feats.vehicle_count !== undefined ? feats.vehicle_count : null,
      transport_type: feats.transport_type || 'elevator',
      site_name: feats.site_name || null,
      extraction_version: 'v2',
      extraction_confidence: feats.extraction_confidence !== undefined ? feats.extraction_confidence : null,
      special_note: feats.special_note || null
    });
    return row;
  });

  // 3️⃣ Batch identifier for audit trails
  const importBatch = 'batch_' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);

  // 4️⃣ Setup PG pool
  const pool = new Pool({ connectionString: DB_URL });
  const client = await pool.connect();

  let inserted = 0, duplicate = 0, failed = 0;
  // Process in batches
  for (let i = 0; i < processed.length; i += BATCH_SIZE) {
    const batchRows = processed.slice(i, i + BATCH_SIZE);
    batchRows.forEach(r => { r.import_batch = importBatch; });
    const { sql, values } = buildInsertStatement(batchRows);
    try {
      const res = await client.query(sql, values);
      // rowCount gives number of rows actually inserted (ON CONFLICT DO NOTHING skips duplicates)
      inserted += res.rowCount;
      duplicate += batchRows.length - res.rowCount;
    } catch (e) {
      failed += batchRows.length;
      console.error('Batch insert error:', e.message);
    }
  }

  console.log('\n=== Ingestion Summary ===');
  console.log(`Inserted rows   : ${inserted}`);
  console.log(`Duplicate rows  : ${duplicate}`);
  console.log(`Failed rows     : ${failed}`);
  console.log(`Total rows      : ${processed.length}`);
  console.log(`Import batch ID : ${importBatch}`);

  // Preview inserted data
  try {
    const res = await client.query('SELECT id, address, floor, vehicle_count, extraction_confidence FROM yangjungbi_estimations LIMIT 5');
    console.table(res.rows);
  } catch (e) {
    console.error('Preview query error:', e.message);
  }

  // Release connection
  client.release();
  await pool.end();
  console.log('PostgreSQL connection closed. Ingestion complete.');
}

runIngestion().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
