import { FloatingSoundMixer } from "@/components/FloatingSoundMixer";

export const metadata = {
  title: "Floating Sound Mixer — TIKCAST LIVE",
  description: "DJ20 floating sound card mixer · Audiomack + Cleared Library only · pads, knobs, auto-duck",
};

export default function MixerPage() {
  return <FloatingSoundMixer variant="full" />;
}
