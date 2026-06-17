export interface MaterialQuantities {
  gypsum: number;
  wood: number;
  plywood: number;
  insulation: number;
  doorLeaf: number;
  doorFrame: number;
}

export interface CalculationBreakdownStep {
  name: string;
  formula: string;
  result: number | string;
  description: string;
}

export interface CalculationResult {
  quantities: MaterialQuantities;
  scores: {
    gypsumScore: number;
    woodScore: number;
    plywoodScore: number;
    insulationScore: number;
    doorLeafScore: number;
    doorFrameScore: number;
    noGypsumAdjustment: number;
    totalScore: number;
  };
  price: number;
  priceRange: string;
  breakdown: CalculationBreakdownStep[];
}

/**
 * Parses raw text to extract material quantities using regex.
 */
export function parseMaterialsFromText(text: string): MaterialQuantities {
  if (!text) {
    return { gypsum: 0, wood: 0, plywood: 0, insulation: 0, doorLeaf: 0, doorFrame: 0 };
  }

  // 1. Gypsum (석고)
  const gypsum = Number((text.match(/석고\s*(\d+)/) || [])[1]) || 0;

  // 2. Wood (각재)
  const wood = Number((text.match(/각재\s*(\d+)/) || [])[1]) || 0;

  // 3. Plywood (합판)
  const plywood = Number((text.match(/합판\s*(\d+)/) || [])[1]) || 0;

  // 4. Insulation (단열재)
  const insulation = Number((text.match(/단열재\s*(\d+)/) || [])[1]) || 0;

  // 5. Door leaf (문짝)
  const doorLeaf = Number((text.match(/문짝\s*(\d+)/) || [])[1]) || 0;

  // 6. Door frame (문틀)
  const doorFrame = Number((text.match(/문틀\s*(\d+)/) || [])[1]) || 0;

  return { gypsum, wood, plywood, insulation, doorLeaf, doorFrame };
}

/**
 * Computes Yangjungbi estimation from material quantities.
 */
