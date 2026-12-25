import { PageHeader } from "@/components/page-header";
import { VerifyForm } from "./verify-form";

export const metadata = { title: "Verify" };

export default function VerifyPage() {
  return (
    <div className="space-y-10">
      <PageHeader title="Verify" description="Found an image and want to know whose style it is? Upload it. If it was drawn with a DNA here, you'll see the artist, even if the credit band was cropped off." />
      <div className="max-w-3xl"><VerifyForm /></div>
    </div>
  );
}
