// src/App.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Routes, Route } from "react-router-dom";
import SubAdmin from "./SubAdmin.jsx";

/**
 * If you're running the backend elsewhere, set VITE_API_BASE in .env:
 *   VITE_API_BASE=https://your-backend.example.com
 */
const API_BASE = import.meta?.env?.VITE_API_BASE || "http://localhost:8000";

/** v7.6 — Added mandatory Email & Mobile; payload includes new fields */
function FormPage() {
  const [form, setForm] = useState({
    name: "",
    ticket_id: "",
    email: "",
    mobile: "",
    nps: "", // 0–10
    csat: "", // 1–5
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const validateEmail = (v) => {
    // Simple, robust-enough email check
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  };
  const normalizePhone = (v) => v.replace(/[^\d+]/g, "");
  const validatePhone = (v) => {
    // Accept 10–15 digits, optional leading + (international friendly)
    const digits = normalizePhone(v);
    return /^\+?\d{10,15}$/.test(digits);
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Name is required.";
    if (!form.ticket_id.trim()) e.ticket_id = "Ticket ID is required.";

    if (!form.email.trim()) e.email = "Email is required.";
    else if (!validateEmail(form.email.trim()))
      e.email = "Enter a valid email address.";

    if (!form.mobile.trim()) e.mobile = "Mobile number is required.";
    else if (!validatePhone(form.mobile.trim()))
      e.mobile = "Enter a valid mobile number (10–15 digits).";

    if (form.csat === "" || form.csat === null || typeof form.csat === "undefined")
      e.csat = "Please select your satisfaction.";
    if (form.nps === "" || form.nps === null || typeof form.nps === "undefined")
      e.nps = "Please choose a score (0–10).";
    return e;
  };

  const onChangeText = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const eobj = validate();
    if (Object.keys(eobj).length) {
      setErrors(eobj);
      return;
    }

    try {
      setSubmitting(true);

      // Send both new and legacy fields (for older backends).
      const payload = {
        name: form.name.trim(),
        ticket_id: form.ticket_id.trim(),
        email: form.email.trim(),
        mobile: normalizePhone(form.mobile.trim()),
        // helpful aliases for older services/admins
        phone: normalizePhone(form.mobile.trim()),
        phone_number: normalizePhone(form.mobile.trim()),
        nps: Number(form.nps),
        csat: Number(form.csat),
        satisfaction: Number(form.csat), // legacy
        suggestions: "", // legacy placeholder
      };

      const url = `${API_BASE.replace(/\/+$/, "")}/api/feedback/`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const raw = await res.text();
        let data;
        try {
          data = JSON.parse(raw);
        } catch {
          data = { detail: raw || "Server responded with an error." };
        }

        const merged = {};
        if (data && typeof data === "object") {
          for (const k of Object.keys(data)) {
            merged[k] = Array.isArray(data[k])
              ? data[k].join(" ")
              : String(data[k]);
          }
        }
        if (merged.ticket_id && merged.ticket_id.toLowerCase().includes("already")) {
          merged.ticket_id = "This ticket ID already has a submitted response.";
        }
        if (!Object.keys(merged).length) {
          merged.non_field_errors = `Server error (${res.status}). ${
            typeof data.detail === "string" ? data.detail : ""
          }`.trim();
        }
        console.error("POST /api/feedback/ failed:", res.status, data);
        setErrors(merged);
        return;
      }

      setForm({
        name: "",
        ticket_id: "",
        email: "",
        mobile: "",
        nps: "",
        csat: "",
      });
      setSubmitted(true);
    } catch (err) {
      console.error("Network error calling API:", err);
      let hint = "Network error. Please try again.";
      hint +=
        " Check that the backend is running at " +
        API_BASE +
        " and that CORS allows your frontend origin.";
      setErrors({ non_field_errors: hint });
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const el = document.getElementById("name");
    el && el.focus();
  }, []);

  const canSubmit = useMemo(() => {
    const hasName = !!form.name.trim();
    const hasTicket = !!form.ticket_id.trim();
    const hasEmail = !!form.email.trim() && validateEmail(form.email.trim());
    const hasMobile =
      !!form.mobile.trim() && validatePhone(form.mobile.trim());
    const hasNps =
      !(
        form.nps === "" ||
        form.nps === null ||
        typeof form.nps === "undefined"
      );
    const hasCsat =
      !(
        form.csat === "" ||
        form.csat === null ||
        typeof form.csat === "undefined"
      );
    return (
      hasName &&
      hasTicket &&
      hasEmail &&
      hasMobile &&
      hasNps &&
      hasCsat &&
      !submitting
    );
  }, [form, submitting]);

  if (submitted) {
    return (
      <div style={root}>
        <Header />
        <main style={mainWrap}>
          <section style={centerCardWrap}>
            <div style={thanksCard} role="status" aria-live="polite">
              <img
                src="/images/thumb.jpg"
                alt="Thumbs up"
                style={{
                  width: 200,
                  height: 200,
                  margin: "0 auto 14px",
                  display: "block",
                  borderRadius: 12,
                  objectFit: "cover",
                }}
              />
              <h2 style={thanksTitle}>Thank you for your valuable feedback</h2>
              <p style={thanksSub}>
                Your feedback will continually help us improve our services
              </p>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div style={root}>
      <Header />

      <main style={mainWrap}>
        <p style={introText}>
          Tell us about your recent support experience. This helps us prioritize
          improvements.
        </p>

        <section style={singleCol}>
          <article id="form-card" style={formCard}>
            <div style={cardBorder} aria-hidden="true" />
            <div style={cardAccent} />

            <div style={formInner}>
              <div style={formContent}>
                <form
                  onSubmit={onSubmit}
                  noValidate
                  aria-describedby="form-note"
                  aria-live="polite"
                >
                  {/* Name + Ticket + Email + Mobile */}
                  <div style={gridWrap}>
                    <div style={formRow}>
                      <label htmlFor="name" style={label}>
                        Name <span style={req}>*</span>
                      </label>
                      <input
                        id="name"
                        name="name"
                        value={form.name}
                        onChange={onChangeText}
                        placeholder="Full name"
                        style={formalInput(errors.name)}
                        aria-invalid={!!errors.name}
                        autoComplete="name"
                        maxLength={120}
                      />
                      {errors.name && (
                        <div style={formError}>{errors.name}</div>
                      )}
                    </div>

                    <div style={formRow}>
                      <label htmlFor="ticket_id" style={label}>
                        Ticket ID <span style={req}>*</span>
                      </label>
                      <input
                        id="ticket_id"
                        name="ticket_id"
                        value={form.ticket_id}
                        onChange={onChangeText}
                        placeholder="e.g. TIC-12345"
                        style={formalInput(errors.ticket_id)}
                        aria-invalid={!!errors.ticket_id}
                        autoComplete="off"
                        inputMode="text"
                        maxLength={64}
                      />
                      <div style={helper}>
                        Find the ticket id in the support email — we match
                        responses to tickets.
                      </div>
                      {errors.ticket_id && (
                        <div style={formError}>{errors.ticket_id}</div>
                      )}
                    </div>

                    <div style={formRow}>
                      <label htmlFor="email" style={label}>
                        Email ID <span style={req}>*</span>
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={onChangeText}
                        placeholder="you@example.com"
                        style={formalInput(errors.email)}
                        aria-invalid={!!errors.email}
                        autoComplete="email"
                        maxLength={120}
                      />
                      {errors.email && (
                        <div style={formError}>{errors.email}</div>
                      )}
                    </div>

                    <div style={formRow}>
                      <label htmlFor="mobile" style={label}>
                        Mobile Number <span style={req}>*</span>
                      </label>
                      <input
                        id="mobile"
                        name="mobile"
                        type="tel"
                        value={form.mobile}
                        onChange={onChangeText}
                        placeholder="+911234567890"
                        style={formalInput(errors.mobile)}
                        aria-invalid={!!errors.mobile}
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={20}
                      />
                      <div style={helper}>
                        Use 10–15 digits. You may include a leading “+”.
                      </div>
                      {errors.mobile && (
                        <div style={formError}>{errors.mobile}</div>
                      )}
                    </div>
                  </div>

                  {/* --- ORDER CHANGED: CSAT FIRST --- */}
                  <div style={{ ...gridWrap, gridTemplateColumns: "1fr" }}>
                    {/* CSAT 1–5 */}
                    <div style={formRow}>
                      <label style={label}>
                        How satisfied are you with the recent experience &
                        resolution provided by our service team?{" "}
                        <span style={req}>*</span>
                      </label>
                      <div
                        role="radiogroup"
                        aria-label="Satisfaction 1 to 5"
                        style={csatWrap}
                      >
                        {[
                          { v: 1, t: "Very Dissatisfied" },
                          { v: 2, t: "Dissatisfied" },
                          { v: 3, t: "Neutral" },
                          { v: 4, t: "Satisfied" },
                          { v: 5, t: "Very Satisfied" },
                        ].map((opt) => (
                          <button
                            key={opt.v}
                            type="button"
                            onClick={() => {
                              setForm((p) => ({ ...p, csat: opt.v }));
                              setErrors((e) => ({ ...e, csat: "" }));
                            }}
                            aria-pressed={form.csat === opt.v}
                            style={csatButton(form.csat === opt.v, opt.v)}
                          >
                            {opt.t}
                          </button>
                        ))}
                      </div>
                      {errors.csat && (
                        <div style={formError}>{errors.csat}</div>
                      )}
                    </div>

                    {/* NPS 0–10 */}
                    <div style={formRow}>
                      <label style={label}>
                        Would you recommend our company to your family or
                        friends? <span style={req}>*</span>
                      </label>

                      <div
                        role="radiogroup"
                        aria-label="NPS 0 to 10"
                        style={npsWrap}
                      >
                        {Array.from({ length: 11 }, (_, i) => {
                          const isActive = form.nps === i;
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => {
                                setForm((p) => ({ ...p, nps: i }));
                                setErrors((e) => ({ ...e, nps: "" }));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "ArrowRight")
                                  setForm((p) => ({
                                    ...p,
                                    nps: Math.min(
                                      10,
                                      (p.nps === "" ? 0 : p.nps) + 1
                                    ),
                                  }));
                                if (e.key === "ArrowLeft")
                                  setForm((p) => ({
                                    ...p,
                                    nps: Math.max(
                                      0,
                                      (p.nps === "" ? 0 : p.nps) - 1
                                    ),
                                  }));
                              }}
                              aria-pressed={isActive}
                              aria-label={`${i}`}
                              style={npsButton(isActive, i)}
                            >
                              {isActive ? "✓" : i}
                            </button>
                          );
                        })}
                      </div>
                      <div style={npsScaleCaption}>
                        <span>Not likely</span>
                        <span>Extremely likely</span>
                      </div>
                      {errors.nps && (
                        <div style={formError}>{errors.nps}</div>
                      )}
                    </div>
                  </div>

                  <div style={{ marginTop: 8 }}>
                    <button
                      type="submit"
                      disabled={!canSubmit}
                      style={{
                        ...primaryButton,
                        opacity: canSubmit ? 1 : 0.7,
                        cursor: canSubmit ? "pointer" : "not-allowed",
                      }}
                      aria-busy={submitting}
                    >
                      {submitting ? "Sending…" : "Send feedback"}
                    </button>
                  </div>

                  {errors.non_field_errors && (
                    <div style={{ ...formError, marginTop: 10 }}>
                      {errors.non_field_errors}
                    </div>
                  )}
                </form>

                <div
                  id="form-note"
                  style={{ ...finePrint, marginTop: 12 }}
                >
                  <span style={{ fontWeight: 600 }}>Note:</span> Your submission
                  will be recorded against the ticket ID you provide.
                </div>
              </div>
            </div>
          </article>
        </section>

        <footer style={footer}>
          © {new Date().getFullYear()} Your Company — Dependable support
        </footer>
      </main>
    </div>
  );
}

