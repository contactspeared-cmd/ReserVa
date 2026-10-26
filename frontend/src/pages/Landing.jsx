import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { userApi } from '../services/api';

export default function Landing() {
  const [stats, setStats] = useState({
    zonesCount: 0,
    activeSlots: 0,
    totalSlots: 0,
  });

  useEffect(() => {
    const fetchLiveCampusData = async () => {
      try {
        const [zonesRes, slotsRes] = await Promise.allSettled([
          userApi.getZones(),
          userApi.getSlots(),
        ]);

        const zones = zonesRes.status === 'fulfilled' ? zonesRes.value?.zones || [] : [];
        const slots = slotsRes.status === 'fulfilled' ? slotsRes.value?.slots || [] : [];
        const active = slots.filter((s) => s.status === 'active').length;

        setStats({
          zonesCount: zones.length,
          activeSlots: active,
          totalSlots: slots.length,
        });
      } catch (err) {
        console.error('Error fetching landing stats:', err);
      }
    };

    fetchLiveCampusData();
  }, []);

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0f172a', color: '#f8fafc', fontFamily: 'Inter, system-ui, sans-serif' }}>
      {/* Top Navigation */}
      <header style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '18px 32px',
        maxWidth: 1200,
        margin: '0 auto',
        borderBottom: '1px solid #1e293b'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <i className="fa-solid fa-square-parking" style={{ fontSize: '1.8rem', color: 'var(--primary, #b91c1c)' }}></i>
          <span style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' }}>
            Reser<span style={{ color: 'var(--primary, #b91c1c)' }}>Va</span>
          </span>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <Link to="/login" style={{
            color: '#cbd5e1',
            textDecoration: 'none',
            padding: '8px 18px',
            borderRadius: '6px',
            fontSize: '0.9rem',
            border: '1px solid #334155',
            fontWeight: 500
          }}>
            Sign In
          </Link>
          <Link to="/register" style={{
            background: 'var(--primary, #b91c1c)',
            color: '#fff',
            textDecoration: 'none',
            padding: '8px 20px',
            borderRadius: '6px',
            fontWeight: 700,
            fontSize: '0.9rem',
            boxShadow: '0 2px 10px rgba(185, 28, 28, 0.4)'
          }}>
            Get Started
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section style={{
        maxWidth: 1100,
        margin: '0 auto',
        padding: '80px 24px 60px',
        textAlign: 'center'
      }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          background: 'rgba(185, 28, 28, 0.12)',
          border: '1px solid rgba(185, 28, 28, 0.35)',
          padding: '6px 16px',
          borderRadius: '999px',
          fontSize: '0.85rem',
          color: '#f87171',
          marginBottom: '24px',
          fontWeight: 600
        }}>
          <i className="fa-solid fa-graduation-cap"></i>
          <span>Official WMSU Campus Parking Slot Reservation System</span>
        </div>
        <h1 style={{
          fontSize: 'clamp(2.4rem, 5vw, 3.8rem)',
          fontWeight: 800,
          lineHeight: 1.15,
          letterSpacing: '-0.03em',
          maxWidth: 820,
          margin: '0 auto 20px',
          background: 'linear-gradient(135deg, #ffffff 50%, #cbd5e1 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          Effortless Campus Parking Slot Reservations
        </h1>
        <p style={{
          fontSize: '1.15rem',
          color: '#94a3b8',
          maxWidth: 620,
          margin: '0 auto 36px',
          lineHeight: 1.6
        }}>
          Say goodbye to morning parking panic. Browse live campus zones, reserve your designated slot in seconds, and park with peace of mind.
        </p>

        <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/login" style={{
            background: 'var(--primary, #b91c1c)',
            color: '#fff',
            textDecoration: 'none',
            padding: '14px 32px',
            borderRadius: '999px',
            fontWeight: 700,
            fontSize: '1rem',
            boxShadow: '0 4px 20px rgba(185, 28, 28, 0.4)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '10px'
          }}>
            <i className="fa-solid fa-square-parking"></i>
            <span>Reserve a Slot Now</span>
          </Link>
          <Link to="/login" style={{
            background: '#1e293b',
            color: '#e2e8f0',
            textDecoration: 'none',
            padding: '14px 28px',
            borderRadius: '999px',
            fontWeight: 600,
            fontSize: '1rem',
            border: '1px solid #334155',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <i className="fa-solid fa-shield-halved" style={{ color: 'var(--primary, #b91c1c)' }}></i>
            <span>Admin Portal</span>
          </Link>
        </div>

        {/* Live Metric Stats Bar from PostgreSQL */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '20px',
          marginTop: '60px',
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '16px',
          padding: '24px'
        }}>
          <div>
            <div style={{ fontSize: '2.2rem', fontWeight: 800, color: '#f87171' }}>
              {stats.zonesCount}
            </div>
            <div style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Active Campus Zones</div>
          </div>
          <div>
            <div style={{ fontSize: '2.2rem', fontWeight: 800, color: '#f87171' }}>
              {stats.activeSlots}
            </div>
            <div style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Available Live Slots</div>
          </div>
          <div>
            <div style={{ fontSize: '2.2rem', fontWeight: 800, color: '#f87171' }}>
              {stats.totalSlots}
            </div>
            <div style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Total Monitored Slots</div>
          </div>
          <div>
            <div style={{ fontSize: '2.2rem', fontWeight: 800, color: '#f87171' }}>4 Types</div>
            <div style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Cars, Motor, Bike, PWD</div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '60px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: '44px' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: 700, color: '#fff', marginBottom: '10px' }}>How ReserVa Works</h2>
          <p style={{ color: '#94a3b8' }}>Get parked in three simple steps.</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
          <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '28px' }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              background: 'var(--primary, #b91c1c)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '1.2rem',
              marginBottom: '16px'
            }}>1</div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '8px', color: '#fff' }}>Register Vehicle</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.95rem', lineHeight: 1.5 }}>
              Create your account with your campus credentials and register your vehicle (car, motorcycle, bicycle, or PWD accessible).
            </p>
          </div>

          <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '28px' }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              background: 'var(--primary, #b91c1c)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '1.2rem',
              marginBottom: '16px'
            }}>2</div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '8px', color: '#fff' }}>Select Slot</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.95rem', lineHeight: 1.5 }}>
              Filter by building zone, view real-time slot occupancy, and pick the best spot nearest to your class or department.
            </p>
          </div>

          <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '28px' }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              background: 'var(--primary, #b91c1c)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '1.2rem',
              marginBottom: '16px'
            }}>3</div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '8px', color: '#fff' }}>Park & Go</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.95rem', lineHeight: 1.5 }}>
              Confirm your reservation period and arrive smoothly. No more circling around campus searching for parking!
            </p>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 24px 80px' }}>
        <div style={{ textAlign: 'center', marginBottom: '44px' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: 700, color: '#fff', marginBottom: '10px' }}>Built For The Campus Community</h2>
          <p style={{ color: '#94a3b8' }}>Equipped with modern tools for students, faculty, and security personnel.</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px' }}>
          <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '24px' }}>
            <div style={{ fontSize: '1.5rem', marginBottom: '10px', color: '#f87171' }}>
              <i className="fa-solid fa-bolt"></i>
            </div>
            <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff', marginBottom: '6px' }}>Real-time Occupancy</h4>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.5 }}>
              Slots update automatically when reservations start, expire, or get checked-in.
            </p>
          </div>

          <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '24px' }}>
            <div style={{ fontSize: '1.5rem', marginBottom: '10px', color: '#f87171' }}>
              <i className="fa-solid fa-wheelchair"></i>
            </div>
            <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff', marginBottom: '6px' }}>PWD Priority Allocation</h4>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.5 }}>
              Dedicated accessible slots located beside main elevators and ramps.
            </p>
          </div>

          <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '24px' }}>
            <div style={{ fontSize: '1.5rem', marginBottom: '10px', color: '#f87171' }}>
              <i className="fa-solid fa-shield-halved"></i>
            </div>
            <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff', marginBottom: '6px' }}>Verified Vehicles</h4>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.5 }}>
              Admin approval workflow ensures campus parking safety and legitimacy.
            </p>
          </div>

          <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '24px' }}>
            <div style={{ fontSize: '1.5rem', marginBottom: '10px', color: '#f87171' }}>
              <i className="fa-solid fa-chart-column"></i>
            </div>
            <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff', marginBottom: '6px' }}>Zone Analytics</h4>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.5 }}>
              Security and facility staff monitor peak hour utilization rates.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{
        borderTop: '1px solid #1e293b',
        padding: '30px 24px',
        textAlign: 'center',
        color: '#64748b',
        fontSize: '0.88rem'
      }}>
        <p>© 2026 ReserVa · Western Mindanao State University Campus Parking System · All Rights Reserved.</p>
      </footer>
    </div>
  );
}
