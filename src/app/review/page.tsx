import type { Metadata } from "next";
import { ReviewView } from "@/features/progress/ReviewView";

export const metadata: Metadata = { title: "見直し" };

export default function ReviewPage() {
  return <ReviewView />;
}
