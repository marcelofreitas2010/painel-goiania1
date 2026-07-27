import { useState, useRef, useEffect, ReactNode } from "react";
import { Search, ChevronDown, Check, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface SearchableMultiSelectProps {
  label: string;
  placeholder: string;
  options: string[];
  value: string[];
  onChange: (val: string[]) => void;
  disabled?: boolean;
  icon?: ReactNode;
  labelMap?: Record<string, string>;
}

export default function SearchableMultiSelect({
  label,
  placeholder,
  options,
  value,
  onChange,
  disabled = false,
  icon,
  labelMap
}: SearchableMultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredOptions = options.filter(opt => {
    const textToSearch = labelMap && labelMap[opt] ? labelMap[opt] : (opt || "");
    return textToSearch.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const toggleOption = (opt: string) => {
    if (value.includes(opt)) {
      onChange(value.filter(v => v !== opt));
    } else {
      onChange([...value, opt]);
    }
  };

  const selectAll = () => {
    onChange([...options]);
  };

  const clearAll = () => {
    onChange([]);
  };

  const buttonText = () => {
    if (value.length === 0) return placeholder;
    if (value.length === 1) return labelMap && labelMap[value[0]] ? labelMap[value[0]] : value[0];
    if (value.length === options.length) return "Todas selecionadas";
    return `${value.length} selecionadas`;
  };

  return (
    <div className="flex flex-col gap-1.5 w-full relative" ref={containerRef}>
      <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
        <span>{label}</span>
        {value.length > 0 && !disabled && (
          <span className="text-[10px] text-slate-400 font-bold normal-case">
            ({value.length} de {options.length})
          </span>
        )}
      </label>
      
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setIsOpen(!isOpen);
          setSearchTerm("");
        }}
        className={`flex items-center justify-between w-full h-11 px-3.5 rounded-xl border text-sm font-medium transition-all text-left bg-white
          ${disabled 
            ? "border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed" 
            : "border-slate-200 hover:border-slate-300 focus:border-slate-800 shadow-sm focus:ring-1 focus:ring-slate-800 focus:outline-none"
          }`}
      >
        <div className="flex items-center gap-2 truncate mr-2">
          {icon && <span className="text-slate-400 shrink-0">{icon}</span>}
          <span className={value.length > 0 ? "text-slate-800 font-bold" : "text-slate-400"}>
            {buttonText()}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {value.length > 0 && !disabled && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                clearAll();
                setSearchTerm("");
              }}
              className="p-1 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </div>
      </button>

      <AnimatePresence>
        {isOpen && !disabled && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute z-50 left-0 right-0 top-[105%] bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-80 flex flex-col"
          >
            {/* Search Input Box */}
            <div className="p-2 border-b border-slate-100 flex items-center gap-2 bg-slate-50">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                placeholder="Pesquisar..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-sm bg-transparent border-none focus:outline-none focus:ring-0 text-slate-800 h-8"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="p-1 hover:bg-slate-200 rounded-full text-slate-400 animate-fade-in"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Selection Helpers */}
            <div className="px-3 py-2 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
              <button
                type="button"
                onClick={selectAll}
                className="hover:text-slate-900 transition-colors uppercase tracking-wider"
              >
                Selecionar Todas
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="hover:text-slate-900 transition-colors uppercase tracking-wider"
              >
                Limpar Seleção
              </button>
            </div>

            {/* Options List */}
            <div className="overflow-y-auto flex-1 py-1 max-h-48 scrollbar-thin divide-y divide-slate-50">
              {filteredOptions.length === 0 ? (
                <div className="px-4 py-3 text-sm text-slate-400 text-center">
                  Nenhum resultado encontrado
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = value.includes(opt);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleOption(opt)}
                      className={`flex items-center justify-between w-full px-4 py-2.5 text-sm font-medium text-left transition-colors
                        ${isSelected 
                          ? "bg-slate-50 text-slate-900 font-semibold" 
                          : "text-slate-600 hover:bg-slate-50/70 hover:text-slate-900"
                        }`}
                    >
                      <span className="truncate">{labelMap && labelMap[opt] ? labelMap[opt] : opt}</span>
                      <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all shrink-0
                        ${isSelected 
                          ? "bg-slate-900 border-slate-900 text-white" 
                          : "border-slate-300 bg-white"
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
