"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, Check, X } from "lucide-react";

interface SearchableSelectProps {
  id?: string;
  label?: string;
  options: readonly string[] | string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  required?: boolean;
  helperText?: string;
}

export default function SearchableSelect({
  id,
  label,
  options,
  value,
  onChange,
  placeholder = "Select an option",
  disabled = false,
  error,
  required = false,
  helperText,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filteredOptions = options.filter((option) =>
    option.toLowerCase().includes(searchTerm.toLowerCase().trim())
  );

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSelect(opt: string) {
    onChange(opt);
    setIsOpen(false);
    setSearchTerm("");
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    onChange("");
    setSearchTerm("");
  }

  return (
    <div className="flex flex-col gap-1 w-full text-left" ref={dropdownRef}>
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-semibold uppercase tracking-wider text-[#17294D] flex items-center justify-between"
        >
          <span>
            {label} {required && <span className="text-emerald-600">*</span>}
          </span>
        </label>
      )}

      <div className="relative">
        <button
          type="button"
          id={id}
          disabled={disabled}
          onClick={() => {
            if (!disabled) {
              setIsOpen((prev) => !prev);
              setSearchTerm("");
            }
          }}
          className={`flex h-11 w-full items-center justify-between rounded-xl border bg-white px-3.5 text-sm transition-all text-left shadow-2xs ${
            disabled
              ? "cursor-not-allowed bg-slate-100 text-slate-400 border-[#E2E8F0]"
              : error
              ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
              : isOpen
              ? "border-emerald-600 ring-2 ring-emerald-500/10"
              : "border-[#E2E8F0] hover:border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
          }`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
        >
          <span className={`block truncate ${!value ? "text-slate-400" : "text-[#17294D] font-medium"}`}>
            {value || placeholder}
          </span>
          <span className="flex items-center gap-1.5 ml-2 text-slate-400">
            {value && !disabled && (
              <X
                className="h-4 w-4 hover:text-slate-600 transition-colors"
                onClick={handleClear}
              />
            )}
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                isOpen ? "rotate-180 text-emerald-600" : ""
              }`}
            />
          </span>
        </button>

        {isOpen && !disabled && (
          <div className="absolute z-50 mt-1 max-h-60 w-full overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl animate-in fade-in-0 zoom-in-95">
            {/* Search Input Box inside dropdown */}
            <div className="p-2 border-b border-[#E2E8F0] bg-slate-50">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Type to search..."
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white py-1.5 pl-8 pr-3 text-xs text-[#17294D] placeholder-slate-400 focus:border-emerald-600 focus:outline-hidden focus:ring-1 focus:ring-emerald-500"
                  autoFocus
                />
              </div>
            </div>

            {/* List options */}
            <div className="max-h-48 overflow-y-auto p-1 text-sm">
              {filteredOptions.length === 0 ? (
                <div className="py-3 px-2 text-center text-xs text-slate-400">
                  No matching options found
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt === value;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSelect(opt)}
                      className={`flex w-full items-center justify-between px-3 py-2 text-left rounded-lg text-xs font-medium transition-colors ${
                        isSelected
                          ? "bg-emerald-50 text-emerald-800 font-semibold"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <span className="truncate">{opt}</span>
                      {isSelected && (
                        <Check className="h-4 w-4 text-emerald-600 shrink-0 ml-2" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {helperText && !error && (
        <span className="text-[11px] text-slate-500">{helperText}</span>
      )}
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
}
