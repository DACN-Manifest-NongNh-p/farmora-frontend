import wordmark from "@/assets/farmora-wordmark.png";
import "./wordmark.css";

/** The full Farmora wordmark (leaf "o", green to orange). */
export function Wordmark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  return <img src={wordmark} alt="Farmora" className={`fm-wordmark fm-wordmark--${size}`} draggable={false} />;
}
