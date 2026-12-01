'use client';

import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Heart,
  Key,
  Lock,
  Mail,
  Scale,
  ShieldAlert,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { api, ApiError } from '../../services/api';
import type { AuthUser } from '../../types';
import {
  ALLERGEN_OPTIONS,
  COMORBIDITY_OPTIONS,
  DIABETES_OPTIONS,
  DIAGNOSIS_OPTIONS,
  MEDICATION_OPTIONS,
  calculateBmi,
  label,
} from '../../lib/format';
import { Badge, Button, ChipToggle, ErrorState, Field, inputClass } from '../ui';

interface LoginPageProps {
  onLoginSuccess: (token: string, user: AuthUser) => void;
}

const DEMO_ACCOUNTS = [
  { role: 'Patient', email: 'alex.adeyemi@example.com', password: 'patient123', icon: UserCheck, cls: 'bg-[#16835D] hover:bg-[#123F35]' },
  { role: 'Clinician', email: 'dr.balogun@nutricare.clinic', password: 'clinician123', icon: Stethoscope, cls: 'bg-[#123F35] hover:bg-emerald-900' },
  { role: 'Admin', email: 'admin@nutricare.ai', password: 'admin123', icon: ShieldAlert, cls: 'bg-slate-800 hover:bg-slate-900' },
];

const STEPS = [
  { title: 'Account credentials', subtitle: 'Secure clinical access' },
  { title: 'Demographics & Anthropometrics', subtitle: 'Age, gender, height & weight for TDEE' },
  { title: 'Diabetes clinical profile', subtitle: 'ADA 2026 baseline & medication regimen' },
  { title: 'Safety exclusions & Reminders', subtitle: 'Zero-tolerance allergens & reminder times' },
];

interface RegisterForm {
  email: string;
  password: string;
  confirm: string;
  first_name: string;
  last_name: string;
  age: string;
  gender: string;
  height_cm: string;
  weight_kg: string;
  diagnosis_duration: string;
  diabetes_type: string;
  hba1c_latest: string;
  medication_risk_category: string;
  allergens: string[];
  comorbidities: string[];
  breakfast: string;
  lunch: string;
  dinner: string;
}

const EMPTY_FORM: RegisterForm = {
  email: '',
  password: '',
  confirm: '',
  first_name: '',
  last_name: '',
  age: '',
  gender: '',
  height_cm: '175',
  weight_kg: '78',
  diagnosis_duration: '1_to_5_years',
  diabetes_type: 'type_2',
  hba1c_latest: '6.8',
  medication_risk_category: 'low_metformin',
  allergens: [],
  comorbidities: [],
  breakfast: '07:30',
  lunch: '12:30',
  dinner: '19:00',
};

function validateStep(step: number, f: RegisterForm): Record<string, string> {
  const e: Record<string, string> = {};
  if (step === 0) {
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Enter a valid email address';
    if (f.password.length < 8) e.password = 'At least 8 characters required';
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match';
  }
  if (step === 1) {
    if (!f.first_name.trim()) e.first_name = 'First name is required';
    if (!f.last_name.trim()) e.last_name = 'Last name is required';
    const age = Number(f.age);
    if (!f.age || !Number.isInteger(age) || age < 18 || age > 120) e.age = 'Age must be between 18 and 120';
    if (!f.gender) e.gender = 'Biological gender is required';
    const h = Number(f.height_cm);
    if (!f.height_cm || isNaN(h) || h < 100 || h > 240) e.height_cm = 'Height must be 100–240 cm';
    const w = Number(f.weight_kg);
    if (!f.weight_kg || isNaN(w) || w < 30 || w > 250) e.weight_kg = 'Weight must be 30–250 kg';
  }
  if (step === 2) {
    const h = Number(f.hba1c_latest);
    if (!f.hba1c_latest || isNaN(h) || h < 3 || h > 20) e.hba1c_latest = 'HbA1c must be between 3.0% and 20.0%';
    if (!f.diabetes_type) e.diabetes_type = 'Select diabetes type';
    if (!f.medication_risk_category) e.medication_risk_category = 'Select medication category';
  }
  if (step === 3) {
    if (!f.breakfast) e.breakfast = 'Required';
    if (!f.lunch) e.lunch = 'Required';
    if (!f.dinner) e.dinner = 'Required';
  }
  return e;
}

