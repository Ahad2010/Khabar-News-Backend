/**
 * Risk Classifier
 *
 * Decides whether a topic is safe to auto-publish or needs human review.
 * This is the safety layer that protects you from:
 *  - Defamation risk (naming people in crime/political stories incorrectly)
 *  - Misinformation spreading automatically
 *  - Google's "scaled content abuse" policy (fully unsupervised AI news = penalty risk)
 *
 * LOW RISK (auto-publish OK): sports, entertainment, weather, technology,
 *   general business, science
 * HIGH RISK (needs human review): politics, crime, court cases, deaths,
 *   accidents, religion, named individual accusations, health/medical claims,
 *   anything involving children, war/conflict casualties
 */

const LOW_RISK_CATEGORIES = new Set([
  'sports', 'entertainment', 'technology', 'tech', 'science',
  'business', 'lifestyle', 'weather',
]);

const HIGH_RISK_KEYWORDS = [
  // politics & legal
  'election', 'court', 'arrest', 'charged', 'sentenced', 'lawsuit',
  'parliament', 'minister', 'president', 'prime minister', 'verdict',
  // crime & death
  'killed', 'murder', 'died', 'death', 'shooting', 'attack', 'bomb',
  'accused', 'rape', 'assault', 'kidnap',
  // sensitive topics
  'religion', 'protest', 'riot', 'war', 'conflict', 'casualties',
  'health risk', 'disease outbreak', 'children', 'minor',
];

export function classifyRisk({ category, title, description }) {
  const text = `${title} ${description || ''}`.toLowerCase();

  const hasHighRiskKeyword = HIGH_RISK_KEYWORDS.some((kw) => text.includes(kw));
  const categoryLower = (category || '').toLowerCase();
  const isLowRiskCategory = LOW_RISK_CATEGORIES.has(categoryLower);

  if (hasHighRiskKeyword) {
    return {
      riskLevel: 'high',
      reason: 'Contains sensitive keywords (politics/crime/death/etc.) - requires editor review',
    };
  }

  if (isLowRiskCategory) {
    return { riskLevel: 'low', reason: `Category "${category}" is considered safe for auto-publish` };
  }

  // Default to high risk if uncertain — safer to over-flag than under-flag
  return {
    riskLevel: 'high',
    reason: 'Category not recognized as low-risk - defaulting to review queue for safety',
  };
}
