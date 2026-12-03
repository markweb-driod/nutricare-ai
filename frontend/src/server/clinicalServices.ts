import { predictBatch } from './mlEngine';
import { DeterministicSafetyEngine } from './safetyEngine';
import type {
  GlucoseRecord,
  MealLogRecord,
  PatientProfileRecord,
  PatientRecord,
  RecipeRecord,
  ReminderRecord,
} from './types';

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function getTzLocalParts(date: Date, tz: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const safeTz = isValidTimeZone(tz) ? tz : 'Africa/Lagos';
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) {
    parts[p.type] = p.value;
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour === '24' ? '0' : parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

function formatYmdHms(p: { year: number; month: number; day: number; hour: number; minute: number; second: number }): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
}

export function formatNowInTz(tz = 'Africa/Lagos'): string {
  return formatYmdHms(getTzLocalParts(new Date(), tz));
}

export function remindersWithNext(reminders: ReminderRecord[], timezone: string): ReminderRecord[] {
  const nowParts = getTzLocalParts(new Date(), timezone);
  const nowStr = formatYmdHms(nowParts);
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayYmd = `${nowParts.year}-${pad(nowParts.month)}-${pad(nowParts.day)}`;
  const tomorrowDate = new Date(Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day + 1));
  const tomorrowYmd = `${tomorrowDate.getUTCFullYear()}-${pad(tomorrowDate.getUTCMonth() + 1)}-${pad(tomorrowDate.getUTCDate())}`;

  return reminders.map(r => {
    let nextStr = `${todayYmd} ${r.time}:00`;
    if (nextStr <= nowStr) {
      nextStr = `${tomorrowYmd} ${r.time}:00`;
    }
    if (r.snoozed_until && r.snoozed_until > nowStr) {
      nextStr = r.snoozed_until;
    }
    return {
      ...r,
      next_trigger_at: r.is_enabled ? nextStr : null,
    };
  });
}

export function calculateSnoozeTimestamp(scheduledTimeHHMM: string, minutes: number, timezone: string): string {
  const nowParts = getTzLocalParts(new Date(), timezone);
  const nowStr = formatYmdHms(nowParts);
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayYmd = `${nowParts.year}-${pad(nowParts.month)}-${pad(nowParts.day)}`;
  const [hh, mm] = scheduledTimeHHMM.split(':').map(Number);

  let base = new Date(Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day, hh, mm, 0));
  if (`${todayYmd} ${scheduledTimeHHMM}:00` <= nowStr) {
    base = new Date(base.getTime() + 86400000);
  }
  const snoozed = new Date(base.getTime() + minutes * 60000);
  return `${snoozed.getUTCFullYear()}-${pad(snoozed.getUTCMonth() + 1)}-${pad(snoozed.getUTCDate())} ${pad(snoozed.getUTCHours())}:${pad(snoozed.getUTCMinutes())}:${pad(snoozed.getUTCSeconds())}`;
}

