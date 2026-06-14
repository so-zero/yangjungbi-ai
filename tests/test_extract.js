const { extractFeatures } = require('./src/db/feature_extractor');
const sample = `석고 120장
각재 25단
20만원`;
console.log('Result:', JSON.stringify(extractFeatures(sample), null, 2));
