import type { Metadata } from "next";
import { LegalPage } from "@/components/app/legal-page";

export const metadata: Metadata = { title: "Privacy Policy", description: "What Tably stores, why, and for how long." };

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated="12 December 2026">
      <p>Tably stores only what it needs to run orders for a restaurant. We do not sell data and we do not use ad trackers.</p>
      <h2>Restaurant owners and staff</h2>
      <ul>
        <li>Your email address and a secure hash of your password, to sign you in.</li>
        <li>Your restaurant&apos;s details, menu, tables and orders, which you and your team manage.</li>
        <li>For owners only: dish costs, staff hourly rates and shift times, used for the profit page. Staff never see these.</li>
      </ul>
      <h2>Guests</h2>
      <ul>
        <li>Guests do not create an account. Their phone gets an anonymous session for the table visit.</li>
        <li>A first name is optional. It shows the staff whose order is whose and stays on that order.</li>
        <li>
          A phone number is optional. If a guest gives one, the restaurant keeps it with the name and the number of visits,
          to recognise the guest and to offer rewards. Only the owner sees the full number. Staff see the last 4 digits when
          a reward is used.
        </li>
        <li>Ratings and notes go to the owner. They are linked to the phone number when the guest gave one.</li>
        <li>
          The owner may answer a rating or send a reward on WhatsApp. The owner sends that message from their own WhatsApp.
          Tably does not send messages to guests.
        </li>
        <li>Orders are kept as the restaurant&apos;s sales record.</li>
        <li>Anonymous sessions that never joined a table are deleted after 30 days.</li>
      </ul>
      <h2>Cookies and storage</h2>
      <p>
        We use a sign-in session. On a guest&apos;s own phone we keep the cart, the name, the phone number and the last
        order, so a regular does not type them again. &quot;Forget me on this phone&quot; removes the name, the number and the last
        order from that phone. Nothing is used for advertising or tracking across sites.
      </p>
      <h2>Where data lives</h2>
      <p>
        Data is stored with Supabase (database and sign-in) and the app is served by Vercel. Each restaurant can only see its
        own data.
      </p>
      <h2>Your choices</h2>
      <ul>
        <li>Guests can ask the restaurant, or us, to delete their number. The owner can do it in the app. The number, the name saved with it and any rewards are erased.</li>
        <li>Staff can ask the owner, or us, to delete their account. Owners can delete their own account in Settings, after they hand over or close the restaurant.</li>
        <li>Owners can ask us to export or delete their restaurant and all its data.</li>
      </ul>
      <h2>What stays after a deletion</h2>
      <ul>
        <li>When a guest is deleted, past orders and ratings stay without the phone number. A first name typed for an order stays on that order.</li>
        <li>When a staff account is deleted, the login and the email are erased. Shifts stay with the hours, the pay rate and the name, because they are the restaurant&apos;s wage record.</li>
        <li>When the last owner of a closed restaurant deletes their account, all guest phone numbers of that restaurant are erased. Orders stay as sales records.</li>
        <li>We keep a short log of deletions with a date and internal ids, without names, emails or phone numbers.</li>
      </ul>
    </LegalPage>
  );
}
