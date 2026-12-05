import React, { useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { FACILITIES, MEDICINES } from "../engine/supplyEngine";
import type { TransferProposal } from "../types/supply";

interface ManifestModalProps {
  proposal: TransferProposal | null;
  simDay: number;
  minDonorBufferDays: number;
  onClose: () => void;
}

export const ManifestModal: React.FC<ManifestModalProps> = ({
  proposal,
  simDay,
  minDonorBufferDays,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  if (!proposal) return null;

  const text = [
    "==============================================",
    "   MEDPULSE 3D — AUTHORISED TRANSFER ORDER    ",
    "==============================================",
    `Proposal ID   : ${proposal.id}`,
    `Simulation Day: Day ${simDay}`,
    `Priority      : ${proposal.priority}`,
    `Medicine      : ${MEDICINES[proposal.med].name} (${MEDICINES[proposal.med].clinicalName})`,
    `Source Batch  : ${proposal.batchId} (${proposal.batchExpiresInDays} days shelf life)`,
    `Quantity      : ${proposal.qty} units`,
    `Origin        : ${FACILITIES[proposal.from].name} — ${FACILITIES[proposal.from].subtitle}`,
    `Destination   : ${FACILITIES[proposal.to].name} — ${FACILITIES[proposal.to].subtitle}`,
    `Transport     : ${proposal.route.distanceKm} km · ${proposal.route.hours}h transit · Est. $${proposal.route.cost}`,
    `Storage Spec  : ${MEDICINES[proposal.med].storage}`,
    "----------------------------------------------",
    "CONSTRAINT VERIFICATION:",
    `[${proposal.donorBufferPass ? "PASS" : "FAIL"}] Donor Safety Buffer (${proposal.donorRunwayAfter}d >= ${minDonorBufferDays}d)`,
    `[${proposal.shelfLifePass ? "PASS" : "FAIL"}] FEFO Shelf-Life Utilization`,
    `[${!proposal.blocked && proposal.coldChainPass ? "PASS" : "FAIL"}] Cold-Chain & Route Integrity`,
    "----------------------------------------------",
    `Impact: ${FACILITIES[proposal.to].name} runway extends ${proposal.recRunwayBefore}d -> ${proposal.recRunwayAfter}d`,
    `Expiry Wastage Prevented: ${proposal.expirySaved} units`,
    "==============================================",
  ].join("\n");

  const handleCopy = () => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Transfer Order Manifest">
      <div className="modal-card">
        <div className="card-header">
          <h3 className="card-title">Authorised Transfer Order Manifest</h3>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close modal">
            <X size={15} />
          </button>
        </div>
        <pre className="manifest-pre">{text}</pre>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button className="btn" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-primary" onClick={handleCopy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Copied!" : "Copy Manifest"}
          </button>
        </div>
      </div>
    </div>
  );
};
