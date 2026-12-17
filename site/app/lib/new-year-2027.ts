const campaignStart = Date.parse("2026-12-17T00:00:00+05:00");
const campaignEnd = Date.parse("2027-01-15T00:00:00+05:00");

export function getNewYearCampaign(now = Date.now()) {
  const active = now >= campaignStart && now < campaignEnd;
  const offerIds = active
    ? (process.env.NEW_YEAR_2027_OFFER_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean)
    : [];

  return { active, offerIds: [...new Set(offerIds)] };
}
