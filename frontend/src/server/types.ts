export type UserRole = 'patient' | 'clinician' | 'admin';

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  title?: string | null;
  patient_id?: string | null;
  password_hash: string;
  created_at: string;
}

export interface RecipeRecord {
  id: string;
  title: string;
  regional_category: string;
  meal_type: string;
  preparation_method: string;
  standard_portion_g: number;
  total_yield_g: number;
  energy_kcal: number;
  carbs_g: number;
  fiber_g: number;
  protein_g: number;
  fat_g: number;
  sodium_mg: number;
  allergens: string[];
  ingredients: string[];
  image_url: string;
  instructions: string;
  is_verified: boolean;
  data_source: string;
}

export interface PatientProfileRecord {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  height_cm?: number;
  weight_kg?: number;
  bmi?: number;
  diagnosis_duration?: string;
  timezone: string;
  diabetes_type: string;
  hba1c_latest: number;
  medication_risk_category: string;
  daily_energy_kcal_target: number;
  approved_carb_max_per_meal: number;
  allergens: string[];
  comorbidities: string[];
  has_renal_restriction: boolean;
  favorite_categories: string[];
  assigned_clinician: {
    name: string;
    clinic: string;
    approval_status: string;
  };
}

export interface GlucoseRecord {
  id: string;
  reading_mg_dl: number;
  reading_mmol_l: number;
  context: 'fasting' | 'pre_meal' | 'post_meal_2h' | 'bedtime';
  status: 'IN_TARGET' | 'HYPOGLYCEMIA' | 'CRITICAL_HYPOGLYCEMIA' | 'ELEVATED' | 'SEVERE_HYPERGLYCEMIA';
  is_emergency_escalation: boolean;
  recorded_at: string;
  evaluation?: {
    status: string;
    severity: string;
    is_escalated: boolean;
    value_mg_dl: number;
    value_mmol_l: number;
    alert_title: string;
    action_instructions: string;
    requires_clinician_notify: boolean;
  };
}

export interface MealLogRecord {
  id: string;
  recipe_id: string;
  title: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  portion_g: number;
  energy_kcal: number;
  carbs_g: number;
  fiber_g: number;
  net_carbs_g: number;
  protein_g: number;
  fat_g: number;
  sodium_mg: number;
  image_url: string | null;
  data_source: string;
  logged_at: string;
}

export interface ReminderRecord {
  id: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  time: string;
  is_enabled: boolean;
  snoozed_until: string | null;
  next_trigger_at?: string | null;
}

export interface PlanApprovalRecord {
  status: 'APPROVED' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED';
  by: string | null;
  at: string | null;
  note: string;
}

export interface PatientRecord {
  profile: PatientProfileRecord;
  glucose_readings: GlucoseRecord[];
  meal_logs: MealLogRecord[];
  reminders: ReminderRecord[];
  plan_approval: PlanApprovalRecord;
}

export interface AuditEntryRecord {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail: string;
}

export interface AppState {
  schema_version: number;
  users: StoredUser[];
  recipes: RecipeRecord[];
  patients: Record<string, PatientRecord>;
  audit_log: AuditEntryRecord[];
}
