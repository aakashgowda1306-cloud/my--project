// Shared pieces of the Incident Response Centre (list and detail pages).

export type Stage = { key: string; label: string; position: number };

export const CATEGORIES = ["account_compromise", "malware", "phishing", "data_exposure", "unauthorised_access",
  "policy_violation", "denial_of_service", "other"];

export function StageProgress({ stages, current }: { stages: Stage[]; current: string }) {
  const pos = stages.find((s) => s.key === current)?.position ?? 1;
  return (
    <div className="flex gap-1" role="img" aria-label={`Stage ${pos} of ${stages.length}: ${stages[pos - 1]?.label}`}>
      {stages.map((s) => <span key={s.key} className={`h-1.5 flex-1 rounded-full ${s.position <= pos ? "bg-electric" : "bg-raised"}`} />)}
    </div>
  );
}
