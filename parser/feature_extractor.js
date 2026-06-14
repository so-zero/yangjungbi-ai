// feature_extractor.js
// Extracts target features for AI training: materials, floor, transport type, vehicle count, and price.

// Parse price from raw text (candidate matching 숫자+만(원) with optional multiplier, returning the last one)
function parsePrice(text) {
  if (!text) return 0;
  const lines = text.split(/\r?\n/);
  
  const hasHeaders = lines.some(l => /^\[([^\]]+)\]\s*\[(?:오전|오후)\s*\d+:\d+\]/.test(l));
  let currentSender = hasHeaders ? null : 'LORD, my god';
  
  const regex = /(\d+(?:\.\d+)?)\s*만(?:원)?\s*(?:[\*xX×]\s*(\d+)\s*(?:인|명)?)?/g;
  const fallbackRegex = /(?:^|\s|\[)(1[0-9]|2[0-9]|3[0-9]|[4-9][0-9])\s*(?:올릴게요|올립니다|부탁|수정|올릴게)/g;
  let lastPrice = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const headerMatch = line.match(/^\[([^\]]+)\]\s*\[(?:오전|오후)\s*\d+:\d+\]/);
    if (headerMatch) {
      currentSender = headerMatch[1].trim();
    } else if (trimmed.startsWith('---------------') || trimmed.includes('저장한 날짜')) {
      currentSender = null;
    }

    if (currentSender === 'LORD, my god') {
      let match;
      regex.lastIndex = 0;
      while ((match = regex.exec(line)) !== null) {
        const amount = parseFloat(match[1]);
        const multiplier = match[2] ? parseInt(match[2], 10) : 1;
        if (!isNaN(amount)) {
          lastPrice = Math.round(amount * 10000 * multiplier);
        }
      }
      
      let fallbackMatch;
      fallbackRegex.lastIndex = 0;
      while ((fallbackMatch = fallbackRegex.exec(line)) !== null) {
        const amount = parseInt(fallbackMatch[1], 10);
        if (!isNaN(amount)) {
          lastPrice = amount * 10000;
        }
      }
    }
  }

  return lastPrice;
}

// Parse materials from raw text (gypsum, wood, plywood, insulation, door, frame)
function parseMaterials(text) {
  const row = { gypsum: 0, wood: 0, plywood: 0, insulation: 0, door: 0, frame: 0 };
  if (!text) return row;
  
  const setNum = (key, val) => {
    if (val) {
      const num = parseInt(val.replace(/,/g, ''), 10);
      if (!isNaN(num)) row[key] = num;
    }
  };

  // 1. Check for door + frame sets: 문짝 + 문틀 5세트 / 문짝+문틀 5세트
  const setMatch = text.match(/(?:문짝\s*\+\s*문틀|문짝\s*및\s*문틀)\s*(?:=\s*)?([\d,]+)\s*(?:세트|개|짝)/);
  if (setMatch) {
    setNum('door', setMatch[1]);
    setNum('frame', setMatch[1]);
  }

  // 2. Gypsum
  const gypsumMatch = text.match(/석고\s*(?:=\s*)?([\d,]+)\s*장/);
  if (gypsumMatch) setNum('gypsum', gypsumMatch[1]);

  // 3. Wood
  const woodMatch = text.match(/각재\s*(?:=\s*)?([\d,]+)\s*단/);
  if (woodMatch) setNum('wood', woodMatch[1]);

  // 4. Plywood
  const plywoodMatch = text.match(/합판\s*(?:=\s*)?([\d,]+)\s*장/);
  if (plywoodMatch) setNum('plywood', plywoodMatch[1]);

  // 5. Insulation
  const insulationMatch = text.match(/단열재\s*(?:\d+T\s*)?(?:=\s*)?([\d,]+)\s*장/i);
  if (insulationMatch) setNum('insulation', insulationMatch[1]);

  // 6. Door
  if (row.door === 0) {
    const doorMatch = text.match(/문짝\s*(?:=\s*)?([\d,]+)\s*(?:짝|개)/);
    if (doorMatch) setNum('door', doorMatch[1]);
  }

  // 7. Frame
  if (row.frame === 0) {
    const frameMatch = text.match(/(?:발포|목)?문틀\s*(?:=\s*)?([\d,]+)\s*(?:짝|개)/);
    if (frameMatch) setNum('frame', frameMatch[1]);
  }

  return row;
}

// Extract floor with prioritized rules
function extractFloor(text) {
  if (!text) return { value: null, confidence: null };

  // 1st Priority: Explicit floor (B1층, 지하1층 -> -1; 27층 -> 27)
  const basementExplicit = text.match(/(?:B|지하\s*)(\d+)층/i);
  if (basementExplicit) {
    return { value: -parseInt(basementExplicit[1], 10), confidence: 1.0 };
  }
  const aboveExplicit = text.match(/(\d+)층/);
  if (aboveExplicit) {
    return { value: parseInt(aboveExplicit[1], 10), confidence: 1.0 };
  }

  // 2nd Priority: Unit number (2701호 -> 27)
  const unitMatch = text.match(/(\d+)호/);
  if (unitMatch) {
    const num = parseInt(unitMatch[1], 10);
    return { value: Math.floor(num / 100), confidence: 0.95 };
  }

  // 3rd Priority: Space-separated last digit code (201 503 -> 503 -> 5)
  const spaceMatch = text.match(/\b(\d+)[-\s]+(\d{3,4})\b/);
  if (spaceMatch) {
    const num = parseInt(spaceMatch[2], 10);
    return { value: Math.floor(num / 100), confidence: 0.85 };
  }

  // 4th Priority: Villa name + unit code (빌라 302 -> 3)
  const villaMatch = text.match(/빌라\s*(\d{3,4})\b/i);
  if (villaMatch) {
    const num = parseInt(villaMatch[1], 10);
    return { value: Math.floor(num / 100), confidence: 0.80 };
  }

  return { value: null, confidence: null };
}

// Extract vehicle count
function extractVehicleCount(text) {
  const numberWords = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
  const regex = /(\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*대/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[1];
    const full = match[0];
    if (raw === '세' && full === '세대') {
      continue; // skip "세대" entirely as it is a household keyword
    }
    return numberWords[raw] || parseInt(raw, 10);
  }
  return null;
}

// Extract transport type (Default: elevator)
function extractTransportType(text) {
  if (!text) return 'elevator';
  if (/사다리|사다리차|스카이|스카이차/i.test(text)) {
    return 'ladder';
  }
  if (/계단|계단양중|계단작업|엘베없음|엘베\s*없음/i.test(text)) {
    return 'stairs';
  }
  return 'elevator';
}

// Main extraction function returning the exact AI features + metadata
function extractFeatures(rawText) {
  const mats = parseMaterials(rawText);
  const price = parsePrice(rawText);
  const floorResult = extractFloor(rawText);
  const transport_type = extractTransportType(rawText);
  const vehicle_count = extractVehicleCount(rawText);

  return {
    gypsum: mats.gypsum,
    wood: mats.wood,
    plywood: mats.plywood,
    insulation: mats.insulation,
    frame: mats.frame,
    door: mats.door,
    floor: floorResult.value,
    floor_confidence: floorResult.confidence,
    transport_type,
    vehicle_count,
    price
  };
}

module.exports = {
  extractFeatures,
  parsePrice,
  parseMaterials,
  extractFloor,
  extractVehicleCount,
  extractTransportType
};
