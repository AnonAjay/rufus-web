import React from "react";
import "./StuntMotionSvg.css";

export interface StuntMotionSvgProps {
  stuntId: string;
  customAngles?: [number, number, number, number];
}

export const StuntMotionSvg: React.FC<StuntMotionSvgProps> = ({
  stuntId,
  customAngles,
}) => {
  const norm = stuntId.toLowerCase().trim();
  const isCustom = Boolean(customAngles);

  // Side-profile leg rotations derived from custom [FL, FR, BL, BR] when provided
  const frontRot = customAngles ? Math.round((customAngles[0] - 90) * 0.7) : 0;
  const backRot = customAngles ? Math.round((customAngles[2] - 90) * 0.7) : 0;

  return (
    <div className={`stunt-svg-wrap anim-${isCustom ? "custom" : norm}`}>
      <svg
        viewBox="0 0 120 92"
        width="108"
        height="82"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Ground Shadow */}
        <ellipse cx="60" cy="83" rx="34" ry="4.5" fill="rgba(0, 229, 255, 0.16)" />

        {/* Far-side subtle pill legs */}
        <g className="svg-leg-far-back" style={isCustom ? { transform: `rotate(${backRot}deg)`, transformOrigin: "39px 62px" } : undefined}>
          <rect x="35" y="58" width="9" height="22" rx="4.5" fill="#94a3b8" opacity="0.55" />
        </g>
        <g className="svg-leg-far-front" style={isCustom ? { transform: `rotate(${frontRot}deg)`, transformOrigin: "79px 62px" } : undefined}>
          <rect x="75" y="58" width="9" height="22" rx="4.5" fill="#94a3b8" opacity="0.55" />
        </g>

        {/* Whole Body & Head Group (leans on play-bow, lowers on sit, sways on wag) */}
        <g className="svg-body-rig">
          {/* Square Rounded-Corner Head Housing + OLED */}
          <rect
            x="55"
            y="11"
            width="36"
            height="28"
            rx="6"
            fill="#e8f0f8"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1.2"
          />
          <rect x="61" y="17" width="24" height="15" rx="3.5" fill="#070b14" />
          <rect className="svg-eye" x="66" y="21" width="5.5" height="7.5" rx="2" fill="#00e5ff" />
          <rect className="svg-eye" x="74.5" y="21" width="5.5" height="7.5" rx="2" fill="#00e5ff" />

          {/* Frosted White Translucent Rounded PLA Torso + Vertical Ribs */}
          <rect
            x="29"
            y="36"
            width="60"
            height="30"
            rx="7"
            fill="rgba(232, 240, 248, 0.88)"
            stroke="rgba(255,255,255,0.4)"
            strokeWidth="1.2"
          />
          <line x1="40" y1="41" x2="40" y2="61" stroke="rgba(148,163,184,0.38)" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="48" y1="41" x2="48" y2="61" stroke="rgba(148,163,184,0.38)" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="56" y1="41" x2="56" y2="61" stroke="rgba(148,163,184,0.38)" strokeWidth="1.6" strokeLinecap="round" />

          {/* Recessed Front Circular Speaker Bay */}
          <circle cx="80" cy="51" r="8.5" fill="#cbd5e1" opacity="0.9" />
          <circle cx="80" cy="51" r="6" fill="#0f172a" />

          {/* Lower Sled Plate */}
          <rect x="27" y="61" width="64" height="6" rx="3" fill="#cbd5e1" />
        </g>

        {/* Near-side Blue SG90 Servo Hubs + White Pill Legs */}
        <g
          className="svg-leg-back"
          style={isCustom ? { transform: `rotate(${backRot}deg)`, transformOrigin: "39px 62px" } : undefined}
        >
          <circle cx="39" cy="62" r="4.5" fill="#0284c7" />
          <rect x="34" y="60" width="10" height="22" rx="5" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.9" />
          <circle cx="39" cy="62" r="2.2" fill="#e2e8f0" />
        </g>

        <g
          className="svg-leg-front"
          style={isCustom ? { transform: `rotate(${frontRot}deg)`, transformOrigin: "79px 62px" } : undefined}
        >
          <circle cx="79" cy="62" r="4.5" fill="#0284c7" />
          <rect x="74" y="60" width="10" height="22" rx="5" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.9" />
          <circle cx="79" cy="62" r="2.2" fill="#e2e8f0" />
        </g>
      </svg>
    </div>
  );
};
