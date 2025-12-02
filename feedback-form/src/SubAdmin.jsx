// src/SubAdmin.jsx
import React, { useEffect, useMemo, useState } from "react";

const API_BASE = "http://localhost:8000";

export default function SubAdmin() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");

  // NEW: date filters
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // selection state
  const [selected, setSelected] = useState(() => new Set());
  const selectedCount = selected.size;

  async function load() {
    try {
      setLoading(true);
      setErr("");
      const r = await fetch(`${API_BASE}/api/feedback/`);
      if (!r.ok) {
        const text = await r.text().catch(() => "");
        throw new Error(`HTTP ${r.status} – ${text.slice(0, 200)}`);
      }
      const data = await r.json();
      const arr = Array.isArray(data) ? data : data.results || [];
      setRows(arr);
      setSelected(new Set()); // reset selection on refresh
    } catch (e) {
      setErr(String(e.message || "Failed to load responses."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  // ---- helpers (normalize legacy rows) ----
  const normalize = (r) => {
    // New backend fields
    const nps = typeof r.nps === "number" ? r.nps : null;
    // csat: new field; or fallback to old 'satisfaction' if present
    const csat =
      typeof r.csat === "number"
        ? r.csat
        : typeof r.satisfaction === "number"
        ? r.satisfaction
        : null;

    // NEW: email + mobile; accept legacy aliases for mobile
    const email = r.email || "";
    const mobile = r.mobile || r.phone || r.phone_number || "";

    return { ...r, _nps: nps, _csat: csat, _email: email, _mobile: mobile };
  };

  const rowsNorm = useMemo(() => rows.map(normalize), [rows]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const from = fromDate || null; // 'YYYY-MM-DD'
    const to = toDate || null;     // 'YYYY-MM-DD'

    return rowsNorm.filter((r) => {
      // ---- text search filter ----
      if (s) {
        const matchesText =
          String(r.id).includes(s) ||
          (r.name || "").toLowerCase().includes(s) ||
          (r.ticket_id || "").toLowerCase().includes(s) ||
          (r._email || "").toLowerCase().includes(s) ||
          (r._mobile || "").toLowerCase().includes(s) ||
          String(r._nps ?? "").includes(s) ||
          String(r._csat ?? "").includes(s);

        if (!matchesText) return false;
      }

      // ---- date range filter (based on submitted_at) ----
      if (!from && !to) return true; // no date filter active

      if (!r.submitted_at) return false;

      // Normalize to 'YYYY-MM-DD' so string comparison works
      const submittedDate = new Date(r.submitted_at)
        .toISOString()
        .slice(0, 10);

      if (from && submittedDate < from) return false;
      if (to && submittedDate > to) return false;

      return true;
    });
  }, [q, rowsNorm, fromDate, toDate]);

  // ---- selection helpers ----
  const toggleRow = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const allFilteredIds = filtered.map((r) => r.id);
  const allFilteredSelected =
    allFilteredIds.length > 0 && allFilteredIds.every((id) => selected.has(id));
  const someFilteredSelected = allFilteredIds.some((id) => selected.has(id));

  const toggleSelectAllFiltered = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const id of allFilteredIds) next.delete(id);
      } else {
        for (const id of allFilteredIds) next.add(id);
      }
      return next;
    });
  };

  // ---- actions ----
  async function deleteSelected() {
    if (selectedCount === 0) return;
    if (
      !window.confirm(
        `Delete ${selectedCount} selected response(s)? This cannot be undone.`
      )
    )
      return;

    try {
      const r = await fetch(`${API_BASE}/api/feedback/bulk-delete/`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected) }),
      });
      if (!r.ok) {
        // fallback to per-id delete if bulk not available
        for (const id of selected) {
          // eslint-disable-next-line no-await-in-loop
          await fetch(`${API_BASE}/api/feedback/${id}/`, { method: "DELETE" });
        }
      }
    } catch (_) {
      // ignore; reload will reflect actual state
    } finally {
      await load();
    }
  }

  function downloadSelectedCSV() {
    const ids = new Set(selected);
    const chosen = rowsNorm.filter((r) => ids.has(r.id));
    if (chosen.length === 0) return;

    // Export with email + mobile
    const header = [
      "id",
      "name",
      "ticket_id",
      "email",
      "mobile",
      "nps",
      "csat",
      "submitted_at",
    ];
    const escape = (v) => {
      const s = (v ?? "").toString();
      if (s.includes('"') || s.includes(",") || s.includes("\n")) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const lines = [
      header.join(","),
      ...chosen.map((r) =>
        [
          r.id,
          escape(r.name),
          escape(r.ticket_id),
          escape(r._email),
          escape(r._mobile),
          r._nps ?? "",
          r._csat ?? "",
          new Date(r.submitted_at).toISOString(),
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `feedback_selected_${new Date()
      .toISOString()
      .slice(0, 19)
      .replace(/[:T]/g, "-")}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // pretty label for CSAT (1–5)
  const csatLabel = (v) =>
    ({
      1: "Very Dissatisfied",
      2: "Dissatisfied",
      3: "Neutral",
      4: "Satisfied",
      5: "Very Satisfied",
    }[v] || (v ?? "—"));

  return (
    <div style={styles.page}>
      {/* Page title + search + filters + refresh */}
      <div style={styles.pageHeader}>
        <div>
          <h1 style={styles.pageTitle}>Feedback Responses</h1>
          <div style={styles.pageDivider} aria-hidden="true" />
        </div>
        <div style={styles.headerRight}>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name / ticket / email / mobile / NPS / CSAT…"
            style={styles.search}
          />
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={styles.dateLabel}>From</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              style={styles.dateInput}
            />
            <span style={styles.dateLabel}>To</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              style={styles.dateInput}
            />
          </div>
          <button onClick={load} style={styles.button}>
            Refresh
          </button>
        </div>
      </div>

      {/* Card shell (visual only) */}
      <div style={styles.card}>
        <div style={styles.cardBorder} aria-hidden="true" />
        <div style={styles.cardAccent} />

        {/* Toolbar */}
        <div style={styles.toolbar}>
          <div>
            Selected: <strong>{selectedCount}</strong>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={deleteSelected}
              style={{
                ...styles.button,
                background: selectedCount ? "#b91c1c" : "#9ca3af",
                borderColor: "transparent",
              }}
              disabled={!selectedCount}
              title={
                selectedCount ? "Delete selected" : "Select rows to enable"
              }
            >
              Delete Selected
            </button>
            <button
              onClick={downloadSelectedCSV}
              style={{
                ...styles.button,
                background: selectedCount
                  ? "linear-gradient(90deg,#042047,#0b63d6)"
                  : "#9ca3af",
                borderColor: selectedCount ? "transparent" : "#9ca3af",
              }}
              disabled={!selectedCount}
              title={
                selectedCount
                  ? "Download CSV of selected"
                  : "Select rows to enable"
              }
            >
              Download Selected (CSV)
            </button>
          </div>
        </div>

        {/* Table / states */}
        <div style={styles.cardBody}>
          {loading ? (
            <div style={styles.note}>Loading…</div>
          ) : err ? (
            <div style={{ ...styles.note, color: "#b91c1c" }}>{err}</div>
          ) : filtered.length === 0 ? (
            <div style={styles.note}>No responses yet.</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={{ width: 36 }}>
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        ref={(el) => {
                          if (el)
                            el.indeterminate =
                              !allFilteredSelected && someFilteredSelected;
                        }}
                        onChange={toggleSelectAllFiltered}
                        aria-label="Select all filtered rows"
                      />
                    </th>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Ticket ID</th>
                    <th>Email</th>
                    <th>Mobile</th>
                    <th>NPS (0–10)</th>
                    <th>CSAT (1–5)</th>
                    <th>Submitted At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selected.has(r.id)}
                          onChange={() => toggleRow(r.id)}
                          aria-label={`Select row ${r.id}`}
                        />
                      </td>
                      <td>{r.id}</td>
                      <td>{r.name}</td>
                      <td>{r.ticket_id}</td>
                      <td>{r._email || "—"}</td>
                      <td>{r._mobile || "—"}</td>
                      <td>{r._nps ?? "—"}</td>
                      <td title={String(csatLabel(r._csat))}>
                        {csatLabel(r._csat)}
                      </td>
                      <td>{new Date(r.submitted_at).toLocaleString()}</td>
                      <td>
                        <button
                          onClick={async () => {
                            if (!window.confirm(`Delete response #${r.id}?`))
                              return;
                            await fetch(
                              `${API_BASE}/api/feedback/${r.id}/`,
                              { method: "DELETE" }
                            );
                            await load();
                          }}
                          style={{ ...styles.linkBtn, color: "#b91c1c" }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Page-level effects (visual only) */}
      <StyleInject />
    </div>
  );
}

/* ---------- Styles (UI-only) ---------- */
const styles = {
  page: {
    maxWidth: 1100,
    margin: "20px auto 40px",
    padding: "0 16px",
    fontFamily:
      '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif',
  },
  pageHeader: {
    display: "flex",
    alignItems: "end",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 10,
  },
  pageTitle: {
    margin: 0,
    fontSize: 26,
    fontWeight: 900,
    color: "#0b2436",
  },
  pageDivider: {
    height: 3,
    marginTop: 6,
    background:
      "linear-gradient(90deg, rgba(250,204,21,0), rgba(250,204,21,.55), rgba(250,204,21,0))",
    borderRadius: 999,
  },
  headerRight: {
    display: "flex",
    gap: 8,
    alignItems: "center",
    flexWrap: "wrap",
  },
  search: {
    padding: "11px 14px",
    borderRadius: 12,
    border: "1px solid rgba(148,163,184,.9)",
    minWidth: 260,
    outline: "none",
    background: "linear-gradient(180deg,#fff,#fbfdff)",
    fontSize: 14,
  },
  // date filter styles
  dateInput: {
    padding: "8px 10px",
    borderRadius: 10,
    border: "1px solid rgba(148,163,184,.9)",
    outline: "none",
    fontSize: 13,
  },
  dateLabel: {
    fontSize: 12,
    color: "#4b5563",
  },
  button: {
    padding: "11px 14px",
    borderRadius: 10,
    border: "1px solid #111827",
    background: "#111827",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
  },
  linkBtn: {
    background: "transparent",
    border: "none",
    padding: 0,
    cursor: "pointer",
    fontWeight: 700,
  },

  /* Card shell to match main page */
  card: {
    position: "relative",
    borderRadius: 22,
    overflow: "hidden",
    boxShadow: "0 26px 70px rgba(9,30,60,0.14), 0 14px 30px rgba(9,30,60,0.08)",
    background:
      "linear-gradient(180deg, rgba(255,255,255,0.85), rgba(255,255,255,0.94))," +
      "radial-gradient(800px 400px at -10% -20%, rgba(99,102,241,.10), rgba(255,255,255,0))," +
      "radial-gradient(800px 400px at 110% 120%, rgba(56,189,248,.10), rgba(255,255,255,0))",
    backdropFilter: "saturate(140%) blur(6px)",
    WebkitBackdropFilter: "saturate(140%) blur(6px)",
  },
  cardBorder: {
    position: "absolute",
    inset: 0,
    padding: 1.5,
    borderRadius: 22,
    background:
      "linear-gradient(120deg, rgba(56,189,248,.85), rgba(99,102,241,.85), rgba(250,204,21,.9))",
    WebkitMask:
      "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
    WebkitMaskComposite: "xor",
    maskComposite: "exclude",
    animation: "hueShift 10s linear infinite",
    pointerEvents: "none",
  },
  cardAccent: {
    height: 6,
    background: "linear-gradient(90deg,#0ea5e9,#6366f1,#fbbf24)",
    filter: "saturate(115%)",
  },
  toolbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 16px",
  },
  cardBody: {
    padding: "6px 16px 16px",
  },

  table: {
    width: "100%",
    borderCollapse: "separate",
    borderSpacing: 0,
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    overflow: "hidden",
  },
  note: { color: "#374151", padding: "12px 0" },
};

