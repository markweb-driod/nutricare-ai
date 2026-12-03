import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

interface ExportedTree {
  l: number[];
  r: number[];
  f: number[];
  t: number[];
  p: number[][];
}

interface ExportedRfModel {
  model_version: string;
  classes: string[];
  numeric_features: string[];
  numeric_medians: number[];
  categorical_features: string[];
  categorical_defaults: string[];
  ohe_categories: string[][];
  n_estimators: number;
  metrics: Record<string, any> | null;
  trees: ExportedTree[];
}

export interface MlPatientContext {
  patient_id: string;
  age: number;
  medication_risk_category: string;
  approved_energy_goal: number;
  approved_carb_max_per_meal: number;
}

export interface MlCandidateFeatures {
  recipe_id: string;
  recipe_title?: string;
  meal_type: string;
  portion_g: number;
  energy_kcal: number;
  carbs_g: number;
  fiber_g: number;
  protein_g: number;
  fat_g: number;
  sodium_mg: number;
  preparation_method: string;
}

export interface MlPredictionResult {
  recipe_id: string;
  recipe_title: string;
  suitability: 'eligible' | 'review_required' | 'not_recommended';
  probabilities: Record<'eligible' | 'review_required' | 'not_recommended', number>;
  primary_factors: string[];
  confidence_score: number;
  is_safe_for_auto_recommend: boolean;
  feature_attributions: {
    fiber_buffering_pct: number;
    net_carbs_margin_pct: number;
    sodium_safety_pct: number;
    lipid_prep_pct: number;
    medication_risk_pct: number;
  };
}

let cachedModel: ExportedRfModel | null = null;

function loadModel(): ExportedRfModel {
  if (cachedModel) return cachedModel;
  const candidatePaths = [
    path.join(process.cwd(), 'src', 'data', 'rf_model.json.gz'),
    path.join(process.cwd(), 'frontend', 'src', 'data', 'rf_model.json.gz'),
  ];
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      const gz = fs.readFileSync(p);
      const json = zlib.gunzipSync(gz).toString('utf8');
      cachedModel = JSON.parse(json) as ExportedRfModel;
      return cachedModel;
    }
  }
  throw new Error('Random Forest model artifact rf_model.json.gz not found');
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function isModelLoaded(): boolean {
  try {
    loadModel();
    return true;
  } catch {
    return false;
  }
}

export function getModelInfo() {
  const m = loadModel();
  return {
    model_name: 'NutriCare Random Forest Diabetic Suitability Classifier',
    version: m.model_version,
    is_active: true,
    input_features: [...m.numeric_features, ...m.categorical_features],
    target_classes: m.classes,
    clinical_guideline: 'ADA Standards of Care 2026 / FAO-INFOODS 2019',
    metrics: m.metrics,
  };
}

export function getMlHealth() {
  const m = loadModel();
  return {
    status: 'healthy',
    model_loaded: true,
    model_version: m.model_version,
    supported_classes: m.classes,
  };
}

function buildFeatureVector(model: ExportedRfModel, patient: MlPatientContext, cand: MlCandidateFeatures): number[] {
  const netCarbs = Math.max(0, cand.carbs_g - cand.fiber_g);
  const numMap: Record<string, number> = {
    age: patient.age,
    approved_energy_goal: patient.approved_energy_goal,
    approved_carb_max_per_meal: patient.approved_carb_max_per_meal,
    portion_g: cand.portion_g,
    energy_kcal: cand.energy_kcal,
    carbs_g: cand.carbs_g,
    fiber_g: cand.fiber_g,
    net_carbs_g: netCarbs,
    protein_g: cand.protein_g,
    fat_g: cand.fat_g,
    sodium_mg: cand.sodium_mg,
  };

  const vec: number[] = [];
  for (let i = 0; i < model.numeric_features.length; i++) {
    const key = model.numeric_features[i];
    const v = numMap[key];
    vec.push(Number.isFinite(v) ? v : model.numeric_medians[i]);
  }

  const catMap: Record<string, string> = {
    meal_type: cand.meal_type || model.categorical_defaults[0],
    preparation_method: cand.preparation_method || model.categorical_defaults[1],
    medication_risk_category: patient.medication_risk_category || model.categorical_defaults[2],
  };

  for (let i = 0; i < model.categorical_features.length; i++) {
    const key = model.categorical_features[i];
    const val = catMap[key] || model.categorical_defaults[i];
    for (const catOpt of model.ohe_categories[i]) {
      vec.push(val === catOpt ? 1 : 0);
    }
  }
  return vec;
}

function predictSingleProba(model: ExportedRfModel, vec: number[]): number[] {
  const nClasses = model.classes.length;
  const sum = new Array<number>(nClasses).fill(0);
  const trees = model.trees;
  for (let i = 0; i < trees.length; i++) {
    const t = trees[i];
    let node = 0;
    while (t.l[node] !== -1) {
      node = vec[t.f[node]] <= t.t[node] ? t.l[node] : t.r[node];
    }
    const leaf = t.p[node];
    for (let c = 0; c < nClasses; c++) {
      sum[c] += leaf[c];
    }
  }
  const n = trees.length || 1;
  return sum.map(v => v / n);
}

