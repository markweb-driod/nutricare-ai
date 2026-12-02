<?php

namespace App\Database;

/**
 * NutriCare AI - Verified Food & Recipe Dataset
 * Calibrated against FAO/INFOODS 2019 (West Africa) and USDA FoodData Central.
 */
class SeedData
{
    public static function getVerifiedRecipes(): array
    {
        return [
            [
                'id' => 'rec-001',
                'title' => 'Steamed Moi Moi with Fresh Spinach & Fish',
                'regional_category' => 'West African',
                'preparation_method' => 'steamed',
                'standard_portion_g' => 250.0,
                'total_yield_g' => 1000.0,
                'energy_kcal' => 265.0,
                'carbs_g' => 24.5,
                'fiber_g' => 8.2,
                'protein_g' => 22.0,
                'fat_g' => 7.8,
                'sodium_mg' => 340.0,
                'allergens' => ['fish'],
                'ingredients' => ['black-eyed peas', 'flaked mackerel', 'spinach', 'red bell peppers', 'onions', 'olive oil'],
                'image_url' => 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Blend soaked beans with peppers and onions. Gently fold in flaked mackerel and shredded spinach. Steam in ramekins for 45 minutes.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-002',
                'title' => 'Brown Beans Porridge with Steamed Pumpkin Greens',
                'regional_category' => 'West African',
                'preparation_method' => 'boiled',
                'standard_portion_g' => 280.0,
                'total_yield_g' => 1200.0,
                'energy_kcal' => 290.0,
                'carbs_g' => 37.0,
                'fiber_g' => 9.8,
                'protein_g' => 17.5,
                'fat_g' => 5.5,
                'sodium_mg' => 380.0,
                'allergens' => [],
                'ingredients' => ['honey beans (oloyin)', 'ugwu (pumpkin greens)', 'onions', 'habanero', 'crayfish'],
                'image_url' => 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Slow-cook brown honey beans until soft. Stir in ground crayfish and peppers. Top with wilted ugwu leaves in the final 5 minutes.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-003',
                'title' => 'Okra Soup with Grilled Tilapia & Controlled Eba (Cassava)',
                'regional_category' => 'West African',
                'preparation_method' => 'boiled',
                'standard_portion_g' => 300.0,
                'total_yield_g' => 1200.0,
                'energy_kcal' => 335.0,
                'carbs_g' => 33.0,
                'fiber_g' => 7.2,
                'protein_g' => 27.0,
                'fat_g' => 9.5,
                'sodium_mg' => 450.0,
                'allergens' => ['fish'],
                'ingredients' => ['fresh diced okra', 'grilled tilapia fillet', 'garri (yellow cassava)', 'bitterleaf', 'crayfish'],
                'image_url' => 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Lightly simmer freshly cut okra with fish stock and crayfish. Pair with a measured 80g portion of eba.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-004',
                'title' => 'Edikang Ikong (Waterleaf & Fluted Pumpkin) with Tender Beef',
                'regional_category' => 'West African',
                'preparation_method' => 'boiled',
                'standard_portion_g' => 260.0,
                'total_yield_g' => 1100.0,
                'energy_kcal' => 280.0,
                'carbs_g' => 12.0,
                'fiber_g' => 6.5,
                'protein_g' => 31.0,
                'fat_g' => 11.0,
                'sodium_mg' => 420.0,
                'allergens' => [],
                'ingredients' => ['waterleaf', 'ugwu', 'lean beef', 'dry fish', 'scotch bonnet'],
                'image_url' => 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Steam waterleaf to reduce liquid, then add shredded ugwu and lean poached beef cuts.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-005',
                'title' => 'Rolled Oats with Roasted Walnuts, Flaxseed & Berries',
                'regional_category' => 'Continental',
                'preparation_method' => 'boiled',
                'standard_portion_g' => 240.0,
                'total_yield_g' => 500.0,
                'energy_kcal' => 245.0,
                'carbs_g' => 28.0,
                'fiber_g' => 7.5,
                'protein_g' => 10.5,
                'fat_g' => 8.2,
                'sodium_mg' => 95.0,
                'allergens' => ['tree_nuts'],
                'ingredients' => ['rolled oats', 'flaxseed meal', 'walnuts', 'fresh blueberries', 'cinnamon'],
                'image_url' => 'https://images.unsplash.com/photo-1517673400267-0251440c45dc?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Cook rolled oats in water with cinnamon. Top with ground flaxseed and crushed walnuts.',
                'is_verified' => true,
                'data_source' => 'USDA_FDC'
            ],
            [
                'id' => 'rec-006',
                'title' => 'Grilled Herb Chicken Breast with Steamed Broccoli & Quinoa',
                'regional_category' => 'Continental',
                'preparation_method' => 'grilled',
                'standard_portion_g' => 270.0,
                'total_yield_g' => 600.0,
                'energy_kcal' => 310.0,
                'carbs_g' => 22.0,
                'fiber_g' => 5.8,
                'protein_g' => 36.0,
                'fat_g' => 6.5,
                'sodium_mg' => 280.0,
                'allergens' => [],
                'ingredients' => ['boneless chicken breast', 'broccoli florets', 'quinoa', 'garlic', 'olive oil'],
                'image_url' => 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Grill herb-marinated chicken breast. Serve alongside steamed tender broccoli and cooked quinoa.',
                'is_verified' => true,
                'data_source' => 'USDA_FDC'
            ],
            [
                'id' => 'rec-007',
                'title' => 'Deep-Fried Plantain (Dodo) with Palm Oil Stew & Fried Beef',
                'regional_category' => 'West African',
                'meal_type' => 'dinner',
                'preparation_method' => 'deep_fried',
                'standard_portion_g' => 340.0,
                'total_yield_g' => 800.0,
                'energy_kcal' => 580.0,
                'carbs_g' => 74.0,
                'fiber_g' => 2.1,
                'protein_g' => 14.0,
                'fat_g' => 28.0,
                'sodium_mg' => 890.0,
                'allergens' => [],
                'ingredients' => ['ripe plantain', 'vegetable oil', 'beef', 'tomato paste', 'palm oil'],
                'image_url' => 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Deep fry ripe sliced plantains and seasoned beef cubes in vegetable oil.',
                'is_verified' => false,
                'data_source' => 'GENERAL_COMMUNITY'
            ],
            [
                'id' => 'rec-008',
                'title' => 'Millet Pap (Akamu) with Chia Seeds & Boiled Egg Whites',
                'regional_category' => 'West African',
                'meal_type' => 'breakfast',
                'preparation_method' => 'boiled',
                'standard_portion_g' => 260.0,
                'total_yield_g' => 520.0,
                'energy_kcal' => 235.0,
                'carbs_g' => 29.0,
                'fiber_g' => 6.4,
                'protein_g' => 15.0,
                'fat_g' => 5.0,
                'sodium_mg' => 180.0,
                'allergens' => ['eggs'],
                'ingredients' => ['fermented millet paste', 'chia seeds', 'egg whites', 'cinnamon'],
                'image_url' => 'https://images.unsplash.com/photo-1495214783159-3503fd1b572d?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Whisk smooth millet paste into simmering water until thick. Stir in chia seeds and pair with poached egg whites.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-009',
                'title' => 'Garden Egg & Spinach Stew with Steamed Unripe Plantain',
                'regional_category' => 'West African',
                'meal_type' => 'dinner',
                'preparation_method' => 'steamed',
                'standard_portion_g' => 270.0,
                'total_yield_g' => 1000.0,
                'energy_kcal' => 295.0,
                'carbs_g' => 32.0,
                'fiber_g' => 8.5,
                'protein_g' => 19.0,
                'fat_g' => 8.0,
                'sodium_mg' => 310.0,
                'allergens' => [],
                'ingredients' => ['garden eggs (african eggplant)', 'unripe green plantain', 'spinach', 'chicken breast', 'onions'],
                'image_url' => 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Boil diced green plantain lightly. Simmer garden eggs with tomatoes, shredded chicken, and spinach.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-010',
                'title' => 'Lentil & Roasted Bell Pepper Bowl with Steamed Kale',
                'regional_category' => 'Continental',
                'meal_type' => 'lunch',
                'preparation_method' => 'boiled',
                'standard_portion_g' => 260.0,
                'total_yield_g' => 800.0,
                'energy_kcal' => 275.0,
                'carbs_g' => 31.0,
                'fiber_g' => 10.4,
                'protein_g' => 18.5,
                'fat_g' => 6.0,
                'sodium_mg' => 240.0,
                'allergens' => [],
                'ingredients' => ['brown lentils', 'red bell pepper', 'kale', 'garlic', 'olive oil'],
                'image_url' => 'https://images.unsplash.com/photo-1543339308-43e59d6b73a6?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Simmer brown lentils with garlic and herbs. Toss with roasted bell peppers and steamed kale.',
                'is_verified' => true,
                'data_source' => 'USDA_FDC'
            ],
            [
                'id' => 'rec-011',
                'title' => 'Catfish Pepper Soup with Steamed Vegetables',
                'regional_category' => 'West African',
                'meal_type' => 'dinner',
                'preparation_method' => 'boiled',
                'standard_portion_g' => 280.0,
                'total_yield_g' => 900.0,
                'energy_kcal' => 225.0,
                'carbs_g' => 9.0,
                'fiber_g' => 4.5,
                'protein_g' => 34.0,
                'fat_g' => 6.2,
                'sodium_mg' => 310.0,
                'allergens' => ['fish'],
                'ingredients' => ['fresh catfish steaks', 'scent leaf', 'uziza leaf', 'calabash nutmeg', 'green beans'],
                'image_url' => 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Simmer cleaned catfish in aromatic pepper soup spices with green beans and scent leaf for 18 minutes.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-012',
                'title' => 'Spiced Egg & Avocado Leafy Salad Bowl',
                'regional_category' => 'Continental',
                'meal_type' => 'breakfast',
                'preparation_method' => 'boiled',
                'standard_portion_g' => 240.0,
                'total_yield_g' => 480.0,
                'energy_kcal' => 260.0,
                'carbs_g' => 11.0,
                'fiber_g' => 7.0,
                'protein_g' => 21.0,
                'fat_g' => 14.0,
                'sodium_mg' => 210.0,
                'allergens' => ['eggs'],
                'ingredients' => ['boiled eggs', 'avocado', 'baby spinach', 'cherry tomatoes', 'cucumber'],
                'image_url' => 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Slice hard-boiled eggs over fresh spinach, cucumber, tomatoes, and measured avocado.',
                'is_verified' => true,
                'data_source' => 'USDA_FDC'
            ],
            [
                'id' => 'rec-013',
                'title' => 'Baked Chicken & Cauliflower Rice with Ugwu Greens',
                'regional_category' => 'West African',
                'meal_type' => 'lunch',
                'preparation_method' => 'baked',
                'standard_portion_g' => 260.0,
                'total_yield_g' => 750.0,
                'energy_kcal' => 255.0,
                'carbs_g' => 14.0,
                'fiber_g' => 6.8,
                'protein_g' => 33.0,
                'fat_g' => 7.0,
                'sodium_mg' => 290.0,
                'allergens' => [],
                'ingredients' => ['skinless chicken breast', 'cauliflower rice', 'ugwu greens', 'ginger', 'garlic'],
                'image_url' => 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Bake herb-seasoned chicken breast; serve over lightly steamed riced cauliflower and wilted ugwu.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-014',
                'title' => 'Steamed Tofu & Garden Egg Stir-Stew',
                'regional_category' => 'West African',
                'meal_type' => 'dinner',
                'preparation_method' => 'steamed',
                'standard_portion_g' => 250.0,
                'total_yield_g' => 700.0,
                'energy_kcal' => 235.0,
                'carbs_g' => 15.5,
                'fiber_g' => 7.6,
                'protein_g' => 22.0,
                'fat_g' => 8.5,
                'sodium_mg' => 260.0,
                'allergens' => ['soy'],
                'ingredients' => ['firm tofu', 'garden eggs', 'bell peppers', 'spinach', 'onions'],
                'image_url' => 'https://images.unsplash.com/photo-1546069901-d5bfd2cbfb1f?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Steam diced firm tofu with crushed garden eggs, sweet peppers, and spinach.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-015',
                'title' => 'Portioned Ofada Brown Rice with Ayamase & Lean Beef',
                'regional_category' => 'West African',
                'meal_type' => 'lunch',
                'preparation_method' => 'boiled',
                'standard_portion_g' => 310.0,
                'total_yield_g' => 1100.0,
                'energy_kcal' => 395.0,
                'carbs_g' => 43.0,
                'fiber_g' => 6.9,
                'protein_g' => 26.0,
                'fat_g' => 12.0,
                'sodium_mg' => 430.0,
                'allergens' => [],
                'ingredients' => ['unpolished ofada brown rice', 'green bell peppers', 'locust beans (iru)', 'lean beef'],
                'image_url' => 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Measure 150g cooked unpolished Ofada rice and top with low-oil green pepper ayamase sauce and lean beef.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-016',
                'title' => 'Whole Wheat Swallow (Amala) with Ewedu & Grilled Turkey',
                'regional_category' => 'West African',
                'meal_type' => 'dinner',
                'preparation_method' => 'boiled',
                'standard_portion_g' => 320.0,
                'total_yield_g' => 1000.0,
                'energy_kcal' => 405.0,
                'carbs_g' => 45.0,
                'fiber_g' => 7.4,
                'protein_g' => 28.0,
                'fat_g' => 10.5,
                'sodium_mg' => 410.0,
                'allergens' => ['gluten'],
                'ingredients' => ['whole wheat flour', 'jute leaves (ewedu)', 'locust beans', 'grilled turkey'],
                'image_url' => 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Prepare measured whole wheat swallow; serve with simmered ewedu leaves and grilled skinless turkey.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-017',
                'title' => 'Roasted Unripe Plantain (Boli) with Grilled Mackerel',
                'regional_category' => 'West African',
                'meal_type' => 'lunch',
                'preparation_method' => 'grilled',
                'standard_portion_g' => 290.0,
                'total_yield_g' => 800.0,
                'energy_kcal' => 355.0,
                'carbs_g' => 41.0,
                'fiber_g' => 5.6,
                'protein_g' => 24.0,
                'fat_g' => 9.5,
                'sodium_mg' => 350.0,
                'allergens' => ['fish'],
                'ingredients' => ['semi-ripe plantain', 'atlantic mackerel', 'scotch bonnet', 'onions'],
                'image_url' => 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Char-grill measured plantain slices alongside herb-rubbed mackerel and fresh tomato pepper salsa.',
                'is_verified' => true,
                'data_source' => 'FAO_INFOODS_2019_WAFCT'
            ],
            [
                'id' => 'rec-018',
                'title' => 'Baked Sweet Potato & Herb Turkey Medallions with Green Beans',
                'regional_category' => 'Continental',
                'meal_type' => 'dinner',
                'preparation_method' => 'baked',
                'standard_portion_g' => 300.0,
                'total_yield_g' => 900.0,
                'energy_kcal' => 380.0,
                'carbs_g' => 42.0,
                'fiber_g' => 6.5,
                'protein_g' => 29.0,
                'fat_g' => 8.0,
                'sodium_mg' => 290.0,
                'allergens' => [],
                'ingredients' => ['sweet potato', 'turkey breast medallions', 'green beans', 'rosemary', 'olive oil'],
                'image_url' => 'https://images.unsplash.com/photo-1432139555190-58524dae6a55?auto=format&fit=crop&w=600&q=80',
                'instructions' => 'Roast measured sweet potato cubes and turkey medallions; pair with steamed crisp green beans.',
                'is_verified' => true,
                'data_source' => 'USDA_FDC'
            ]
        ];
    }

