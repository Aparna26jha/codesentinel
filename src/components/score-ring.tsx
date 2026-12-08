import { verdictColor } from "@/components/verdict-pill";
import type { Verdict } from "@/lib/engine/types";

export function ScoreRing({ score, verdict }: { score: number; verdict: Verdict }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;
  return (
    <svg className="score-ring" viewBox="0 0 140 140" role="img" aria-label={`Score ${score} out of 100`}>
      <circle cx="70" cy="70" r={radius} fill="none" stroke="#2c364a" strokeWidth="10" />
      <circle
        className="value"
        cx="70"
        cy="70"
        r={radius}
        fill="none"
        stroke={verdictColor(verdict)}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
      />
      <text className="num" x="70" y="66" textAnchor="middle">
        {score}
      </text>
      <text className="den" x="70" y="86" textAnchor="middle">
        / 100
      </text>
    </svg>
  );
}
