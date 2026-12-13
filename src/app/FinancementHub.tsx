"use client";

/* Menu Financement : dossiers de financement de stock (partenaires) et crédit boutique (encours, retards). */
import React, { useState } from "react";
import { Landmark, Wallet } from "lucide-react";
import FinancementManagement from "./Financementmanagement";
import CreditBoutiqueManagement from "./CreditBoutiqueManagement";

const TABS = [
  { id: "credit", label: "Crédit boutique", icon: Wallet },
  { id: "dossiers", label: "Financement de stock", icon: Landmark },
] as const;

export default function FinancementHub() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("credit");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div role="tablist" style={{ display: "inline-flex", alignSelf: "flex-start", background: "#E3EDF5", borderRadius: 12, padding: 3, gap: 2 }}>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 10, border: "none", cursor: "pointer",
                           fontFamily: "inherit", fontSize: 12, fontWeight: 700, background: tab === id ? "#fff" : "transparent",
                           color: tab === id ? "var(--lf-blue-d,#0D6FAB)" : "#5A7A92", boxShadow: tab === id ? "0 1px 2px rgba(10,30,46,0.08)" : "none" }}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>
      {tab === "credit" ? <CreditBoutiqueManagement /> : <FinancementManagement />}
    </div>
  );
}
