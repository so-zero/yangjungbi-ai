// parse_kakao_txt.js – Convert KakaoTalk TXT exports to yangjungbi DB CSV
// ---------------------------------------------------------------
// Usage (from project root):
//   node src/db/parse_kakao_txt.js
// ---------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { extractFeatures } = require('./feature_extractor');

// Helper: convert rows (array of arrays) to CSV string
function buildCsv(rows, columns) {
  const header = columns.map(col => `"${col}"`).join(',');
  const lines = rows.map(row => {
    return columns.map(col => {
      const v = row[col];
      if (v === null || v === undefined) return '';
      if (typeof v === 'number') return v.toString();
      const s = String(v).replace(/"/g, '""'); // escape quotes
      return `"${s}"`;
    }).join(',');
  }).join('\n');
  return header + '\n' + lines;
}

// Directories (relative to project root)
const INPUT_DIR = path.join(__dirname, '..', '..', 'docs'); // docs/*.txt
const OUTPUT_DIR = path.join(__dirname, '..', '..', 'output');
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'yangjungbi_db.csv');

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Columns must match schema_postgres_v2.sql
const COLUMNS = [
  'gypsum', 'wood', 'wood_original', 'plywood', 'plywood_original',
  'insulation', 'door', 'frame', 'price', 'total_material', 'raw_text', 'source_id', 'import_batch',
  'address', 'province', 'city', 'district', 'building_number', 'unit_number',
  'floor', 'floor_confidence', 'vehicle_count', 'transport_type',
  'site_name', 'extraction_version', 'extraction_confidence',
  'special_note'
];

// Build a CSV row object from a quotation block
function buildRowFromText(txt) {
  const row = {};
  COLUMNS.forEach(col => (row[col] = null));
  const raw = txt.trim();
  row.raw_text = raw;
  row.source_id = crypto.createHash('md5').update(raw).digest('hex');

  const feats = extractFeatures(raw);

  row.gypsum = feats.gypsum;
  row.wood = feats.wood;
  row.plywood = feats.plywood;
  row.insulation = feats.insulation;
  row.door = feats.door;
  row.frame = feats.frame;
  row.price = feats.price;
  row.floor = feats.floor;
  row.floor_confidence = feats.floor_confidence;
  row.vehicle_count = feats.vehicle_count;
  row.transport_type = feats.transport_type;

  const RE_ORIGINAL = /원장/;
  row.wood_original = RE_ORIGINAL.test(raw) ? 'Y' : 'N';
  row.plywood_original = RE_ORIGINAL.test(raw) ? 'Y' : 'N';

  row.total_material = row.gypsum + row.wood + row.plywood + row.insulation + row.door + row.frame;
  row.extraction_version = 'v2';
  row.extraction_confidence = 1.0;

  return row;
}

function extractBlocks(raw) {
  const lines = raw.split(/\r?\n/);
  const blocks = [];
  let current = null;
  const isStart = line => line.includes('<견적문의>');
  const isEnd = line => {
    const trimmed = line.trim();
    return (
      trimmed.includes('저장한 날짜') ||
      trimmed.includes('---------------')
    );
  };
  for (const line of lines) {
    if (isStart(line)) {
      if (current) {
        blocks.push(current.trim());
      }
      current = line + '\n';
    } else if (current) {
      if (isEnd(line)) {
        blocks.push(current.trim());
        current = null;
      } else {
        current += line + '\n';
      }
    }
  }
  if (current) {
    blocks.push(current.trim());
  }
  return blocks;
}

function main() {
  if (!fs.existsSync(INPUT_DIR)) {
    console.error('Input directory does not exist:', INPUT_DIR);
    process.exit(1);
  }

  const txtFiles = fs.readdirSync(INPUT_DIR).filter(f => f.endsWith('.txt'));
  if (txtFiles.length === 0) {
    console.warn('No .txt files found in', INPUT_DIR);
    return;
  }

  const rows = [];
  txtFiles.forEach(file => {
    const filePath = path.join(INPUT_DIR, file);
    const raw = fs.readFileSync(filePath, 'utf8');
    const blocks = extractBlocks(raw);
    blocks.forEach(block => {
      const row = buildRowFromText(block);
      
      // Keep rows with some materials or a price
      const materialSum = (row.gypsum || 0) + (row.wood || 0) + (row.plywood || 0) + (row.insulation || 0) + (row.door || 0) + (row.frame || 0);
      const priceVal = row.price || 0;
      if (materialSum !== 0 || priceVal !== 0) {
        rows.push(row);
      }
    });
  });

  const csv = buildCsv(rows, COLUMNS);
  fs.writeFileSync(OUTPUT_FILE, csv, 'utf8');
  console.log(`✅ Parsed ${rows.length} quotation(s) → ${OUTPUT_FILE}`);
}

main();
