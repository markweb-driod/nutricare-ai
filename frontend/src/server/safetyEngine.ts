import type { PatientProfileRecord, RecipeRecord } from './types';

export interface SafetyViolation {
  code: string;
  message: string;
  severity: 'FATAL';
}

export class DeterministicSafetyEngine {
  evaluateCandidate(
    patient: PatientProfileRecord,
    recipe: Pick<
      RecipeRecord,
      'id' | 'title' | 'allergens' | 'ingredients' | 'carbs_g' | 'sodium_mg' | 'preparation_method'
    > & { recipe_id?: string },
  ): { is_safe: boolean; violations: SafetyViolation[]; action: string } {
    const violations: SafetyViolation[] = [];

    // 1. Allergen enforcement (Zero-Tolerance Hard Drop)
    const patientAllergens = (patient.allergens ?? []).map(a => a.toLowerCase());
    const recipeAllergens = (recipe.allergens ?? []).map(a => a.toLowerCase());
    const recipeIngredients = (recipe.ingredients ?? []).map(i => i.toLowerCase());

    for (const allergen of patientAllergens) {
      if (recipeAllergens.includes(allergen)) {
        violations.push({
          code: 'ALLERGEN_TAG_COLLISION',
          message: `Recipe contains declared allergen: ${allergen}`,
          severity: 'FATAL',
        });
      }
      for (const ing of recipeIngredients) {
        if (ing.includes(allergen)) {
          violations.push({
            code: 'ALLERGEN_INGREDIENT_DETECTED',
            message: `Ingredient '${ing}' contains allergen pattern: ${allergen}`,
            severity: 'FATAL',
          });
        }
      }
    }

    // 2. Carbohydrate clinical ceiling (ADA 2026 Standards: 125% hard ceiling)
    const carbLimit = Number(patient.approved_carb_max_per_meal ?? 45);
    const mealCarbs = Number(recipe.carbs_g ?? 0);
    if (mealCarbs > carbLimit * 1.25) {
      const excess = Math.round((mealCarbs - carbLimit) * 10) / 10;
      violations.push({
        code: 'CARB_LIMIT_EXCEEDED',
        message: `Meal carbohydrate content (${mealCarbs}g) exceeds safety threshold of ${carbLimit}g by ${excess}g`,
        severity: 'FATAL',
      });
    }

    // 3. Sodium & renal contraindication
    const isRenalOrHypertensive =
      (patient.comorbidities ?? []).includes('hypertension') || Boolean(patient.has_renal_restriction);
    const sodiumMg = Number(recipe.sodium_mg ?? 0);
    const sodiumCeiling = isRenalOrHypertensive ? 650 : 950;
    if (sodiumMg > sodiumCeiling) {
      violations.push({
        code: 'SODIUM_CONTRAINDICATION',
        message: `Sodium level (${sodiumMg}mg) exceeds patient clinical ceiling (${sodiumCeiling}mg)`,
        severity: 'FATAL',
      });
    }

    // 4. Preparation method contraindication for high-risk insulin protocols
    const prepMethod = (recipe.preparation_method ?? 'boiled').toLowerCase();
    if (prepMethod === 'deep_fried' && patient.medication_risk_category === 'high_insulin') {
      violations.push({
        code: 'PREP_METHOD_HIGH_LIPID_RISK',
        message: 'Deep fried foods pose delayed glycemic surge risks for patients on insulin protocols.',
        severity: 'FATAL',
      });
    }

    const isSafe = violations.length === 0;
    return {
      is_safe: isSafe,
      violations,
      action: isSafe ? 'PROCEED_TO_ML_EVALUATION' : 'REJECT_HARD_SAFETY_DROP',
    };
  }

  filterCandidates(patient: PatientProfileRecord, recipes: RecipeRecord[]) {
    const safe_candidates: RecipeRecord[] = [];
    const rejections: Array<{ recipe_id: string; title: string; reasons: SafetyViolation[] }> = [];

    for (const recipe of recipes) {
      const res = this.evaluateCandidate(patient, recipe);
      if (res.is_safe) {
        safe_candidates.push(recipe);
      } else {
        rejections.push({
          recipe_id: recipe.id,
          title: recipe.title,
          reasons: res.violations,
        });
      }
    }

    return {
      safe_candidates,
      rejected_count: rejections.length,
      rejections,
    };
  }
}
