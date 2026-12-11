import React from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { useRules, cutoffLabel } from '../../utils/rules';

const faq = (r) => [
  {
    q: 'Who can use ReserVa?',
    a: `Students, faculty and staff with an @wmsu.edu.ph email who are approved by the parking office. Request access, and if approved you’ll be emailed a link to create your password. Students need permission from a WMSU official or office first, and theirs ends on a set date. Each account can register up to ${r.maxVehiclesPerUser} vehicles and hold one booking at a time.`,
  },
  {
    q: 'Why does my vehicle need to be verified?',
    a: 'Campus security compares your OR/CR with the plate you entered so only registered vehicles park on campus. You can book once it shows Verified. If it’s rejected, the reason is shown and you can upload a clearer document.',
  },
  {
    q: 'How far ahead can I book, and for how long?',
    a: `Up to ${r.maxDaysAhead} days ahead, for at least ${r.minDurationMinutes} minutes and at most ${r.maxDurationHours} hours. Bookings must stay within the zone’s opening hours and end by ${cutoffLabel(r.dailyCutoffMinutes)}, on the same day.`,
  },
  {
    q: 'What happens if I’m late?',
    a: `Check in within ${r.gracePeriodMinutes} minutes of your start time, from your pass or at the gate. After that the booking is marked as a no-show and the slot is released to other drivers.`,
  },
  {
    q: 'How do I check in?',
    a: `Open your pass when you arrive and choose Check in. Your phone’s location confirms you’re at your bay. If that doesn’t work, show your pass to the guard.`,
  },
  {
    q: 'What do I do when I leave?',
    a: 'Open your pass and choose Check out as you drive out of your bay, which frees it for the next driver. Your pass then works as an exit pass for 30 minutes: show it if there’s a guard at the gate. If you forget, the guard can check you out at the gate. Checked out by mistake? You can undo it for 2 minutes. You can’t book again until you’re checked out.',
  },
  {
    q: 'Can I stay longer?',
    a: `Yes, once per booking: open your pass and choose Extend (up to 2 hours, until ${cutoffLabel(r.extensionCutoffMinutes)} at the latest). It also holds your bay if you’re running late. Faculty accounts can stay until campus closes without asking. If you need longer, such as for an evening class, ask staff from your pass; they can let you stay until campus closes at ${cutoffLabel(r.campusCloseMinutes)}. If you stay 2 hours past your booking, staff will text or email you. Overnight parking isn’t allowed.`,
  },
  {
    q: 'The zone is full. What can I do?',
    a: `Join the waitlist from the booking page. When a slot opens for your time we notify you and hold it for ${r.waitlistOfferMinutes} minutes so you can book it.`,
  },
  {
    q: 'How do I cancel?',
    a: 'Open the booking and choose Cancel booking any time before it starts. The slot is released straight away.',
  },
  {
    q: 'I forgot my password.',
    a: 'Use “Forgot your password?” on the sign-in page. We email a link that works once and expires after 30 minutes.',
  },
];

export const HelpPage = () => {
  const rules = useRules();
  return (
  <>
    <div className="res-page" style={{ maxWidth: 760 }}>
      <PageHeader title="Help and parking rules" description="Answers to common questions. For anything else, visit the campus parking office." />
      <div className="res-stack res-stack--sm">
        {faq(rules).map((item) => (
          <details key={item.q} className="res-faq">
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  </>
  );
};

export const TermsPage = () => (
  <>
    <article className="res-page res-prose" style={{ maxWidth: 720 }}>
      <PageHeader title="Terms of use" />
      <p>ReserVa is provided by Western Mindanao State University to manage campus parking. By using it you agree to the following.</p>
      <h2>Your account</h2>
      <p>Accounts are given only to people approved to park on campus. Use your own @wmsu.edu.ph account and keep your password private. Register only vehicles you are allowed to drive, with a genuine OR/CR.</p>
      <h2>Bookings</h2>
      <p>A booking reserves one slot for the time shown. Arrive and check in within the grace period, park only in your assigned slot, and check out when you leave. Repeated no-shows or misuse may lead to your account being suspended.</p>
      <h2>Campus rules still apply</h2>
      <p>Follow the directions of campus security and parking staff, posted signs and university traffic rules. A booking does not override them.</p>
      <h2>Availability</h2>
      <p>Zones can close for events, maintenance or safety. If your booking is affected, staff may cancel it and you’ll be notified.</p>
    </article>
  </>
);

export const PrivacyPage = () => (
  <>
    <article className="res-page res-prose" style={{ maxWidth: 720 }}>
      <PageHeader title="Privacy" />
      <p>We collect only what’s needed to run campus parking, in line with the Data Privacy Act of 2012 (RA 10173).</p>
      <h2>What we store</h2>
      <p>Your name, WMSU email, ID number, college, phone number, vehicle details and OR/CR document, and the history of your bookings. When you check in, we also store where your phone was at that moment, to confirm you were at your bay. We don’t track you at any other time.</p>
      <h2>Who can see it</h2>
      <p>Campus security and parking administrators can see your vehicle documents to verify them. Parking staff see bookings in the zone they manage. Other drivers never see your details.</p>
      <h2>How long we keep it</h2>
      <p>Account and booking records are kept while your account is active. Declined account requests are deleted after 30 days. Vehicle documents are deleted when you remove the vehicle.</p>
      <h2>Your choices</h2>
      <p>You can update your contact details in your profile. To correct other information or close your account, contact the campus parking office.</p>
    </article>
  </>
);

export const NotFoundPage = () => {
  const { isAuthenticated } = useAuth();
  return (
    <div className="res-state" style={{ minHeight: '50vh' }}>
      <p className="res-pass__bay" aria-hidden="true">404</p>
      <h1 className="res-state__title">There’s no slot at this address</h1>
      <p className="res-state__desc">The page may have moved, or the link is mistyped.</p>
      <div className="res-state__actions">
        <Link to={isAuthenticated ? '/home' : '/'} className="res-btn res-btn--primary">Go home</Link>
        <Link to="/help" className="res-btn res-btn--ghost">Help</Link>
      </div>
    </div>
  );
};
