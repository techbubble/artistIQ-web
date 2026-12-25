import Link from "next/link";
import { Legal } from "@/components/legal";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <Legal title="Privacy" updated="December 25, 2026">
      <section>
        <h2>The short version</h2>
        <p>
          We do not keep your original artwork. Your uploads are used to learn your style DNA, a JSON description of how you work,
          and the originals are deleted as soon as learning finishes. We keep the DNA and up to 4 small reference copies (768 pixels
          on the long side) that guide new drawings. Delete the DNA and those go too.
        </p>
      </section>

      <section>
        <h2>What we store</h2>
        <ul>
          <li><strong>Account:</strong> your email address and the artist name you choose. We email you one-time sign-in codes; there are no passwords.</li>
          <li><strong>Your works, briefly:</strong> uploads are stored privately until learning finishes, then deleted. Only you can see them while they exist.</li>
          <li><strong>What was learned:</strong> for each work, measurements (palette, line, contrast and similar) and a written analysis; for each DNA, its JSON strand and version history.</li>
          <li><strong>Reference copies:</strong> up to 4 downscaled copies per DNA, private to you, used only to guide drawings made with that DNA.</li>
          <li><strong>Drawings:</strong> the prompt, the image, and its credit and verification code.</li>
          <li><strong>Verify:</strong> images you check on Verify are not stored. We only record whether a credited drawing was found.</li>
        </ul>
      </section>

      <section>
        <h2>Who sees what</h2>
        <ul>
          <li>A private DNA is visible only to you. Only you can draw with it.</li>
          <li>A public DNA&apos;s name, credit, emblem and style description are visible to everyone, and anyone signed in can draw with it. Your works and reference copies are never shown to anyone else.</li>
          <li>Every drawing carries a visible credit band and an invisible watermark naming the DNA and its artist.</li>
        </ul>
      </section>

      <section>
        <h2>Services we use</h2>
        <ul>
          <li><strong>AI models</strong> from Anthropic and Google, reached through Vercel AI Gateway, analyze your works and make drawings. They receive the images and text needed for each request.</li>
          <li><strong>Vercel</strong> hosts the site and private file storage; <strong>Neon</strong> hosts the database.</li>
          <li><strong>An email provider</strong> delivers sign-in codes.</li>
          <li><strong>Vercel Web Analytics</strong> counts page views in aggregate without cookies.</li>
        </ul>
        <p className="mt-3">We do not sell your data, show ads, or use your works to train AI models.</p>
      </section>

      <section>
        <h2>Cookies</h2>
        <p>One cookie keeps you signed in and one remembers light or dark mode. Nothing else.</p>
      </section>

      <section>
        <h2>Deleting your data</h2>
        <ul>
          <li><strong>Start over</strong> on a DNA forgets what was learned and deletes any remaining copies of your works.</li>
          <li><strong>Delete DNA</strong> removes the DNA, its versions, its reference copies and every drawing made with it.</li>
          <li>Drawings already downloaded by others are outside our control, but still carry your credit.</li>
        </ul>
      </section>

      <p className="text-[15px] text-muted">See also the <Link href="/terms" className="underline">Terms of use</Link>.</p>
    </Legal>
  );
}
