/**
 * CloudWise — Single Source of Truth for System Parameters & ABES Cloud Rate Card
 * Cloud Hackathon 2026 · Problem 2 · Fundamental Cloud Computing (25VA302)
 *
 * Edit values here during a live viva demo and redeploy — every calculation,
 * API endpoint, chart, and documentation card reads from this single file.
 */

export const SYSTEM_CONFIG = {
  appName: 'CloudWise',
  problemNumber: 2,
  providerName: 'ABES Cloud',

  // Student metadata (override ROLL_NO via environment variable in Vercel)
  rollNo: process.env.ROLL_NO || '2500320100056',

  // Elasticity parameters (Problem 2 PDF, Page 1)
  targetUtilisation: 0.7, // 70% per instance
  minInstances: 1, // never below 1 instance at any hour
  scaleUpDelayHours: 1, // a new instance serves traffic only from the next hour

  // Time basis for monthly calculations
  hoursPerDay: 24,
  daysPerMonth: 30,
  hoursPerMonth: 720, // 24 * 30

  // Reserved pricing discount
  reservedDiscount: 0.4, // 40% off on-demand, charged for all 720 hours

  // Shared metered resources (₹)
  storageRatePerGbMonth: 2, // ₹2 per GB-month
  dataTransferOutRatePerGb: 5, // ₹5 per GB

  // IaaS VM catalogue (fictional ABES Cloud rate card)
  iaasVms: [
    {
      id: 'small',
      name: 'IaaS VM Small',
      shortName: 'VM Small',
      specs: '2 vCPU, 4 GB RAM',
      vcpu: 2,
      ramGb: 4,
      hourlyRate: 4, // ₹4/hour
      capacityRps: 100, // 100 req/s
    },
    {
      id: 'medium',
      name: 'IaaS VM Medium',
      shortName: 'VM Medium',
      specs: '4 vCPU, 8 GB RAM',
      vcpu: 4,
      ramGb: 8,
      hourlyRate: 8, // ₹8/hour
      capacityRps: 200, // 200 req/s
    },
    {
      id: 'large',
      name: 'IaaS VM Large',
      shortName: 'VM Large',
      specs: '8 vCPU, 16 GB RAM',
      vcpu: 8,
      ramGb: 16,
      hourlyRate: 16, // ₹16/hour
      capacityRps: 400, // 400 req/s
    },
  ],

  // PaaS rate card
  paas: {
    id: 'paas',
    name: 'PaaS App Instance',
    specs: 'Managed runtime, auto-scales 1 instance at a time',
    hourlyRate: 6, // ₹6/hour
    capacityRps: 150, // 150 req/s
  },

  // SaaS rate card
  saas: {
    id: 'saas',
    name: 'SaaS Subscription',
    specs: 'Fully managed, unlimited traffic capacity',
    perUserMonthlyRate: 150, // ₹150 per user per month
  },

  // On-premise server (= VM Large equivalent)
  onPremise: {
    id: 'on-premise',
    name: 'On-Premise Server',
    specs: 'Equivalent to VM Large (8 vCPU, 16 GB RAM)',
    oneTimeCost: 240000, // ₹2,40,000 one-time
    amortizationMonths: 36, // spread over 36 months
    monthlyPowerAndUpkeep: 3000, // ₹3,000/month per server
    capacityRps: 400, // 400 req/s
  },

  // Break-even chart horizon
  breakEvenHorizonMonths: 48,
};

