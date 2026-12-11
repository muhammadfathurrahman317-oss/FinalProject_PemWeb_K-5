import { BoxIcon } from "./Icons.jsx";

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D4CE] bg-[#F7F7F5] px-6 py-14 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E6E6E2] bg-white text-[#52525B]">
        <BoxIcon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#141416]">{title}</h3>
      {description && <p className="mt-1 max-w-md text-xs text-[#71717A]">{description}</p>}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center rounded-lg bg-[#141416] px-4 py-2 text-xs font-semibold text-white hover:bg-[#27272A]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