/* Visual effects & focus states (no functionality change) */
function StyleInject() {
  useEffect(() => {
    const css = `
      input:focus, select:focus, textarea:focus {
        border-color: #3b82f6 !important;
        box-shadow:
          0 0 0 4px rgba(59,130,246,.18) !important,
          0 0 0 1px rgba(59,130,246,.35) inset !important;
        outline: none;
      }
      button:active { transform: translateY(1px); }
      @keyframes hueShift {
        0% { filter: hue-rotate(0deg); }
        100% { filter: hue-rotate(360deg); }
      }

      /* Table polish */
      table thead th {
        text-align: left;
        font-weight: 800;
        font-size: 13px;
        color: #0b2436;
        background: #f8fafc;
        border-bottom: 1px solid #e5e7eb;
        padding: 10px 12px;
      }
      table tbody td {
        font-size: 14px;
        color: #0b2436;
        border-top: 1px solid #f1f5f9;
        padding: 10px 12px;
        vertical-align: top;
      }
      table tbody tr:nth-child(odd) td { background: #ffffff; }
      table tbody tr:nth-child(even) td { background: #fcfdff; }

      /* Checkbox alignment */
      table input[type="checkbox"] { transform: translateY(1px); }

      /* Responsive: stack header controls */
      @media (max-width: 520px) {
        .subadmin-header { flex-direction: column; align-items: stretch; gap: 10px; }
      }
    `;
    const st = document.createElement("style");
    st.appendChild(document.createTextNode(css));
    document.head && document.head.appendChild(st);
    return () => {
      st.remove();
    };
  }, []);
  return null;
}
