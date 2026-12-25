import Link from "next/link";
import { Legal } from "@/components/legal";

export const metadata = { title: "Terms of use" };

export default function Terms() {
  return (
    <Legal title="Terms of use" updated="December 25, 2026">
      <section>
        <h2>Using artistIQ</h2>
        <p>
          artistIQ learns an artist&apos;s style from their work as a DNA, and draws new images with it that always credit the artist.
          By using it you agree to these terms.
        </p>
      </section>

      <section>
        <h2>Your work stays yours</h2>
        <ul>
          <li>Upload only work you made or have the right to use. You keep all rights to your artwork and to your DNA.</li>
          <li>You let us process your uploads to learn the DNA and to make drawings with it, and nothing else. See <Link href="/privacy" className="underline">Privacy</Link> for what we keep.</li>
          <li>You choose whether a DNA is private or public, and can change it at any time.</li>
        </ul>
      </section>

      <section>
        <h2>Public DNAs and drawings</h2>
        <ul>
          <li>Anyone signed in can draw with a public DNA. Each drawing is credited to its artist with a visible band and an invisible watermark.</li>
          <li>Do not remove, crop out, obscure or misrepresent that credit, or present a drawing as the artist&apos;s own hand-made work.</li>
          <li>The DNA declines requests its artist would never make. Do not try to get around that.</li>
          <li>The demo artists&apos; DNAs were learned from public-domain works on Wikimedia Commons.</li>
        </ul>
      </section>

      <section>
        <h2>Not allowed</h2>
        <ul>
          <li>Uploading someone else&apos;s work as your own, or learning a living artist&apos;s style without their consent.</li>
          <li>Hateful, sexual or violent content involving real people, harassment, or anything unlawful.</li>
          <li>Interfering with the service, scraping it, or abusing the sign-in system.</li>
        </ul>
        <p className="mt-3">We may remove content or suspend accounts that break these rules.</p>
      </section>

      <section>
        <h2>No guarantees</h2>
        <p>
          artistIQ is provided as is. AI drawings can be imperfect, and the service may change or be unavailable. To the extent the law
          allows, we are not liable for indirect or consequential losses from using it.
        </p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>We may update these terms. The date at the top shows the latest version; continuing to use artistIQ means you accept it.</p>
      </section>
    </Legal>
  );
}
