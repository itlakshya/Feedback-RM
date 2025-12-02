import React from "react";
import thumbsUp from "./6be2694f-92a4-4555-94a0-235c7d4052e3.png"; // adjust path as needed

export default function ThankYou() {
  return (
    <div style={wrap}>
      <img
        src={thumbsUp}
        alt="Thumbs up"
        style={{ width: 120, marginBottom: 24 }}
      />
      <h2 style={{ fontWeight: 500, marginBottom: 8 }}>
        Thank you for your valuable feedback
      </h2>
      <p style={{ color: "#6B7280", fontSize: 16, margin: 0 }}>
        Your feedback will continually help us improve our services
      </p>
    </div>
  );
}

const wrap = {
  maxWidth: 560,
  margin: "60px auto",
  padding: "0 16px",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  textAlign: "center",
};
