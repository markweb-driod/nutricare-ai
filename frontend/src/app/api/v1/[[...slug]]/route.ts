import { NextRequest, NextResponse } from 'next/server';
import { extractBearerToken, hashPassword, issueToken, verifyPassword, verifyToken } from '../../../../server/auth';
import {
  HybridRecommendationService,
  calculateSnoozeTimestamp,
  deriveClinicalTargets,
  evaluateGlucoseReading,
  formatNowInTz,
  isValidTimeZone,
  patientSummary,
  remindersWithNext,
} from '../../../../server/clinicalServices';
import { getMlHealth, getModelInfo } from '../../../../server/mlEngine';
import { DeterministicSafetyEngine } from '../../../../server/safetyEngine';
import { defaultReminders, formatServerDateTime, getDefaultPatientProfile } from '../../../../server/seedData';
import { appendAudit, loadState, newId, saveState } from '../../../../server/stateStore';
import type { AppState, StoredUser, UserRole } from '../../../../server/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DIABETES_TYPES = ['type_1', 'type_2', 'gestational', 'prediabetes'];
const MEDICATION_CATEGORIES = ['low_metformin', 'moderate_sulfonylurea', 'high_insulin'];
const ALLERGENS = ['tree_nuts', 'peanuts', 'fish', 'shellfish', 'dairy', 'eggs', 'gluten', 'soy', 'sesame'];
const COMORBIDITIES = ['hypertension', 'ckd', 'dyslipidemia', 'obesity'];
const CATEGORIES = ['West African', 'Continental'];
const GENDERS = ['male', 'female', 'other'];
const GLUCOSE_CONTEXTS = ['fasting', 'pre_meal', 'post_meal_2h', 'bedtime'];
const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const DIAGNOSIS_DURATIONS = ['newly_diagnosed', '1_to_5_years', '5_to_10_years', 'over_10_years'];

