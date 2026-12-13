import { DemoApp } from "@/components/demo/demo-app";

// The investor platform. Old `?rol=inquilino` links redirect to /inquilino (next.config.ts).
export default function DemoRoute() {
  return <DemoApp role="inversor" />;
}
