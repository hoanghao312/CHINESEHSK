import React from "react";
import { SyncConflictReport } from "../types";
import { AlertTriangle, Upload, Download, GitMerge, X, Laptop, Cloud, BookOpen, Folder as FolderIcon, Layers } from "lucide-react";

export type ConflictResolutionChoice = "keep_local" | "keep_cloud" | "smart_merge";

interface AnkiSyncConflictModalProps {
  conflict: SyncConflictReport | null;
  isResolving?: boolean;
  onResolve: (choice: ConflictResolutionChoice) => void;
  onDismiss: () => void;
}

export default function AnkiSyncConflictModal({
  conflict,
  isResolving = false,
  onResolve,
  onDismiss,
}: AnkiSyncConflictModalProps) {
  if (!conflict) return null;

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="anki-sync-conflict-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-auto">
        {/* Header */}
        <div className="px-6 py-5 bg-amber-50/90 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-800/50 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="anki-sync-conflict-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Xác nhận đồng bộ dữ liệu (Kiểu Anki)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                Máy này và dữ liệu trên Cloud có thay đổi khác nhau chưa thể tự hợp nhất một chiều. Hệ thống đã tạm dừng tự ghi đè để bảo vệ dữ liệu của bạn.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            disabled={isResolving}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-amber-100/70 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer disabled:opacity-50"
            title="Để sau (tạm dừng đồng bộ tự động)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* Side-by-side Comparison Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 p-4 space-y-2">
              <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400 font-bold text-sm">
                <Laptop className="w-4 h-4 shrink-0" />
                <span>Trên máy này</span>
              </div>
              <div className="space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400"><Layers className="w-3.5 h-3.5" /> Từ vựng</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.localSummary.wordsCount} từ</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 pl-5">Đã học/ôn</span>
                  <span className="font-semibold text-blue-700 dark:text-blue-400">{conflict.localSummary.reviewedCount} từ</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400"><FolderIcon className="w-3.5 h-3.5" /> Thư mục</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.localSummary.foldersCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400"><BookOpen className="w-3.5 h-3.5" /> Bài học</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.localSummary.lessonsCount} bài</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-sm">
                <Cloud className="w-4 h-4 shrink-0" />
                <span>Trên Cloud (Thiết bị khác)</span>
              </div>
              <div className="space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400"><Layers className="w-3.5 h-3.5" /> Từ vựng</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.cloudSummary.wordsCount} từ</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 pl-5">Đã học/ôn</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">{conflict.cloudSummary.reviewedCount} từ</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400"><FolderIcon className="w-3.5 h-3.5" /> Thư mục</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.cloudSummary.foldersCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400"><BookOpen className="w-3.5 h-3.5" /> Bài học</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.cloudSummary.lessonsCount} bài</span>
                </div>
              </div>
            </div>
          </div>

          {/* Divergent details */}
          {(conflict.reasons.length > 0 || conflict.divergentItems.length > 0) && (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-3.5 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Chi tiết điểm khác biệt phát hiện được
              </div>
              <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                {conflict.reasons.map((r, idx) => (
                  <li key={`reason-${idx}`}>{r}</li>
                ))}
              </ul>
              {conflict.divergentItems.length > 0 && (
                <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70 space-y-1 max-h-32 overflow-y-auto pr-1">
                  {conflict.divergentItems.map((item, idx) => (
                    <div
                      key={`${item.entityType}-${item.key}-${idx}`}
                      className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-100 dark:border-slate-800"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {item.entityType === "lesson" ? "📖 " : "🈷️ "}
                        {item.label}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 shrink-0">{item.reason}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Resolution Buttons */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={isResolving}
              onClick={() => onResolve("keep_local")}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-all shadow-sm cursor-pointer disabled:opacity-60 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Upload className="w-5 h-5 shrink-0" />
                <div>
                  <div className="text-sm font-bold">Giữ bản trên máy này (Tải lên Cloud)</div>
                  <div className="text-[11px] text-blue-100 font-normal">
                    Thay thế dữ liệu Cloud bằng dữ liệu hiện tại của thiết bị này
                  </div>
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={isResolving}
              onClick={() => onResolve("keep_cloud")}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm cursor-pointer disabled:opacity-60 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Download className="w-5 h-5 shrink-0" />
                <div>
                  <div className="text-sm font-bold">Giữ bản trên Cloud (Tải về máy này)</div>
                  <div className="text-[11px] text-emerald-100 font-normal">
                    Tải dữ liệu từ Cloud về (tự lưu bản dự phòng trước khi thay thế)
                  </div>
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={isResolving}
              onClick={() => onResolve("smart_merge")}
              className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 font-semibold transition-all cursor-pointer disabled:opacity-60 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <GitMerge className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <div>
                  <div className="text-xs sm:text-sm font-bold">Gộp tự động cả 2 bên (Giữ tiến độ &amp; bài học mới hơn)</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                    Giữ các từ/bài học không trùng và cập nhật tiến độ học mới nhất từ cả hai thiết bị
                  </div>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