export function evaluateGlucoseReading(valueMgDl: number, context: GlucoseRecord['context'] = 'pre_meal') {
  const valueMmolL = round2(valueMgDl / 18.0182);

  if (valueMgDl < 54) {
    return {
      status: 'CRITICAL_HYPOGLYCEMIA' as const,
      severity: 'EMERGENCY',
      is_escalated: true,
      value_mg_dl: valueMgDl,
      value_mmol_l: valueMmolL,
      alert_title: 'Critical Low Blood Sugar Alert (< 54 mg/dL)',
      action_instructions:
        'URGENT: Take 15g fast-acting sugar immediately (half glass fruit juice, regular soda, or 4 glucose tablets). If unable to safely swallow or feeling disoriented, call emergency medical services immediately.',
      requires_clinician_notify: true,
    };
  }
  if (valueMgDl < 70) {
    return {
      status: 'HYPOGLYCEMIA' as const,
      severity: 'URGENT',
      is_escalated: true,
      value_mg_dl: valueMgDl,
      value_mmol_l: valueMmolL,
      alert_title: 'Low Blood Sugar (Rule of 15 Required)',
      action_instructions:
        'Follow Rule of 15: Consume 15g fast-acting carbohydrate (e.g. 1/2 cup juice or 3 glucose tablets). Rest and re-check blood glucose in 15 minutes. Do not exercise or drive.',
      requires_clinician_notify: true,
    };
  }
  if (valueMgDl > 300) {
    return {
      status: 'SEVERE_HYPERGLYCEMIA' as const,
      severity: 'CRITICAL',
      is_escalated: true,
      value_mg_dl: valueMgDl,
      value_mmol_l: valueMmolL,
      alert_title: 'Critical High Blood Sugar (> 300 mg/dL)',
      action_instructions:
        'Drink plenty of water. Check for urine ketones if test strips are available. Contact your diabetic care team or physician.',
      requires_clinician_notify: true,
    };
  }
  const isElevated = (context === 'fasting' && valueMgDl > 130) || valueMgDl > 180;
  if (isElevated) {
    return {
      status: 'ELEVATED' as const,
      severity: 'CAUTION',
      is_escalated: false,
      value_mg_dl: valueMgDl,
      value_mmol_l: valueMmolL,
      alert_title: 'Above Target Range',
      action_instructions:
        'Slightly above target. Ensure adequate hydration and review carbohydrate intake from previous meal.',
      requires_clinician_notify: false,
    };
  }
  return {
    status: 'IN_TARGET' as const,
    severity: 'NORMAL',
    is_escalated: false,
    value_mg_dl: valueMgDl,
    value_mmol_l: valueMmolL,
    alert_title: 'Optimal Target Range',
    action_instructions: 'Well done! Reading is within recommended diabetic target range.',
    requires_clinician_notify: false,
  };
}

export function deriveClinicalTargets(profile: Partial<PatientProfileRecord>) {
  const h = Number(profile.height_cm ?? 175);
  const w = Number(profile.weight_kg ?? 75);
  const a = Number(profile.age ?? 50);
  const hba1c = Number(profile.hba1c_latest ?? 6.8);
  const bmi = profile.bmi ?? round1(w / Math.pow(h / 100, 2));

  const isMale = profile.gender === 'male';
  const bmr = isMale ? 10 * w + 6.25 * h - 5 * a + 5 : 10 * w + 6.25 * h - 5 * a - 161;
  let maintenanceTdee = bmr * 1.35;
  if (a >= 60) {
    maintenanceTdee *= 0.95;
  }

  let targetKcal = maintenanceTdee;
  let carbFraction = 0.31;
  if (bmi >= 30) {
    targetKcal = maintenanceTdee - 500;
    carbFraction = 0.22;
  } else if (bmi >= 25) {
    targetKcal = maintenanceTdee - 250;
    carbFraction = 0.26;
  } else if (bmi < 18.5) {
    targetKcal = maintenanceTdee + 250;
    carbFraction = 0.34;
  }

  const tdee = Math.round(Math.max(1300, Math.min(3200, targetKcal)) / 10) * 10;
  let carbPerMeal = (tdee * carbFraction) / 12;
  if (hba1c >= 8.0) carbPerMeal *= 0.85;
  else if (hba1c >= 7.0) carbPerMeal *= 0.92;
  carbPerMeal = Math.round(Math.max(28, Math.min(60, carbPerMeal)));

  return { bmi, daily_energy_kcal_target: tdee, approved_carb_max_per_meal: carbPerMeal };
}

