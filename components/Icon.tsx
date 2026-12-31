import type { SVGProps } from "react";

export type IconName =
  | "alert-circle"
  | "banknote"
  | "calendar"
  | "check"
  | "chevron-down"
  | "chevron-right"
  | "delete"
  | "download"
  | "history"
  | "layout-grid"
  | "list"
  | "log-out"
  | "minus"
  | "plus"
  | "printer"
  | "qr-code"
  | "refresh-cw"
  | "search"
  | "share"
  | "shopping-bag"
  | "star"
  | "store"
  | "trash-2"
  | "utensils"
  | "wifi-off"
  | "x";

export const ICON_SPRITE = "/icons.svg?v=2";

export function Icon({
  name,
  strokeWidth = 2,
  ...props
}: Omit<SVGProps<SVGSVGElement>, "name"> & { name: IconName }) {
  const decorative = !props["aria-label"] && !props["aria-labelledby"] && !props.role;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={decorative ? true : props["aria-hidden"]}
      {...props}
    >
      <use href={`${ICON_SPRITE}#${name}`} />
    </svg>
  );
}
