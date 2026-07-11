// backend/utils/fertilizerRules.js
// Deterministic Rule Engine for Fertilizer Recommendation

/**
 * Analyzes soil NPK values and returns guaranteed fertilizer recommendations.
 * @param {Number} N - Nitrogen (kg/ha)
 * @param {Number} P - Phosphorus (kg/ha)
 * @param {Number} K - Potassium (kg/ha)
 * @returns {Object} soilAnalysis, fertilizerRecommendation, npkStatus
 */
function analyzeSoil(N, P, K) {
  const analysis = [];
  const recommendations = [];

  const npkStatus = {
    N: N > 120 ? 'excess' : N < 80 ? 'deficient' : 'optimal',
    P: P > 40 ? 'excess' : P < 20 ? 'deficient' : 'optimal',
    K: K > 60 ? 'excess' : K < 40 ? 'deficient' : 'optimal',
  };

  // ─── Nitrogen ───────────────────────────────────────────────────────────
  if (npkStatus.N === 'excess') {
    analysis.push("Excess Nitrogen detected");
    recommendations.push("Reduce nitrogen fertilizer by 20-30%");
    recommendations.push("Avoid urea top-dressing at this stage");
  } else if (npkStatus.N === 'deficient') {
    analysis.push("Nitrogen deficiency detected");
    recommendations.push("Apply 40-60 kg/ha urea as top-dressing in splits");
  } else {
    analysis.push("Nitrogen level optimal");
  }

  // ─── Phosphorus ─────────────────────────────────────────────────────────
  if (npkStatus.P === 'deficient') {
    analysis.push("Phosphorus deficiency detected");
    recommendations.push("Apply 30-40 kg/ha Single Super Phosphate (SSP) as basal dose");
  } else if (npkStatus.P === 'excess') {
    analysis.push("Excess Phosphorus detected");
    recommendations.push("Skip phosphorus application this season to prevent zinc deficiency");
  } else {
    analysis.push("Phosphorus level optimal");
  }

  // ─── Potassium ──────────────────────────────────────────────────────────
  if (npkStatus.K === 'deficient') {
    analysis.push("Potassium deficiency detected");
    recommendations.push("Apply 40 kg/ha Muriate of Potash (MOP) to improve disease resistance");
  } else if (npkStatus.K === 'excess') {
    analysis.push("Excess Potassium detected");
    recommendations.push("Reduce potash application by 50%");
  } else {
    analysis.push("Potassium level optimal");
  }

  return {
    soilAnalysis: analysis,
    fertilizerRecommendation: recommendations,
    npkStatus
  };
}

function normalizeRiskLevel(riskLevel) {
  return String(riskLevel || '').trim().toLowerCase();
}

/**
 * Blast-aware fertilizer rules.
 *
 * Architecture intent:
 * - If blast conditions are currently favorable (low risk), do not push extra fertilizer.
 * - If conditions are not favorable (medium/high risk), run strict deterministic rules.
 *
 * @param {Object} params
 * @param {Object} params.npkStatus - {N, P, K} from analyzeSoil
 * @param {String} params.riskLevel - Blast risk label
 * @returns {Object} rule engine output for backend + LLM grounding
 */
function buildBlastFertilizerRules({ npkStatus, riskLevel }) {
  const normalizedRisk = normalizeRiskLevel(riskLevel);
  const isFavorableCondition = normalizedRisk === 'low risk';

  const ruleTriggers = [];
  const recommendations = [];

  const plan = {
    nitrogen: {
      fertilizer: 'Urea',
      status: npkStatus.N,
      action: 'hold',
      reason: 'Keep nitrogen balanced during blast monitoring.',
    },
    phosphorus: {
      fertilizer: 'Single Super Phosphate (SSP)',
      status: npkStatus.P,
      action: 'hold',
      reason: 'No phosphorus correction needed right now.',
    },
    potassium: {
      fertilizer: 'Muriate of Potash (MOP)',
      status: npkStatus.K,
      action: 'hold',
      reason: 'No potassium correction needed right now.',
    },
  };

  if (isFavorableCondition) {
    ruleTriggers.push('Blast detected with currently favorable weather risk (Low Risk).');
    recommendations.push('No additional fertilizer needed now; maintain balanced nutrition and monitor blast progression.');

    return {
      blastConditionGate: 'favorable',
      blastRuleApplied: false,
      ruleTriggers,
      fertilizerRecommendation: recommendations,
      fertilizerPlan: plan,
    };
  }

  // Medium/High risk: deterministic disease-aware nutrient corrections.
  ruleTriggers.push(`Blast detected with non-favorable condition (${riskLevel || 'Unknown Risk'}).`);

  if (npkStatus.N === 'excess') {
    plan.nitrogen.action = 'skip';
    plan.nitrogen.reason = 'Excess nitrogen can aggravate blast severity.';
    recommendations.push('Avoid additional urea application now; stop nitrogen top-dressing under current blast condition.');
  } else if (npkStatus.N === 'deficient') {
    plan.nitrogen.action = 'split-dose';
    plan.nitrogen.reason = 'If nitrogen is needed, apply cautiously in split doses during blast pressure.';
    recommendations.push('If nitrogen must be applied, use urea only in split doses; avoid heavy single-dose application.');
  }

  if (npkStatus.P === 'deficient') {
    plan.phosphorus.action = 'apply';
    plan.phosphorus.reason = 'Correct phosphorus deficiency using a standard P source.';
    recommendations.push('Apply SSP to correct phosphorus deficiency as per soil-test recommendation.');
  } else if (npkStatus.P === 'excess') {
    plan.phosphorus.action = 'skip';
    plan.phosphorus.reason = 'Current phosphorus level is already high.';
  }

  if (npkStatus.K === 'deficient') {
    plan.potassium.action = 'apply';
    plan.potassium.reason = 'Potassium balance supports disease tolerance during blast pressure.';
    recommendations.push('Apply MOP to correct potassium deficiency as per soil-test recommendation.');
  } else if (npkStatus.K === 'excess') {
    plan.potassium.action = 'reduce';
    plan.potassium.reason = 'Potassium is above optimal level.';
  }

  if (npkStatus.N === 'optimal' && npkStatus.P === 'optimal' && npkStatus.K === 'optimal') {
    recommendations.push('All NPK values are currently optimal; avoid unnecessary urea top-dressing and continue monitoring.');
  }

  if (recommendations.length === 0) {
    recommendations.push('Maintain current balanced fertilization and reassess after disease and weather monitoring.');
  }

  return {
    blastConditionGate: 'non-favorable',
    blastRuleApplied: true,
    ruleTriggers,
    fertilizerRecommendation: recommendations,
    fertilizerPlan: plan,
  };
}

module.exports = { analyzeSoil, buildBlastFertilizerRules };