/* ---------------- HEADER ---------------- */
function Header() {
  return (
    <header style={hdr}>
      <div style={hdrRow}>
        <div style={leftCell}>
          <img src="/images/logo.png" alt="Company logo" style={logoImg} />
        </div>
        <div style={centerCell}>
          <h1 id="app-title" style={hdrTitle}>
            We value clear, thoughtful feedback
          </h1>
          <div style={hdrSub}>Concise · Formal · Actionable</div>
        </div>
        <div style={rightCell} />
      </div>
      <div style={hdrGlow} aria-hidden="true" />
    </header>
  );
}

/* ---------------- APP ROUTER ---------------- */
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<FormPage />} />
      <Route path="/sub-admin" element={<SubAdmin />} />
    </Routes>
  );
}

/* ------------------- Styles ------------------- */
const root = {
  background:
    "radial-gradient(800px 280px at 50% -120px, rgba(56,189,248,0.10), transparent 60%), linear-gradient(180deg,#f7f9fc,#fffefc)",
  minHeight: "100vh",
  fontFamily:
    'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  color: "#0b2436",
};

const hdr = {
  position: "sticky",
  top: 0,
  zIndex: 20,
  overflow: "hidden",
  background: "linear-gradient(180deg, #061a33 0%, #0b2f59 100%)",
  boxShadow: "0 8px 24px rgba(6,30,78,0.16)",
};
const hdrRow = {
  position: "relative",
  display: "grid",
  gridTemplateColumns: "1fr 1fr 1fr",
  alignItems: "center",
  minHeight: 74,
  padding: "12px 16px 14px",
};
const leftCell = { display: "flex", alignItems: "center" };
const rightCell = {
  display: "flex",
  justifyContent: "flex-end",
  alignItems: "center",
};
const centerCell = {
  position: "absolute",
  left: "50%",
  transform: "translateX(-50%)",
  textAlign: "center",
  color: "#fff",
  padding: "6px 8px 0",
  pointerEvents: "none",
};
const logoImg = {
  marginLeft: 6,
  height: 46,
  width: "auto",
  objectFit: "contain",
  filter: "drop-shadow(0 2px 6px rgba(0,0,0,.25))",
};
const hdrTitle = {
  margin: 0,
  fontSize: 28,
  fontWeight: 900,
  letterSpacing: 0.2,
  lineHeight: 1.22,
  textShadow: "0 2px 8px rgba(0,0,0,.18)",
};
const hdrSub = {
  marginTop: 6,
  fontSize: 12,
  color: "rgba(255,255,255,0.92)",
};
const hdrGlow = {
  height: 3,
  background:
    "linear-gradient(90deg, rgba(250,204,21,0), rgba(250,204,21,.55), rgba(250,204,21,0))",
  opacity: 0.95,
  pointerEvents: "none",
};

