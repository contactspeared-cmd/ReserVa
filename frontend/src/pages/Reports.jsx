import { useState, useEffect } from "react";
import { adminApi } from "../services/api";

export default function Reports() {
  const [activeTab, setActiveTab] = useState("daily"); // "daily" | "weekly" | "monthly"
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchReports = async () => {
    try {
      const res = await adminApi.getReports();
      setData(res);
    } catch (err) {
      console.error("Failed to load reports:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function loadReports() {
      try {
        const res = await adminApi.getReports();
        if (isMounted && res) {
          setData(res);
        }
      } catch (err) {
        console.error("Failed to load reports:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadReports();
    const interval = setInterval(loadReports, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const summary = data?.summary || { today_parked: 0, this_week_parked: 0, this_month_parked: 0 };
  const totals = data?.totals || { total_actual_parked: 0, total_reservations: 0, total_no_shows: 0, total_cancelled: 0 };
  const list = activeTab === "daily" ? (data?.daily || []) : activeTab === "weekly" ? (data?.weekly || []) : (data?.monthly || []);

  const maxParked = Math.max(1, ...list.map((item) => parseInt(item.parked_count || 0, 10)));

  return (
    <section className="reports-page">
      <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h1>Parking Reports & Analytics</h1>
          <p>Historical and real-time statistics on campus parking utilization (Daily, Weekly, and Monthly).</p>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => window.print()}
            style={{ display: "flex", alignItems: "center", gap: "6px" }}
          >
            <i className="fa-solid fa-print" /> Print Report
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={fetchReports}
            style={{ display: "flex", alignItems: "center", gap: "6px" }}
          >
            <i className="fa-solid fa-arrows-rotate" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginBottom: "24px" }}>
        <div className="card stat">
          <div style={{ display: "flex", justifyContent: "space-between", color: "#64748b", marginBottom: "6px" }}>
            <span>Parked Today</span>
            <i className="fa-solid fa-calendar-day" style={{ color: "#dc2626" }} />
          </div>
          <strong style={{ color: "#dc2626" }}>{summary.today_parked}</strong>
          <small style={{ color: "#64748b" }}>Vehicles logged today</small>
        </div>

        <div className="card stat">
          <div style={{ display: "flex", justifyContent: "space-between", color: "#64748b", marginBottom: "6px" }}>
            <span>This Week</span>
            <i className="fa-solid fa-calendar-week" style={{ color: "#b45309" }} />
          </div>
          <strong style={{ color: "#b45309" }}>{summary.this_week_parked}</strong>
          <small style={{ color: "#64748b" }}>Current week total</small>
        </div>

        <div className="card stat">
          <div style={{ display: "flex", justifyContent: "space-between", color: "#64748b", marginBottom: "6px" }}>
            <span>This Month</span>
            <i className="fa-solid fa-calendar" style={{ color: "#15803d" }} />
          </div>
          <strong style={{ color: "#15803d" }}>{summary.this_month_parked}</strong>
          <small style={{ color: "#64748b" }}>Current month total</small>
        </div>

        <div className="card stat">
          <div style={{ display: "flex", justifyContent: "space-between", color: "#64748b", marginBottom: "6px" }}>
            <span>Total All-Time Parked</span>
            <i className="fa-solid fa-square-parking" style={{ color: "#2563eb" }} />
          </div>
          <strong style={{ color: "#2563eb" }}>{totals.total_actual_parked}</strong>
          <small style={{ color: "#64748b" }}>Occupied / completed</small>
        </div>

        <div className="card stat">
          <div style={{ display: "flex", justifyContent: "space-between", color: "#64748b", marginBottom: "6px" }}>
            <span>Leeway No-Shows</span>
            <i className="fa-solid fa-clock-rotate-left" style={{ color: "#9333ea" }} />
          </div>
          <strong style={{ color: "#9333ea" }}>{totals.total_no_shows}</strong>
          <small style={{ color: "#64748b" }}>Auto-expired slots</small>
        </div>
      </div>

      {/* Period Filter Tabs */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "20px", borderBottom: "1px solid #e2e8f0", paddingBottom: "12px" }}>
        {[
          { key: "daily", label: "Daily (Last 14 Days)", icon: "fa-calendar-days" },
          { key: "weekly", label: "Weekly (Last 8 Weeks)", icon: "fa-chart-simple" },
          { key: "monthly", label: "Monthly (Last 6 Months)", icon: "fa-chart-area" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`btn ${activeTab === tab.key ? "btn-primary" : "btn-secondary"}`}
            style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 16px", borderRadius: "8px", fontWeight: 600 }}
          >
            <i className={`fa-solid ${tab.icon}`} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Visual Chart Bars */}
      <div className="card" style={{ marginBottom: "24px" }}>
        <h3 style={{ margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "8px" }}>
          <i className="fa-solid fa-chart-bar" style={{ color: "var(--primary, #b91c1c)" }} />
          <span>Vehicle Parking Volume ({activeTab.toUpperCase()})</span>
        </h3>
        
        {loading ? (
          <p style={{ color: "#64748b", padding: "20px" }}>Loading parking analytics...</p>
        ) : list.length === 0 ? (
          <p style={{ color: "#64748b", padding: "20px" }}>No parking records recorded for this timeframe yet.</p>
        ) : (
          <div style={{ display: "flex", alignItems: "flex-end", gap: "12px", minHeight: "220px", paddingTop: "20px", overflowX: "auto", paddingBottom: "10px" }}>
            {list.map((item, idx) => {
              const label = item.formatted_date || item.formatted_week || item.formatted_month || item.date;
              const parked = parseInt(item.parked_count || 0, 10);
              const heightPct = Math.max(12, Math.round((parked / maxParked) * 100));

              return (
                <div key={idx} style={{ flex: "1 0 54px", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "0.75rem", fontWeight: 700, color: parked > 0 ? "#b91c1c" : "#94a3b8" }}>
                    {parked}
                  </span>
                  <div style={{ width: "100%", maxWidth: "42px", height: "140px", display: "flex", alignItems: "flex-end", background: "#f1f5f9", borderRadius: "6px", overflow: "hidden" }}>
                    <div
                      style={{
                        width: "100%",
                        height: `${heightPct}%`,
                        background: parked > 0 ? "linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)" : "#cbd5e1",
                        borderRadius: "6px 6px 0 0",
                        transition: "height 0.4s ease"
                      }}
                      title={`${label}: ${parked} parked vehicles`}
                    />
                  </div>
                  <span style={{ fontSize: "0.7rem", color: "#64748b", textAlign: "center", width: "60px", wordBreak: "break-word", lineHeight: 1.1 }}>
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detailed Data Table */}
      <div className="card table-wrap">
        <h3 style={{ padding: "16px 20px 10px", margin: 0 }}>
          <span>Breakdown Table ({activeTab.toUpperCase()})</span>
        </h3>
        <table className="data" style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", padding: "12px 20px" }}>Period / Date</th>
              <th style={{ textAlign: "center", padding: "12px 16px" }}>Parked Vehicles</th>
              <th style={{ textAlign: "center", padding: "12px 16px" }}>Total Bookings</th>
              <th style={{ textAlign: "center", padding: "12px 16px" }}>Fulfillment Rate</th>
              <th style={{ textAlign: "right", padding: "12px 20px" }}>Activity Status</th>
            </tr>
          </thead>
          <tbody>
            {list.map((item, idx) => {
              const label = item.formatted_date || item.formatted_week || item.formatted_month || item.date;
              const parked = parseInt(item.parked_count || 0, 10);
              const total = parseInt(item.reservation_count || 0, 10);
              const rate = total > 0 ? Math.round((parked / total) * 100) : (parked > 0 ? 100 : 0);

              return (
                <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "12px 20px", fontWeight: 600 }}>{label}</td>
                  <td style={{ textAlign: "center", padding: "12px 16px", fontWeight: 700, color: parked > 0 ? "#b91c1c" : "#64748b" }}>
                    {parked}
                  </td>
                  <td style={{ textAlign: "center", padding: "12px 16px", color: "#475569" }}>
                    {total}
                  </td>
                  <td style={{ textAlign: "center", padding: "12px 16px" }}>
                    <span style={{ fontSize: "0.85rem", fontWeight: 700, color: rate > 50 ? "#15803d" : "#64748b" }}>
                      {rate}%
                    </span>
                  </td>
                  <td style={{ textAlign: "right", padding: "12px 20px" }}>
                    {parked > 5 ? (
                      <span className="badge badge-danger" style={{ background: "#fee2e2", color: "#b91c1c", padding: "4px 8px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: 700 }}>
                        High Traffic
                      </span>
                    ) : parked > 0 ? (
                      <span className="badge badge-success" style={{ background: "#dcfce7", color: "#15803d", padding: "4px 8px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: 700 }}>
                        Normal
                      </span>
                    ) : (
                      <span className="badge badge-muted" style={{ background: "#f1f5f9", color: "#64748b", padding: "4px 8px", borderRadius: "4px", fontSize: "0.75rem" }}>
                        Idle
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
