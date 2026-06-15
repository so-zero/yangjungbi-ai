function YANGJUNGBI(text) {

  if (!text) {
    return [["", "", "", "", "", "", ""]];
  }

  // 1. Gypsum (석고)
  const gypsum =
    Number((text.match(/석고\s*(\d+)/) || [])[1]) || 0;

  // 2. Wood (각재)
  const wood =
    Number((text.match(/각재\s*(\d+)/) || [])[1]) || 0;

  // 3. Plywood (합판)
  const plywood =
    Number((text.match(/합판\s*(\d+)/) || [])[1]) || 0;

  // 4. Insulation (단열재)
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

  let score =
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

if (score <= 40) {
  price = 100000;
  range = "100000~110000";
}
else if (score <= 56) {
  price = 110000;
  range = "110000~120000";
}
else if (score <= 90) {
  price = 120000;
  range = "120000~130000";
}
  else if (score <= 128) {
    price = 130000;
    range = "130000~140000";
  }
  else if (score <= 192.5) {
    price = 140000;
    range = "140000~160000";
  }
  else if (score <= 223) {
    price = 160000;
    range = "160000~170000";
  }
  else if (score <= 254.5) {
    price = 170000;
    range = "170000~190000";
  }
  else if (score <= 269) {
    price = 190000;
    range = "190000~220000";
  }
  else if (score <= 352) {
    price = 220000;
    range = "220000~300000";
  }
  else if (score <= 361) {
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