export default function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<RegisterForm>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof RegisterForm>(k: K, v: RegisterForm[K]) => setForm(prev => ({ ...prev, [k]: v }));

  const liveBmi = calculateBmi(Number(form.height_cm), Number(form.weight_kg));

  const doLogin = async (e: string, p: string, key: string) => {
    setBusy(key);
    setError(null);
    try {
      const res = await api.login(e, p);
      onLoginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
      setBusy(null);
    }
  };

  const nextStep = () => {
    const errs = validateStep(step, form);
    setFieldErrors(errs);
    if (Object.keys(errs).length === 0) setStep(s => s + 1);
  };

  const submitRegistration = async () => {
    const stepErrs = validateStep(3, form);
    setFieldErrors(stepErrs);
    if (Object.keys(stepErrs).length > 0) return;

    setBusy('register');
    setError(null);
    try {
      const res = await api.register({
        email: form.email.trim(),
        password: form.password,
        profile: {
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          age: Number(form.age),
          gender: form.gender,
          height_cm: Number(form.height_cm),
          weight_kg: Number(form.weight_kg),
          bmi: liveBmi?.bmi,
          diagnosis_duration: form.diagnosis_duration,
          diabetes_type: form.diabetes_type,
          hba1c_latest: Number(form.hba1c_latest),
          medication_risk_category: form.medication_risk_category,
          allergens: form.allergens,
          comorbidities: form.comorbidities,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        reminders: { breakfast: form.breakfast, lunch: form.lunch, dinner: form.dinner },
      });
      onLoginSuccess(res.token, res.user);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFieldErrors({ email: 'This email is already registered. Sign in instead, or use another email.' });
        setStep(0);
        setError(null);
        setBusy(null);
        return;
      }
      if (err instanceof ApiError && Object.keys(err.errors).length) {
        setFieldErrors(err.errors);
        const stepFieldMap: Array<[number, string[]]> = [
          [0, ['email', 'password']],
          [1, ['first_name', 'last_name', 'age', 'gender', 'height_cm', 'weight_kg']],
          [2, ['diabetes_type', 'hba1c_latest', 'diagnosis_duration', 'medication_risk_category']],
          [3, ['allergens', 'comorbidities', 'breakfast', 'lunch', 'dinner']],
        ];
        const firstBadStep = stepFieldMap.find(([, keys]) => Object.keys(err.errors).some(k => keys.includes(k)));
        if (firstBadStep) setStep(firstBadStep[0]);
      }
      setError(err instanceof Error ? err.message : 'Registration failed');
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFBF8] grid grid-cols-1 lg:grid-cols-2">
      {/* Clinical Hero Panel */}
      <div className="bg-gradient-to-br from-[#123F35] via-[#16835D] to-teal-950 text-white p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-teal-400/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white text-[#16835D] flex items-center justify-center shadow-lg">
              <Heart className="w-6 h-6 fill-current" />
            </div>
            <div>
              <h1 className="text-2xl font-bold font-heading">NutriCare AI</h1>
              <p className="text-xs text-emerald-200">Clinical Diabetes Dietary Recommendation & Monitoring System</p>
            </div>
          </div>

          <div className="space-y-4 max-w-lg">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900/50 border border-emerald-400/30 text-emerald-200 text-xs font-semibold">
              <Activity className="w-3.5 h-3.5 text-emerald-300" />
              ADA 2026 Standards of Care & FAO/INFOODS Calibrated
            </div>
            <h2 className="text-3xl lg:text-4xl font-extrabold font-heading leading-tight">
              Personalized diabetic meal safety powered by verified AI.
            </h2>
            <p className="text-sm text-emerald-100/90 leading-relaxed">
              Every meal recommendation is passed through a two-stage clinical safety pipeline:
              a deterministic filter that guarantees zero allergen or ceiling violations, followed by a calibrated Random Forest classifier (100 decision trees) assessing postprandial glycemic impact.
            </p>
          </div>

          {/* Clinical Architecture Pills */}
          <div className="grid grid-cols-2 gap-3 max-w-md pt-2">
            <div className="bg-white/10 backdrop-blur-sm p-3.5 rounded-2xl border border-white/15 space-y-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-300">Stage 1</span>
              <p className="text-xs font-bold text-white">Deterministic Safety Engine</p>
              <p className="text-[11px] text-emerald-100/80">Hard drop for allergens & renal sodium ceilings</p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm p-3.5 rounded-2xl border border-white/15 space-y-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-300">Stage 2</span>
              <p className="text-xs font-bold text-white">Random Forest Classifier</p>
              <p className="text-[11px] text-emerald-100/80">95.8% accuracy on 5,400 clinical diabetic cases</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 pt-8 border-t border-white/10 text-xs text-emerald-200/70 space-y-1">
          <p>Validated on FAO/INFOODS 2019 (West Africa) and USDA FoodData Central composition tables.</p>
          <p className="text-[11px] text-emerald-300/60">Strict clinical intake: no arbitrary food choices during registration.</p>
        </div>
      </div>

      {/* Auth / Intake Form Panel */}
      <div className="p-6 sm:p-8 lg:p-14 flex items-center justify-center">
        <div className="w-full max-w-lg space-y-6">
          {/* Quick Demo Access Bar */}
          <div className="bg-emerald-50/80 p-4 rounded-3xl border border-emerald-200 space-y-2.5">
            <span className="text-xs font-bold text-[#123F35] uppercase tracking-wider flex items-center gap-1.5">
              <Key className="w-4 h-4 text-[#16835D]" /> Fast Demo Sign-In
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map(d => {
                const Icon = d.icon;
                return (
                  <Button
                    key={d.role}
                    type="button"
                    busy={busy === d.role}
                    disabled={!!busy}
                    onClick={() => doLogin(d.email, d.password, d.role)}
                    className={`text-xs text-white ${d.cls}`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {d.role}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="flex rounded-2xl bg-emerald-50 p-1 border border-emerald-100" role="tablist">
            {(['login', 'register'] as const).map(m => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                  setFieldErrors({});
                }}
                className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all ${
                  mode === m ? 'bg-[#16835D] text-white shadow-sm' : 'text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                {m === 'login' ? 'Existing user sign-in' : 'New patient registration'}
              </button>
            ))}
          </div>

          {error && <ErrorState message={error} />}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form
              className="space-y-4 bg-white p-6 rounded-3xl border border-emerald-900/10 shadow-sm"
              onSubmit={e => {
                e.preventDefault();
                doLogin(email.trim(), password, 'form');
              }}
            >
              <div>
                <h3 className="text-2xl font-bold text-[#123F35] font-heading">Sign in to your portal</h3>
                <p className="text-xs text-emerald-900/70">Access your personalized diabetic care workspace.</p>
              </div>

              <Field label="Email address">
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-emerald-900/40" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="e.g. alex.adeyemi@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </Field>

              <Field label="Password">
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-emerald-900/40" />
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="Enter password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </Field>

              <Button type="submit" busy={busy === 'form'} disabled={!!busy} className="w-full py-3">
                Sign in to NutriCare <ArrowRight className="w-4 h-4" />
              </Button>
            </form>
          )}

          {/* CLINICAL PATIENT REGISTRATION WIZARD (NO MEAL CHOICE) */}
          {mode === 'register' && (
            <div className="space-y-5 bg-white p-6 sm:p-7 rounded-3xl border border-emerald-900/10 shadow-sm">
              {/* Wizard Progress */}
              <div className="border-b border-emerald-900/10 pb-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-[#16835D]">Step {step + 1} of {STEPS.length}</span>
                  <span className="text-emerald-900/60 font-medium">{STEPS[step].subtitle}</span>
                </div>
                <h4 className="font-bold text-lg text-[#123F35] font-heading mt-0.5">{STEPS[step].title}</h4>
                <div className="flex gap-1.5 mt-3">
                  {STEPS.map((_, i) => (
                    <div
                      key={i}
                      className={`h-1.5 flex-1 rounded-full transition-all ${
                        i <= step ? 'bg-[#16835D]' : 'bg-emerald-100'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Step 1: Account Credentials */}
              {step === 0 && (
                <div className="space-y-3.5">
                  <Field label="Email address" error={fieldErrors.email}>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="patient@example.com"
                      value={form.email}
                      onChange={e => set('email', e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Password" error={fieldErrors.password} hint="Must be at least 8 characters">
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      placeholder="••••••••"
                      value={form.password}
                      onChange={e => set('password', e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Confirm password" error={fieldErrors.confirm}>
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      placeholder="••••••••"
                      value={form.confirm}
                      onChange={e => set('confirm', e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                </div>
              )}

              {/* Step 2: Demographics & Anthropometrics */}
              {step === 1 && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="First name" error={fieldErrors.first_name}>
                      <input
                        placeholder="Alex"
                        value={form.first_name}
                        onChange={e => set('first_name', e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Last name" error={fieldErrors.last_name}>
                      <input
                        placeholder="Adeyemi"
                        value={form.last_name}
                        onChange={e => set('last_name', e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Age (years)" error={fieldErrors.age}>
                      <input
                        type="number"
                        min={18}
                        max={120}
                        placeholder="52"
                        value={form.age}
                        onChange={e => set('age', e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Biological gender" error={fieldErrors.gender}>
                      <select value={form.gender} onChange={e => set('gender', e.target.value)} className={inputClass}>
                        <option value="">Select gender…</option>
                        {['female', 'male', 'other'].map(g => (
                          <option key={g} value={g}>{label(g)}</option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Height (cm)" error={fieldErrors.height_cm}>
                      <input
                        type="number"
                        min={100}
                        max={240}
                        placeholder="175"
                        value={form.height_cm}
                        onChange={e => set('height_cm', e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Weight (kg)" error={fieldErrors.weight_kg}>
                      <input
                        type="number"
                        min={30}
                        max={250}
                        placeholder="78"
                        value={form.weight_kg}
                        onChange={e => set('weight_kg', e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                  </div>

                  {/* Real-time Calculated BMI Callout */}
                  {liveBmi && (
                    <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <Scale className="w-4 h-4 text-[#16835D]" />
                        <div>
                          <span className="font-bold text-[#123F35]">Calculated BMI: {liveBmi.bmi} kg/m²</span>
                          <p className="text-[11px] text-emerald-900/70">Used by Mifflin-St Jeor formula for basal energy target</p>
                        </div>
                      </div>
                      <Badge tone={liveBmi.tone}>{liveBmi.category}</Badge>
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Diabetes Clinical Baseline (ADA 2026) */}
              {step === 2 && (
                <div className="space-y-3.5">
                  <Field label="Diabetes diagnosis classification" error={fieldErrors.diabetes_type}>
                    <select value={form.diabetes_type} onChange={e => set('diabetes_type', e.target.value)} className={inputClass}>
                      {DIABETES_OPTIONS.map(o => (
                        <option key={o} value={o}>{label(o)}</option>
                      ))}
                    </select>
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Latest lab HbA1c (%)" error={fieldErrors.hba1c_latest} hint="ADA goal is typically < 7.0%">
                      <input
                        type="number"
                        step="0.1"
                        min="3.0"
                        max="20.0"
                        placeholder="6.8"
                        value={form.hba1c_latest}
                        onChange={e => set('hba1c_latest', e.target.value)}
                        className={inputClass}
                      />
                    </Field>

                    <Field label="Duration since diagnosis">
                      <select
                        value={form.diagnosis_duration}
                        onChange={e => set('diagnosis_duration', e.target.value)}
                        className={inputClass}
                      >
                        {DIAGNOSIS_OPTIONS.map(o => (
                          <option key={o} value={o}>{label(o)}</option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <Field
                    label="Primary glucose-lowering medication protocol"
                    error={fieldErrors.medication_risk_category}
                    hint="Informs Random Forest model regarding hypoglycemia risk & insulin timing"
                  >
                    <select
                      value={form.medication_risk_category}
                      onChange={e => set('medication_risk_category', e.target.value)}
                      className={inputClass}
                    >
                      {MEDICATION_OPTIONS.map(o => (
                        <option key={o} value={o}>{label(o)}</option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}

              {/* Step 4: Deterministic Safety Exclusions & Reminder Times */}
              {step === 3 && (
                <div className="space-y-4">
                  <Field
                    label="Documented food allergens (Zero-tolerance exclusion)"
                    hint="Candidate meals containing these are immediately eliminated by the Deterministic Safety Engine prior to ML ranking."
                  >
                    <ChipToggle
                      options={ALLERGEN_OPTIONS}
                      value={form.allergens}
                      onChange={v => set('allergens', v)}
                      format={label}
                    />
                  </Field>

                  <Field
                    label="Documented comorbidities"
                    hint="Hypertension or Chronic Kidney Disease automatically enforces strict sodium ceilings (<650mg/meal)."
                  >
                    <ChipToggle
                      options={COMORBIDITY_OPTIONS}
                      value={form.comorbidities}
                      onChange={v => set('comorbidities', v)}
                      format={label}
                    />
                  </Field>

                  <div>
                    <label className="text-xs font-bold text-[#123F35] block mb-1">
                      Circadian meal notification schedule
                    </label>
                    <p className="text-[11px] text-emerald-900/70 mb-2">
                      When should the automated reminder engine notify you to log glucose and check your meal suggestions?
                    </p>
                    <div className="grid grid-cols-3 gap-2.5">
                      {(['breakfast', 'lunch', 'dinner'] as const).map(m => (
                        <Field key={m} label={label(m)} error={fieldErrors[m]}>
                          <input
                            type="time"
                            value={form[m]}
                            onChange={e => set(m, e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Navigation Controls */}
              <div className="flex justify-between pt-3 border-t border-emerald-900/10">
                <Button
                  variant="secondary"
                  disabled={step === 0 || !!busy}
                  onClick={() => setStep(s => s - 1)}
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </Button>
                {step < STEPS.length - 1 ? (
                  <Button onClick={nextStep}>
                    Next step <ArrowRight className="w-4 h-4" />
                  </Button>
                ) : (
                  <Button busy={busy === 'register'} onClick={submitRegistration}>
                    <CheckCircle className="w-4 h-4" /> Complete clinical intake
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