function calculateFeatureAttributions(patient: MlPatientContext, cand: MlCandidateFeatures) {
  const carbLimit = Math.max(10, patient.approved_carb_max_per_meal);
  const netCarbs = Math.max(0, cand.carbs_g - cand.fiber_g);

  let fiberImpact = -12 + cand.fiber_g * 2;
  if (cand.fiber_g >= 7) fiberImpact = Math.min(25, 15 + (cand.fiber_g - 7) * 2);
  else if (cand.fiber_g >= 4) fiberImpact = 8 + (cand.fiber_g - 4) * 2;

  const carbRatio = cand.carbs_g / carbLimit;
  let carbImpact = -35;
  if (carbRatio <= 0.7) carbImpact = 22;
  else if (carbRatio <= 1.0) carbImpact = 22 - ((carbRatio - 0.7) / 0.3) * 15;
  else if (carbRatio <= 1.25) carbImpact = -5 - ((carbRatio - 1.0) / 0.25) * 20;

  let sodiumImpact = 10;
  if (cand.sodium_mg > 650) sodiumImpact = -8 - ((cand.sodium_mg - 650) / 300) * 15;
  else if (cand.sodium_mg > 400) sodiumImpact = 10 - ((cand.sodium_mg - 400) / 250) * 12;

  const prep = cand.preparation_method.toLowerCase();
  let prepImpact = -15;
  if (['steamed', 'boiled', 'poached'].includes(prep)) prepImpact = 8;
  else if (['grilled', 'baked', 'roasted'].includes(prep)) prepImpact = 5;
  else if (['stir_fried', 'sauteed'].includes(prep)) prepImpact = 1;

  let medImpact = 5;
  if (patient.medication_risk_category === 'high_insulin') {
    medImpact = netCarbs > 40 ? -14 : -4;
  } else if (patient.medication_risk_category === 'moderate_sulfonylurea') {
    medImpact = netCarbs < 15 ? -8 : 2;
  }

  return {
    fiber_buffering_pct: round1(fiberImpact),
    net_carbs_margin_pct: round1(carbImpact),
    sodium_safety_pct: round1(sodiumImpact),
    lipid_prep_pct: round1(prepImpact),
    medication_risk_pct: round1(medImpact),
  };
}

function explainCandidate(patient: MlPatientContext, cand: MlCandidateFeatures): string[] {
  const explanations: string[] = [];
  const netCarbs = Math.max(0, cand.carbs_g - cand.fiber_g);
  const carbLimit = patient.approved_carb_max_per_meal;

  if (cand.fiber_g >= 6) {
    explanations.push(`High dietary fiber (${cand.fiber_g.toFixed(1)}g) significantly blunts postprandial glucose spike.`);
  } else if (cand.fiber_g < 2.5) {
    explanations.push(`Low dietary fiber (${cand.fiber_g.toFixed(1)}g) provides limited buffering against carbohydrate absorption.`);
  }

  if (cand.carbs_g <= carbLimit) {
    const buffer = carbLimit - cand.carbs_g;
    explanations.push(
      `Carbohydrates (${cand.carbs_g.toFixed(1)}g, net: ${netCarbs.toFixed(1)}g) well within prescribed ${carbLimit.toFixed(0)}g limit (${buffer.toFixed(1)}g safety buffer).`,
    );
  } else {
    const excess = cand.carbs_g - carbLimit;
    explanations.push(
      `Carbohydrates (${cand.carbs_g.toFixed(1)}g) exceed clinician target of ${carbLimit.toFixed(0)}g by ${excess.toFixed(1)}g.`,
    );
  }

  if (cand.sodium_mg > 650) {
    explanations.push(`Sodium content (${cand.sodium_mg.toFixed(0)}mg) requires strict moderation to maintain blood pressure goals.`);
  } else if (cand.sodium_mg <= 450) {
    explanations.push(`Heart-healthy low sodium profile (${cand.sodium_mg.toFixed(0)}mg) compliant with ADA cardiovascular guidelines.`);
  }

  if (['steamed', 'boiled', 'grilled', 'baked'].includes(cand.preparation_method)) {
    explanations.push(`Preparation (${cand.preparation_method}) preserves micronutrients with minimal lipid oxidation.`);
  } else if (cand.preparation_method === 'fried') {
    explanations.push('Fried preparation increases saturated fats and delayed glycemic response.');
  }

  if (patient.medication_risk_category === 'high_insulin' && netCarbs > 35) {
    explanations.push('Insulin-treated patient: verify pre-meal bolus dosing for this carbohydrate quantity.');
  } else if (patient.medication_risk_category === 'moderate_sulfonylurea' && netCarbs < 15) {
    explanations.push('Sulfonylurea warning: low carbohydrate content may elevate hypoglycemia risk if unadjusted.');
  }

  return explanations.slice(0, 3);
}

export function predictBatch(patient: MlPatientContext, candidates: MlCandidateFeatures[]): MlPredictionResult[] {
  const model = loadModel();
  const classes = model.classes as Array<'eligible' | 'not_recommended' | 'review_required'>;

  return candidates.map(cand => {
    const vec = buildFeatureVector(model, patient, cand);
    const rawProbs = predictSingleProba(model, vec);

    const probDict: Record<string, number> = {};
    let bestIdx = 0;
    for (let c = 0; c < classes.length; c++) {
      probDict[classes[c]] = round4(rawProbs[c]);
      if (rawProbs[c] > rawProbs[bestIdx]) bestIdx = c;
    }

    const predClass = classes[bestIdx];
    const confidence = round4(rawProbs[bestIdx]);
    const notRecP = probDict.not_recommended ?? 0;
    const isAutoSafe = predClass === 'eligible' && notRecP <= 0.15 && confidence >= 0.6;

    return {
      recipe_id: cand.recipe_id,
      recipe_title: cand.recipe_title ?? cand.recipe_id,
      suitability: predClass,
      probabilities: {
        eligible: probDict.eligible ?? 0,
        review_required: probDict.review_required ?? 0,
        not_recommended: probDict.not_recommended ?? 0,
      },
      primary_factors: explainCandidate(patient, cand),
      confidence_score: confidence,
      is_safe_for_auto_recommend: isAutoSafe,
      feature_attributions: calculateFeatureAttributions(patient, cand),
    };
  });
}
