import { ProductionLiveTestGuide } from "@/components/landing/ProductionLiveTestGuide";

export const metadata = {
  title: "Production Live Test Guide — TIKCAST LIVE",
  description:
    "Step-by-step production live test: HTTPS site, Supabase studio, OBS WebSocket, TikTok RTMP.",
};

export default function LiveTestRoute() {
  return <ProductionLiveTestGuide />;
}
