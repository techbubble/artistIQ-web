import { VerifyForm } from "./verify-form";

export const metadata = { title: "Verify" };

export default function VerifyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div className="space-y-3">
        <p className="eyebrow">Verify</p>
        <h1 className="font-serif text-6xl">Whose style is this?</h1>
        <p className="text-muted">Drop in any image. If it was drawn with a DNA here, we find the artist, even if the credit band was cropped or the metadata stripped.</p>
      </div>
      <VerifyForm />
    </div>
  );
}
