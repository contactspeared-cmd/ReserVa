import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { userApi } from "../services/api";
import { Button } from "../components/common/UIComponents";

export default function DisputesPage() {
  const [searchParams] = useSearchParams();
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(() => searchParams.get("new") === "true");
  const [submitting, setSubmitting] = useState(false);

  // Form fields
  const [type, setType] = useState(searchParams.get("type") || "vehicle_rejection");
  const [refId, setRefId] = useState(searchParams.get("ref") || "");
  const [subject, setSubject] = useState(
    searchParams.get("type") === "vehicle_rejection"
      ? "Dispute Vehicle Rejection"
      : searchParams.get("type") === "reservation_expired"
      ? "Appeal Expired Reservation"
      : ""
  );
  const [description, setDescription] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const refreshDisputes = async () => {
    try {
      const res = await userApi.getMyDisputes();
      if (res?.disputes) {
        setDisputes(res.disputes);
      }
    } catch (err) {
      console.error("Failed to load user disputes:", err);
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function fetchMyDisputes() {
      try {
        const res = await userApi.getMyDisputes();
        if (isMounted && res?.disputes) {
          setDisputes(res.disputes);
        }
      } catch (err) {
        console.error("Failed to load user disputes:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchMyDisputes();
    return () => { isMounted = false; };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      await userApi.createDispute({
        type,
        reference_id: refId ? parseInt(refId, 10) : null,
        subject,
        description,
      });

      setSuccessMsg("Your dispute has been submitted to the Admin team. You will see their reply here once reviewed.");
      setShowModal(false);
      setSubject("");
      setDescription("");
      setRefId("");
      await refreshDisputes();
    } catch (err) {
      setErrorMsg(err.message || "Failed to submit dispute");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px", marginBottom: "24px" }}>
        <div>
          <span className="eyebrow">HELP & APPEALS</span>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 800, margin: "4px 0" }}>Dispute Admin Decision</h1>
          <p style={{ color: "#64748b", margin: 0 }}>
            Submit an appeal if your vehicle was rejected, a reservation expired unfairly, or you wish to dispute an administrative action.
          </p>
        </div>
        <Button onClick={() => setShowModal(true)}>
          <i className="fa-solid fa-plus" style={{ marginRight: "6px" }} /> File a Dispute
        </Button>
      </div>

      {successMsg && (
        <div style={{ background: "#dcfce7", border: "1px solid #86efac", color: "#166534", padding: "12px 16px", borderRadius: "8px", marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px" }}>
          <i className="fa-solid fa-circle-check" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Guide Card */}
      <div className="card" style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "18px 20px", borderRadius: "8px", marginBottom: "24px" }}>
        <h4 style={{ margin: "0 0 8px 0", display: "flex", alignItems: "center", gap: "8px", color: "#0f172a" }}>
          <i className="fa-solid fa-circle-info" style={{ color: "var(--primary, #b91c1c)" }} />
          How the Dispute Process Works
        </h4>
        <p style={{ margin: 0, fontSize: "0.88rem", color: "#475569", lineHeight: 1.5 }}>
          1. Submit your explanation and relevant vehicle or reservation details.<br />
          2. The Campus Admin reviews the evidence and circumstances.<br />
          3. If accepted, rejected vehicles will be verified, or penalties/records cleared. You will receive the admin response below.
        </p>
      </div>

      {/* Dispute History List */}
      <div>
        <h3 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "16px" }}>Your Submitted Disputes</h3>

        {loading ? (
          <p style={{ color: "#64748b" }}>Loading disputes...</p>
        ) : disputes.length === 0 ? (
          <div className="card" style={{ textAlign: "center", padding: "40px 20px" }}>
            <div style={{ fontSize: "2rem", color: "#94a3b8", marginBottom: "10px" }}>🛡️</div>
            <strong style={{ display: "block", color: "#0f172a", marginBottom: "6px" }}>No Disputes Filed</strong>
            <p style={{ color: "#64748b", fontSize: "0.9rem", margin: 0 }}>
              You do not have any active disputes or appeals on record.
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {disputes.map((d) => (
              <div key={d.id} className="card" style={{ padding: "18px 20px", borderRadius: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "10px", marginBottom: "10px" }}>
                  <div>
                    <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--primary, #b91c1c)", textTransform: "uppercase" }}>
                      {d.type?.replace("_", " ")} {d.reference_id ? `(#${d.reference_id})` : ""}
                    </span>
                    <h3 style={{ margin: "2px 0 0 0", fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
                      {d.subject}
                    </h3>
                  </div>

                  <div>
                    {d.status === "pending" ? (
                      <span className="badge" style={{ background: "#fef3c7", color: "#b45309", padding: "4px 10px", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 700 }}>
                        ⏳ Pending Admin Review
                      </span>
                    ) : d.status === "resolved" ? (
                      <span className="badge" style={{ background: "#dcfce7", color: "#15803d", padding: "4px 10px", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 700 }}>
                        ✅ Appeal Approved
                      </span>
                    ) : (
                      <span className="badge" style={{ background: "#fee2e2", color: "#b91c1c", padding: "4px 10px", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 700 }}>
                        ❌ Appeal Denied
                      </span>
                    )}
                  </div>
                </div>

                <p style={{ fontSize: "0.9rem", color: "#334155", margin: "0 0 12px 0", background: "#f8fafc", padding: "10px 14px", borderRadius: "6px" }}>
                  <strong>Your explanation:</strong> "{d.description}"
                </p>

                {d.admin_response ? (
                  <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "12px 16px", borderRadius: "6px", marginTop: "10px" }}>
                    <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#166534", marginBottom: "4px" }}>
                      ADMIN DECISION & RESPONSE:
                    </div>
                    <div style={{ fontSize: "0.88rem", color: "#14532d" }}>
                      {d.admin_response}
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: "0.8rem", color: "#94a3b8", fontStyle: "italic" }}>
                    Awaiting administrator decision...
                  </div>
                )}

                <div style={{ fontSize: "0.72rem", color: "#94a3b8", marginTop: "10px", textAlign: "right" }}>
                  Submitted: {new Date(d.created_at).toLocaleString([], { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Submit Dispute Modal */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: "500px" }}>
            <div className="modal-head">
              <h2>File a Dispute / Appeal</h2>
              <button type="button" className="btn" onClick={() => setShowModal(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            {errorMsg && (
              <div style={{ background: "#fee2e2", border: "1px solid #fca5a5", color: "#b91c1c", padding: "8px 12px", borderRadius: "6px", marginBottom: "14px", fontSize: "0.85rem" }}>
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="field">
                <label style={{ fontSize: "0.85rem", fontWeight: 700 }}>Dispute Category</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  style={{ width: "100%" }}
                >
                  <option value="vehicle_rejection">Vehicle Verification Rejection</option>
                  <option value="reservation_expired">Reservation Expired / No-Show</option>
                  <option value="penalty">Penalty or Suspension</option>
                  <option value="other">Other Campus Issue</option>
                </select>
              </div>

              <div className="field">
                <label style={{ fontSize: "0.85rem", fontWeight: 700 }}>Subject</label>
                <input
                  type="text"
                  required
                  placeholder="Brief summary of dispute"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  style={{ width: "100%" }}
                />
              </div>

              <div className="field">
                <label style={{ fontSize: "0.85rem", fontWeight: 700 }}>Explanation & Justification</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Explain why you are disputing this action (e.g., OR/CR details, valid emergency, typo in plate number)..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontFamily: "Inter, sans-serif" }}
                />
              </div>

              <div className="form-actions">
                <Button variant="secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit Dispute"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