class HttpError extends Error {
  status: number;
  errors: Record<string, string>;
  constructor(status: number, message: string, errors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

function vNumber(
  body: Record<string, any>,
  key: string,
  min: number,
  max: number,
  errors: Record<string, string>,
  required = true,
): number | null {
  const val = body[key];
  if (val === undefined || val === null || val === '') {
    if (required) errors[key] = 'Required';
    return null;
  }
  const n = Number(val);
  if (Number.isNaN(n) || typeof val === 'boolean') {
    errors[key] = 'Must be a number';
    return null;
  }
  if (n < min || n > max) {
    errors[key] = `Must be between ${min} and ${max}`;
    return null;
  }
  return n;
}

function vEnum(
  body: Record<string, any>,
  key: string,
  allowed: string[],
  errors: Record<string, string>,
  required = true,
): string | null {
  const val = body[key];
  if (val === undefined || val === null || val === '') {
    if (required) errors[key] = 'Required';
    return null;
  }
  if (typeof val !== 'string' || !allowed.includes(val)) {
    errors[key] = `Must be one of: ${allowed.join(', ')}`;
    return null;
  }
  return val;
}

function vList(
  body: Record<string, any>,
  key: string,
  allowed: string[],
  errors: Record<string, string>,
): string[] | null {
  if (!(key in body)) return null;
  const val = body[key];
  if (!Array.isArray(val)) {
    errors[key] = 'Must be a list';
    return null;
  }
  const bad = val.filter(v => !allowed.includes(v));
  if (bad.length > 0) {
    errors[key] = `Unknown values: ${bad.join(', ')}`;
    return null;
  }
  return Array.from(new Set(val));
}

function vString(
  body: Record<string, any>,
  key: string,
  min: number,
  max: number,
  errors: Record<string, string>,
  required = true,
): string | null {
  const val = typeof body[key] === 'string' ? body[key].trim() : '';
  if (!val) {
    if (required) errors[key] = 'Required';
    return null;
  }
  if (val.length < min || val.length > max) {
    errors[key] = `Must be ${min}-${max} characters`;
    return null;
  }
  return val;
}

function vTime(
  body: Record<string, any>,
  key: string,
  errors: Record<string, string>,
  required = true,
): string | null {
  const val = body[key];
  if (val === undefined || val === null || val === '') {
    if (required) errors[key] = 'Required';
    return null;
  }
  if (typeof val !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(val)) {
    errors[key] = 'Must be HH:MM (24h)';
    return null;
  }
  return val;
}

function validateProfileFields(body: Record<string, any>, errors: Record<string, string>, requireAll = false) {
  const out: Record<string, any> = {};
  const r = requireAll;
  let v: any;
  if ((v = vString(body, 'first_name', 1, 60, errors, r)) !== null) out.first_name = v;
  if ((v = vString(body, 'last_name', 1, 60, errors, r)) !== null) out.last_name = v;
  if ((v = vNumber(body, 'age', 18, 120, errors, r)) !== null) out.age = Math.trunc(v);
  if ((v = vEnum(body, 'gender', GENDERS, errors, r)) !== null) out.gender = v;
  if ((v = vNumber(body, 'height_cm', 80, 250, errors, false)) !== null) out.height_cm = Math.round(v * 10) / 10;
  if ((v = vNumber(body, 'weight_kg', 30, 300, errors, false)) !== null) out.weight_kg = Math.round(v * 10) / 10;
  if (out.height_cm && out.weight_kg) {
    out.bmi = Math.round((out.weight_kg / Math.pow(out.height_cm / 100, 2)) * 10) / 10;
  } else if ((v = vNumber(body, 'bmi', 10, 80, errors, false)) !== null) {
    out.bmi = Math.round(v * 10) / 10;
  }
  if ((v = vEnum(body, 'diagnosis_duration', DIAGNOSIS_DURATIONS, errors, false)) !== null) {
    out.diagnosis_duration = v;
  }
  if ((v = vEnum(body, 'diabetes_type', DIABETES_TYPES, errors, r)) !== null) out.diabetes_type = v;
  if ((v = vNumber(body, 'hba1c_latest', 3, 20, errors, r)) !== null) out.hba1c_latest = Math.round(v * 10) / 10;
  if ((v = vEnum(body, 'medication_risk_category', MEDICATION_CATEGORIES, errors, r)) !== null) {
    out.medication_risk_category = v;
  }
  if ((v = vList(body, 'allergens', ALLERGENS, errors)) !== null) out.allergens = v;
  if ((v = vList(body, 'comorbidities', COMORBIDITIES, errors)) !== null) {
    out.comorbidities = v;
    out.has_renal_restriction = v.includes('ckd');
  }
  if ((v = vList(body, 'favorite_categories', CATEGORIES, errors)) !== null) out.favorite_categories = v;
  if ('timezone' in body) {
    if (typeof body.timezone === 'string' && isValidTimeZone(body.timezone)) {
      out.timezone = body.timezone;
    } else {
      errors.timezone = 'Unknown timezone';
    }
  }
  return out;
}

function publicUser(u: StoredUser) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    title: u.title ?? null,
    patient_id: u.patient_id ?? null,
  };
}

function findUser(state: AppState, field: 'id' | 'email', val: string): StoredUser | null {
  const lower = val.toLowerCase();
  return state.users.find(u => String(u[field] ?? '').toLowerCase() === lower) ?? null;
}

function requireUser(req: NextRequest, state: AppState, roles: UserRole[] = []): StoredUser {
  const token = extractBearerToken(req.headers.get('authorization'));
  const claims = token ? verifyToken(token) : null;
  if (!claims) throw new HttpError(401, 'Authentication required');
  const user = findUser(state, 'id', claims.sub);
  if (!user) throw new HttpError(401, 'Account no longer exists');
  if (roles.length > 0 && !roles.includes(user.role)) {
    throw new HttpError(403, 'You do not have permission for this action');
  }
  return user;
}

function resolvePatientId(req: NextRequest, state: AppState, user: StoredUser): string {
  let pid = '';
  if (user.role === 'patient') {
    pid = user.patient_id || '';
  } else {
    pid = req.nextUrl.searchParams.get('patient_id') || '';
    if (!pid) throw new HttpError(400, 'patient_id query parameter is required for staff accounts');
  }
  if (!state.patients[pid]) throw new HttpError(404, 'Patient not found');
  return pid;
}

async function parseJsonBody(req: NextRequest): Promise<Record<string, any>> {
  const raw = await req.text();
  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new HttpError(400, 'Request body must be valid JSON');
    }
    return parsed;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, 'Request body must be valid JSON');
  }
}

