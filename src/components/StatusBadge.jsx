export default function StatusBadge({ done }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
        done ? "bg-frost text-plum" : "border border-coral/50 bg-coral/10 text-coral"
      }`}
    >
      {done ? "✓ Completed & Saved in Vault" : "⏳ Waiting for Partner 2"}
    </span>
  );
}