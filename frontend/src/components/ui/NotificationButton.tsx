import React from "react";
import { Bell } from "lucide-react";

export interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
}

interface NotificationButtonProps {
  notifications?: Notification[];
  onClearAll?: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  containerRef?: React.RefObject<HTMLDivElement | null>;
}

export function NotificationButton({ notifications = [], onClearAll, isOpen = false, onToggle, containerRef }: NotificationButtonProps) {
  const hasUnread = notifications.some(n => !n.isRead);

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={onToggle}
        className="p-2 rounded-lg transition-colors relative cursor-pointer" 
        style={{ color: 'var(--text-secondary)', border: '1px solid var(--border)' }} 
        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--bg-card-hover)'; }} 
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'transparent'; }}
        title="Notifications"
      >
        <Bell className="w-4 h-4" />
        {hasUnread && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full animate-pulse" style={{ boxShadow: '0 0 0 2px var(--bg-card)' }} />
        )}
      </button>

      {isOpen && (
        <div className="dropdown-panel absolute right-0 mt-2 w-80 rounded-lg shadow-xl py-2 z-50" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)' }}>
          <div className="px-4 py-2 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border)' }}>
            <span className="font-extrabold text-xs" style={{ color: 'var(--text-primary)' }}>Operational Alerts centre</span>
            {notifications.length > 0 && (
              <button onClick={onClearAll} className="text-[10px] text-blue-600 font-bold hover:underline cursor-pointer">Clear all</button>
            )}
          </div>
          <div className="max-h-60 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500 italic">
                No active notifications
              </div>
            ) : (
              notifications.map((notif) => {
                const isUrgent = notif.title.toLowerCase().includes("deadline") || notif.title.toLowerCase().includes("urgent");
                const accentClass = isUrgent ? "text-rose-500 font-bold" : "text-blue-500 font-bold";
                return (
                  <div key={notif.id} className="px-4 py-3 cursor-pointer transition-colors" style={{ borderBottom: '1px solid var(--border-subtle)' }} onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)')} onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                    <p className="text-xs leading-tight" style={{ color: 'var(--text-secondary)' }}>
                      <strong className={accentClass}>{notif.title}</strong> {notif.message}
                    </p>
                    <span className="text-[9px] text-slate-500 mt-1 block">{notif.time}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
