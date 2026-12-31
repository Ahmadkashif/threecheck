/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Threecheck",
  /** Short, lower case. Used for cookies and file names. */
  slug: "threecheck",
  port: 5209,
  trialDays: 30,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 10, storageMb: 200, homes: 3 } } as Plan,
  plans: [
    { id: "street", name: "Street", monthly: 145, currency: "USD", stripePriceEnv: "STRIPE_PRICE_STREET", limits: { members: 25, storageMb: 5000, homes: 5 } },
    { id: "town", name: "Town", monthly: 490, currency: "USD", stripePriceEnv: "STRIPE_PRICE_TOWN", limits: { members: 120, storageMb: 25000, homes: 20 } },
    { id: "county", name: "County", monthly: 1290, currency: "USD", stripePriceEnv: "STRIPE_PRICE_COUNTY", limits: { members: 400, storageMb: 80000, homes: 60 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/plain", "text/csv"],
  },
};
