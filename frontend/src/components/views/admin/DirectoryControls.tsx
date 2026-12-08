"use client";

import React, { useState, useEffect } from "react";
import { Users } from "lucide-react";
import { fetchAllUsers, updateUserStatus } from "@/lib/api";

export default function DirectoryControls() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const getToken = () => localStorage.getItem("tendersathi_logged_in_TOKEN") ?? "";

  useEffect(() => {
    fetchAllUsers(getToken())
      .then(data => setUsers(data))
      .finally(() => setLoading(false));
  }, []);

  const toggleStatus = async (user: any) => {
    const newStatus = !user.is_verified;
    await updateUserStatus(user.id, newStatus, getToken());
    setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_verified: newStatus } : u));
  };

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] p-6 space-y-6 overflow-y-auto font-sans">
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <Users className="w-4 h-4 text-slate-600" />
          User Directory & Access Control
        </h2>
        <p className="text-xs text-slate-500 font-medium">Verify login records, assign role permissions, and suspension controls.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between min-h-[400px]">
        <div className="flex-grow overflow-x-auto">
          {loading ? (
            <div className="space-y-4 py-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between border-b border-slate-100 pb-3 animate-pulse">
                  <div className="space-y-2 w-1/3">
                    <div className="h-4 bg-slate-100 rounded w-3/4" />
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                  </div>
                  <div className="h-4 bg-slate-100 rounded w-24" />
                  <div className="h-6 bg-slate-100 rounded-full w-16" />
                </div>
              ))}
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs min-w-[600px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[11px] tracking-wider bg-slate-50/50">
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Email Address</th>
                  <th className="py-2.5 px-3">Clearance Role</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-xs">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 text-slate-800 font-bold">{user.full_name}</td>
                    <td className="py-3 px-3 text-slate-600 font-mono">{user.email}</td>
                    <td className="py-3 px-3 text-slate-600 font-semibold">{user.role}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                        user.is_verified
                          ? "bg-emerald-50 border-emerald-200 text-emerald-600"
                          : "bg-rose-50 border-rose-200 text-rose-600"
                      }`}>
                        {user.is_verified ? "Active" : "Suspended"}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => toggleStatus(user)}
                        className={`text-xs font-bold cursor-pointer hover:underline ${
                          user.is_verified ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        {user.is_verified ? "Suspend" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 text-xs">No users found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
