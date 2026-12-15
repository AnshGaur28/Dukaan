import { useEffect } from 'react';
import { Link } from 'react-router';

const CONTACT = 'ansh28.dinesh30@gmail.com';
const UPDATED = '16 December 2026';

const Section = ({ title, children }) => (
  <section className="grid gap-3">
    <h2 className="text-xl font-bold">{title}</h2>
    {children}
  </section>
);

const PrivacyPage = () => {
  useEffect(() => {
    document.title = 'Privacy policy · Dukaan';
  }, []);

  return (
    <article className="page max-w-3xl py-10 sm:py-14">
      <h1 className="display text-3xl sm:text-4xl">Privacy policy</h1>
      <p className="mt-2 text-sm text-ink/60">Last updated {UPDATED}</p>

      <div className="mt-8 grid gap-8 leading-relaxed text-ink/85">
        <p>
          Dukaan is a portfolio project by Ansh Gaur. It works like a real shop, but no goods are sent and no money
          is taken. This page explains what the shop keeps about you and why.
        </p>

        <Section title="What we keep">
          <ul className="grid list-disc gap-2 pl-5">
            <li><strong>Your account:</strong> name and email address. Your password is stored only as a one-way hash, so nobody can read it.</li>
            <li><strong>If you log in with Google:</strong> your name, email address and Google account ID. We never see your Google password.</li>
            <li><strong>Addresses</strong> you save for delivery, including the phone number on them.</li>
            <li><strong>What you do in the shop:</strong> cart, wishlist, orders, reviews and the notifications about them.</li>
            <li><strong>If you chat with us:</strong> your messages and the page you wrote from. When you are logged in, also your name and, once you have confirmed it, your email address. A key in your browser brings the chat back on your next visit.</li>
            <li><strong>Login sessions:</strong> one cookie that keeps you logged in. A visitor's cart is kept only in their own browser.</li>
            <li><strong>Technical logs:</strong> the time, address and result of each request, kept for a short time to find errors and stop abuse.</li>
          </ul>
        </Section>

        <Section title="Why we keep it">
          <p>
            Only to run the shop: to log you in, show your cart and orders, send the emails you expect (confirming your
            address, resetting your password, order updates) and keep the service safe. There are no ads, no tracking
            across other websites and no selling of data.
          </p>
        </Section>

        <Section title="Who else handles it">
          <p>The shop runs on these services, each only for its own part:</p>
          <ul className="grid list-disc gap-2 pl-5">
            <li><strong>Vercel</strong> serves this website, and <strong>Render</strong> runs the server behind it.</li>
            <li><strong>MongoDB Atlas</strong> stores the database.</li>
            <li><strong>Brevo</strong> sends the emails.</li>
            <li><strong>Backblaze</strong> stores product photos.</li>
            <li>
              <strong>Baatein</strong>, also a project by Ansh Gaur, runs the chat and has its{' '}
              <a className="underline" href="https://chatapp-support.onrender.com/privacy">own privacy policy</a>.
            </li>
            <li><strong>Google</strong>, only if you choose to log in with it.</li>
          </ul>
        </Section>

        <Section title="How long we keep it">
          <p>
            As long as your account exists. When you ask us to delete your account, your personal details are removed
            within 30 days.
          </p>
        </Section>

        <Section title="Your choices">
          <p>
            You can see and change your details on the <Link className="underline" to="/account">profile page</Link>.
            To get a copy of your data or to have your account deleted, write to{' '}
            <a className="underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>
        </Section>
      </div>
    </article>
  );
};

export default PrivacyPage;
