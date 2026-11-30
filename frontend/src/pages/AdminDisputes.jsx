import { useState, useEffect } from "react";
import { adminApi } from "../services/api";

export default function AdminDisputes() {
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [statusVal, setStatusVal] = useState("resolved");
  const [responseMsg, setResponseMsg] = useState("");
  const [autoVerify, setAutoVerify] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const refreshDisputes = async () => {
    try {
      const res = await adminApi.getAllDisputes();
      if (res?.disputes) {
        setDisputes(res.disputes);
      }
    } catch (err) {
      console.error("Failed to refresh disputes:", err);
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function fetchDisputes() {
      try {
        const res = await adminApi.getAllDisputes();
        if (isMounted && res?.disputes) {
          setDisputes(res.disputes);
        }
      } catch (err) {
        console.error("Failed to load disputes:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchDisputes();
    const interval = setInterval(fetchDisputes, 10000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const openReviewModal = (disp) => {
    setSelectedDispute(disp);
    setStatusVal(disp.status === "pending" ? "resolved" : disp.status);
    setResponseMsg(disp.admin_response || "");
    setAutoVerify(disp.type === "vehicle_rejection");
  };

  const handleSaveDispute = async (e) => {
    e.preventDefault();
    if (!selectedDispute) return;
    setSubmitting(true);
    try {
      await adminApi.updateDispute(selectedDispute.id, {
        status: statusVal,
        admin_response: responseMsg,
        auto_verify_vehicle: autoVerify,
      });
      setSelectedDispute(null);
      await refreshDisputes();
    } catch (err) {
      alert(err.message || "Failed to update dispute");
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = disputes.filter((d) => {
    if (filter === "all") return true;
    return (d.status || "").toLowerCase() === filter.toLowerCase();
  });

  const getStatusBadge = (status) => {
    const s = (status || "").toLowerCase();
    if (s === "pending") return <span className="badge badge-warning" style={{ background: "#fef3c7", color: "#b45309", padding: "4px 8px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: 700 }}>Pending Review</span>;
    if (s === "resolved") return <span className="badge badge-success" style={{ background: "#dcfce7", color: "#15803d", padding: "4px 8px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: 700 }}>Resolved / Approved</span>;
    if (s === "rejected") return <span className="badge badge-danger" style={{ background: "#fee2e2", color: "#b91c1c", padding: "4px 8px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: 700 }}>Appeal Denied</span>;
    return <span className="badge" style={{ background: "#f1f5f9", color: "#64748b", padding: "4px 8px", borderRadius: "4px", fontSize: "0.75rem" }}>{status}</span>;
  };

  const getTypeBadge = (type) => {
    const t = (type || "").toLowerCase();
    if (t === "vehicle_rejection") return <span style={{ color: "#b91c1c", fontWeight: 600 }}>🚗 Vehicle Rejection</span>;
    if (t === "reservation_expired") return <span style={{ color: "#d97706", fontWeight: 600 }}>⏱️ No-Show / Expired</span>;
    if (t === "penalty") return <span style={{ color: "#9333ea", fontWeight: 600 }}>⚠️ Violation / Penalty</span>;
    return <span style={{ color: "#475569", fontWeight: 600 }}>💬 General Inquiry</span>;
  };

  return (
    <section>
      <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h1>User Disputes & Appeals</h1>
          <p>Review disputes submitted by students and campus users regarding vehicle rejections, penalties, and admin actions.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={refreshDisputes}
          style={{ display: "flex", alignItems: "center", gap: "6px" }}
        >
          <i className="fa-solid fa-arrows-rotate" /> Refresh Queue
        </button>
      </div>

      {/* Tabs */}
      <div className="toolbar" style={{ gap: "8px", marginBottom: "16px" }}>
        {["all", "pending", "resolved", "rejected"].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`btn ${filter === tab ? "btn-primary" : "btn-secondary"}`}
            style={{ textTransform: "capitalize", padding: "6px 14px", fontSize: "0.85rem" }}
          >
            {tab} ({disputes.filter((d) => tab === "all" ? true : (d.status || "").toLowerCase() === tab).length})
          </button>
        ))}
      </div>

      <div className="card table-wrap">
        {loading ? (
          <p style={{ padding: "20px", color: "#64748b" }}>Loading disputes queue...</p>
        ) : filtered.length === 0 ? (
          <p style={{ padding: "30px", textAlign: "center", color: "#64748b" }}>
            No disputes found matching filter "{filter}".
          </p>
        ) : (
          <table className="data" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: "12px 18px" }}>User & Category</th>
                <th style={{ textAlign: "left", padding: "12px 18px" }}>Subject & Reason</th>
                <th style={{ textAlign: "center", padding: "12px 14px" }}>Status</th>
                <th style={{ textAlign: "left", padding: "12px 18px" }}>Admin Response</th>
                <th style={{ textAlign: "right", padding: "12px 18px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "12px 18px" }}>
                    <strong>{d.user_name || "Campus User"}</strong>
                    <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{d.user_email}</div>
                    <div style={{ fontSize: "0.78rem", marginTop: "4px" }}>{getTypeBadge(d.type)}</div>
                  </td>
                  <td style={{ padding: "12px 18px", maxWidth: "340px" }}>
                    <div style={{ fontWeight: 700, color: "#0f172a", marginBottom: "4px" }}>{d.subject}</div>
                    <div style={{ fontSize: "0.85rem", color: "#475569", lineHeight: 1.4 }}>{d.description}</div>
                    <div style={{ fontSize: "0.72rem", color: "#94a3b8", marginTop: "4px" }}>
                      Submitted: {new Date(d.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </td>
                  <td style={{ textAlign: "center", padding: "12px 14px" }}>
                    {getStatusBadge(d.status)}
                  </td>
                  <td style={{ padding: "12px 18px", maxWidth: "260px" }}>
                    {d.admin_response ? (
                      <div style={{ fontSize: "0.85rem", color: "#15803d", fontStyle: "italic" }}>
                        "{d.admin_response}"
                      </div>
                    ) : (
                      <span style={{ fontSize: "0.8rem", color: "#94a3b8" }}>No response yet</span>
                    )}
                  </td>
                  <td style={{ textAlign: "right", padding: "12px 18px" }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => openReviewModal(d)}
                      style={{ fontSize: "0.8rem", padding: "6px 12px" }}
                    >
                      <i className="fa-solid fa-pen-to-square" style={{ marginRight: "4px" }} />
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Review Modal */}
      {selectedDispute && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: "520px" }}>
            <div className="modal-head">
              <h2>Review Appeal #{selectedDispute.id}</h2>
              <button type="button" className="btn" onClick={() => setSelectedDispute(null)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div style={{ background: "#f8fafc", padding: "12px 16px", borderRadius: "8px", marginBottom: "16px", border: "1px solid #e2e8f0" }}>
              <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "#0f172a" }}>
                {selectedDispute.user_name} ({selectedDispute.user_email})
              </div>
              <div style={{ fontSize: "0.85rem", color: "#b91c1c", fontWeight: 600, marginTop: "2px" }}>
                Subject: {selectedDispute.subject}
              </div>
              <div style={{ fontSize: "0.82rem", color: "#475569", marginTop: "6px" }}>
                <strong>User Statement:</strong> "{selectedDispute.description}"
              </div>
            </div>

            <form onSubmit={handleSaveDispute}>
              <div className="field">
                <label style={{ fontSize: "0.85rem", fontWeight: 700 }}>Resolution Decision</label>
                <select
                  value={statusVal}
                  onChange={(e) => setStatusVal(e.target.value)}
                  style={{ width: "100%" }}
                >
                  <option value="resolved">Approve Appeal (Resolved)</option>
                  <option value="in_review">Keep In Review</option>
                  <option value="rejected">Deny Appeal (Rejected)</option>
                </select>
              </div>

              {selectedDispute.type === "vehicle_rejection" && statusVal === "resolved" && (
                <div style={{ background: "#dcfce7", padding: "10px 14px", borderRadius: "6px", marginBottom: "14px", border: "1px solid #86efac" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.85rem", color: "#166534", fontWeight: 600, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={autoVerify}
                      onChange={(e) => setAutoVerify(e.target.checked)}
                    />
                    Automatically approve & verify vehicle in database
                  </label>
                </div>
              )}

              <div className="field">
                <label style={{ fontSize: "0.85rem", fontWeight: 700 }}>Admin Response to User</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Explain your decision or provide instructions to the student..."
                  value={responseMsg}
                  onChange={(e) => setResponseMsg(e.target.value)}
                  style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontFamily: "Inter, sans-serif" }}
                />
              </div>

              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedDispute(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? "Saving..." : "Submit Resolution"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
