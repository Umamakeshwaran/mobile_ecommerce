"use client";
import { Printer } from "lucide-react";
export const PrintButton = () => <button type="button" className="btn btn-quiet" onClick={() => window.print()}><Printer aria-hidden />Print</button>;
