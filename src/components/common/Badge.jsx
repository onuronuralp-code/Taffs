import './Badge.css';

const typeConfig = {
  mevcut: { label: 'Mevcut Hasta', className: 'badge--mevcut' },
  potansiyel: { label: 'Potansiyel Hasta', className: 'badge--potansiyel' },
  riskli: { label: 'Riskli', className: 'badge--riskli' },
  acil: { label: 'Acil', className: 'badge--acil' },
};

export default function Badge({ type, label, className = '' }) {
  const config = typeConfig[type] || {};
  const displayLabel = label || config.label || type;
  const badgeClass = config.className || '';

  return (
    <span className={`badge ${badgeClass} ${className}`}>
      {displayLabel}
    </span>
  );
}
