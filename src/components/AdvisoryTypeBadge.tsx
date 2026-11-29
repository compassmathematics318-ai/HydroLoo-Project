import { advisoryTypeKey, advisoryTypeLabel, type AdvisoryInput } from '../lib/advisories';
export default function AdvisoryTypeBadge({ value }: { value: AdvisoryInput['advisory_type'] }) {
  return (
    <span className={`advisory-type-badge advisory-type-${advisoryTypeKey(value)}`}>
      {advisoryTypeLabel(value)}
    </span>
  );
}
