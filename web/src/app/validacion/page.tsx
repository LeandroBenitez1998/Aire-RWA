import { ValidacionContent } from "@/components/validacion-content";

export const metadata = { title: "Por qué existe Aire · Aire" };

// Aggregates only. Names, phone numbers and listing URLs never leave the
// founder's machine; owners are identified by zone, not neighborhood.
export default function ValidacionPage() {
  return <ValidacionContent />;
}
