import os

with open('frontend/src/components/TenderDetailsPage.tsx', 'r') as f:
    content = f.read()

def extract_component_ast(name):
    # simple brace matching
    search_str = f"function {name}("
    start_idx = content.find(search_str)
    if start_idx == -1: return None
    
    brace_count = 0
    in_str = False
    str_char = ''
    
    for i in range(start_idx, len(content)):
        char = content[i]
        
        # handle strings roughly
        if char in ["'", '"', '`']:
            if not in_str:
                in_str = True
                str_char = char
            elif in_str and str_char == char and content[i-1] != '\\':
                in_str = False
                
        if not in_str:
            if char == '{':
                brace_count += 1
            elif char == '}':
                brace_count -= 1
                if brace_count == 0:
                    return content[start_idx:i+1]
    return None

components = [
    "RequiredDocsPanel",
    "OverviewTab",
    "DocumentsTab",
    "EligibilityTab",
    "BOQTab",
    "CorrigendumTab",
    "BidActivityTab"
]

imports = """import React, { useState, useEffect } from "react";
import {
  X, MapPin, Building2, Calendar, IndianRupee, Download,
  ExternalLink, Clock, FileText, Sparkles, Bookmark,
  AlertTriangle, CheckCircle2, FileCode, Shield, TrendingUp,
  Info, Hash, Briefcase, Globe, ArrowRight, ChevronRight,
  Target, Zap, Award, AlertCircle, Eye, BarChart2,
  FileSearch, ScrollText, CheckSquare, XCircle, Activity,
  ArrowLeft, Share2, Bell, RefreshCw, Play
} from "lucide-react";
import { Tender } from "@/lib/api";
import { getErpTenders, saveErpTenders, getErpBids, saveErpBids, addNotification, isValidDate } from "@/lib/erpState";
import { safeParseDate, daysRemaining, fmt, safeDateStr, catClass, parsePdfs, docLabel } from "./helpers";
"""

for comp in components:
    code = extract_component_ast(comp)
    if code:
        code = code.replace("function " + comp, "export function " + comp)
        with open(f"frontend/src/components/tender-details/{comp}.tsx", "w") as f:
            f.write(imports + "\n" + code + "\n")
            
print("Extraction complete.")
