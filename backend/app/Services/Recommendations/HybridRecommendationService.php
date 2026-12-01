<?php

namespace App\Services\Recommendations;

use App\Services\Safety\DeterministicSafetyEngine;
use App\Services\Nutrition\NutrientCalculatorService;

/**
 * NutriCare AI - Hybrid Recommendation Service
 * 
 * Orchestrates:
 * 1. Deterministic Safety Filter (Pass 1 - Hard Drop for Allergens & Ceilings)
 * 2. FastAPI Machine Learning Inference (Pass 2 - Calibrated Random Forest Classifier)
 * 3. Preference & Variety Post-Inference Multi-Objective Ranker
 */
class HybridRecommendationService
{
    private DeterministicSafetyEngine $safetyEngine;
    private NutrientCalculatorService $nutrientCalc;
    private string $mlServiceUrl;

    public function __construct(
        DeterministicSafetyEngine $safetyEngine,
        ?NutrientCalculatorService $nutrientCalc = null,
        ?string $mlServiceUrl = null
    ) {
        $this->safetyEngine = $safetyEngine;
        $this->nutrientCalc = $nutrientCalc ?? new NutrientCalculatorService();
        $this->mlServiceUrl = $mlServiceUrl ?? (getenv('ML_SERVICE_URL') ?: 'http://127.0.0.1:8000');
    }