function calculateClinicalCategoryFit(
  patientProfile: PatientProfileRecord,
  candidate: RecipeRecord,
): [number, string] {
  const age = Number(patientProfile.age ?? 50);
  const hba1c = Number(patientProfile.hba1c_latest ?? 6.8);
  const medRisk = patientProfile.medication_risk_category ?? 'low_metformin';
  const comorbidities = patientProfile.comorbidities ?? [];

  let bmi = patientProfile.bmi ?? null;
  if (bmi === null && patientProfile.height_cm && patientProfile.weight_kg) {
    const hm = patientProfile.height_cm / 100;
    if (hm > 0) bmi = patientProfile.weight_kg / (hm * hm);
  }
  const safeBmi = bmi ?? 25.0;

  const carbs = Number(candidate.carbs_g ?? 30);
  const fiber = Number(candidate.fiber_g ?? 5);
  const protein = Number(candidate.protein_g ?? 20);
  const kcal = Number(candidate.energy_kcal ?? 300);
  const sodium = Number(candidate.sodium_mg ?? 350);
  const netCarbs = Math.max(0, carbs - fiber);

  let score = 0.65;
  let note = '';

  if (safeBmi >= 30 || comorbidities.includes('obesity') || hba1c >= 8.0) {
    if (carbs <= 22 && kcal <= 310) score += 0.25;
    else if (carbs <= 28 && kcal <= 330) score += 0.1;
    else score -= 0.25;
    if (protein >= 22) score += 0.12;
    note = `Matched to BMI ${safeBmi.toFixed(1)} kg/m² weight & glycemic control tier (${netCarbs.toFixed(1)}g net carbs, ${Math.round(protein)}g protein).`;
  } else if (safeBmi >= 25 || hba1c >= 7.0) {
    if (carbs >= 15 && carbs <= 34 && fiber >= 6) score += 0.22;
    else if (carbs > 38) score -= 0.18;
    if (kcal >= 230 && kcal <= 340) score += 0.08;
    note = `Calibrated for BMI ${safeBmi.toFixed(1)} kg/m² glycemic moderation (${fiber.toFixed(1)}g fiber, ${Math.round(kcal)} kcal).`;
  } else {
    if (carbs >= 28 && carbs <= 46 && kcal >= 300) score += 0.28;
    else if (carbs >= 22 && kcal >= 260) score += 0.12;
    else if (carbs < 16 || kcal < 250) score -= 0.18;
    if (fiber >= 6) score += 0.08;
    note = `Matched to BMI ${safeBmi.toFixed(1)} kg/m² maintenance target (${Math.round(kcal)} kcal, ${carbs.toFixed(1)}g complex carbs).`;
  }

  if (age >= 60) {
    if (protein >= 24) score += 0.08;
    if (sodium <= 320) score += 0.05;
  }
  if (comorbidities.includes('hypertension') || patientProfile.has_renal_restriction) {
    if (sodium <= 310) score += 0.08;
    else if (sodium > 450) score -= 0.12;
  }
  if (medRisk === 'high_insulin' || medRisk === 'moderate_sulfonylurea') {
    if (carbs < 12) score -= 0.14;
    else if (carbs >= 20 && carbs <= 36 && fiber >= 6) score += 0.08;
  }

  return [round4(Math.max(0.05, Math.min(1, score))), note];
}

export class HybridRecommendationService {
  private safetyEngine = new DeterministicSafetyEngine();

