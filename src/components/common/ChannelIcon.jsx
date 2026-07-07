import { FaWhatsapp, FaInstagram, FaPhone } from 'react-icons/fa';
import { FiGlobe, FiFileText } from 'react-icons/fi';

const channelConfig = {
  whatsapp: { icon: FaWhatsapp, label: 'WhatsApp', color: 'var(--channel-whatsapp)' },
  instagram: { icon: FaInstagram, label: 'Instagram', color: 'var(--channel-instagram)' },
  web: { icon: FiGlobe, label: 'Web', color: 'var(--channel-web)' },
  phone: { icon: FaPhone, label: 'Phone', color: 'var(--channel-phone)' },
  form: { icon: FiFileText, label: 'Form', color: 'var(--channel-form)' },
};

export default function ChannelIcon({ channel, showLabel = false, size = 14 }) {
  const config = channelConfig[channel];
  if (!config) return null;

  const Icon = config.icon;

  return (
    <span
      className="channel-icon"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        color: config.color,
        fontSize: `${size}px`,
      }}
      title={config.label}
    >
      <Icon />
      {showLabel && (
        <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 500 }}>
          {config.label}
        </span>
      )}
    </span>
  );
}