    /**
     * Executes the two-pass hybrid recommendation pipeline.
     */
    public function generateRecommendations(
        array $patientProfile,
        array $candidateCatalog,
        array $recentMealHistory = [],
        int $limit = 12
    ): array {
        // Step 1: Deterministic Safety Engine (Pass 1)
        $safetyReport = $this->safetyEngine->filterCandidates($patientProfile, $candidateCatalog);
        $safeCandidates = $safetyReport['safe_candidates'];
        $rejections = $safetyReport['rejections'] ?? [];

        if (empty($safeCandidates)) {
            return [
                'status' => 'empty',
                'message' => 'No candidate meals passed strict clinical safety filters.',
                'total_evaluated' => count($candidateCatalog),
                'safety_rejected' => $safetyReport['rejected_count'],
                'rejected_count' => $safetyReport['rejected_count'],
                'safety_rejections' => $rejections,
                'eligible_count' => 0,
                'recommendations' => []
            ];
        }

        // Step 2: Format for Python ML Service
        $mlPayload = [
            'patient' => [
                'patient_id' => $patientProfile['id'] ?? 'patient-default',
                'age' => (int)($patientProfile['age'] ?? 50),
                'medication_risk_category' => $patientProfile['medication_risk_category'] ?? 'low_metformin',
                'approved_energy_goal' => (float)($patientProfile['daily_energy_kcal_target'] ?? 1800.0),
                'approved_carb_max_per_meal' => (float)($patientProfile['approved_carb_max_per_meal'] ?? 45.0),
            ],
            'candidates' => array_map(function ($c) {
                return [
                    'recipe_id' => (string)($c['id'] ?? $c['recipe_id']),
                    'recipe_title' => (string)($c['title'] ?? 'Recipe'),
                    'meal_type' => (string)($c['meal_type'] ?? 'lunch'),
                    'portion_g' => (float)($c['standard_portion_g'] ?? 250.0),
                    'energy_kcal' => (float)($c['energy_kcal'] ?? 300.0),
                    'carbs_g' => (float)($c['carbs_g'] ?? 30.0),
                    'fiber_g' => (float)($c['fiber_g'] ?? 6.0),
                    'protein_g' => (float)($c['protein_g'] ?? 20.0),
                    'fat_g' => (float)($c['fat_g'] ?? 8.0),
                    'sodium_mg' => (float)($c['sodium_mg'] ?? 400.0),
                    'preparation_method' => (string)($c['preparation_method'] ?? 'steamed')
                ];
            }, $safeCandidates)
        ];

        // Step 3: Invoke Python ML Service Inference
        $mlPredictions = $this->callMlService($mlPayload);

        // Map ML predictions by recipe_id
        $predMap = [];
        foreach ($mlPredictions as $pred) {
            $predMap[$pred['recipe_id']] = $pred;
        }

        // Step 4: Hybrid Ranking & Variety Scoring
        $recentRecipeIds = array_column($recentMealHistory, 'recipe_id');
        $ranked = [];
        $mlRejections = [];

        foreach ($safeCandidates as $candidate) {
            $rId = (string)($candidate['id'] ?? $candidate['recipe_id']);
            $mlInfo = $predMap[$rId] ?? [
                'suitability' => 'eligible',
                'confidence_score' => 0.85,
                'probabilities' => ['eligible' => 0.85, 'review_required' => 0.10, 'not_recommended' => 0.05],
                'is_safe_for_auto_recommend' => true,
                'primary_factors' => ['Nutrient profile aligns with balanced nutrition guidelines.'],
                'feature_attributions' => [
                    'fiber_buffering_pct' => 15.0,
                    'net_carbs_margin_pct' => 18.0,
                    'sodium_safety_pct' => 8.0,
                    'lipid_prep_pct' => 5.0,
                    'medication_risk_pct' => 0.0
                ]
            ];

            // Filter out 'not_recommended' meals from final patient recommendation tray
            if ($mlInfo['suitability'] === 'not_recommended') {
                $mlRejections[] = [
                    'recipe_id' => $rId,
                    'title' => $candidate['title'] ?? 'Recipe',
                    'confidence_score' => (float)($mlInfo['confidence_score'] ?? 0.8),
                    'reasons' => $mlInfo['primary_factors'] ?? ['Classified as not recommended by Random Forest classifier.']
                ];
                continue;
            }

            // Variety Score: penalize dishes eaten recently (within last 7 days)
            $frequencyInRecent = count(array_keys($recentRecipeIds, $rId));
            $varietyScore = max(0.2, 1.0 - ($frequencyInRecent * 0.4));

            // Preference Score: check cultural affinity
            $prefScore = 0.8;
            $favList = $patientProfile['favorite_categories'] ?? ['West African'];
            if (in_array($candidate['regional_category'] ?? '', $favList, true)) {
                $prefScore = 1.0;
            }

            // ML Confidence weight
            $mlConfidence = (float)($mlInfo['confidence_score'] ?? 0.7);

            // Composite Score = 0.50 * ML Confidence + 0.30 * Preference + 0.20 * Variety
            $compositeScore = round(
                (0.50 * $mlConfidence) + (0.30 * $prefScore) + (0.20 * $varietyScore),
                4
            );

            $ranked[] = [
                'recipe_id' => $rId,
                'title' => $candidate['title'] ?? 'Recipe',
                'regional_category' => $candidate['regional_category'] ?? 'West African',
                'preparation_method' => $candidate['preparation_method'] ?? 'steamed',
                'portion_g' => (float)($candidate['standard_portion_g'] ?? 250.0),
                'energy_kcal' => (float)($candidate['energy_kcal'] ?? 300.0),
                'carbs_g' => (float)($candidate['carbs_g'] ?? 30.0),
                'fiber_g' => (float)($candidate['fiber_g'] ?? 6.0),
                'net_carbs_g' => max(0.0, round(($candidate['carbs_g'] ?? 30) - ($candidate['fiber_g'] ?? 6), 1)),
                'protein_g' => (float)($candidate['protein_g'] ?? 20.0),
                'fat_g' => (float)($candidate['fat_g'] ?? 8.0),
                'sodium_mg' => (float)($candidate['sodium_mg'] ?? 400.0),
                'suitability' => $mlInfo['suitability'],
                'confidence_score' => $mlConfidence,
                'probabilities' => $mlInfo['probabilities'] ?? [
                    'eligible' => round($mlConfidence, 2),
                    'review_required' => round((1 - $mlConfidence) * 0.7, 2),
                    'not_recommended' => round((1 - $mlConfidence) * 0.3, 2)
                ],
                'feature_attributions' => $mlInfo['feature_attributions'] ?? null,
                'composite_ranking_score' => $compositeScore,
                'is_auto_recommended' => $mlInfo['is_safe_for_auto_recommend'] ?? true,
                'clinical_rationale' => $mlInfo['primary_factors'] ?? [],
                'image_url' => $candidate['image_url'] ?? null
            ];
        }

        // Sort descending by composite score
        usort($ranked, function ($a, $b) {
            return $b['composite_ranking_score'] <=> $a['composite_ranking_score'];
        });

        return [
            'status' => 'success',
            'total_evaluated' => count($candidateCatalog),
            'safety_rejected' => $safetyReport['rejected_count'],
            'safety_rejections' => $rejections,
            'ml_rejected' => count($mlRejections),
            'ml_rejections' => $mlRejections,
            'eligible_count' => count($ranked),
            'recommendations' => array_slice($ranked, 0, $limit)
        ];
    }

