type ChevronProps = {
  direction: "up" | "down" | "left" | "right";
  className?: string;
};

export function Chevron({ direction, className }: ChevronProps) {
  const rotate =
    direction === "down"
      ? 0
      : direction === "up"
        ? 180
        : direction === "left"
          ? 90
          : -90;
  return (
    <svg
      className={className ? `chevron ${className}` : "chevron"}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      <path
        d="M3 6 L8 11 L13 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
