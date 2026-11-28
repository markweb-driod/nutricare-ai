"""
NutriCare AI - Pydantic Data Contracts for ML Service
Compliant with Pydantic V2 and ADA 2026 / FAO-INFOODS standards.
"""

from typing import List, Dict, Optional
from pydantic import BaseModel, Field


class CandidateMealFeatures(BaseModel):
    recipe_id: str
    recipe_title: Optional[str] = "Candidate Recipe"
    meal_type: str = Field(..., description="breakfast, lunch, dinner, snack", json_schema_extra={"example": "lunch"})
    portion_g: float = Field(..., gt=0, description="Serving weight in grams", json_schema_extra={"example": 250.0})
    energy_kcal: float = Field(..., ge=0, description="Calories in serving", json_schema_extra={"example": 295.0})
    carbs_g: float = Field(..., ge=0, description="Total carbohydrates in grams", json_schema_extra={"example": 28.0})
    fiber_g: float = Field(..., ge=0, description="Dietary fiber in grams", json_schema_extra={"example": 7.5})
    protein_g: float = Field(..., ge=0, description="Protein in grams", json_schema_extra={"example": 21.0})
    fat_g: float = Field(..., ge=0, description="Total fat in grams", json_schema_extra={"example": 9.0})
    sodium_mg: float = Field(..., ge=0, description="Sodium in milligrams", json_schema_extra={"example": 380.0})
    preparation_method: str = Field(..., description="steamed, boiled, grilled, baked, fried", json_schema_extra={"example": "steamed"})


class PatientContext(BaseModel):
    patient_id: str
    age: int = Field(..., ge=18, le=120, json_schema_extra={"example": 52})
    gender: Optional[str] = Field("other", json_schema_extra={"example": "female"})
    diabetes_type: Optional[str] = Field("type_2", json_schema_extra={"example": "type_2})"})
    medication_risk_category: str = Field(
        ...,
        description="low_metformin, moderate_sulfonylurea, high_insulin",
        json_schema_extra={"example": "low_metformin"}
    )
    approved_energy_goal: float = Field(..., ge=1000, le=4000, json_schema_extra={"example": 1800.0})
    approved_carb_max_per_meal: float = Field(..., ge=10, le=150, json_schema_extra={"example": 45.0})


class PredictionRequest(BaseModel):
    patient: PatientContext
    candidates: List[CandidateMealFeatures]


class FeatureAttributions(BaseModel):
    fiber_buffering_pct: float = Field(0.0, description="Impact of dietary fiber on glycemic slowing")
    net_carbs_margin_pct: float = Field(0.0, description="Impact of net carbs vs prescribed limit")
    sodium_safety_pct: float = Field(0.0, description="Impact of sodium margin relative to cardiovascular ceilings")
    lipid_prep_pct: float = Field(0.0, description="Impact of cooking method and fat density")
    medication_risk_pct: float = Field(0.0, description="Impact of hypoglycemia/insulin protocol sensitivity")


class PredictionResult(BaseModel):
    recipe_id: str
    recipe_title: Optional[str] = None
    suitability: str = Field(..., description="eligible, review_required, not_recommended")
    probabilities: Dict[str, float]
    primary_factors: List[str]
    confidence_score: float
    is_safe_for_auto_recommend: bool
    feature_attributions: Optional[FeatureAttributions] = None


class BatchPredictionResponse(BaseModel):
    status: str = "success"
    model_version: str
    evaluated_count: int
    recommendations: List[PredictionResult]


class SimulationRequest(BaseModel):
    patient: PatientContext
    candidate: CandidateMealFeatures


class SimulationResponse(BaseModel):
    status: str = "success"
    model_version: str
    result: PredictionResult


class HealthCheckResponse(BaseModel):
    status: str
    model_loaded: bool
    model_version: str
    supported_classes: List[str]