    /**
     * Demo login accounts. Passwords are hashed at seed time; plain values are
     * documented in README/start scripts for demo use only.
     */
    public static function getDemoUsers(): array
    {
        return [
            ['id' => 'usr-pat-001', 'email' => 'alex.adeyemi@example.com', 'name' => 'Alex Adeyemi', 'role' => 'patient', 'patient_id' => 'pat-001', 'password' => 'patient123'],
            ['id' => 'usr-pat-002', 'email' => 'grace.okafor@example.com', 'name' => 'Grace Okafor', 'role' => 'patient', 'patient_id' => 'pat-002', 'password' => 'patient123'],
            ['id' => 'usr-cln-001', 'email' => 'dr.balogun@nutricare.clinic', 'name' => 'Dr. Kemi Balogun', 'role' => 'clinician', 'title' => 'RD, CDE', 'password' => 'clinician123'],
            ['id' => 'usr-adm-001', 'email' => 'admin@nutricare.ai', 'name' => 'System Administrator', 'role' => 'admin', 'password' => 'admin123'],
        ];
    }

    public static function defaultReminders(array $times = []): array
    {
        $times = array_merge(['breakfast' => '07:30', 'lunch' => '12:30', 'dinner' => '19:00'], $times);
        $out = [];
        foreach ($times as $meal => $time) {
            $out[] = ['id' => 'rem-' . bin2hex(random_bytes(4)), 'meal_type' => $meal, 'time' => $time, 'is_enabled' => true, 'snoozed_until' => null];
        }
        return $out;
    }

