import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { PublicShell } from '../../components/layout/PublicShell';
import { homeFor } from '../auth/LoginPage';
import { useRules } from '../../utils/rules';

const steps = (r) => [
  { title: 'Get approved', body: 'Request access with your WMSU email. Once the parking office approves it, you’ll be emailed a link to create your password.' },
  { title: 'Register your vehicle', body: 'Add your plate and upload the OR/CR. Campus security checks it, usually within a working day.' },
  { title: 'Reserve a slot', body: `Pick a zone, a time up to ${r.maxDaysAhead} days ahead and a slot that fits your car or motorcycle.` },
  { title: 'Show your pass', body: `Arrive within ${r.gracePeriodMinutes} minutes of your start, scan in at the gate and check out when you leave.` },
];

export const LandingPage = () => {
  const { user, isLoading } = useAuth();
  const [zones, setZones] = useState(null);
  const rules = useRules();

  useEffect(() => {
    api.getZones().then((res) => setZones(res.zones || [])).catch(() => setZones([]));
  }, []);

  if (!isLoading && user) return <Navigate to={homeFor(user)} replace />;

  const free = zones?.reduce((n, z) => n + (z.status === 'closed' ? 0 : z.availableSlots), 0);

  return (
    <PublicShell>
      <section className="res-landing">
        <div className="res-landing__copy">
          <h1 className="res-landing__title">Park at WMSU without circling the lot.</h1>
          <p className="res-landing__lede">
            ReserVa holds a parking slot for you on campus. Book before you leave, drive straight to your slot, and let the gate scan your pass.
          </p>
          <div className="res-cluster" style={{ gap: 'var(--space-3)' }}>
            <Link to="/register" className="res-btn res-btn--primary res-btn--lg">Request parking access</Link>
            <Link to="/login" className="res-btn res-btn--outline res-btn--lg">Sign in</Link>
          </div>
          <p className="res-helper-text">For students, faculty and staff with permission to park and an @wmsu.edu.ph email.</p>
        </div>

        <aside className="res-pass res-landing__board" aria-label="Parking available right now">
          <div className="res-pass__stripe" aria-hidden="true" />
          <div className="res-pass__head">
            <div>
              <p className="res-text-xs res-text-muted">Free on campus right now</p>
              <p className="res-pass__bay res-nums">{zones ? free : '—'}</p>
            </div>
          </div>
          <ul className="res-landing__zones">
            {(zones || []).map((z) => (
              <li key={z.id}>
                <span>{z.name}</span>
                <span className="res-code res-nums">{z.status === 'closed' ? 'Closed' : `${z.availableSlots} / ${z.totalSlots}`}</span>
              </li>
            ))}
            {zones && zones.length === 0 && <li className="res-text-muted">Live counts are unavailable at the moment.</li>}
          </ul>
        </aside>
      </section>

      <section className="res-stack" aria-labelledby="how-heading" style={{ marginTop: 'var(--space-16)' }}>
        <h2 id="how-heading" className="res-page-header__title" style={{ fontSize: 'var(--font-size-lg)' }}>How it works</h2>
        <ol className="res-landing__steps">
          {steps(rules).map((s, i) => (
            <li key={s.title}>
              <span className="res-landing__step-num" aria-hidden="true">{i + 1}</span>
              <h3 className="res-section-title">{s.title}</h3>
              <p className="res-text-sm res-text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </PublicShell>
  );
};
