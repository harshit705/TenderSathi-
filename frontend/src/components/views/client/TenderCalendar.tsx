"use client";

import React, { useState, useEffect } from "react";
import { Calendar as CalendarIcon, Clock, ChevronLeft, ChevronRight } from "lucide-react";
import { getErpBids, STORAGE_KEYS, useStorageSync, isValidDate } from "@/lib/erpState";
import { fetchErpCalendarEvents } from "@/lib/api";

interface CalendarEvent {
  date: number; // Day
  month: number; // 0-indexed month (0-11)
  year: number;
  title: string;
  time: string;
  type: "Deadline" | "Pre-Bid";
  daysRemaining: number;
}

export default function TenderCalendar() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());

  const loadCalendarEvents = async () => {
    const today = new Date();
    const bids = getErpBids();
    const mapped: CalendarEvent[] = bids
      .filter(b => b.deadline && isValidDate(b.deadline))
      .map(b => {
        const clean = b.deadline.includes("T") ? b.deadline : `${b.deadline}T00:00:00`;
        const deadlineDate = new Date(clean);
        const diffTime = deadlineDate.getTime() - today.getTime();
        const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return {
          date: deadlineDate.getDate(),
          month: deadlineDate.getMonth(),
          year: deadlineDate.getFullYear(),
          title: b.title,
          time: "17:00",
          type: "Deadline" as const,
          daysRemaining: daysLeft < 0 ? 0 : daysLeft
        };
      });

    // Fetch pre-bid events from backend
    const preBidEvents = await fetchErpCalendarEvents();
    for (const ev of preBidEvents) {
      if (ev.event_date) {
        const d = new Date(`${ev.event_date}T00:00:00`);
        const diffTime = d.getTime() - today.getTime();
        const daysLeft = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
        mapped.push({
          date: d.getDate(),
          month: d.getMonth(),
          year: d.getFullYear(),
          title: ev.title,
          time: ev.event_time || "00:00",
          type: "Pre-Bid" as const,
          daysRemaining: daysLeft,
        });
      }
    }

    setEvents((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(mapped)) return mapped;
      return prev;
    });
  };

  useEffect(() => {
    loadCalendarEvents();
  }, []);

  useStorageSync(STORAGE_KEYS.BIDS, () => {
    loadCalendarEvents();
  });

  const getEventBadgeStyle = (event: CalendarEvent) => {
    if (event.type === "Pre-Bid") {
      return "bg-[#3B82F6]/10 border-l-2 border-[#3B82F6] text-[#3B82F6]";
    }
    if (event.daysRemaining === 0) {
      return "bg-[#EF4444]/10 border-l-2 border-[#EF4444] text-[#EF4444] animate-pulse";
    }
    if (event.daysRemaining <= 7) {
      return "bg-[#F59E0B]/10 border-l-2 border-[#F59E0B] text-[#F59E0B]";
    }
    return "bg-[#10B981]/10 border-l-2 border-[#10B981] text-[#10B981]";
  };

  const getEventColor = (event: CalendarEvent) => {
    if (event.type === "Pre-Bid") return "bg-[#3B82F6]/10 text-[#3B82F6] border border-[#3B82F6]/20";
    if (event.daysRemaining === 0) return "bg-[#EF4444]/10 text-[#EF4444] border border-[#EF4444]/20";
    if (event.daysRemaining <= 7) return "bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/20";
    return "bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20";
  };

  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getStartOffset = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const handlePrevMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const daysInMonth = getDaysInMonth(currentDate);
  const startOffset = getStartOffset(currentDate);
  const monthName = currentDate.toLocaleString("default", { month: "long" });
  const yearNum = currentDate.getFullYear();

  // Upcoming Schedule List: filter events that are today or future, sort chronologically
  const upcomingEvents = events
    .filter(e => {
      const eventDate = new Date(e.year, e.month, e.date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return eventDate >= today;
    })
    .sort((a, b) => new Date(a.year, a.month, a.date).getTime() - new Date(b.year, b.month, b.date).getTime());

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)] p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-widest flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 text-[#3B82F6]" />
          Bid Submission Calendar
        </h2>
        <p className="text-[10px] text-[var(--text-muted)] font-medium">Verify submission schedules, pre-bid audits, and clarification dates.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* The Calendar Grid (2/3 width) */}
        <div className="lg:col-span-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 shadow-md">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-4 mb-4">
            <h3 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">{monthName} {yearNum}</h3>
            <div className="flex gap-2">
              <button 
                onClick={handlePrevMonth}
                className="p-1.5 hover:bg-[var(--bg-card-hover)] rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button 
                onClick={handleNextMonth}
                className="p-1.5 hover:bg-[var(--bg-card-hover)] rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-[10px] font-black text-[var(--text-muted)] uppercase mb-3 tracking-wider">
            <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {/* Blank boxes for offset */}
            {[...Array(startOffset)].map((_, idx) => (
              <div key={`offset-${idx}`} className="h-20 bg-[var(--bg-secondary)]/20 border border-[var(--border-subtle)] rounded-xl"></div>
            ))}
            
            {/* Days of Month */}
            {[...Array(daysInMonth)].map((_, i) => {
              const dayNum = i + 1;
              const dayEvents = events.filter(
                e => e.date === dayNum && 
                     e.month === currentDate.getMonth() && 
                     e.year === currentDate.getFullYear()
              );
              return (
                <div 
                  key={i} 
                  className="h-20 bg-[var(--bg-secondary)]/50 border border-[var(--border)] rounded-xl p-2 flex flex-col justify-between hover:border-[#3B82F6]/30 transition-all group"
                  title={dayEvents.length > 0 
                    ? dayEvents.map(e => `[${e.type}] ${e.title} (${e.time})`).join("\n") 
                    : undefined}
                >
                  <span className="text-[10px] font-bold text-[var(--text-secondary)] font-mono group-hover:text-[var(--text-primary)] transition-colors">{dayNum}</span>
                  <div className="space-y-1 overflow-hidden">
                    {dayEvents.slice(0, 2).map((e, idx) => (
                      <div 
                        key={idx} 
                        className={`text-[8px] px-1 py-0.5 rounded-sm leading-tight line-clamp-2 truncate font-semibold ${getEventBadgeStyle(e)}`}
                        title={`${e.title} at ${e.time}`}
                      >
                        {e.type === "Deadline" ? "DL" : "PB"}: {e.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <div className="text-[7px] text-[var(--text-muted)] font-bold text-center">
                        +{dayEvents.length - 2} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Schedule List & Color Legend (1/3 width) */}
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 space-y-6 shadow-md">
          <div className="space-y-3.5">
            <h3 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">Schedule Legend</h3>
            <div className="grid grid-cols-1 gap-2.5 text-[10px] font-bold">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
                <span className="text-[var(--text-secondary)]">Closing Today</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                <span className="text-[var(--text-secondary)]">Closing This Week</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
                <span className="text-[var(--text-secondary)]">Upcoming Opportunities</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" />
                <span className="text-[var(--text-secondary)]">Pre-Bid Meeting</span>
              </div>
            </div>
          </div>

          <div className="space-y-3.5">
            <h3 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">Upcoming Schedule List</h3>
            
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {upcomingEvents.length === 0 ? (
                <div className="text-center py-10 text-[var(--text-muted)] italic text-xs">
                  No upcoming submissions
                </div>
              ) : (
                upcomingEvents.map((e, idx) => {
                  const eventMonthName = new Date(e.year, e.month, e.date).toLocaleString("default", { month: "long" });
                  return (
                    <div key={idx} className="border border-[var(--border)] rounded-xl p-4 space-y-2.5 bg-[var(--bg-secondary)]">
                      <div className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded text-[8px] font-extrabold uppercase ${getEventColor(e)}`}>
                          {e.type}
                        </span>
                        <div className="flex items-center gap-1.5 text-[9px] text-[var(--text-muted)] font-mono font-bold">
                          <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>{eventMonthName} {e.date}, {e.time}</span>
                        </div>
                      </div>
                      <h4 className="text-xs font-semibold text-[var(--text-primary)] leading-snug">{e.title}</h4>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
