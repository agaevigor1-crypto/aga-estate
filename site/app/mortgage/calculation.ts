export function calculateMortgage(price: number, downPayment: number, annualRate: number, years: number) {
  if (![price, downPayment, annualRate, years].every(Number.isFinite) ||
    price <= 0 || downPayment < 0 || downPayment >= price || annualRate < 0 ||
    !Number.isInteger(years) || years < 1) return null;

  return calculateMortgageForMonths(price - downPayment, annualRate, years * 12);
}

export function calculateMortgageForMonths(principal: number, annualRate: number, months: number) {
  if (![principal, annualRate, months].every(Number.isFinite) || principal <= 0 || annualRate < 0 || months < 1) return null;
  const rate = annualRate / 1200;
  const payment = rate === 0 ? principal / months :
    principal * rate / -Math.expm1(-months * Math.log1p(rate));
  const interest = Math.max(0, payment * months - principal);
  return Number.isFinite(payment) && Number.isFinite(interest) ? { principal, payment, interest } : null;
}