async function handleRequest(req: NextRequest, context: { params: { slug?: string[] } }) {
  const slug = context.params?.slug ?? [];
  const routePath = '/' + slug.join('/');
  const method = req.method.toUpperCase();

  if (routePath === '/health' && method === 'GET') {
    return NextResponse.json({
      status: 'healthy',
      app: 'NutriCare AI Serverless API Engine',
      version: '2.1.0-vercel',
      timestamp: new Date().toISOString(),
    });
  }

  const body = ['POST', 'PATCH', 'PUT'].includes(method) ? await parseJsonBody(req) : {};
  const state = await loadState();

  // ---- Auth
  if (routePath === '/auth/login' && method === 'POST') {
    const errors: Record<string, string> = {};
    const email = vString(body, 'email', 3, 190, errors);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) errors.password = 'Required';
    if (Object.keys(errors).length) throw new HttpError(422, 'Please fill in all fields', errors);

    const user = findUser(state, 'email', email!);
    if (!user || !verifyPassword(password, user.password_hash)) {
      appendAudit(state, email || 'unknown', 'LOGIN_FAILED');
      await saveState(state);
      throw new HttpError(401, 'Incorrect email or password');
    }
    appendAudit(state, user.email, 'LOGIN');
    await saveState(state);
    return NextResponse.json({ status: 'success', token: issueToken(user), user: publicUser(user) });
  }

  if (routePath === '/auth/register' && method === 'POST') {
    const errors: Record<string, string> = {};
    const email = vString(body, 'email', 3, 190, errors);
    if (email && !/^\S+@\S+\.\S+$/.test(email)) errors.email = 'Invalid email address';
    const password = typeof body.password === 'string' ? body.password : '';
    if (password.length < 8) errors.password = 'Must be at least 8 characters';

    const profileIn = body.profile && typeof body.profile === 'object' ? { ...body.profile } : {};
    if (profileIn.timezone && !isValidTimeZone(String(profileIn.timezone))) {
      delete profileIn.timezone;
    }
    const profile = validateProfileFields(profileIn, errors, true);

    const remIn = body.reminders && typeof body.reminders === 'object' ? body.reminders : {};
    const times: Partial<Record<'breakfast' | 'lunch' | 'dinner', string>> = {};
    for (const meal of ['breakfast', 'lunch', 'dinner'] as const) {
      const t = vTime(remIn, meal, errors, false);
      if (t !== null) times[meal] = t;
    }

    if (Object.keys(errors).length) throw new HttpError(422, 'Please correct the highlighted fields', errors);
    if (findUser(state, 'email', email!)) throw new HttpError(409, 'An account with this email already exists');

    const pid = newId('pat');
    const uid = newId('usr');
    const derived = deriveClinicalTargets(profile);

    const fullProfile = {
      ...getDefaultPatientProfile(),
      allergens: [],
      comorbidities: [],
      favorite_categories: ['West African', 'Continental'],
      has_renal_restriction: false,
      ...derived,
      ...profile,
      id: pid,
      user_id: uid,
      assigned_clinician: {
        name: 'Dr. Kemi Balogun, RD, CDE',
        clinic: 'Metabolic Health & Endocrine Clinic',
        approval_status: 'PENDING_REVIEW',
      },
    };

    const user: StoredUser = {
      id: uid,
      email: email!.toLowerCase(),
      name: `${profile.first_name} ${profile.last_name}`,
      role: 'patient',
      patient_id: pid,
      password_hash: hashPassword(password),
      created_at: formatServerDateTime(),
    };

    state.users.push(user);
    state.patients[pid] = {
      profile: fullProfile,
      glucose_readings: [],
      meal_logs: [],
      reminders: defaultReminders(times),
      plan_approval: { status: 'PENDING_REVIEW', by: null, at: null, note: '' },
    };
    appendAudit(state, user.email, 'REGISTER', `Patient ${pid} created`);
    await saveState(state);

    return NextResponse.json(
      { status: 'success', token: issueToken(user), user: publicUser(user) },
      { status: 201 },
    );
  }

  if (routePath === '/auth/me' && method === 'GET') {
    const user = requireUser(req, state);
    return NextResponse.json({ status: 'success', user: publicUser(user) });
  }

  // ---- Recipes
  if (routePath === '/recipes' && method === 'GET') {
    requireUser(req, state);
    return NextResponse.json({ status: 'success', count: state.recipes.length, data: state.recipes });
  }
  const recipeMatch = routePath.match(/^\/recipes\/([a-zA-Z0-9_-]+)$/);
  if (recipeMatch && method === 'GET') {
    requireUser(req, state);
    const recipe = state.recipes.find(r => r.id === recipeMatch[1]);
    if (!recipe) throw new HttpError(404, 'Recipe not found');
    return NextResponse.json({ status: 'success', data: recipe });
  }

  // ---- Patient profile
  if (routePath === '/patient/profile' && method === 'GET') {
    const pid = resolvePatientId(req, state, requireUser(req, state));
    const rec = state.patients[pid];
    return NextResponse.json({ status: 'success', data: { ...rec.profile, plan_approval: rec.plan_approval } });
  }

  if (routePath === '/patient/profile' && method === 'PATCH') {
    const user = requireUser(req, state, ['patient']);
    const pid = resolvePatientId(req, state, user);
    const errors: Record<string, string> = {};
    const changes = validateProfileFields(body, errors, false);
    if (Object.keys(errors).length) throw new HttpError(422, 'Please correct the highlighted fields', errors);
    if (Object.keys(changes).length === 0) throw new HttpError(422, 'No editable fields supplied');

    const before = state.patients[pid].profile;
    const merged = { ...before, ...changes };
    if ((changes.height_cm !== undefined || changes.weight_kg !== undefined) && merged.height_cm && merged.weight_kg) {
      merged.bmi = Math.round((merged.weight_kg / Math.pow(merged.height_cm / 100, 2)) * 10) / 10;
    }
    state.patients[pid].profile = merged;

    const clinical = ['diabetes_type', 'medication_risk_category', 'allergens', 'comorbidities', 'hba1c_latest'] as const;
    for (const f of clinical) {
      if (f in changes && JSON.stringify((changes as any)[f]) !== JSON.stringify((before as any)[f])) {
        state.patients[pid].plan_approval = {
          status: 'PENDING_REVIEW',
          by: null,
          at: null,
          note: 'Patient updated clinical profile',
        };
        state.patients[pid].profile.assigned_clinician.approval_status = 'PENDING_REVIEW';
        break;
      }
    }
    appendAudit(state, user.email, 'PROFILE_UPDATED', Object.keys(changes).join(', '));
    await saveState(state);
    const rec = state.patients[pid];
    return NextResponse.json({ status: 'success', data: { ...rec.profile, plan_approval: rec.plan_approval } });
  }

  // ---- Recommendations
  if (routePath === '/recommendations/generate' && method === 'POST') {
    const pid = resolvePatientId(req, state, requireUser(req, state));
    const rec = state.patients[pid];
    const svc = new HybridRecommendationService();
    return NextResponse.json(svc.generateRecommendations(rec.profile, state.recipes, rec.meal_logs, 6));
  }

  if (routePath === '/recommendations/simulate' && method === 'POST') {
    const pid = resolvePatientId(req, state, requireUser(req, state));
    const rec = state.patients[pid];
    const recipeId = String(body.recipe_id ?? '');
    const portionG = Number(body.portion_g ?? 250);
    const customCarbMax = body.carb_max !== undefined ? Number(body.carb_max) : null;
    const prepMethod = body.preparation_method !== undefined ? String(body.preparation_method) : null;

    const baseRecipe = state.recipes.find(r => r.id === recipeId) || state.recipes[0];
    if (!baseRecipe) throw new HttpError(404, 'Recipe not found');

    const svc = new HybridRecommendationService();
    return NextResponse.json(svc.simulateMeal(rec.profile, baseRecipe, portionG, customCarbMax, prepMethod));
  }

  // ---- Glucose
  if (routePath === '/glucose-readings' && method === 'GET') {
    const pid = resolvePatientId(req, state, requireUser(req, state));
    const readings = [...state.patients[pid].glucose_readings].sort((a, b) =>
      b.recorded_at.localeCompare(a.recorded_at),
    );
    return NextResponse.json({ status: 'success', data: readings });
  }

  if (routePath === '/glucose-readings' && method === 'POST') {
    const user = requireUser(req, state, ['patient']);
    const pid = resolvePatientId(req, state, user);
    const errors: Record<string, string> = {};
    const mg = vNumber(body, 'reading_mg_dl', 10, 1000, errors);
    const ctx = vEnum(body, 'context', GLUCOSE_CONTEXTS, errors);
    if (Object.keys(errors).length) throw new HttpError(422, 'Please enter a valid reading', errors);

    const evalRes = evaluateGlucoseReading(mg!, ctx as any);
    const reading = {
      id: newId('gluc'),
      reading_mg_dl: mg!,
      reading_mmol_l: evalRes.value_mmol_l,
      context: ctx as any,
      status: evalRes.status,
      is_emergency_escalation: evalRes.is_escalated,
      recorded_at: formatNowInTz(state.patients[pid].profile.timezone),
      evaluation: evalRes,
    };
    state.patients[pid].glucose_readings.push(reading);
    if (evalRes.is_escalated) {
      appendAudit(state, user.email, 'GLUCOSE_ESCALATION', `${evalRes.status} ${mg} mg/dL (${pid}) - clinician notified`);
    }
    await saveState(state);
    return NextResponse.json(
      { status: 'success', data: reading, escalation_alert: evalRes.is_escalated ? evalRes : null },
      { status: 201 },
    );
  }

  // ---- Meal logs
  if (routePath === '/meal-logs' && method === 'GET') {
    const pid = resolvePatientId(req, state, requireUser(req, state));
    let logs = state.patients[pid].meal_logs;
    const date = req.nextUrl.searchParams.get('date');
    if (date !== null) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(422, 'date must be YYYY-MM-DD');
      logs = logs.filter(l => l.logged_at.startsWith(date));
    }
    const sorted = [...logs].sort((a, b) => b.logged_at.localeCompare(a.logged_at));
    return NextResponse.json({ status: 'success', data: sorted });
  }

  if (routePath === '/meal-logs' && method === 'POST') {
    const user = requireUser(req, state, ['patient']);
    const pid = resolvePatientId(req, state, user);
    const errors: Record<string, string> = {};
    const recipeId = vString(body, 'recipe_id', 1, 64, errors);
    const mealType = vEnum(body, 'meal_type', MEAL_TYPES, errors);
    const portionIn = vNumber(body, 'portion_g', 20, 1500, errors, false);
    if (Object.keys(errors).length) throw new HttpError(422, 'Please correct the highlighted fields', errors);

    const recipe = state.recipes.find(r => r.id === recipeId);
    if (!recipe) throw new HttpError(404, 'Recipe not found');

    const profile = state.patients[pid].profile;
    const safety = new DeterministicSafetyEngine().evaluateCandidate(profile, recipe);
    for (const v of safety.violations) {
      if (v.code.startsWith('ALLERGEN')) {
        throw new HttpError(409, `Blocked: ${v.message}`);
      }
    }

    const portion = portionIn ?? recipe.standard_portion_g;
    const ratio = portion / recipe.standard_portion_g;
    const scale = (n: number) => Math.round(n * ratio * 10) / 10;
    const carbs = scale(recipe.carbs_g);
    const fiber = scale(recipe.fiber_g);

    const log = {
      id: newId('log'),
      recipe_id: recipe.id,
      title: recipe.title,
      meal_type: mealType as any,
      portion_g: Math.round(portion * 10) / 10,
      energy_kcal: scale(recipe.energy_kcal),
      carbs_g: carbs,
      fiber_g: fiber,
      net_carbs_g: Math.max(0, Math.round((carbs - fiber) * 10) / 10),
      protein_g: scale(recipe.protein_g),
      fat_g: scale(recipe.fat_g),
      sodium_mg: scale(recipe.sodium_mg),
      image_url: recipe.image_url,
      data_source: recipe.data_source,
      logged_at: formatNowInTz(profile.timezone),
    };
    state.patients[pid].meal_logs.push(log);
    await saveState(state);
    return NextResponse.json({ status: 'success', data: log }, { status: 201 });
  }

  const logDelMatch = routePath.match(/^\/meal-logs\/([a-zA-Z0-9_-]+)$/);
  if (logDelMatch && method === 'DELETE') {
    const pid = resolvePatientId(req, state, requireUser(req, state, ['patient']));
    const logs = state.patients[pid].meal_logs;
    const idx = logs.findIndex(l => l.id === logDelMatch[1]);
    if (idx === -1) throw new HttpError(404, 'Meal log not found');
    logs.splice(idx, 1);
    await saveState(state);
    return NextResponse.json({ status: 'success' });
  }

  // ---- Reminders
  if (routePath === '/reminders' && method === 'GET') {
    const pid = resolvePatientId(req, state, requireUser(req, state));
    const rec = state.patients[pid];
    return NextResponse.json({ status: 'success', data: remindersWithNext(rec.reminders, rec.profile.timezone) });
  }

  const remPatchMatch = routePath.match(/^\/reminders\/([a-zA-Z0-9_-]+)$/);
  if (remPatchMatch && method === 'PATCH') {
    const pid = resolvePatientId(req, state, requireUser(req, state, ['patient']));
    const errors: Record<string, string> = {};
    const time = vTime(body, 'time', errors, false);
    if ('is_enabled' in body && typeof body.is_enabled !== 'boolean') errors.is_enabled = 'Must be true or false';
    if (Object.keys(errors).length) throw new HttpError(422, 'Please correct the highlighted fields', errors);

    const r = state.patients[pid].reminders.find(rem => rem.id === remPatchMatch[1]);
    if (!r) throw new HttpError(404, 'Reminder not found');
    if (time !== null) {
      r.time = time;
      r.snoozed_until = null;
    }
    if ('is_enabled' in body) r.is_enabled = body.is_enabled;
    await saveState(state);
    const tz = state.patients[pid].profile.timezone;
    return NextResponse.json({ status: 'success', data: remindersWithNext([r], tz)[0] });
  }

  const remSnoozeMatch = routePath.match(/^\/reminders\/([a-zA-Z0-9_-]+)\/snooze$/);
  if (remSnoozeMatch && method === 'POST') {
    const pid = resolvePatientId(req, state, requireUser(req, state, ['patient']));
    const errors: Record<string, string> = {};
    const minutes = Math.trunc(vNumber({ minutes: 15, ...body }, 'minutes', 5, 120, errors) ?? 15);
    if (Object.keys(errors).length) throw new HttpError(422, 'Invalid snooze duration', errors);

    const tz = state.patients[pid].profile.timezone;
    const r = state.patients[pid].reminders.find(rem => rem.id === remSnoozeMatch[1]);
    if (!r) throw new HttpError(404, 'Reminder not found');
    if (!r.is_enabled) throw new HttpError(409, 'Enable this reminder before snoozing it');

    r.snoozed_until = calculateSnoozeTimestamp(r.time, minutes, tz);
    await saveState(state);
    return NextResponse.json({ status: 'success', data: remindersWithNext([r], tz)[0] });
  }

  // ---- Notifications
  if (routePath === '/notifications' && method === 'GET') {
    const user = requireUser(req, state);
    const items: any[] = [];
    const dayAgo = formatServerDateTime(new Date(Date.now() - 86400000));

    if (user.role === 'patient') {
      const rec = state.patients[user.patient_id!];
      for (const g of rec.glucose_readings) {
        if (g.is_emergency_escalation && g.recorded_at >= dayAgo) {
          items.push({
            type: 'alert',
            title: `Glucose alert: ${g.status.replace(/_/g, ' ')}`,
            body: `${g.reading_mg_dl} mg/dL at ${g.recorded_at}. Your care team was notified.`,
            at: g.recorded_at,
          });
        }
      }
      const next = remindersWithNext(rec.reminders, rec.profile.timezone)
        .filter(r => r.next_trigger_at)
        .sort((a, b) => String(a.next_trigger_at).localeCompare(String(b.next_trigger_at)));
      if (next[0]) {
        const n = next[0];
        items.push({
          type: 'reminder',
          title: `${n.meal_type[0].toUpperCase()}${n.meal_type.slice(1)} reminder`,
          body: `Scheduled for ${n.next_trigger_at!.slice(11, 16)}.`,
          at: n.next_trigger_at,
        });
      }
      const ap = rec.plan_approval;
      items.push(
        ap.status === 'APPROVED'
          ? { type: 'info', title: 'Plan approved', body: `${ap.by} approved your meal plan.`, at: ap.at }
          : {
              type: 'info',
              title: 'Plan awaiting review',
              body: 'Your clinician has not yet approved your current plan.',
              at: null,
            },
      );
    } else {
      for (const rec of Object.values(state.patients)) {
        const s = patientSummary(rec);
        if (s.escalations_7d > 0) {
          items.push({
            type: 'alert',
            title: `${s.name}: ${s.escalations_7d} glucose escalation(s)`,
            body: 'Within the last 7 days.',
            at: s.latest_glucose?.recorded_at ?? null,
          });
        }
        if (s.approval_status !== 'APPROVED') {
          items.push({
            type: 'info',
            title: `${s.name}: plan pending review`,
            body: 'Awaiting clinician approval.',
            at: null,
          });
        }
      }
    }
    return NextResponse.json({ status: 'success', data: items });
  }

  // ---- Clinician
  if (routePath === '/clinician/patients' && method === 'GET') {
    requireUser(req, state, ['clinician', 'admin']);
    return NextResponse.json({
      status: 'success',
      data: Object.values(state.patients).map(patientSummary),
    });
  }

  const clnPatientMatch = routePath.match(/^\/clinician\/patients\/([a-zA-Z0-9_-]+)$/);
  if (clnPatientMatch && method === 'GET') {
    requireUser(req, state, ['clinician', 'admin']);
    const rec = state.patients[clnPatientMatch[1]];
    if (!rec) throw new HttpError(404, 'Patient not found');
    return NextResponse.json({
      status: 'success',
      data: {
        summary: patientSummary(rec),
        profile: rec.profile,
        plan_approval: rec.plan_approval,
        glucose_readings: [...rec.glucose_readings].sort((a, b) => b.recorded_at.localeCompare(a.recorded_at)).slice(0, 20),
        meal_logs: [...rec.meal_logs].sort((a, b) => b.logged_at.localeCompare(a.logged_at)).slice(0, 20),
      },
    });
  }

  const clnTargetsMatch = routePath.match(/^\/clinician\/patients\/([a-zA-Z0-9_-]+)\/targets$/);
  if (clnTargetsMatch && method === 'PATCH') {
    const user = requireUser(req, state, ['clinician']);
    const pid = clnTargetsMatch[1];
    if (!state.patients[pid]) throw new HttpError(404, 'Patient not found');
    const errors: Record<string, string> = {};
    const changes: Record<string, number> = {};
    const kcal = vNumber(body, 'daily_energy_kcal_target', 1000, 4000, errors, false);
    if (kcal !== null) changes.daily_energy_kcal_target = kcal;
    const carbs = vNumber(body, 'approved_carb_max_per_meal', 10, 150, errors, false);
    if (carbs !== null) changes.approved_carb_max_per_meal = carbs;
    if (Object.keys(errors).length) throw new HttpError(422, 'Please correct the highlighted fields', errors);
    if (Object.keys(changes).length === 0) throw new HttpError(422, 'No target fields supplied');

    state.patients[pid].profile = { ...state.patients[pid].profile, ...changes };
    appendAudit(state, user.email, 'TARGETS_UPDATED', `${pid}: ${JSON.stringify(changes)}`);
    await saveState(state);
    return NextResponse.json({ status: 'success', data: state.patients[pid].profile });
  }

  const clnApproveMatch = routePath.match(/^\/clinician\/patients\/([a-zA-Z0-9_-]+)\/approve$/);
  if (clnApproveMatch && method === 'POST') {
    const user = requireUser(req, state, ['clinician']);
    const pid = clnApproveMatch[1];
    if (!state.patients[pid]) throw new HttpError(404, 'Patient not found');
    const errors: Record<string, string> = {};
    const status = vEnum(body, 'status', ['APPROVED', 'CHANGES_REQUESTED'], errors) as
      | 'APPROVED'
      | 'CHANGES_REQUESTED'
      | null;
    const note = vString(body, 'note', 0, 500, errors, false) ?? '';
    if (status === 'CHANGES_REQUESTED' && note === '') {
      errors.note = 'Please explain the requested changes';
    }
    if (Object.keys(errors).length) throw new HttpError(422, 'Please correct the highlighted fields', errors);

    const approval = {
      status: status!,
      by: user.name,
      at: formatServerDateTime(),
      note,
    };
    state.patients[pid].plan_approval = approval;
    state.patients[pid].profile.assigned_clinician.approval_status = status!;
    appendAudit(state, user.email, `PLAN_${status}`, `${pid}${note ? `: ${note}` : ''}`);
    await saveState(state);
    return NextResponse.json({ status: 'success', data: approval });
  }

  // ---- Admin
  if (routePath === '/admin/overview' && method === 'GET') {
    requireUser(req, state, ['admin']);
    const roles: Record<string, number> = {};
    for (const u of state.users) {
      roles[u.role] = (roles[u.role] ?? 0) + 1;
    }
    let readings = 0;
    let logs = 0;
    let esc = 0;
    for (const rec of Object.values(state.patients)) {
      readings += rec.glucose_readings.length;
      logs += rec.meal_logs.length;
      esc += rec.glucose_readings.filter(g => g.is_emergency_escalation).length;
    }
    const ml = getMlHealth();
    return NextResponse.json({
      status: 'success',
      data: {
        users_by_role: roles,
        patients: Object.keys(state.patients).length,
        recipes: state.recipes.length,
        glucose_readings: readings,
        glucose_escalations: esc,
        meal_logs: logs,
        services: {
          api: 'healthy',
          ml: ml.model_loaded ? 'healthy' : 'degraded',
        },
      },
    });
  }

  if (routePath === '/admin/ml' && method === 'GET') {
    requireUser(req, state, ['admin']);
    return NextResponse.json({
      status: 'success',
      data: {
        online: true,
        health: getMlHealth(),
        model: getModelInfo(),
      },
    });
  }

  if (routePath === '/admin/safety' && method === 'GET') {
    requireUser(req, state, ['admin', 'clinician']);
    const engine = new DeterministicSafetyEngine();
    const matrix = Object.entries(state.patients).map(([pid, rec]) => {
      const p = rec.profile;
      return {
        patient_id: pid,
        name: `${p.first_name} ${p.last_name}`,
        results: state.recipes.map(r => {
          const e = engine.evaluateCandidate(p, r);
          return { recipe_id: r.id, title: r.title, is_safe: e.is_safe, violations: e.violations };
        }),
      };
    });
    return NextResponse.json({
      status: 'success',
      data: {
        rules: [
          {
            code: 'ALLERGEN_TAG_COLLISION / ALLERGEN_INGREDIENT_DETECTED',
            description: 'Zero-tolerance drop when a recipe tag or ingredient matches a declared allergen.',
          },
          {
            code: 'CARB_LIMIT_EXCEEDED',
            description: 'Drop meals above 125% of the clinician-approved per-meal carbohydrate cap.',
          },
          {
            code: 'SODIUM_CONTRAINDICATION',
            description: 'Sodium ceiling 650 mg (hypertension/renal) or 950 mg otherwise.',
          },
          {
            code: 'PREP_METHOD_HIGH_LIPID_RISK',
            description: 'Deep-fried meals blocked for patients on insulin protocols.',
          },
        ],
        matrix,
      },
    });
  }

  if (routePath === '/admin/audit' && method === 'GET') {
    requireUser(req, state, ['admin']);
    return NextResponse.json({ status: 'success', data: state.audit_log.slice(0, 200) });
  }

  throw new HttpError(404, `Route not found: /api/v1${routePath}`);
}

async function dispatch(req: NextRequest, context: { params: { slug?: string[] } }) {
  try {
    return await handleRequest(req, context);
  } catch (e: any) {
    if (e instanceof HttpError) {
      const payload: Record<string, any> = { status: 'error', message: e.message };
      if (Object.keys(e.errors).length > 0) payload.errors = e.errors;
      return NextResponse.json(payload, { status: e.status });
    }
    console.error('[NutriCare Serverless API]', e);
    return NextResponse.json({ status: 'error', message: 'Internal server error' }, { status: 500 });
  }
}

export const GET = dispatch;
export const POST = dispatch;
export const PATCH = dispatch;
export const PUT = dispatch;
export const DELETE = dispatch;
