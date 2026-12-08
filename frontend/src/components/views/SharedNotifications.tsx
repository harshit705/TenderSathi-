"use client";

import React, { useState, useEffect } from "react";
import { Bell, ShieldAlert, CheckCircle2, Clock, Info, Trash2, CheckSquare } from "lucide-react";
import { 
  getErpNotifications, 
  saveAllNotifications, 
  NotificationItem,
  getStoredItem,
  isValidNotificationItem,
  STORAGE_KEYS,
  useStorageSync
} from "@/lib/erpState";

interface SharedNotificationsProps {
  role: string;
}

export default function SharedNotifications({ role }: SharedNotificationsProps) {
  const [alerts, setAlerts] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState("ALL");

  useEffect(() => {
    setAlerts((prev) => {
      const fresh = getErpNotifications(role);
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  }, [role]);

  useStorageSync(STORAGE_KEYS.NOTIFICATIONS, () => {
    setAlerts((prev) => {
      const fresh = getErpNotifications(role);
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  });

  const getAlertIcon = (type: string) => {
    const t = type.toLowerCase();
    if (t.includes("expir") || t.includes("alert")) return ShieldAlert;
    if (t.includes("renew") || t.includes("complet") || t.includes("audited") || t.includes("approve")) return CheckCircle2;
    if (t.includes("closing") || t.includes("soon")) return Clock;
    return Info;
  };

  const handleDismiss = (id: string) => {
    const all = getStoredItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, isValidNotificationItem, []);
    const filtered = all.filter(n => n.id !== id);
    saveAllNotifications(filtered);

    // Save to dismissed list so dynamic generator doesn't recreate it
    let dismissedIds: string[] = [];
    try {
      const saved = localStorage.getItem("tendersathi_dismissed_notifications");
      if (saved) dismissedIds = JSON.parse(saved);
    } catch {}
    dismissedIds.push(id);
    localStorage.setItem("tendersathi_dismissed_notifications", JSON.stringify(dismissedIds));

    setAlerts((prev) => {
      const fresh = getErpNotifications(role);
      if (JSON.stringify(prev) !== JSON.stringify(fresh)) {
        return fresh;
      }
      return prev;
    });
  };

  const handleClearAll = () => {
    const all = getStoredItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, isValidNotificationItem, []);
    const visibleIds = new Set(alerts.map(a => a.id));
    const remaining = all.filter(n => !visibleIds.has(n.id));
    saveAllNotifications(remaining);

    // Add all visible IDs to the dismissed list
    let dismissedIds: string[] = [];
    try {
      const saved = localStorage.getItem("tendersathi_dismissed_notifications");
      if (saved) dismissedIds = JSON.parse(saved);
    } catch {}
    alerts.forEach(a => dismissedIds.push(a.id));
    localStorage.setItem("tendersathi_dismissed_notifications", JSON.stringify(dismissedIds));

    setAlerts([]);
  };

  const filteredAlerts = alerts.filter(a => {
    if (filter === "ALL") return true;
    if (filter === "DOCUMENTS") return a.type.toLowerCase().includes("document") || a.type.toLowerCase().includes("verification") || a.type.toLowerCase().includes("msme");
    if (filter === "BILLING") return a.type.toLowerCase().includes("subscription") || a.type.toLowerCase().includes("renewal");
    if (filter === "TENDERS") return a.type.toLowerCase().includes("tender") || a.type.toLowerCase().includes("analysis") || a.type.toLowerCase().includes("published") || a.type.toLowerCase().includes("closing");
    return true;
  });

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)] p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1">
        <div className="flex justify-between items-center">
          <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-widest flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#3B82F6]" />
            Workspace Notification Alerts
          </h2>
          {alerts.length > 0 && (
            <button 
              onClick={handleClearAll}
              className="text-[10px] font-bold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear All Alerts</span>
            </button>
          )}
        </div>
        <p className="text-xs text-[var(--text-muted)] font-medium">Verify system alerts, expiring dossiers, and recommendation completions.</p>
      </div>

      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 flex flex-col justify-between space-y-4 min-h-[400px] shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--border)] pb-3 gap-3">
          <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">Operational Activity Feed</h3>
          
          {/* Quick Filters */}
          <div className="flex border border-[var(--border)] text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider bg-[var(--bg-secondary)]/50 rounded-lg p-0.5 w-fit">
            {[
              { id: "ALL", label: "All Feed" },
              { id: "TENDERS", label: "Tenders" },
              { id: "DOCUMENTS", label: "Documents" },
              { id: "BILLING", label: "Billing" }
            ].map(tab => (
              <button 
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 rounded-md text-center cursor-pointer transition-colors ${
                  filter === tab.id ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm border border-[var(--border)]" : "hover:text-[var(--text-secondary)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-grow space-y-4 pt-2">
          {filteredAlerts.length === 0 ? (
            <div className="text-center py-24 text-[var(--text-muted)] italic text-xs space-y-2">
              <Bell className="w-8 h-8 text-[var(--text-muted)] opacity-30 mx-auto" />
              <p>No active workspace notification alerts match this filter.</p>
            </div>
          ) : (
            filteredAlerts.map((alert) => {
              const Icon = getAlertIcon(alert.type);
              return (
                <div key={alert.id} className={`border rounded-xl p-4 flex items-start gap-3.5 relative shadow-sm transition-all border-[var(--border)] bg-[var(--bg-secondary)]`}>
                  <Icon className="w-5 h-5 shrink-0 mt-0.5 text-[#3B82F6]" />
                  <div className="flex-1 space-y-1.5 pr-6">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="font-extrabold uppercase tracking-wider text-[#3B82F6]">{alert.type}</span>
                      <span className="font-mono text-[var(--text-muted)]">{alert.date}</span>
                    </div>
                    <h4 className="text-xs font-bold text-[var(--text-primary)] leading-snug">{alert.title}</h4>
                    <p className="text-xs text-[var(--text-secondary)] font-semibold">{alert.body}</p>
                  </div>
                  <button 
                    onClick={() => handleDismiss(alert.id)}
                    className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    title="Dismiss alert"
                  >
                    <CheckSquare className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