// Built-in 24-hour traffic curve templates (requests per second, hours 00:00 -> 23:00)
export const TRAFFIC_TEMPLATES = {
  'college-erp': {
    id: 'college-erp',
    label: 'College ERP',
    description: 'Low overnight load, morning attendance rush, steady classes, evening submission peak.',
    users: 250,
    storageGb: 120,
    dataOutGb: 200,
    osControlNeeded: false,
    dataOnCampus: true,
    customApp: true,
    sharedWithColleges: false,
    curve: [18, 12, 10, 10, 14, 28, 65, 140, 260, 320, 290, 250, 210, 280, 310, 260, 220, 180, 150, 120, 95, 70, 45, 25],
  },
  'food-delivery': {
    id: 'food-delivery',
    label: 'Food Delivery',
    description: 'Sharp lunch (12–14) and dinner (19–22) spikes with calm mid-afternoon traffic.',
    users: 800,
    storageGb: 250,
    dataOutGb: 600,
    osControlNeeded: false,
    dataOnCampus: false,
    customApp: true,
    sharedWithColleges: false,
    curve: [60, 35, 20, 15, 15, 25, 45, 80, 110, 130, 180, 310, 420, 380, 210, 140, 160, 240, 390, 520, 490, 340, 200, 110],
  },
  'startup-saas': {
    id: 'startup-saas',
    label: 'Steady B2B SaaS',
    description: 'Predictable 9-to-6 office usage ideal for comparing reserved vs mixed capacity.',
    users: 60,
    storageGb: 80,
    dataOutGb: 120,
    osControlNeeded: false,
    dataOnCampus: false,
    customApp: false,
    sharedWithColleges: false,
    curve: [20, 18, 15, 15, 18, 25, 40, 65, 110, 150, 170, 165, 155, 165, 175, 170, 150, 115, 80, 55, 42, 35, 28, 22],
  },
  'flash-sale': {
    id: 'flash-sale',
    label: 'Flash Sale / Exam Result',
    description: 'Quiet day followed by a massive 3-hour burst that stresses auto-scaling delay.',
    users: 500,
    storageGb: 300,
    dataOutGb: 1200,
    osControlNeeded: true,
    dataOnCampus: false,
    customApp: true,
    sharedWithColleges: false,
    curve: [30, 25, 20, 20, 25, 35, 50, 75, 95, 110, 120, 130, 135, 140, 160, 210, 580, 740, 620, 360, 190, 120, 80, 45],
  },
  'campus-consortium': {
    id: 'campus-consortium',
    label: 'Multi-College Portal',
    description: 'Shared academic portal used by ABES and partner institutions.',
    users: 400,
    storageGb: 180,
    dataOutGb: 350,
    osControlNeeded: false,
    dataOnCampus: false,
    customApp: true,
    sharedWithColleges: true,
    curve: [25, 20, 18, 18, 22, 40, 80, 130, 210, 240, 230, 200, 185, 220, 250, 230, 190, 160, 130, 100, 80, 60, 40, 30],
  },
};

export const RECOMMENDATION_RULES = [
  {
    id: 'SM-1',
    type: 'Service Model',
    outcome: 'IaaS',
    condition: 'OS-level control is required (custom kernel, system packages, or legacy runtime).',
  },
  {
    id: 'SM-2',
    type: 'Service Model',
    outcome: 'SaaS',
    condition: 'OS-level control is not needed, the workload is a standard tool (not a custom app), and user count is positive.',
  },
  {
    id: 'SM-3',
    type: 'Service Model',
    outcome: 'SaaS (cost check)',
    condition: 'OS-level control is not needed and SaaS is cheaper than both PaaS and On-Demand IaaS.',
  },
  {
    id: 'SM-4',
    type: 'Service Model',
    outcome: 'PaaS',
    condition: 'Custom app workload without OS-level control requirements (or default cloud-native startup fit).',
  },
  {
    id: 'DM-1',
    type: 'Deployment Model',
    outcome: 'Private Cloud',
    condition: 'Data must stay on campus AND traffic is relatively steady (peak-to-average ratio ≤ 2.0×).',
  },
  {
    id: 'DM-2',
    type: 'Deployment Model',
    outcome: 'Hybrid Cloud',
    condition: 'Data must stay on campus AND traffic is bursty (peak-to-average ratio > 2.0×), so peaks burst to public cloud.',
  },
  {
    id: 'DM-3',
    type: 'Deployment Model',
    outcome: 'Community Cloud',
    condition: 'Data does not have to stay on campus AND the app is shared across multiple colleges / partner departments.',
  },
  {
    id: 'DM-4',
    type: 'Deployment Model',
    outcome: 'Public Cloud',
    condition: 'Default for startups with no campus residency requirement: lowest upfront cost and full elasticity.',
  },
];