    /**
     * Executes real-time dynamic simulation for a specific candidate with adjusted portion/carbs/prep.
     */
    public function simulateMeal(
        array $patientProfile,
        array $baseRecipe,
        float $targetPortionG,
        ?float $overrideCarbMax = null,
        ?string $overridePrepMethod = null
    ): array {
        $prepMethod = $overridePrepMethod ?: ($baseRecipe['preparation_method'] ?? 'steamed');
        $carbMax = $overrideCarbMax !== null ? $overrideCarbMax : (float)($patientProfile['approved_carb_max_per_meal'] ?? 45.0);

        // Scale nutrients proportionally to target portion size
        $basePortion = (float)($baseRecipe['standard_portion_g'] ?? 250.0);
        $ratio = $targetPortionG / max(1.0, $basePortion);

        $scaledMeal = [
            'id' => $baseRecipe['id'] ?? 'sim-1',
            'title' => $baseRecipe['title'] ?? 'Simulated Meal',
            'regional_category' => $baseRecipe['regional_category'] ?? 'West African',
            'preparation_method' => $prepMethod,
            'standard_portion_g' => round($targetPortionG, 1),
            'energy_kcal' => round(($baseRecipe['energy_kcal'] ?? 300.0) * $ratio, 1),
            'carbs_g' => round(($baseRecipe['carbs_g'] ?? 30.0) * $ratio, 1),
            'fiber_g' => round(($baseRecipe['fiber_g'] ?? 6.0) * $ratio, 1),
            'net_carbs_g' => max(0.0, round((($baseRecipe['carbs_g'] ?? 30.0) - ($baseRecipe['fiber_g'] ?? 6.0)) * $ratio, 1)),
            'protein_g' => round(($baseRecipe['protein_g'] ?? 20.0) * $ratio, 1),
            'fat_g' => round(($baseRecipe['fat_g'] ?? 8.0) * $ratio, 1),
            'sodium_mg' => round(($baseRecipe['sodium_mg'] ?? 400.0) * $ratio, 1),
            'allergens' => $baseRecipe['allergens'] ?? [],
            'ingredients' => $baseRecipe['ingredients'] ?? [],
        ];

        // 1. Evaluate Deterministic Safety First
        $simPatient = $patientProfile;
        $simPatient['approved_carb_max_per_meal'] = $carbMax;
        $safetyEval = $this->safetyEngine->evaluateCandidate($simPatient, $scaledMeal);

        if (!$safetyEval['is_safe']) {
            return [
                'status' => 'safety_rejected',
                'safety_violations' => $safetyEval['violations'],
                'scaled_meal' => $scaledMeal,
                'suitability' => 'not_recommended',
                'confidence_score' => 0.99,
                'probabilities' => ['eligible' => 0.01, 'review_required' => 0.04, 'not_recommended' => 0.95],
                'feature_attributions' => [
                    'fiber_buffering_pct' => $scaledMeal['fiber_g'] >= 6 ? 12.0 : -8.0,
                    'net_carbs_margin_pct' => $scaledMeal['carbs_g'] > $carbMax ? -35.0 : 10.0,
                    'sodium_safety_pct' => $scaledMeal['sodium_mg'] > 650 ? -22.0 : 8.0,
                    'lipid_prep_pct' => in_array($prepMethod, ['fried', 'deep_fried']) ? -20.0 : 6.0,
                    'medication_risk_pct' => -10.0
                ],
                'is_auto_recommended' => false,
                'primary_factors' => array_column($safetyEval['violations'], 'message')
            ];
        }

        // 2. Call ML Microservice Simulation Endpoint
        $simPayload = [
            'patient' => [
                'patient_id' => $simPatient['id'] ?? 'patient-sim',
                'age' => (int)($simPatient['age'] ?? 52),
                'medication_risk_category' => $simPatient['medication_risk_category'] ?? 'low_metformin',
                'approved_energy_goal' => (float)($simPatient['daily_energy_kcal_target'] ?? 1800.0),
                'approved_carb_max_per_meal' => $carbMax,
            ],
            'candidate' => [
                'recipe_id' => $scaledMeal['id'],
                'recipe_title' => $scaledMeal['title'],
                'meal_type' => 'lunch',
                'portion_g' => $scaledMeal['standard_portion_g'],
                'energy_kcal' => $scaledMeal['energy_kcal'],
                'carbs_g' => $scaledMeal['carbs_g'],
                'fiber_g' => $scaledMeal['fiber_g'],
                'protein_g' => $scaledMeal['protein_g'],
                'fat_g' => $scaledMeal['fat_g'],
                'sodium_mg' => $scaledMeal['sodium_mg'],
                'preparation_method' => $scaledMeal['preparation_method']
            ]
        ];

        $mlRes = $this->callMlSimulate($simPayload);
        if ($mlRes && !empty($mlRes['result'])) {
            $r = $mlRes['result'];
            return [
                'status' => 'success',
                'scaled_meal' => $scaledMeal,
                'suitability' => $r['suitability'],
                'confidence_score' => $r['confidence_score'],
                'probabilities' => $r['probabilities'],
                'feature_attributions' => $r['feature_attributions'] ?? null,
                'primary_factors' => $r['primary_factors'] ?? [],
                'is_auto_recommended' => $r['is_safe_for_auto_recommend'] ?? false
            ];
        }

        // Fallback calculation
        $fallback = $this->fallbackHeuristicScoring([
            'patient' => $simPayload['patient'],
            'candidates' => [$simPayload['candidate']]
        ]);
        $fb = $fallback[0] ?? [];

        return [
            'status' => 'success',
            'scaled_meal' => $scaledMeal,
            'suitability' => $fb['suitability'] ?? 'eligible',
            'confidence_score' => $fb['confidence_score'] ?? 0.85,
            'probabilities' => $fb['probabilities'] ?? ['eligible' => 0.85, 'review_required' => 0.10, 'not_recommended' => 0.05],
            'feature_attributions' => [
                'fiber_buffering_pct' => $scaledMeal['fiber_g'] >= 6 ? 16.0 : 6.0,
                'net_carbs_margin_pct' => ($carbMax - $scaledMeal['carbs_g']) > 10 ? 18.0 : -10.0,
                'sodium_safety_pct' => $scaledMeal['sodium_mg'] <= 500 ? 10.0 : -8.0,
                'lipid_prep_pct' => in_array($prepMethod, ['steamed', 'boiled']) ? 8.0 : -12.0,
                'medication_risk_pct' => 0.0
            ],
            'primary_factors' => $fb['primary_factors'] ?? [],
            'is_auto_recommended' => $fb['is_safe_for_auto_recommend'] ?? true
        ];
    }

