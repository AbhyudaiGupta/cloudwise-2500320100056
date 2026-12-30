import { SYSTEM_CONFIG } from '@/config/cloudwise';

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  const hasDecimals = Math.abs(num - Math.round(num)) >= 0.005;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })}`;
}

export function validateWorkload(input) {
  const errors = [];

  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object.'], workload: null };
  }

  const users = Number(input.users);
  if (!Number.isFinite(users) || users < 0 || !Number.isInteger(users)) {
    errors.push('users must be a non-negative whole number.');
  }

  const storageGb = Number(input.storageGb);
  if (!Number.isFinite(storageGb) || storageGb < 0) {
    errors.push('storageGb must be a non-negative number.');
  }

  const dataOutGb = Number(input.dataOutGb);
  if (!Number.isFinite(dataOutGb) || dataOutGb < 0) {
    errors.push('dataOutGb must be a non-negative number.');
  }

  const trafficCurve = input.trafficCurve;
  if (!Array.isArray(trafficCurve) || trafficCurve.length !== 24) {
    errors.push('trafficCurve must be an array of exactly 24 hourly req/s values.');
  } else {
    for (let i = 0; i < 24; i++) {
      const val = Number(trafficCurve[i]);
      if (!Number.isFinite(val) || val < 0) {
        errors.push(`trafficCurve[${i}] must be a non-negative number.`);
        break;
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, workload: null };
  }

  return {
    valid: true,
    errors: [],
    workload: {
      name: typeof input.name === 'string' && input.name.trim() ? input.name.trim().slice(0, 80) : 'Untitled Workload',
      users,
      storageGb: round2(storageGb),
      dataOutGb: round2(dataOutGb),
      osControlNeeded: Boolean(input.osControlNeeded),
      dataOnCampus: Boolean(input.dataOnCampus),
      customApp: input.customApp === undefined ? true : Boolean(input.customApp),
      sharedWithColleges: Boolean(input.sharedWithColleges),
      trafficCurve: trafficCurve.map((v) => round2(Math.max(0, Number(v)))),
    },
  };
}

/**
 * Computes instances needed at each hour using:
 *   ceiling(rps / (capacity * targetUtilisation)), never below minInstances
 */
export function computeNeededInstances(trafficCurve, capacityRps, config = SYSTEM_CONFIG) {
  const effectiveCapacity = capacityRps * config.targetUtilisation;
  return trafficCurve.map((rps) =>
    Math.max(config.minInstances, Math.ceil(Math.max(0, rps) / effectiveCapacity))
  );
}

/**
 * Simulates 24-hour auto-scaling with the configured scale-up delay.
 * - Hour 0 starts warm with `needed[0]` ready instances.
 * - Whenever `needed[h] > serving`, the extra instances take `scaleUpDelayHours`
 *   to boot, so hour `h` experiences an SLA breach (below target utilisation).
 * - Scale-down takes effect on the following hour when demand drops.
 */
export function simulateElasticity(trafficCurve, capacityRps, hourlyRate, config = SYSTEM_CONFIG) {
  const effectiveCapacity = capacityRps * config.targetUtilisation;
  const needed = computeNeededInstances(trafficCurve, capacityRps, config);
  const peakInstances = Math.max(...needed);

  let serving = needed[0];
  let pendingTarget = null;
  let pendingDelayLeft = 0;

  const hourly = [];
  const breachHours = [];

  for (let h = 0; h < config.hoursPerDay; h++) {
    // Activate any previously queued scale-up whose delay has finished
    if (pendingTarget !== null && pendingDelayLeft <= 0) {
      serving = Math.max(serving, pendingTarget);
      pendingTarget = null;
    }

    const rps = trafficCurve[h];
    const req = needed[h];
    const servingCapTarget = serving * effectiveCapacity;
    const servingCapMax = serving * capacityRps;
    const slaBreach = req > serving;
    const hardOverload = rps > servingCapMax;
    const deficit = slaBreach ? req - serving : 0;

    let scalingAction = 'Steady';
    if (slaBreach) {
      scalingAction = `Breach! Queue +${deficit} (ready at ${String((h + config.scaleUpDelayHours) % 24).padStart(2, '0')}:00)`;
      breachHours.push(h);
    } else if (req < serving) {
      scalingAction = `Scale down next hour (-${serving - req})`;
    } else if (h > 0 && serving > hourly[h - 1].serving) {
      scalingAction = `New capacity live (+${serving - hourly[h - 1].serving})`;
    }

    hourly.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      rps: round2(rps),
      needed: req,
      serving,
      fixedPeak: peakInstances,
      effectiveCapacityPerInstance: round2(effectiveCapacity),
      servingCapacityAtTarget: round2(servingCapTarget),
      servingCapacityMax: round2(servingCapMax),
      utilisationPct: servingCapMax > 0 ? round2((rps / servingCapMax) * 100) : 0,
      slaBreach,
      hardOverload,
      deficitInstances: deficit,
      scalingAction,
    });

    // Queue next hour's changes
    if (req > serving) {
      pendingTarget = pendingTarget !== null ? Math.max(pendingTarget, req) : req;
      pendingDelayLeft = config.scaleUpDelayHours - 1;
    } else if (pendingTarget !== null) {
      if (pendingDelayLeft > 0) {
        pendingDelayLeft -= 1;
      }
    } else if (req < serving) {
      serving = req;
    }
  }

  const dailyNeededInstanceHours = needed.reduce((sum, n) => sum + n, 0);
  const dailyFixedInstanceHours = peakInstances * config.hoursPerDay;
  const wastedInstanceHours = dailyFixedInstanceHours - dailyNeededInstanceHours;
  const overProvisionWastePct =
    dailyFixedInstanceHours > 0 ? round2((wastedInstanceHours / dailyFixedInstanceHours) * 100) : 0;

  const monthlyAutoScaleCompute = round2(dailyNeededInstanceHours * config.daysPerMonth * hourlyRate);
  const monthlyFixedCompute = round2(dailyFixedInstanceHours * config.daysPerMonth * hourlyRate);
  const monthlyMoneySaved = round2(monthlyFixedCompute - monthlyAutoScaleCompute);

  return {
    capacityRps,
    effectiveCapacityPerInstance: round2(effectiveCapacity),
    hourlyRate,
    peakInstances,
    minNeeded: Math.min(...needed),
    dailyNeededInstanceHours,
    dailyFixedInstanceHours,
    wastedInstanceHours,
    overProvisionWastePct,
    monthlyAutoScaleCompute,
    monthlyFixedCompute,
    monthlyMoneySaved,
    breachCount: breachHours.length,
    breachHours,
    hardOverloadHours: hourly.filter((x) => x.hardOverload).map((x) => x.hour),
    hourly,
  };
}

/**
 * Bonus: Finds the cheapest mix of always-on Reserved instances + burst On-Demand
 * instances across every IaaS VM size.
 */
export function computeOptimalMixedPlan(trafficCurve, storageCost, transferCost, config = SYSTEM_CONFIG) {
  const candidates = [];

  for (const vm of config.iaasVms) {
    const needed = computeNeededInstances(trafficCurve, vm.capacityRps, config);
    const peak = Math.max(...needed);
    const reservedHourlyRate = vm.hourlyRate * (1 - config.reservedDiscount);

    let bestForVm = null;

    for (let reservedCount = 0; reservedCount <= peak; reservedCount++) {
      const reservedCompute = round2(reservedCount * config.hoursPerMonth * reservedHourlyRate);
      const dailyOnDemandHours = needed.reduce((sum, n) => sum + Math.max(0, n - reservedCount), 0);
      const onDemandCompute = round2(dailyOnDemandHours * config.daysPerMonth * vm.hourlyRate);
      const compute = round2(reservedCompute + onDemandCompute);
      const total = round2(compute + storageCost + transferCost);

      const candidate = {
        vmId: vm.id,
        vmName: vm.name,
        vmShortName: vm.shortName,
        specs: vm.specs,
        reservedCount,
        peakInstances: peak,
        maxOnDemandBurst: Math.max(0, peak - reservedCount),
        dailyOnDemandHours,
        reservedCompute,
        onDemandCompute,
        compute,
        storage: storageCost,
        transfer: transferCost,
        total,
      };

      if (!bestForVm || candidate.total < bestForVm.total) {
        bestForVm = candidate;
      }
    }

    candidates.push(bestForVm);
  }

  candidates.sort((a, b) => a.total - b.total);
  const best = candidates[0];

  // Compare against pure on-demand and pure reserved of the same VM size
  const sameVm = config.iaasVms.find((v) => v.id === best.vmId);
  const needed = computeNeededInstances(trafficCurve, sameVm.capacityRps, config);
  const pureOnDemandTotal = round2(
    needed.reduce((s, n) => s + n, 0) * config.daysPerMonth * sameVm.hourlyRate + storageCost + transferCost
  );
  const pureReservedTotal = round2(
    best.peakInstances * config.hoursPerMonth * sameVm.hourlyRate * (1 - config.reservedDiscount) +
      storageCost +
      transferCost
  );

  return {
    best: {
      ...best,
      savingsVsPureOnDemand: round2(pureOnDemandTotal - best.total),
      savingsVsPureReserved: round2(pureReservedTotal - best.total),
    },
    byVmSize: candidates,
  };
}

/**
 * Bonus: Calculates cumulative costs from Month 0 to 48 for On-Premise vs cheapest cloud option
 * and identifies the exact break-even month.
 */
export function computeBreakEven(onPremiseServers, cheapestCloudOption, config = SYSTEM_CONFIG) {
  const upfrontCapex = onPremiseServers * config.onPremise.oneTimeCost;
  const monthlyOnPremOpex = onPremiseServers * config.onPremise.monthlyPowerAndUpkeep;
  const cloudMonthly = cheapestCloudOption.total;

  const series = [];
  let breakEvenMonth = null;

  for (let m = 0; m <= config.breakEvenHorizonMonths; m++) {
    const onPremCumulative = round2(upfrontCapex + monthlyOnPremOpex * m);
    const cloudCumulative = round2(cloudMonthly * m);

    if (breakEvenMonth === null && m > 0 && onPremCumulative <= cloudCumulative) {
      breakEvenMonth = m;
    }

    series.push({
      month: m,
      onPremCumulative,
      cloudCumulative,
      difference: round2(onPremCumulative - cloudCumulative),
    });
  }

  return {
    horizonMonths: config.breakEvenHorizonMonths,
    comparedCloudOption: cheapestCloudOption.name,
    cloudMonthlyCost: cloudMonthly,
    onPremUpfrontCapex: upfrontCapex,
    onPremMonthlyOpex: monthlyOnPremOpex,
    breakEvenMonth,
    summary:
      cloudMonthly <= monthlyOnPremOpex
        ? `${cheapestCloudOption.name} (${formatINR(cloudMonthly)}/mo) is cheaper than on-premise power & upkeep alone (${formatINR(monthlyOnPremOpex)}/mo), so on-premise never breaks even.`
        : breakEvenMonth !== null
        ? `On-premise breaks even with ${cheapestCloudOption.name} in Month ${breakEvenMonth} (${(breakEvenMonth / 12).toFixed(1)} years).`
        : `On-premise does not break even with ${cheapestCloudOption.name} within ${config.breakEvenHorizonMonths} months.`,
    series,
  };
}

/**
 * Transparent rule-based recommendation engine (all rules listed on /how-we-decide).
 */
export function recommendModels(workload, stats, costsByKey) {
  const reasons = [];
  let serviceModel;
  let serviceRuleId;

  if (workload.osControlNeeded) {
    serviceModel = 'IaaS';
    serviceRuleId = 'SM-1';
    reasons.push('Rule SM-1: You require OS-level control, which only IaaS virtual machines provide.');
  } else if (!workload.customApp && workload.users > 0) {
    serviceModel = 'SaaS';
    serviceRuleId = 'SM-2';
    reasons.push(
      `Rule SM-2: Standard turnkey tool (not a custom app) with ${workload.users} users and no OS-level control needed → SaaS minimises ops effort.`
    );
  } else if (
    workload.users > 0 &&
    costsByKey.saas.total < costsByKey.paas.total &&
    costsByKey.saas.total < costsByKey.onDemandIaas.total
  ) {
    serviceModel = 'SaaS';
    serviceRuleId = 'SM-3';
    reasons.push(
      `Rule SM-3: No OS-level control needed and SaaS (${formatINR(costsByKey.saas.total)}/mo) is cheaper than PaaS (${formatINR(costsByKey.paas.total)}/mo) and On-Demand IaaS (${formatINR(costsByKey.onDemandIaas.total)}/mo).`
    );
  } else {
    serviceModel = 'PaaS';
    serviceRuleId = 'SM-4';
    reasons.push(
      'Rule SM-4: Custom application with no OS-level control needed → PaaS removes server patching and auto-scales cleanly.'
    );
  }

  let deploymentModel;
  let deploymentRuleId;

  if (workload.dataOnCampus) {
    if (stats.peakToAvgRatio > 2.0) {
      deploymentModel = 'Hybrid Cloud';
      deploymentRuleId = 'DM-2';
      reasons.push(
        `Rule DM-2: Data must stay on campus AND traffic is bursty (${stats.peakToAvgRatio}× peak-to-average > 2.0×) → keep sensitive data on campus and burst peak traffic to public cloud.`
      );
    } else {
      deploymentModel = 'Private Cloud';
      deploymentRuleId = 'DM-1';
      reasons.push(
        `Rule DM-1: Data must stay on campus AND traffic is steady (${stats.peakToAvgRatio}× peak-to-average ≤ 2.0×) → Private Cloud keeps everything on campus.`
      );
    }
  } else if (workload.sharedWithColleges) {
    deploymentModel = 'Community Cloud';
    deploymentRuleId = 'DM-3';
    reasons.push(
      'Rule DM-3: Shared across partner colleges/departments with no strict on-campus residency → Community Cloud pools shared infrastructure and compliance.'
    );
  } else {
    deploymentModel = 'Public Cloud';
    deploymentRuleId = 'DM-4';
    reasons.push(
      `Rule DM-4: No on-campus data restriction and peak traffic of ${stats.peakRps} req/s → Public Cloud gives lowest upfront cost and elastic pay-as-you-go scaling.`
    );
  }

  return {
    serviceModel,
    serviceRuleId,
    deploymentModel,
    deploymentRuleId,
    reasons,
  };
}

/**
 * Main pure calculation entry point used by POST /api/estimate and the UI.
 */
export function evaluateWorkload(rawInput, config = SYSTEM_CONFIG) {
  const { valid, errors, workload } = validateWorkload(rawInput);
  if (!valid) {
    return { valid: false, errors };
  }

  const peakRps = round2(Math.max(...workload.trafficCurve));
  const minRps = round2(Math.min(...workload.trafficCurve));
  const avgRps = round2(workload.trafficCurve.reduce((s, v) => s + v, 0) / 24);
  const peakToAvgRatio = avgRps > 0 ? round2(peakRps / avgRps) : 1;

  const stats = { peakRps, minRps, avgRps, peakToAvgRatio };

  const storageCost = round2(workload.storageGb * config.storageRatePerGbMonth);
  const transferCost = round2(workload.dataOutGb * config.dataTransferOutRatePerGb);

  // 1. Evaluate all 3 IaaS VM sizes for On-Demand and Reserved
  const iaasBreakdown = config.iaasVms.map((vm) => {
    const elasticity = simulateElasticity(workload.trafficCurve, vm.capacityRps, vm.hourlyRate, config);
    const reservedMonthlyCompute = round2(
      elasticity.peakInstances * config.hoursPerMonth * vm.hourlyRate * (1 - config.reservedDiscount)
    );
    return {
      vmId: vm.id,
      name: vm.name,
      shortName: vm.shortName,
      specs: vm.specs,
      hourlyRate: vm.hourlyRate,
      capacityRps: vm.capacityRps,
      peakInstances: elasticity.peakInstances,
      onDemand: {
        compute: elasticity.monthlyAutoScaleCompute,
        storage: storageCost,
        transfer: transferCost,
        total: round2(elasticity.monthlyAutoScaleCompute + storageCost + transferCost),
      },
      reserved: {
        compute: reservedMonthlyCompute,
        storage: storageCost,
        transfer: transferCost,
        total: round2(reservedMonthlyCompute + storageCost + transferCost),
      },
      elasticity,
    };
  });

  const bestOnDemandIaas = [...iaasBreakdown].sort((a, b) => a.onDemand.total - b.onDemand.total)[0];
  const bestReservedIaas = [...iaasBreakdown].sort((a, b) => a.reserved.total - b.reserved.total)[0];

  // 2. PaaS option
  const paasElasticity = simulateElasticity(
    workload.trafficCurve,
    config.paas.capacityRps,
    config.paas.hourlyRate,
    config
  );
  const paasOption = {
    key: 'paas',
    name: 'PaaS App Instance',
    detail: `₹${config.paas.hourlyRate}/hr · ${config.paas.capacityRps} req/s/instance`,
    peakInstances: paasElasticity.peakInstances,
    compute: paasElasticity.monthlyAutoScaleCompute,
    storage: storageCost,
    transfer: transferCost,
    total: round2(paasElasticity.monthlyAutoScaleCompute + storageCost + transferCost),
  };

  // 3. SaaS option
  const saasCompute = round2(workload.users * config.saas.perUserMonthlyRate);
  const saasOption = {
    key: 'saas',
    name: 'SaaS Subscription',
    detail: `${workload.users} users × ₹${config.saas.perUserMonthlyRate}/user/mo`,
    peakInstances: null,
    compute: saasCompute,
    storage: storageCost,
    transfer: transferCost,
    total: round2(saasCompute + storageCost + transferCost),
  };

  // 4. On-Premise option (= VM Large hardware amortized over 36 mo + ₹3,000/mo power & upkeep)
  const onPremServers = Math.max(
    config.minInstances,
    Math.ceil(peakRps / (config.onPremise.capacityRps * config.targetUtilisation))
  );
  const onPremAmortizedCapex = round2(
    (config.onPremise.oneTimeCost / config.onPremise.amortizationMonths) * onPremServers
  );
  const onPremPower = round2(config.onPremise.monthlyPowerAndUpkeep * onPremServers);
  const onPremCompute = round2(onPremAmortizedCapex + onPremPower);
  const onPremOption = {
    key: 'onPremise',
    name: 'On-Premise (Amortized)',
    detail: `${onPremServers} server(s) · ₹2,40,000/36 mo + ₹3,000/mo upkeep`,
    peakInstances: onPremServers,
    capexMonthly: onPremAmortizedCapex,
    powerUpkeepMonthly: onPremPower,
    compute: onPremCompute,
    storage: 0,
    transfer: 0,
    total: onPremCompute,
    note: 'Uses campus disk and ISP; ABES Cloud storage and egress charges do not apply.',
  };

  // 5. Required 5-option monthly comparison array
  const onDemandIaasOption = {
    key: 'onDemandIaas',
    name: `On-Demand IaaS (${bestOnDemandIaas.shortName})`,
    detail: `${bestOnDemandIaas.specs} · ₹${bestOnDemandIaas.hourlyRate}/hr · auto-scaled`,
    vmId: bestOnDemandIaas.vmId,
    peakInstances: bestOnDemandIaas.peakInstances,
    ...bestOnDemandIaas.onDemand,
  };

  const reservedIaasOption = {
    key: 'reservedIaas',
    name: `Reserved IaaS (${bestReservedIaas.shortName})`,
    detail: `${bestReservedIaas.peakInstances} reserved · 40% off × 720 hrs`,
    vmId: bestReservedIaas.vmId,
    peakInstances: bestReservedIaas.peakInstances,
    ...bestReservedIaas.reserved,
  };

  const monthlyComparison = [
    onDemandIaasOption,
    reservedIaasOption,
    paasOption,
    saasOption,
    onPremOption,
  ];

  // 6. Recommendation engine
  const recommendation = recommendModels(workload, stats, {
    onDemandIaas: onDemandIaasOption,
    reservedIaas: reservedIaasOption,
    paas: paasOption,
    saas: saasOption,
    onPremise: onPremOption,
  });

  // 7. Bonus: Mixed Reserved + On-Demand plan optimizer
  const mixedPlan = computeOptimalMixedPlan(workload.trafficCurve, storageCost, transferCost, config);

  // 8. Bonus: Break-even chart (On-Premise vs cheapest cloud option)
  const cloudCandidates = [
    onDemandIaasOption,
    reservedIaasOption,
    paasOption,
    {
      key: 'mixedIaas',
      name: `Mixed IaaS (${mixedPlan.best.reservedCount} res. ${mixedPlan.best.vmShortName} + burst)`,
      total: mixedPlan.best.total,
    },
  ];
  const cheapestCloudOption = [...cloudCandidates].sort((a, b) => a.total - b.total)[0];
  const breakEven = computeBreakEven(onPremServers, cheapestCloudOption, config);

  // Primary cheapest among the 5 core options
  const cheapestOverall = [...monthlyComparison].sort((a, b) => a.total - b.total)[0];

  return {
    valid: true,
    workload,
    stats,
    parametersUsed: {
      targetUtilisation: config.targetUtilisation,
      minInstances: config.minInstances,
      scaleUpDelayHours: config.scaleUpDelayHours,
      hoursPerMonth: config.hoursPerMonth,
      reservedDiscount: config.reservedDiscount,
      storageRatePerGbMonth: config.storageRatePerGbMonth,
      dataTransferOutRatePerGb: config.dataTransferOutRatePerGb,
    },
    recommendation,
    monthlyComparison,
    cheapestOverallKey: cheapestOverall.key,
    cheapestOverallName: cheapestOverall.name,
    iaasBreakdown: iaasBreakdown.map(({ elasticity, ...rest }) => rest),
    elasticity: {
      selectedVmId: bestOnDemandIaas.vmId,
      selectedVmName: bestOnDemandIaas.name,
      paas: paasElasticity,
      byVmId: Object.fromEntries(iaasBreakdown.map((x) => [x.vmId, x.elasticity])),
    },
    mixedPlan,
    breakEven,
  };
}
