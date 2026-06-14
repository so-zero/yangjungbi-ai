function YANGJUNGBI(text) {

  if (!text) {
    return [["", "", "", "", "", "", ""]];
  }

  const gypsum =
    Number((text.match(/석고\s*(\d+)/) || [])[1]) || 0;

  const wood =
    Number((text.match(/각재\s*(\d+)/) || [])[1]) || 0;

  const plywood =
    Number((text.match(/합판\s*(\d+)/) || [])[1]) || 0;

  const insulation =
    Number((text.match(/단열재\s*(\d+)/) || [])[1]) || 0;

let woodScore = wood * 4;
let insulationScore = insulation;

// 각재 과다 보정
if (wood > 15) {
  woodScore = (15 * 4) + ((wood - 15) * 3);
}

// 단열재 과다 보정
if (insulation > 30) {
  insulationScore = 30 + ((insulation - 30) * 0.5);
}

score =
  gypsum +
  woodScore +
  (plywood * 3) +
  insulationScore;

  // 석고없는 현장 보정
if (
  gypsum === 0 &&
  plywood <= 5
) {
  score -= 10;
}

  let price = 0;
  let range = "";

  if (score <= 35) {
    price = 100000;
    range = "100000~110000";
  }
  else if (score <= 50) {
    price = 110000;
    range = "110000~120000";
  }
  else if (score <= 70) {
    price = 120000;
    range = "120000~130000";
  }
  else if (score <= 100) {
    price = 130000;
    range = "130000~140000";
  }
  else if (score <= 130) {
    price = 140000;
    range = "140000~150000";
  }
  else if (score <= 160) {
    price = 150000;
    range = "150000~170000";
  }
  else if (score <= 190) {
    price = 170000;
    range = "170000~180000";
  }
  else if (score <= 220) {
    price = 180000;
    range = "180000~190000";
  }
  else if (score <= 250) {
    price = 190000;
    range = "190000~200000";
  }
  else if (score <= 320) {
    price = 220000;
    range = "220000~260000";
  }
  else if (score <= 400) {
    price = 260000;
    range = "260000~300000";
  }
  else if (score <= 500) {
    price = 300000;
    range = "300000~360000";
  }
  else {
    price = 360000;
    range = "360000+";
  }

  return [[
    gypsum,
    wood,
    plywood,
    insulation,
    score,
    price,
    range
  ]];
}