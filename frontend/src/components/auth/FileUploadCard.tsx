"use client";

import { useRef, useState } from "react";
import { UploadCloud, FileText, CheckCircle2, X, AlertCircle } from "lucide-react";

interface FileUploadCardProps {
  id: string;
  label: string;
  description: string;
  accept: string;
  allowedExtensionsText: string;
  file: File | null;
  onFileSelect: (file: File | null) => void;
  error?: string;
  required?: boolean;
}

export default function FileUploadCard({
  id,
  label,
  description,
  accept,
  allowedExtensionsText,
  file,
  onFileSelect,
  error,
  required = false,
}: FileUploadCardProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function formatFileSize(bytes: number): string {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  function handleFile(incomingFile: File | null) {
    if (!incomingFile) return;

    // Check size limit: 15MB
    if (incomingFile.size > 15 * 1024 * 1024) {
      setValidationError("File size must not exceed 15MB.");
      return;
    }

    // Check extension
    const acceptedList = accept.split(",").map((a) => a.trim().toLowerCase());
    const ext = "." + incomingFile.name.split(".").pop()?.toLowerCase();
    const isAllowed = acceptedList.some(
      (a) => a === ext || a === incomingFile.type.toLowerCase()
    );

    if (!isAllowed) {
      setValidationError(`Invalid file type. Allowed: ${allowedExtensionsText}`);
      return;
    }

    setValidationError(null);
    onFileSelect(incomingFile);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }

  return (
    <div className="flex flex-col gap-1 w-full text-left">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="text-xs font-semibold uppercase tracking-wider text-[#17294D]"
        >
          {label} {required && <span className="text-emerald-600">*</span>}
        </label>
        <span className="text-[11px] text-slate-400 font-medium">
          {allowedExtensionsText}
        </span>
      </div>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFile(e.target.files[0]);
          }
        }}
      />

      {!file ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`relative flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed transition-all cursor-pointer bg-white text-center shadow-2xs hover:border-emerald-500 hover:bg-emerald-50/20 ${
            isDragging
              ? "border-emerald-600 bg-emerald-50/40 ring-4 ring-emerald-500/10"
              : error || validationError
              ? "border-rose-300 bg-rose-50/10"
              : "border-[#E2E8F0]"
          }`}
        >
          <div className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2.5">
            <UploadCloud className="h-5 w-5" />
          </div>
          <p className="text-xs font-semibold text-[#17294D]">
            <span className="text-emerald-700 underline underline-offset-2">Click to upload</span> or drag and drop
          </p>
          <p className="text-[11px] text-slate-400 mt-1">{description}</p>
        </div>
      ) : (
        <div className="flex items-center justify-between p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/40 shadow-2xs">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="h-9 w-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-[#17294D] truncate">
                {file.name}
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[11px] text-slate-500 font-medium">
                  {formatFileSize(file.size)}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-100/70 px-1.5 py-0.2 rounded">
                  <CheckCircle2 className="h-3 w-3" /> Ready
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onFileSelect(null);
              setValidationError(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white transition-colors"
            title="Remove file"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {(validationError || error) && (
        <div className="flex items-center gap-1 text-xs text-rose-600 mt-0.5">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{validationError || error}</span>
        </div>
      )}
    </div>
  );
}
