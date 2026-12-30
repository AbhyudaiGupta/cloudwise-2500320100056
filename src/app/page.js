import AdvisorClient from '@/components/AdvisorClient';
import { TRAFFIC_TEMPLATES } from '@/config/cloudwise';
import { evaluateWorkload } from '@/lib/advisor';

export default function HomePage() {
  const initialTemplateId = 'food-delivery';
  const tpl = TRAFFIC_TEMPLATES[initialTemplateId];
  const initialResult = evaluateWorkload({
    name: tpl.label,
    users: tpl.users,
    storageGb: tpl.storageGb,
    dataOutGb: tpl.dataOutGb,
    osControlNeeded: tpl.osControlNeeded,
    dataOnCampus: tpl.dataOnCampus,
    customApp: tpl.customApp,
    sharedWithColleges: tpl.sharedWithColleges,
    trafficCurve: tpl.curve,
  });

  return (
    <AdvisorClient
      templates={TRAFFIC_TEMPLATES}
      initialResult={initialResult}
      initialTemplateId={initialTemplateId}
    />
  );
}
