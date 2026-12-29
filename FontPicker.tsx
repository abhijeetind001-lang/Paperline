import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, Type } from 'lucide-react';
import {
  FONT_CATALOG,
  FONT_CATEGORIES,
  ensureFontLoaded,
  getFontOption,
  loadPickerPreviewFonts,
  type FontCategory,
} from '../lib/fontCatalog';

interface FontPickerProps {
  value: string;
  onChange: (fontId: string) => void;
  label?: string;
  compact?: boolean;
  defaultCategory?: FontCategory;
  className?: string;
}

export function FontPicker({
  value,
  onChange,
  label,
  compact = false,
  defaultCategory = 'all',
  className = '',
}: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FontCategory>(defaultCategory);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const selected = getFontOption(value);

  useEffect(() => {
    void ensureFontLoaded(value);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    loadPickerPreviewFonts();
    setTimeout(() => searchRef.current?.focus(), 20);
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FONT_CATALOG.filter((f) => {
      if (category !== 'all' && f.category !== category) return false;
      if (q && !f.label.toLowerCase().includes(q) && !f.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [query, category]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <span className="block text-[11px] font-medium text-[#566175] dark:text-[#a5b4fc] mb-1">
          {label}
        </span>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-white dark:bg-[#171a42] text-left hover:border-[#4f46e5] focus:outline-none focus:border-[#4f46e5] transition-colors ${
          compact ? 'px-2 py-1.5 text-xs' : 'px-3 py-2 text-xs'
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Type className="w-3.5 h-3.5 text-[#4f46e5] dark:text-[#818cf8] shrink-0" />
          <span
            className="truncate text-[#0f172a] dark:text-[#eef2ff]"
            style={{ fontFamily: selected.cssFamily }}
          >
            {selected.label}
          </span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-[#64748b] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className="absolute z-[70] mt-1.5 w-72 sm:w-80 max-w-[92vw] left-0 rounded-xl border border-[#e2e8f0] dark:border-indigo-400/30 bg-white dark:bg-[#171a42] shadow-2xl shadow-indigo-950/20 overflow-hidden"
          role="listbox"
        >
          <div className="p-2.5 border-b border-[#e2e8f0] dark:border-indigo-400/20 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${FONT_CATALOG.length} fonts…`}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-indigo-400/25 bg-[#f4f6fb] dark:bg-[#101230] text-[#0f172a] dark:text-[#eef2ff] focus:outline-none focus:border-[#4f46e5]"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {FONT_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
                    category === c.id
                      ? 'bg-[#4f46e5] text-white'
                      : 'bg-[#eef2ff] dark:bg-indigo-500/15 text-[#475569] dark:text-[#c7d2fe] hover:bg-[#e0e7ff]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[#64748b]">No matching fonts</div>
            ) : (
              filtered.map((f) => {
                const isSelected = f.id === selected.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      void ensureFontLoaded(f.id);
                      onChange(f.id);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#eef2ff] dark:bg-indigo-500/25 text-[#4f46e5] dark:text-white'
                        : 'hover:bg-[#f4f6fb] dark:hover:bg-white/5 text-[#0f172a] dark:text-[#eef2ff]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] leading-snug truncate" style={{ fontFamily: f.cssFamily }}>
                        {f.label}
                      </div>
                      <div className="text-[9.5px] uppercase tracking-wider text-[#64748b] dark:text-[#94a3b8]">
                        {f.category}
                        {f.pdfStandard ? ' · Vector' : ''}
                      </div>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[#4f46e5] dark:text-[#a5b4fc]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
