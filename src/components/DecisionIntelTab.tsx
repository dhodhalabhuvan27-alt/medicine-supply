import React, { useState } from "react";
import { Bot, Send } from "lucide-react";
import {
  FACILITIES,
  MEDICINES,
  answerCopilotQuestion,
  getLeadTime,
} from "../engine/supplyEngine";
import type {
  CellAnalysis,
  DecisionBrief,
  ExpiryBatchRow,
  ProcurementItem,
  SimulationState,
  TransferProposal,
} from "../types/supply";

interface DecisionIntelTabProps {
  simState: SimulationState;
  analyses: Record<string, CellAnalysis>;
  proposals: TransferProposal[];
  procPlan: ProcurementItem[];
  batches: ExpiryBatchRow[];
  brief: DecisionBrief;
}

const PROMPT_CHIPS = [
  "Why is Facility A short on Medicine X?",
  "Which batches will expire unused?",
  "Summarize all recommended transfers",
  "How much procurement cost is saved?",
];

export const DecisionIntelTab: React.FC<DecisionIntelTabProps> = ({
  simState,
  analyses,
  proposals,
  procPlan,
  batches,
  brief,
}) => {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; text: string }>>([
    {
      role: "assistant",
      text: "Ask me why any facility faces a shortage, which batches risk expiring unused, or how AI redistribution changes the 30-day outlook.",
    },
  ]);

  const ask = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    const reply = answerCopilotQuestion(trimmed, simState, analyses, proposals, procPlan, batches, brief);
    setMessages((prev) => [...prev, { role: "user", text: trimmed }, { role: "assistant", text: reply }]);
    setQuestion("");
  };

  return (
    <>
      <div className="card-box">
        <h2 className="card-title">5. AI Decision Intelligence — Causal Briefing</h2>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="matrix-cell" style={{ cursor: "default" }}>
            <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#fb7185", marginBottom: 4 }}>
              Why Shortages Are Predicted
            </div>
            <p style={{ margin: 0, fontSize: "0.77rem", lineHeight: 1.5 }}>
              {brief.critCells.length === 0
                ? "All 9 facility-medicine lines currently exceed supplier replenishment lead times."
                : brief.critCells
                    .map(
                      (c) =>
                        `${FACILITIES[c.facId].name} holds ${c.startStock}u of ${MEDICINES[c.medId].name} at ${c.burn}/d burn (${c.effectiveRunwayDays}d runway vs ${getLeadTime(simState, c.medId)}d vendor lead time).`
                    )
                    .join(" ")}
            </p>
          </div>

          <div className="matrix-cell" style={{ cursor: "default" }}>
            <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#fbbf24", marginBottom: 4 }}>
              Hidden Surplus &amp; Preventable Expiry
            </div>
            <p style={{ margin: 0, fontSize: "0.77rem", lineHeight: 1.5 }}>
              {brief.expiringBatches.length === 0
                ? "No batches are projected to expire before local consumption."
                : brief.expiringBatches
                    .map(
                      (b) =>
                        `${FACILITIES[b.facId].name} Batch ${b.batchId} (${Math.round(b.qty)}u ${MEDICINES[b.medId].name}, exp ${b.expiresInDays}d) exceeds local demand by ${b.atRiskUnits.toFixed(1)}u ($${b.atRiskValue}).`
                    )
                    .join(" ")}
            </p>
          </div>

          <div className="matrix-cell" style={{ cursor: "default" }}>
            <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#34d399", marginBottom: 4 }}>
              30-Day Impact: Reactive vs. AI Supply Plan
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: "0.76rem" }} className="tabular-nums">
              <div>
                <div style={{ color: "var(--text-secondary)" }}>Without AI Action</div>
                <div>Unmet Doses: <strong>{brief.totalUnmetBaseline}u</strong></div>
                <div>Expired Stock: <strong>{brief.totalExpiryRiskUnits}u</strong></div>
              </div>
              <div>
                <div style={{ color: "#34d399" }}>With AI Redistribution</div>
                <div>Unmet Doses: <strong>{brief.unmetAfterAI}u</strong></div>
                <div>Expired Stock: <strong>{brief.expiredAfterAI}u</strong></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Copilot */}
      <div className="card-box">
        <div className="card-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Bot size={16} color="#22d3ee" />
            <h3 className="card-title">Ask AI Supply Copilot</h3>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {PROMPT_CHIPS.map((chip) => (
            <button
              key={chip}
              className="btn"
              style={{ fontSize: "0.73rem", padding: "4px 9px" }}
              onClick={() => ask(chip)}
            >
              {chip}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 220, overflowY: "auto" }}>
          {messages.map((m, i) => (
            <div
              key={i}
              style={{
                padding: "8px 10px",
                borderRadius: 10,
                background: m.role === "user" ? "rgba(34, 211, 238, 0.1)" : "rgba(8, 13, 26, 0.78)",
                border: `1px solid ${m.role === "user" ? "rgba(34, 211, 238, 0.4)" : "var(--border-subtle)"}`,
                marginLeft: m.role === "user" ? 28 : 0,
                marginRight: m.role === "assistant" ? 12 : 0,
                fontSize: "0.77rem",
                lineHeight: 1.5,
                whiteSpace: "pre-line",
              }}
            >
              <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", marginBottom: 2 }}>
                {m.role === "user" ? "You" : "MedPulse AI"}
              </div>
              {m.text}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          style={{ display: "flex", gap: 8 }}
        >
          <input
            type="text"
            className="input-ctrl"
            style={{ flex: 1 }}
            placeholder="Ask about Facility B, Medicine Y, expiry, transfers..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            <Send size={13} /> Ask
          </button>
        </form>
      </div>
    </>
  );
};
