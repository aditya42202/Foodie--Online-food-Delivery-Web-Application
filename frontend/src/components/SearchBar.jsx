export default function SearchBar({ value, onChange }) {
  return (
    <label className="search-box">
      <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search for a dish..."
        aria-label="Search food by name"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear search">
          <i className="fa-solid fa-xmark" />
        </button>
      )}
    </label>
  );
}
