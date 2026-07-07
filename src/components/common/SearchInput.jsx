import { FiSearch } from 'react-icons/fi';
import './SearchInput.css';

export default function SearchInput({ value, onChange, placeholder = 'Ara...' }) {
  return (
    <div className="search-input">
      <FiSearch className="search-input__icon" />
      <input
        type="text"
        className="search-input__field"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
