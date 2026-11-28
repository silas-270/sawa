import type { ReactNode, SVGProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Pictogram set, one per dosage form (generic icons come from Phosphor, see listing-ui.tsx).
 * 24×24, 1.6 stroke, round caps – two-tone: stroke = currentColor, fill = var(--pict-fill).
 */

export type DosageForm =
  | "tablet" | "capsule" | "bottle" | "drops" | "vial" | "ampoule" | "iv" | "sachet" | "tube" | "suppository" | "inhaler" | "box";

/** Guess the dosage form from the WHO eEML product name / route and its base unit. */
export function dosageForm(product: { name: string; base_unit: string; attributes?: unknown }): DosageForm {
  const attrs = (product.attributes ?? {}) as { route?: string[] };
  const text = `${product.name} ${(attrs.route ?? []).join(" ")}`.toLowerCase();
  const unit = product.base_unit.toLowerCase();
  if (/suppositor/.test(text)) return "suppository";
  if (/inhal|spray|aerosol|actuation/.test(text)) return "inhaler";
  if (/cream|ointment|gel\b|lotion/.test(text)) return "tube";
  if (/drops|eye|ear/.test(text)) return "drops";
  if (unit === "capsule" || /capsule/.test(text)) return "capsule";
  if (unit === "tablet" || /tablet/.test(text)) return "tablet";
  if (unit === "sachet" || /sachet|oral rehydration/.test(text)) return "sachet";
  if (unit === "ampoule" || /ampoule/.test(text)) return "ampoule";
  if (unit === "vial" || /vial|injection/.test(text)) return "vial";
  if (unit === "ml" && /\biv\b|infusion|parenteral/.test(text)) return "iv";
  if (unit === "ml") return "bottle";
  return "box";
}

const fill = { fill: "var(--pict-fill, currentColor)", fillOpacity: "var(--pict-fill-opacity, 0.18)", stroke: "none" } as const;

const shapes: Record<DosageForm, ReactNode> = {
  tablet: (
    <>
      <ellipse cx="16" cy="7.4" rx="5" ry="2.5" style={fill} />
      <ellipse cx="16" cy="7.4" rx="5" ry="2.5" />
      <path d="M11 7.4v1.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V7.4" />
      <ellipse cx="9" cy="14.6" rx="6.5" ry="3.2" style={fill} />
      <ellipse cx="9" cy="14.6" rx="6.5" ry="3.2" />
      <path d="M2.5 14.6v1.9c0 1.8 2.9 3.2 6.5 3.2s6.5-1.4 6.5-3.2v-1.9" />
      <path d="M5.4 13.1 12.6 16.1" />
    </>
  ),
  capsule: (
    <g transform="rotate(-40 12 12)">
      <path d="M12 8.3H7.7a3.7 3.7 0 0 0 0 7.4H12z" style={fill} />
      <rect x="4" y="8.3" width="16" height="7.4" rx="3.7" />
      <path d="M12 8.3v7.4" />
      <path d="M14.6 10.4h2.6" strokeWidth="1.2" />
    </g>
  ),
  bottle: (
    <>
      <path d="M9.2 12h5.6v5H9.2z" style={fill} />
      <rect x="9.3" y="2.8" width="5.4" height="3.2" rx=".8" />
      <path d="M9.6 6h4.8l1.9 3.6V19a2 2 0 0 1-2 2H9.7a2 2 0 0 1-2-2V9.6z" />
      <path d="M9.2 12h5.6v5H9.2z" />
    </>
  ),
  drops: (
    <>
      <path d="M12 12.4s-2.1 2.3-2.1 3.7a2.1 2.1 0 0 0 4.2 0c0-1.4-2.1-3.7-2.1-3.7z" style={{ ...fill, fillOpacity: 0.55 }} />
      <path d="M10.6 2.6h2.8l.6 3.8h-4z" />
      <path d="M9.6 6.4h4.8v2.2H9.6z" />
      <path d="M8.6 8.6h6.8A1.6 1.6 0 0 1 17 10.2v9.2a1.6 1.6 0 0 1-1.6 1.6H8.6A1.6 1.6 0 0 1 7 19.4v-9.2a1.6 1.6 0 0 1 1.6-1.6z" />
      <path d="M12 12.4s-2.1 2.3-2.1 3.7a2.1 2.1 0 0 0 4.2 0c0-1.4-2.1-3.7-2.1-3.7z" />
    </>
  ),
  vial: (
    <>
      <path d="M8 13.5h8v6A1.5 1.5 0 0 1 14.5 21h-5A1.5 1.5 0 0 1 8 19.5z" style={fill} />
      <rect x="8.3" y="2.8" width="7.4" height="3.2" rx="1" />
      <path d="M9.6 6v1.4L8 9.2v10.3A1.5 1.5 0 0 0 9.5 21h5a1.5 1.5 0 0 0 1.5-1.5V9.2l-1.6-1.8V6" />
      <path d="M8 13.5h8" />
    </>
  ),
  ampoule: (
    <>
      <path d="M9 14.2h6v5.3a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 9 19.5z" style={fill} />
      <path d="M12 2.5c-1.2 0-2 .9-2 2.2 0 1 .6 1.7 1 2.2-.6.4-1 1-1 1.8v.6L9 11v8.5a1.5 1.5 0 0 0 1.5 1.5h3a1.5 1.5 0 0 0 1.5-1.5V11l-1-1.7v-.6c0-.8-.4-1.4-1-1.8.4-.5 1-1.2 1-2.2 0-1.3-.8-2.2-2-2.2z" />
      <path d="M10.7 7.6h2.6" />
      <path d="M9 14.2h6" />
    </>
  ),
  iv: (
    <>
      <path d="M6 10.5h12v3a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4z" style={fill} />
      <path d="M7 3h10a1 1 0 0 1 1 1v9.5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V4a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="5.6" r=".9" />
      <path d="M6 10.5h12M15 7.6h1.6M15 13.6h1.6" />
      <path d="M12 17.5v4" />
    </>
  ),
  sachet: (
    <>
      <circle cx="12" cy="12" r="3.1" style={fill} />
      <path d="M6 4.5l1-1 1 1 1-1 1 1 1-1 1 1 1-1 1 1 1-1 1 1 1-1 1 1v15l-1 1-1-1-1 1-1-1-1 1-1-1-1 1-1-1-1 1-1-1-1 1-1-1z" />
      <circle cx="12" cy="12" r="3.1" />
      <path d="M15.2 6.6h1.4" />
    </>
  ),
  tube: (
    <>
      <path d="M8.5 8h7l-.5 6.2H9z" style={fill} />
      <path d="M7 3h10v1.6L16 17H8L7 4.6z" />
      <path d="M7.2 5h9.6" />
      <path d="M8 17l1.2 2h5.6L16 17" />
      <rect x="10.2" y="19" width="3.6" height="2.5" rx=".5" />
      <path d="M8.5 8h7l-.5 6.2H9z" />
    </>
  ),
  suppository: (
    <>
      <path d="M12 3.2C9.6 5.1 8.2 7.9 8.2 11h7.6c0-3.1-1.4-5.9-3.8-7.8z" style={fill} />
      <path d="M12 3.2c-2.4 1.9-3.8 4.9-3.8 8.3V20a1 1 0 0 0 1 1h5.6a1 1 0 0 0 1-1v-8.5c0-3.4-1.4-6.4-3.8-8.3z" />
      <path d="M8.2 11h7.6" />
    </>
  ),
  inhaler: (
    <>
      <rect x="9" y="2.6" width="5.2" height="8.6" rx="1.6" style={fill} />
      <rect x="9" y="2.6" width="5.2" height="8.6" rx="1.6" />
      <path d="M7.8 9.4h7.6v7h3.3a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H8.8a1 1 0 0 1-1-1z" />
      <path d="M17 18.7h1.4" />
    </>
  ),
  box: (
    <>
      <path d="M4 7.8 12 4l8 3.8-8 3.9z" style={fill} />
      <path d="M4 7.8 12 4l8 3.8v8.6L12 20l-8-3.6z" />
      <path d="M4 7.8l8 3.9 8-3.9M12 11.7V20" />
      <path d="M8 5.9l8 3.9v3" />
    </>
  ),
};

type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & { label?: string };

function Svg({ label, className, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("shrink-0", className)}
      {...rest}
    >
      {label && <title>{label}</title>}
      {children}
    </svg>
  );
}

export function FormPictogram({ form, ...props }: IconProps & { form: DosageForm }) {
  return <Svg {...props}>{shapes[form]}</Svg>;
}
