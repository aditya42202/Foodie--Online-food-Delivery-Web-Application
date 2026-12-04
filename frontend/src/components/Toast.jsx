export default function Toast({ message, isError = false }) {
  return (
    <div className={`toast${isError ? ' error' : ''}`} role="status">
      <i className={`fa-solid ${isError ? 'fa-circle-exclamation' : 'fa-circle-check'}`} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