const mainWrap = {
  maxWidth: 1100,
  margin: "16px auto 36px",
  padding: "0 16px",
};
const introText = {
  textAlign: "center",
  color: "#475569",
  margin: "10px 0 14px",
  fontSize: 15,
};
const singleCol = {
  display: "grid",
  gridTemplateColumns: "1fr",
  justifyItems: "center",
};

const formCard = {
  width: "100%",
  maxWidth: 920,
  borderRadius: 22,
  position: "relative",
  overflow: "hidden",
  boxShadow:
    "0 26px 70px rgba(9,30,60,0.14), 0 14px 30px rgba(9,30,60,0.08)",
  background:
    "linear-gradient(180deg, rgba(255,255,255,0.85), rgba(255,255,255,0.92))," +
    "radial-gradient(800px 400px at -10% -20%, rgba(99,102,241,.12), rgba(255,255,255,0))," +
    "radial-gradient(800px 400px at 110% 120%, rgba(56,189,248,.12), rgba(255,255,255,0))",
  backdropFilter: "saturate(140%) blur(6px)",
  WebkitBackdropFilter: "saturate(140%) blur(6px)",
};
const cardBorder = {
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
};
const cardAccent = {
  height: 6,
  background: "linear-gradient(90deg,#0ea5e9,#6366f1,#fbbf24)",
  filter: "saturate(115%)",
};
const formInner = { padding: 22 };
const formContent = {
  maxWidth: 720,
  margin: "0 auto",
  animation: "fadeInUp .3s ease both",
};