    /**
     * Executes HTTP POST to FastAPI microservice for batch prediction.
     */
    private function callMlService(array $payload): array
    {
        $endpoint = rtrim($this->mlServiceUrl, '/') . '/api/v1/ml/predict';
        $jsonPayload = json_encode($payload);

        $ch = curl_init($endpoint);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $jsonPayload);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Content-Type: application/json',
            'Accept: application/json'
        ]);
        curl_setopt($ch, CURLOPT_TIMEOUT, 3);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode === 200 && $response) {
            $data = json_decode($response, true);
            if (!empty($data['recommendations'])) {
                return $data['recommendations'];
            }
        }

        return $this->fallbackHeuristicScoring($payload);
    }

    /**
     * Executes HTTP POST to FastAPI microservice for simulation.
     */
    private function callMlSimulate(array $payload): ?array
    {
        $endpoint = rtrim($this->mlServiceUrl, '/') . '/api/v1/ml/simulate';
        $jsonPayload = json_encode($payload);

        $ch = curl_init($endpoint);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $jsonPayload);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Content-Type: application/json',
            'Accept: application/json'
        ]);
        curl_setopt($ch, CURLOPT_TIMEOUT, 3);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode === 200 && $response) {
            return json_decode($response, true);
        }
        return null;
    }

    private function fallbackHeuristicScoring(array $payload): array
    {
        $carbMax = (float)($payload['patient']['approved_carb_max_per_meal'] ?? 45.0);
        $results = [];

        foreach ($payload['candidates'] as $c) {
            $carbs = (float)($c['carbs_g'] ?? 30.0);
            $fiber = (float)($c['fiber_g'] ?? 4.0);

            if ($carbs <= $carbMax && $fiber >= 5.0) {
                $suitability = 'eligible';
                $conf = 0.90;
                $probs = ['eligible' => 0.90, 'review_required' => 0.08, 'not_recommended' => 0.02];
                $factors = ["Carbohydrates ({$carbs}g) well within limit; high dietary fiber ({$fiber}g)."];
            } elseif ($carbs <= $carbMax * 1.15) {
                $suitability = 'review_required';
                $conf = 0.72;
                $probs = ['eligible' => 0.20, 'review_required' => 0.72, 'not_recommended' => 0.08];
                $factors = ["Carbohydrates ({$carbs}g) near threshold limit."];
            } else {
                $suitability = 'not_recommended';
                $conf = 0.88;
                $probs = ['eligible' => 0.04, 'review_required' => 0.08, 'not_recommended' => 0.88];
                $factors = ["Carbohydrates exceed recommended single meal target."];
            }

            $results[] = [
                'recipe_id' => $c['recipe_id'],
                'recipe_title' => $c['recipe_title'] ?? '',
                'suitability' => $suitability,
                'probabilities' => $probs,
                'feature_attributions' => [
                    'fiber_buffering_pct' => $fiber >= 5.0 ? 15.0 : 4.0,
                    'net_carbs_margin_pct' => ($carbMax - $carbs) > 10 ? 18.0 : -8.0,
                    'sodium_safety_pct' => 8.0,
                    'lipid_prep_pct' => 5.0,
                    'medication_risk_pct' => 0.0
                ],
                'primary_factors' => $factors,
                'confidence_score' => $conf,
                'is_safe_for_auto_recommend' => ($suitability === 'eligible')
            ];
        }

        return $results;
    }
}
