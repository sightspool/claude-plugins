export const plans = {
  free: { projects: 1, brandedExports: true },
  pro: { projects: Infinity, brandedExports: false, monthlyPrice: 19 },
};

export function canCreateProject(plan: keyof typeof plans, count: number) {
  return count < plans[plan].projects;
}