  generateRecommendations(
    patientProfile: PatientProfileRecord,
    candidateCatalog: RecipeRecord[],
    recentMealHistory: MealLogRecord[] = [],
    limit = 6,
  ) {
    const safetyReport = this.safetyEngine.filterCandidates(patientProfile, candidateCatalog);
    const safeCandidates = safetyReport.safe_candidates;

    if (safeCandidates.length === 0) {
      return {
        status: 'empty' as const,
        message: 'No candidate meals passed strict clinical safety filters.',
        total_evaluated: candidateCatalog.length,
        safety_rejected: safetyReport.rejected_count,
        rejected_count: safetyReport.rejected_count,
        safety_rejections: safetyReport.rejections,
        ml_rejected: 0,
        ml_rejections: [],
        eligible_count: 0,
        recommendations: [],
      };
    }

    const mlPredictions = predictBatch(
      {
        patient_id: patientProfile.id,
        age: Number(patientProfile.age ?? 50),
        medication_risk_category: patientProfile.medication_risk_category ?? 'low_metformin',
        approved_energy_goal: Number(patientProfile.daily_energy_kcal_target ?? 1800),
        approved_carb_max_per_meal: Number(patientProfile.approved_carb_max_per_meal ?? 45),
      },
      safeCandidates.map(c => ({
        recipe_id: c.id,
        recipe_title: c.title,
        meal_type: c.meal_type || 'lunch',
        portion_g: c.standard_portion_g,
        energy_kcal: c.energy_kcal,
        carbs_g: c.carbs_g,
        fiber_g: c.fiber_g,
        protein_g: c.protein_g,
        fat_g: c.fat_g,
        sodium_mg: c.sodium_mg,
        preparation_method: c.preparation_method,
      })),
    );

    const predMap = new Map(mlPredictions.map(p => [p.recipe_id, p]));
    const recentIds = recentMealHistory.map(m => m.recipe_id);
    const ranked: any[] = [];
    const mlRejections: any[] = [];

    for (const candidate of safeCandidates) {
      const mlInfo = predMap.get(candidate.id);
      if (!mlInfo) continue;

      if (mlInfo.suitability === 'not_recommended') {
        mlRejections.push({
          recipe_id: candidate.id,
          title: candidate.title,
          confidence_score: mlInfo.confidence_score,
          reasons: mlInfo.primary_factors,
        });
        continue;
      }

      const freq = recentIds.filter(id => id === candidate.id).length;
      const varietyScore = Math.max(0.2, 1 - freq * 0.4);
      const favList = patientProfile.favorite_categories ?? ['West African'];
      const prefScore = favList.includes(candidate.regional_category) ? 1.0 : 0.8;

      const [clinicalFitScore, categoryNote] = calculateClinicalCategoryFit(patientProfile, candidate);
      const eligibleProb = mlInfo.probabilities.eligible ?? (mlInfo.suitability === 'eligible' ? mlInfo.confidence_score : 0.35);

      const compositeScore = round4(
        0.4 * eligibleProb + 0.35 * clinicalFitScore + 0.15 * varietyScore + 0.1 * prefScore,
      );

      const factors = [...mlInfo.primary_factors];
      if (categoryNote) factors.unshift(categoryNote);

      ranked.push({
        recipe_id: candidate.id,
        title: candidate.title,
        regional_category: candidate.regional_category,
        preparation_method: candidate.preparation_method,
        portion_g: candidate.standard_portion_g,
        energy_kcal: candidate.energy_kcal,
        carbs_g: candidate.carbs_g,
        fiber_g: candidate.fiber_g,
        net_carbs_g: round1(Math.max(0, candidate.carbs_g - candidate.fiber_g)),
        protein_g: candidate.protein_g,
        fat_g: candidate.fat_g,
        sodium_mg: candidate.sodium_mg,
        suitability: mlInfo.suitability,
        confidence_score: mlInfo.confidence_score,
        probabilities: mlInfo.probabilities,
        feature_attributions: mlInfo.feature_attributions,
        composite_ranking_score: compositeScore,
        is_auto_recommended: mlInfo.is_safe_for_auto_recommend,
        clinical_rationale: factors.slice(0, 3),
        image_url: candidate.image_url,
      });
    }

    ranked.sort((a, b) => b.composite_ranking_score - a.composite_ranking_score);

    return {
      status: 'success' as const,
      total_evaluated: candidateCatalog.length,
      safety_rejected: safetyReport.rejected_count,
      safety_rejections: safetyReport.rejections,
      ml_rejected: mlRejections.length,
      ml_rejections: mlRejections,
      eligible_count: ranked.length,
      recommendations: ranked.slice(0, limit),
    };
  }

