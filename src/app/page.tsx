import { AboutJargon } from "@/features/home/AboutJargon";
import { HomeSetup } from "@/features/quiz/HomeSetup";

export default function Home() {
  return (
    <div className="space-y-5">
      {/* サブタイトルはホームだけに出す（visual-design.md 2章・7.1） */}
      <p className="text-xs leading-normal text-muted">外資系・コンサルでJargonに悩まされているすべての人へ</p>
      <HomeSetup />
      <AboutJargon />
    </div>
  );
}