export function calculateYangjungbi(quantities: MaterialQuantities): CalculationResult {
  const { gypsum, wood, plywood, insulation, doorLeaf = 0, doorFrame = 0 } = quantities;
  const breakdown: CalculationBreakdownStep[] = [];

  // 1. Gypsum (석고) Score: 1x
  const gypsumScore = gypsum;
  breakdown.push({
    name: '석고 점수 산출',
    formula: `${gypsum}장 × 1점`,
    result: gypsumScore,
    description: '석고는 장당 1점의 가중치를 가집니다.',
  });

  // 2. Wood (각재) Score: 4x, over 15 adjustment
  let woodScore = wood * 4;
  let woodFormula = `${wood}단 × 4점`;
  let woodDesc = '각재는 단당 4점의 가중치를 가집니다.';
  if (wood > 15) {
    woodScore = 15 * 4 + (wood - 15) * 3;
    woodFormula = `(15단 × 4점) + (${wood - 15}단 × 3점)`;
    woodDesc = '각재가 15단을 초과하여 초과분에는 단당 3점의 감량 가중치가 적용되었습니다.';
  }
  breakdown.push({
    name: '각재 점수 산출',
    formula: woodFormula,
    result: woodScore,
    description: woodDesc,
  });

  // 3. Plywood (합판) Score: 3x
  const plywoodScore = plywood * 3;
  breakdown.push({
    name: '합판 점수 산출',
    formula: `${plywood}장 × 3점`,
    result: plywoodScore,
    description: '합판은 장당 3점의 가중치를 가집니다.',
  });

  // 4. Insulation (단열재) Score: 1x, over 30 adjustment
  let insulationScore = insulation;
  let insulationFormula = `${insulation}장 × 1점`;
  let insulationDesc = '단열재는 장당 1점의 가중치를 가집니다.';
  if (insulation > 30) {
    insulationScore = 30 + (insulation - 30) * 0.5;
    insulationFormula = `30장 + (${insulation - 30}장 × 0.5점)`;
    insulationDesc = '단열재가 30장을 초과하여 초과분에는 장당 0.5점의 감량 가중치가 적용되었습니다.';
  }
  breakdown.push({
    name: '단열재 점수 산출',
    formula: insulationFormula,
    result: insulationScore,
    description: insulationDesc,
  });

  // 5. Door leaf (문짝) Score: 0x
  const doorLeafScore = 0;
  if (doorLeaf > 0) {
    breakdown.push({
      name: '문짝 점수 산출',
      formula: `${doorLeaf}짝 × 0점`,
      result: 0,
      description: '문짝은 점수 산출에서 제외됩니다 (0점).',
    });
  }

  // 6. Door frame (문틀) Score: 0x
  const doorFrameScore = 0;
  if (doorFrame > 0) {
    breakdown.push({
      name: '문틀 점수 산출',
      formula: `${doorFrame}틀 × 0점`,
      result: 0,
      description: '문틀은 점수 산출에서 제외됩니다 (0점).',
    });
  }

  // Calculate Base Score
  let totalScore = gypsum + woodScore + plywoodScore + insulationScore;
  let baseScoreText = `${gypsumScore} (석고) + ${woodScore} (각재) + ${plywoodScore} (합판) + ${insulationScore} (단열재)`;
  if (doorLeaf > 0) baseScoreText += ` + 0 (문짝)`;
  if (doorFrame > 0) baseScoreText += ` + 0 (문틀)`;
  
  // 7. Special correction: no gypsum & plywood <= 5
  let noGypsumAdjustment = 0;
  if (gypsum === 0 && plywood <= 5) {
    noGypsumAdjustment = -10;
    totalScore += noGypsumAdjustment;
    breakdown.push({
      name: '석고 없는 현장 보정',
      formula: '-10점',
      result: noGypsumAdjustment,
      description: '석고가 없고 합판이 5장 이하인 소규모 현장으로 판단되어 10점이 감점되었습니다.',
    });
    baseScoreText += ` - 10 (석고 없는 현장 보정)`;
  }

  breakdown.push({
    name: '최종 합계 점수',
    formula: baseScoreText,
    result: totalScore,
    description: '모든 자재 가중치 점수와 보정치를 합산한 값입니다.',
  });

  // Price & Range Matching
  let price = 0;
  let priceRange = '';

  const onlyDoors = (doorLeaf > 0 || doorFrame > 0) &&
    gypsum === 0 &&
    wood === 0 &&
    plywood === 0 &&
    insulation === 0;

  if (onlyDoors) {
    if (doorLeaf >= 6 && doorFrame >= 6) {
      price = 120000;
      priceRange = '120,000 ~ 130,000';
    } else {
      price = 110000;
      priceRange = '110,000 ~ 120,000';
    }
    
    breakdown.push({
      name: '문짝/문틀 단독 양중 예외 적용',
      formula: doorLeaf >= 6 && doorFrame >= 6 ? '문짝 6짝 + 문틀 6틀 이상' : '문짝 또는 문틀만 단독 양중',
      result: doorLeaf >= 6 && doorFrame >= 6 ? '120,000원 고정' : '110,000원 고정',
      description: doorLeaf >= 6 && doorFrame >= 6
        ? '문짝과 문틀이 각각 6개 이상이므로 120,000원 예외 단가가 적용되었습니다.'
        : '문짝 또는 문틀 단독 양중 시 110,000원 예외 단가가 적용되었습니다.',
    });
  } else {
    if (totalScore <= 40) {
      price = 100000;
      priceRange = '100,000 ~ 110,000';
    } else if (totalScore <= 56) {
      price = 110000;
      priceRange = '110,000 ~ 120,000';
    } else if (totalScore <= 90) {
      price = 120000;
      priceRange = '120,000 ~ 130,000';
    } else if (totalScore <= 128) {
      price = 130000;
      priceRange = '130,000 ~ 140,000';
    } else if (totalScore <= 192.5) {
      price = 140000;
      priceRange = '140,000 ~ 160,000';
    } else if (totalScore <= 223) {
      price = 160000;
      priceRange = '160,000 ~ 170,000';
    } else if (totalScore <= 254.5) {
      price = 170000;
      priceRange = '170,000 ~ 190,000';
    } else if (totalScore <= 269) {
      price = 190000;
      priceRange = '190,000 ~ 220,000';
    } else if (totalScore <= 352) {
      price = 220000;
      priceRange = '220,000 ~ 300,000';
    } else if (totalScore <= 361) {
      price = 300000;
      priceRange = '300,000 ~ 360,000';
    } else {
      price = 360000;
      priceRange = '360,000+';
    }
  }

  return {
    quantities,
    scores: {
      gypsumScore,
      woodScore,
      plywoodScore,
      insulationScore,
      doorLeafScore,
      doorFrameScore,
      noGypsumAdjustment,
      totalScore,
    },
    price,
    priceRange,
    breakdown,
  };
}
