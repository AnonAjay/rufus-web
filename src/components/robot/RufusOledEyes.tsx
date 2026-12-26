import React from "react";
import "./RufusOledEyes.css";

export type RufusEyeMood =
  | "idle"
  | "neutral"
  | "happy"
  | "sad"
  | "angry"
  | "surprised"
  | "fear"
  | "disgust"
  | "listening"
  | "thinking"
  | "sleepy"
  | "confused"
  | "alert"
  | "focus"
  | "speaking"
  | "blocked"
  | "sleeping"
  | "waking";

export interface RufusOledEyesProps {
  mood?: RufusEyeMood | string;
  size?: "sm" | "md" | "lg";
  framed?: boolean;
  className?: string;
}

export const RufusOledEyes: React.FC<RufusOledEyesProps> = ({
  mood = "idle",
  size = "md",
  framed = true,
  className = "",
}) => {
  const normalized = (mood || "idle").toLowerCase().trim();
  const moodClass = `oled-mood-${normalized === "neutral" ? "idle" : normalized}`;

  if (!framed) {
    return (
      <div className={`rufus-oled-eyes bare size-${size} ${moodClass} ${className}`}>
        <div className="rufus-oled-eye left" />
        <div className="rufus-oled-eye right" />
      </div>
    );
  }

  return (
    <div className={`rufus-oled-frame size-${size} ${moodClass} ${className}`}>
      <div className="rufus-oled-glow" />
      <div className="rufus-oled-bezel">
        <div className="rufus-oled-eyes">
          <div className="rufus-oled-eye left" />
          <div className="rufus-oled-eye right" />
        </div>
      </div>
    </div>
  );
};