  simulateMeal(
    patientProfile: PatientProfileRecord,
    baseRecipe: RecipeRecord,
    targetPortionG: number,
    overrideCarbMax: number | null = null,
    overridePrepMethod: string | null = null,
  ) {
    const prepMethod = overridePrepMethod || baseRecipe.preparation_method || 'steamed';
    const carbMax = overrideCarbMax !== null ? overrideCarbMax : Number(patientProfile.approved_carb_max_per_meal ?? 45);
    const ratio = targetPortionG / Math.max(1, baseRecipe.standard_portion_g || 250);

    const carbs = round1(baseRecipe.carbs_g * ratio);
    const fiber = round1(baseRecipe.fiber_g * ratio);
    const scaledMeal = {
      id: baseRecipe.id,
      title: baseRecipe.title,
      regional_category: baseRecipe.regional_category,
      preparation_method: prepMethod,
      standard_portion_g: round1(targetPortionG),
      energy_kcal: round1(baseRecipe.energy_kcal * ratio),
      carbs_g: carbs,
      fiber_g: fiber,
      net_carbs_g: round1(Math.max(0, carbs - fiber)),
      protein_g: round1(baseRecipe.protein_g * ratio),
      fat_g: round1(baseRecipe.fat_g * ratio),
      sodium_mg: round1(baseRecipe.sodium_mg * ratio),
      allergens: baseRecipe.allergens,
      ingredients: baseRecipe.ingredients,
    };

    const simPatient: PatientProfileRecord = {
      ...patientProfile,
      approved_carb_max_per_meal: carbMax,
    };

    const safetyEval = this.safetyEngine.evaluateCandidate(simPatient, scaledMeal);
    if (!safetyEval.is_safe) {
      return {
        status: 'safety_rejected',
        safety_violations: safetyEval.violations,
        scaled_meal: scaledMeal,
        suitability: 'not_recommended' as const,
        confidence_score: 0.99,
        probabilities: { eligible: 0.01, review_required: 0.04, not_recommended: 0.95 },
        feature_attributions: {
          fiber_buffering_pct: scaledMeal.fiber_g >= 6 ? 12 : -8,
          net_carbs_margin_pct: scaledMeal.carbs_g > carbMax ? -35 : 10,
          sodium_safety_pct: scaledMeal.sodium_mg > 650 ? -22 : 8,
          lipid_prep_pct: ['fried', 'deep_fried'].includes(prepMethod) ? -20 : 6,
          medication_risk_pct: -10,
        },
        is_auto_recommended: false,
        primary_factors: safetyEval.violations.map(v => v.message),
      };
    }

    const [res] = predictBatch(
      {
        patient_id: simPatient.id,
        age: Number(simPatient.age ?? 52),
        medication_risk_category: simPatient.medication_risk_category ?? 'low_metformin',
        approved_energy_goal: Number(simPatient.daily_energy_kcal_target ?? 1800),
        approved_carb_max_per_meal: carbMax,
      },
      [
        {
          recipe_id: scaledMeal.id,
          recipe_title: scaledMeal.title,
          meal_type: baseRecipe.meal_type || 'lunch',
          portion_g: scaledMeal.standard_portion_g,
          energy_kcal: scaledMeal.energy_kcal,
          carbs_g: scaledMeal.carbs_g,
          fiber_g: scaledMeal.fiber_g,
          protein_g: scaledMeal.protein_g,
          fat_g: scaledMeal.fat_g,
          sodium_mg: scaledMeal.sodium_mg,
          preparation_method: scaledMeal.preparation_method,
        },
      ],
    );

    return {
      status: 'success',
      scaled_meal: scaledMeal,
      suitability: res.suitability,
      confidence_score: res.confidence_score,
      probabilities: res.probabilities,
      feature_attributions: res.feature_attributions,
      primary_factors: res.primary_factors,
      is_auto_recommended: res.is_safe_for_auto_recommend,
    };
  }
}

export function patientSummary(record: PatientRecord) {
  const p = record.profile;
  const readings = [...record.glucose_readings].sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
  const weekAgoDate = new Date(Date.now() - 7 * 86400000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const weekAgo = `${weekAgoDate.getFullYear()}-${pad(weekAgoDate.getMonth() + 1)}-${pad(weekAgoDate.getDate())} ${pad(weekAgoDate.getHours())}:${pad(weekAgoDate.getMinutes())}:${pad(weekAgoDate.getSeconds())}`;

  const recentLogs = record.meal_logs.filter(l => l.logged_at >= weekAgo && l.meal_type !== 'snack');
  const recentEsc = readings.filter(g => g.is_emergency_escalation && g.recorded_at >= weekAgo);
  return {
    id: p.id,
    name: `${p.first_name} ${p.last_name}`,
    age: p.age,
    diabetes_type: p.diabetes_type,
    hba1c_latest: p.hba1c_latest,
    medication_risk_category: p.medication_risk_category,
    latest_glucose: readings[0] ?? null,
    escalations_7d: recentEsc.length,
    meals_logged_7d: recentLogs.length,
    adherence_pct: Math.min(100, Math.round((recentLogs.length / 21) * 100)),
    approval_status: record.plan_approval.status,
    needs_review: record.plan_approval.status !== 'APPROVED' || recentEsc.length > 0,
  };
}