const gridWrap = {
  display: "grid",
  gridTemplateColumns: "1fr",
  gap: 14,
};
const formRow = { display: "flex", flexDirection: "column" };
const label = {
  display: "block",
  marginBottom: 6,
  fontWeight: 800,
  color: "#07203a",
};
const req = { color: "#b91c1c" };
const helper = { color: "#64748b", fontSize: 12.5, marginTop: 6 };
const formError = { color: "#b91c1c", fontSize: 13, marginTop: 6 };

function formalInput(hasErr) {
  return {
    width: "100%",
    padding: "12px 14px",
    borderRadius: 12,
    border: `1px solid ${hasErr ? "#fca5a5" : "rgba(148,163,184,.9)"}`,
    outline: "none",
    fontSize: 15,
    background: "linear-gradient(180deg, #ffffff, #fbfdff)",
    transition:
      "box-shadow 140ms ease, border-color 140ms ease, transform 100ms ease",
    boxShadow: hasErr
      ? "0 0 0 4px rgba(239,68,68,0.10)"
      : "inset 0 -1px 0 rgba(12,30,60,0.04)",
  };
}

/* NPS & CSAT styles */
const npsWrap = {
  display: "flex",
  gap: 8,
  flexWrap: "wrap",
  alignItems: "center",
};

