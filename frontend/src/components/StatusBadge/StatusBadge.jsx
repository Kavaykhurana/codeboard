import styles from './StatusBadge.module.css';

const LABELS = {
  draft: 'Draft',
  submitted: 'Submitted',
  in_review: 'In review',
  changes_requested: 'Changes requested',
  approved: 'Approved',
  closed: 'Closed'
};

export default function StatusBadge({ status }) {
  return (
    <span className={`${styles.badge} ${styles[status] || styles.draft}`}>
      {LABELS[status] || status}
    </span>
  );
}