    /** Builds a complete v2 state document with timestamps relative to today. */
    public static function buildInitialState(): array
    {
        $today = date('Y-m-d');
        $yesterday = date('Y-m-d', strtotime('-1 day'));
        $recipes = self::getVerifiedRecipes();
        $byId = [];
        foreach ($recipes as $r) {
            $byId[$r['id']] = $r;
        }
        $log = function (string $recipeId, string $mealType, string $at) use ($byId) {
            $r = $byId[$recipeId];
            return [
                'id' => 'log-' . bin2hex(random_bytes(4)),
                'recipe_id' => $recipeId,
                'title' => $r['title'],
                'meal_type' => $mealType,
                'portion_g' => $r['standard_portion_g'],
                'energy_kcal' => $r['energy_kcal'],
                'carbs_g' => $r['carbs_g'],
                'fiber_g' => $r['fiber_g'],
                'net_carbs_g' => round(max(0, $r['carbs_g'] - $r['fiber_g']), 1),
                'protein_g' => $r['protein_g'],
                'fat_g' => $r['fat_g'],
                'sodium_mg' => $r['sodium_mg'],
                'image_url' => $r['image_url'],
                'data_source' => $r['data_source'],
                'logged_at' => $at,
            ];
        };
        $reading = function (float $mg, string $ctx, string $status, string $at, bool $esc = false) {
            return [
                'id' => 'gluc-' . bin2hex(random_bytes(4)),
                'reading_mg_dl' => $mg,
                'reading_mmol_l' => round($mg / 18.0182, 2),
                'context' => $ctx,
                'status' => $status,
                'is_emergency_escalation' => $esc,
                'recorded_at' => $at,
            ];
        };

        $alex = self::getDefaultPatientProfile();
        $grace = array_merge(self::getDefaultPatientProfile(), [
            'id' => 'pat-002',
            'user_id' => 'usr-pat-002',
            'first_name' => 'Grace',
            'last_name' => 'Okafor',
            'age' => 61,
            'gender' => 'female',
            'height_cm' => 162.0,
            'weight_kg' => 74.0,
            'bmi' => 28.2,
            'diagnosis_duration' => '5_to_10_years',
            'hba1c_latest' => 8.2,
            'medication_risk_category' => 'high_insulin',
            'daily_energy_kcal_target' => 1600.0,
            'approved_carb_max_per_meal' => 40.0,
            'allergens' => ['fish'],
            'comorbidities' => ['hypertension', 'ckd'],
            'has_renal_restriction' => true,
        ]);
        $grace['assigned_clinician']['approval_status'] = 'PENDING_REVIEW';

        $users = [];
        foreach (self::getDemoUsers() as $u) {
            $u['password_hash'] = password_hash($u['password'], PASSWORD_DEFAULT);
            unset($u['password']);
            $u['created_at'] = date('Y-m-d H:i:s');
            $users[] = $u;
        }

        return [
            'schema_version' => 4,
            'users' => $users,
            'recipes' => $recipes,
            'patients' => [
                'pat-001' => [
                    'profile' => $alex,
                    'glucose_readings' => [
                        $reading(142.0, 'post_meal_2h', 'IN_TARGET', "$yesterday 14:10:00"),
                        $reading(118.0, 'fasting', 'IN_TARGET', "$today 07:45:00"),
                    ],
                    'meal_logs' => [
                        $log('rec-002', 'lunch', "$yesterday 12:40:00"),
                        $log('rec-001', 'breakfast', "$today 08:00:00"),
                    ],
                    'reminders' => self::defaultReminders(),
                    'plan_approval' => ['status' => 'APPROVED', 'by' => 'Dr. Kemi Balogun', 'at' => "$yesterday 16:00:00", 'note' => ''],
                ],
                'pat-002' => [
                    'profile' => $grace,
                    'glucose_readings' => [
                        $reading(212.0, 'post_meal_2h', 'ELEVATED', "$yesterday 15:00:00"),
                        $reading(64.0, 'fasting', 'HYPOGLYCEMIA', "$today 06:50:00", true),
                    ],
                    'meal_logs' => [
                        $log('rec-004', 'dinner', "$yesterday 19:15:00"),
                    ],
                    'reminders' => self::defaultReminders(['breakfast' => '07:00', 'lunch' => '13:00', 'dinner' => '18:30']),
                    'plan_approval' => ['status' => 'PENDING_REVIEW', 'by' => null, 'at' => null, 'note' => ''],
                ],
            ],
            'audit_log' => [[
                'id' => 'aud-seed',
                'at' => date('Y-m-d H:i:s'),
                'actor' => 'system',
                'action' => 'STATE_SEEDED',
                'detail' => 'Initial demo dataset created',
            ]],
        ];
    }

    public static function getDefaultPatientProfile(): array
    {
        return [
            'id' => 'pat-001',
            'user_id' => 'usr-pat-001',
            'first_name' => 'Alex',
            'last_name' => 'Adeyemi',
            'age' => 52,
            'gender' => 'male',
            'height_cm' => 175.0,
            'weight_kg' => 82.0,
            'bmi' => 26.8,
            'diagnosis_duration' => '1_to_5_years',
            'timezone' => 'Africa/Lagos',
            'diabetes_type' => 'type_2',
            'hba1c_latest' => 6.9,
            'medication_risk_category' => 'low_metformin',
            'daily_energy_kcal_target' => 1800.0,
            'approved_carb_max_per_meal' => 45.0,
            'allergens' => ['tree_nuts'], // Allergic to tree nuts (walnuts, etc.)
            'comorbidities' => ['hypertension'],
            'has_renal_restriction' => false,
            'favorite_categories' => ['West African'],
            'assigned_clinician' => [
                'name' => 'Dr. Kemi Balogun, RD, CDE',
                'clinic' => 'Metabolic Health & Endocrine Clinic',
                'approval_status' => 'APPROVED'
            ]
        ];
    }
}
