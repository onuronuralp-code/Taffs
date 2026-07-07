import './Avatar.css';

const colors = [
  '#3B82F6', '#10B981', '#F59E0B', '#EF4444',
  '#8B5CF6', '#EC4899', '#06B6D4', '#6366F1',
];

function getColorFromName(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

function getInitials(name) {
  return name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function Avatar({ name, size = 'md', className = '' }) {
  const bgColor = getColorFromName(name);
  const initials = getInitials(name);

  return (
    <div
      className={`avatar avatar--${size} ${className}`}
      style={{ backgroundColor: bgColor }}
      title={name}
    >
      <span className="avatar__initials">{initials}</span>
    </div>
  );
}