const npsButton = (active, value) => {
  // base color by value bucket
  let background;
  if (value <= 6) {
    background = "#fb923c"; // orange (detractors)
  } else if (value <= 8) {
    background = "#facc15"; // yellow (passives)
  } else {
    background = "#22c55e"; // green (promoters)
  }

  return {
    width: 44,
    height: 44,
    borderRadius: 10,
    border: active ? "2px solid #111827" : "1px solid #cbd5e1",
    background,
    color: active ? "#ffffff" : "#08213a",
    fontWeight: 800,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "transform 80ms ease, box-shadow 80ms ease, border-color 80ms",
    boxShadow: active ? "0 0 0 3px rgba(15,23,42,.18)" : "none",
  };
};

const npsScaleCaption = {
  display: "flex",
  justifyContent: "space-between",
  fontSize: 12.5,
  color: "#64748b",
  marginTop: 6,
};

const csatWrap = { display: "flex", gap: 8, flexWrap: "wrap" };
const csatButton = (active, value) => ({
  padding: "10px 12px",
  borderRadius: 10,
  border: `1px solid ${active ? "#2563eb" : "#cbd5e1"}`,
  background:
    value === 1
      ? "#ef4444"
      : value === 2
      ? "#f97316"
      : value === 3
      ? "#facc15"
      : value === 4
      ? "#4ade80"
      : "#22c55e",
  color: "#0b2440",
  fontWeight: 700,
  cursor: "pointer",
});

/* Buttons */
const primaryButton = {
  marginTop: 4,
  padding: "11px 14px",
  borderRadius: 10,
  border: "none",
  background: "linear-gradient(90deg,#042047,#0b63d6)",
  color: "#fff",
  fontWeight: 800,
  cursor: "pointer",
  fontSize: 15,
  boxShadow: "0 10px 22px rgba(11,99,214,.28)",
};
const tertiaryButton = {
  padding: "10px 14px",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#fff",
  color: "#0b2440",
  fontWeight: 700,
  cursor: "pointer",
};

const finePrint = { color: "#6b7280", fontSize: 12, maxWidth: 720 };
const footer = {
  marginTop: 18,
  color: "#667085",
  textAlign: "center",
  fontSize: 12,
};

const centerCardWrap = {
  display: "flex",
  justifyContent: "center",
  paddingTop: 22,
};
const thanksCard = {
  background: "#fff",
  padding: 26,
  borderRadius: 14,
  boxShadow: "0 18px 38px rgba(9,30,60,0.10)",
  textAlign: "center",
  maxWidth: 520,
};
const thanksTitle = {
  fontSize: 20,
  margin: 0,
  fontWeight: 600,
  color: "#0f172a",
};
const thanksSub = { marginTop: 6, color: "#6b7280", fontSize: 14 };

/* Effects / responsive tweaks */
(function enhance() {
  if (typeof document === "undefined") return;
  const css = `
    input:focus, select:focus, textarea:focus, button:focus {
      outline: none !important;
      box-shadow: 0 0 0 4px rgba(59,130,246,.18) !important,
                  0 0 0 1px rgba(59,130,246,.35) inset !important;
    }
    button:active { transform: translateY(1px); }

    @keyframes fadeInUp {
      from { opacity: 0; transform: translateY(6px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes hueShift {
      0% { filter: hue-rotate(0deg); }
      100% { filter: hue-rotate(360deg); }
    }

    @media (min-width: 768px) {
      #form-card form > div:nth-child(1) {
        display: grid !important;
        grid-template-columns: 1fr 1fr !important;
        gap: 14px !important;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      #form-card { animation: none !important; }
      * { animation-duration: 0.001ms !important;
          animation-iteration-count: 1 !important; }
    }
    @media (max-width: 420px) {
      #app-title { font-size: 24px !important; }
    }
  `;
  const st = document.createElement("style");
  st.appendChild(document.createTextNode(css));
  document.head && document.head.appendChild(st);
})();
0