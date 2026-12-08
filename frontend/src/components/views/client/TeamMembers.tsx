"use client";

import React, { useState, useEffect } from "react";
import { Users, UserPlus, ShieldAlert, CheckCircle2, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getErpMembers, saveErpMembers, addNotification, MemberItem, useStorageSync, STORAGE_KEYS } from "@/lib/erpState";
import { fetchErpMembers, createErpMember, updateErpMember, deleteErpMember } from "@/lib/api";

export default function TeamMembers() {
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberItem["role"]>("Bid Manager");
  const [success, setSuccess] = useState(false);

  const loadMembers = async () => {
    try {
      const data = await fetchErpMembers();
      if (data && data.length > 0) {
        const mapped: MemberItem[] = data.map((m: any) => ({
          id: String(m.id),
          name: m.name,
          email: m.email,
          role: m.role as MemberItem["role"],
          status: m.status as MemberItem["status"]
        }));
        setMembers(mapped);
        saveErpMembers(mapped);
      } else {
        setMembers(getErpMembers());
      }
    } catch (err) {
      console.error("Error fetching members from backend:", err);
      setMembers(getErpMembers());
    }
  };

  useEffect(() => {
    loadMembers();
  }, []);

  useStorageSync(STORAGE_KEYS.MEMBERS, () => {
    const next = getErpMembers();
    setMembers(prev => {
      if (JSON.stringify(prev) !== JSON.stringify(next)) {
        return next;
      }
      return prev;
    });
  });

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail || !inviteName) return;

    const newMember: MemberItem = {
      id: Math.random().toString().slice(2, 10),
      name: inviteName,
      email: inviteEmail,
      role: inviteRole,
      status: "Pending Invite"
    };

    const updated = [...members, newMember];
    setMembers(updated);
    saveErpMembers(updated);

    try {
      await createErpMember({
        id: newMember.id,
        name: newMember.name,
        email: newMember.email,
        role: newMember.role,
        status: newMember.status
      });
    } catch (err) {
      console.error("Failed to create member on backend:", err);
    }

    // Notify client workspace
    addNotification(
      "Client",
      "Team Invite",
      "Collaborator Invited",
      `Sent workspace invitation to ${inviteName} (${inviteRole}) at ${inviteEmail}.`,
      "border-blue-100 bg-blue-50/20 text-blue-600"
    );

    setInviteName("");
    setInviteEmail("");
    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  };

  const handleRemove = async (id: string) => {
    const target = members.find(m => m.id === id);
    const updated = members.filter(m => m.id !== id);
    setMembers(updated);
    saveErpMembers(updated);

    try {
      await deleteErpMember(id);
    } catch (err) {
      console.error("Failed to delete member on backend:", err);
    }

    if (target) {
      addNotification(
        "Client",
        "Team Update",
        "Collaborator Removed",
        `${target.name} has been removed from client team registry.`,
        "border-rose-100 bg-rose-50/20 text-rose-500"
      );
    }
  };

  const handleChangeRole = async (id: string, newRole: MemberItem["role"]) => {
    const updated = members.map(m => m.id === id ? { ...m, role: newRole } : m);
    setMembers(updated);
    saveErpMembers(updated);

    try {
      await updateErpMember(id, { role: newRole });
    } catch (err) {
      console.error("Failed to update member role on backend:", err);
    }
  };

  // Helper to resolve initials for the avatar badge
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <div className="flex flex-col h-full bg-slate-50/50 p-4 md:p-6 space-y-6 overflow-y-auto font-sans">
      
      {/* Title & Description */}
      <div className="space-y-1 border-b border-slate-200/80 pb-4">
        <h2 className="text-xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
          <Users className="w-5 h-5 text-indigo-600" />
          Client Team Configuration
        </h2>
        <p className="text-xs text-slate-600 font-medium">
          Add collaborators, track outstanding invitations, and manage workspace permissions dynamically.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Active Team List (2/3 width) */}
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-2">
            <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider">Active Collaborators</h3>
          </div>

          {/* A. DESKTOP VIEW: Premium Table Layout */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider bg-slate-50/50">
                  <th className="py-2.5 px-3">Name / User</th>
                  <th className="py-2.5 px-3">Clearance Ident</th>
                  <th className="py-2.5 px-3">System Permission</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                <AnimatePresence mode="popLayout">
                  {members.map((member) => (
                    <motion.tr 
                      key={member.id} 
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="hover:bg-slate-50/40"
                    >
                      <td className="py-3.5 px-3 flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center text-white font-extrabold text-[10px] shadow-sm">
                          {getInitials(member.name)}
                        </div>
                        <span className="font-bold text-slate-800">{member.name}</span>
                      </td>
                      <td className="py-3.5 px-3 text-slate-600 font-mono">{member.email}</td>
                      <td className="py-3.5 px-3">
                        <select 
                          value={member.role}
                          onChange={e => handleChangeRole(member.id, e.target.value as any)}
                          className="border border-slate-200 rounded px-2 py-0.5 text-xs text-slate-700 focus:outline-indigo-500 font-semibold cursor-pointer bg-white"
                        >
                          <option value="Viewer">Viewer</option>
                          <option value="Editor">Editor</option>
                          <option value="Bid Manager">Bid Manager</option>
                          <option value="Manager">Manager</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold border uppercase ${
                          member.status === "Active" 
                            ? "bg-emerald-50 border-emerald-100 text-emerald-600" 
                            : "bg-amber-50 border-amber-100 text-amber-600 animate-pulse"
                        }`}>
                          {member.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        {member.email !== "harshit@tendersathi.in" && (
                          <button 
                            onClick={() => handleRemove(member.id)}
                            className="p-1 hover:bg-slate-100 text-slate-500 hover:text-rose-500 rounded cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          {/* B. MOBILE VIEW: Vertical Cards Stack Layout */}
          <div className="block md:hidden space-y-4">
            <AnimatePresence mode="popLayout">
              {members.map((member) => (
                <motion.div
                  key={member.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40 shadow-sm"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center text-white font-extrabold text-[10px] shadow-sm">
                        {getInitials(member.name)}
                      </div>
                      <div className="space-y-0.5">
                        <span className="font-bold text-slate-800 text-xs block">{member.name}</span>
                        <span className="text-[10px] text-slate-500 font-mono block truncate max-w-[170px]">{member.email}</span>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold border uppercase ${
                      member.status === "Active" 
                        ? "bg-emerald-50 border-emerald-100 text-emerald-600" 
                        : "bg-amber-50 border-amber-100 text-amber-600 animate-pulse"
                    }`}>
                      {member.status}
                    </span>
                  </div>

                  <div className="flex justify-between items-center border-t border-slate-200/50 pt-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider">Access</span>
                      <select 
                        value={member.role}
                        onChange={e => handleChangeRole(member.id, e.target.value as any)}
                        className="border border-slate-200 rounded px-1.5 py-0.5 text-[11px] text-slate-700 focus:outline-indigo-500 font-semibold bg-white"
                      >
                        <option value="Viewer">Viewer</option>
                        <option value="Editor">Editor</option>
                        <option value="Bid Manager">Bid Manager</option>
                        <option value="Manager">Manager</option>
                      </select>
                    </div>

                    {member.email !== "harshit@tendersathi.in" && (
                      <button 
                        onClick={() => handleRemove(member.id)}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-500 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Invite Form (1/3 width) */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-2 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-indigo-600" />
            <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider">Invite Member</h3>
          </div>

          <form onSubmit={handleInvite} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Full Name</label>
              <input 
                type="text" 
                value={inviteName} 
                onChange={e => setInviteName(e.target.value)}
                placeholder="Raman Kumar"
                required
                className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none text-slate-800 bg-slate-50/20 font-semibold"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Email Clearance</label>
              <input 
                type="email" 
                value={inviteEmail} 
                onChange={e => setInviteEmail(e.target.value)}
                placeholder="raman@infrastructure.in"
                required
                className="w-full border border-slate-200 rounded px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none text-slate-900 font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-extrabold text-slate-500 uppercase tracking-wider block">Invite Permission Tier</label>
              <select 
                value={inviteRole} 
                onChange={e => setInviteRole(e.target.value as any)}
                className="w-full border border-slate-200 rounded px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold text-slate-700 bg-white"
              >
                <option value="Viewer">Viewer</option>
                <option value="Editor">Editor</option>
                <option value="Bid Manager">Bid Manager</option>
                <option value="Manager">Manager</option>
              </select>
            </div>

            <button 
              type="submit" 
              className="w-full py-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-md hover:shadow-lg"
            >
              <span>Transmit Invitation</span>
            </button>
          </form>

          <div className="mt-4 border-t border-slate-100 pt-4 flex items-start gap-2.5 text-[10px] text-slate-500 leading-normal font-semibold">
            <ShieldAlert className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
            <span>Invitations assign workspace scopes. Ensure clear clearance identities before transmitting.</span>
          </div>
        </div>

      </div>

      {success && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded shadow bg-slate-900 border border-slate-800 text-white flex items-center gap-2 text-xs font-bold font-sans animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Invitation successfully transmitted!</span>
        </div>
      )}
    </div>
  );
}
