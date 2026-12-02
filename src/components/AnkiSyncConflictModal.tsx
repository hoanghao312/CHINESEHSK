import React from "react";
import { SyncConflictDetail, SyncConflictReport } from "../types";
import { Upload, Download, GitMerge, X, Laptop, Cloud, BookOpen, Folder as FolderIcon, Layers, RefreshCw } from "lucide-react";

export type ConflictResolutionChoice = "keep_local" | "keep_cloud" | "smart_merge";

export interface SyncResolutionProgress {
  percent: number;
  elapsedLabel: string;
  etaLabel?: string | null;
  detailLabel?: string;
}

interface AnkiSyncConflictModalProps {
  conflict: SyncConflictReport | null;
  isResolving?: boolean;
  syncProgress?: SyncResolutionProgress | null;
  onResolve: (choice: ConflictResolutionChoice) => void;
  onDismiss: () => void;
}

function ConflictDiffSection({
  title,
  count,
  unitLabel,
  emptyLabel,
  icon,
  items,
  itemHeading,
}: {
  title: string;
  count: number;
  unitLabel: string;
  emptyLabel: string;
  icon: React.ReactNode;
  items: SyncConflictDetail[];
  itemHeading: string;
}) {
  return (
    <div className="rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/70 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200/70 dark:border-slate-700/70">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
          {icon}
          <span>{title}</span>
        </div>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 tabular-nums">
          {count} {unitLabel}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="px-3 py-2.5 text-xs text-slate-400 dark:text-slate-500">
          {emptyLabel}
        </div>
      ) : (
        <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {/* Header row */}
          <div className="sticky top-0 z-10 grid grid-cols-12 gap-2 px-3 py-1.5 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200/70 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <div className="col-span-4">{itemHeading}</div>
            <div className="col-span-4 text-blue-700 dark:text-blue-400">Trên máy này</div>
            <div className="col-span-4 text-emerald-700 dark:text-emerald-400">Trên Cloud</div>
          </div>

          {items.map((item, idx) => {
            const diffs = item.diffs && item.diffs.length > 0 ? item.diffs : null;
            return (
              <div
                key={`${item.entityType}-${item.key}-${idx}`}
                className="px-3 py-1.5 text-[11px] hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
              >
                {diffs ? (
                  diffs.map((d, dIdx) => (
                    <div
                      key={`${d.field}-${dIdx}`}
                      className={`grid grid-cols-12 gap-2 items-start ${dIdx > 0 ? "mt-1 pt-1 border-t border-dashed border-slate-100 dark:border-slate-800/80" : ""}`}
                    >
                      <div className="col-span-4 min-w-0">
                        {dIdx === 0 ? (
                          <div className="font-bold text-slate-800 dark:text-slate-100 break-words leading-snug">
                            {item.label}
                          </div>
                        ) : null}
                        <div className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                          {d.field}
                        </div>
                      </div>
                      <div className="col-span-4 min-w-0">
                        <span className="inline-block px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium break-words leading-snug">
                          {d.localValue}
                        </span>
                      </div>
                      <div className="col-span-4 min-w-0">
                        <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-medium break-words leading-snug">
                          {d.cloudValue}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-4 font-bold text-slate-800 dark:text-slate-100 break-words">
                      {item.label}
                    </div>
                    <div className="col-span-8 text-slate-500 dark:text-slate-400">
                      {item.reason}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {count > items.length && (
            <div className="px-3 py-1.5 text-[11px] text-slate-400 dark:text-slate-500 bg-slate-50/70 dark:bg-slate-800/40">
              Đang hiển thị {items.length} / {count} {unitLabel}.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AnkiSyncConflictModal({
  conflict,
  isResolving = false,
  syncProgress = null,
  onResolve,
  onDismiss,
}: AnkiSyncConflictModalProps) {
  if (!conflict) return null;

  const wordItems = conflict.divergentItems.filter((item) => item.entityType === "word");
  const lessonItems = conflict.divergentItems.filter((item) => item.entityType === "lesson");
  const wordDiffTotal = conflict.totalWordDiffs ?? wordItems.length;
  const lessonDiffTotal = conflict.totalLessonDiffs ?? lessonItems.length;

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Xác nhận đồng bộ dữ liệu"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[95vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Compact Top Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
            Xác nhận đồng bộ dữ liệu
          </div>
          <button
            type="button"
            onClick={onDismiss}
            disabled={isResolving}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-full transition-colors cursor-pointer disabled:opacity-50"
            title="Để sau (tạm dừng đồng bộ tự động)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Single-Frame Body */}
        <div className="p-3 sm:p-4 space-y-2.5">
          {/* Side-by-side Compact Comparison Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 px-3 py-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-bold text-xs sm:text-sm">
                <Laptop className="w-3.5 h-3.5 shrink-0" />
                <span>Trên máy này</span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400"><Layers className="w-3 h-3" /> Từ vựng</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.localSummary.wordsCount} từ</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-slate-500 dark:text-slate-400">Đã học/ôn</span>
                  <span className="font-semibold text-blue-700 dark:text-blue-400">{conflict.localSummary.reviewedCount} từ</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400"><FolderIcon className="w-3 h-3" /> Thư mục</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.localSummary.foldersCount}</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400"><BookOpen className="w-3 h-3" /> Bài học</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.localSummary.lessonsCount} bài</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 px-3 py-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold text-xs sm:text-sm">
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span>Trên Cloud (Thiết bị khác)</span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400"><Layers className="w-3 h-3" /> Từ vựng</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.cloudSummary.wordsCount} từ</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-slate-500 dark:text-slate-400">Đã học/ôn</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">{conflict.cloudSummary.reviewedCount} từ</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400"><FolderIcon className="w-3 h-3" /> Thư mục</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.cloudSummary.foldersCount}</span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400"><BookOpen className="w-3 h-3" /> Bài học</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{conflict.cloudSummary.lessonsCount} bài</span>
                </div>
              </div>
            </div>
          </div>

          {/* Separated Vocabulary & Lesson Diff Sections */}
          {(conflict.reasons.length > 0 || wordItems.length > 0 || lessonItems.length > 0) && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 px-3 py-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Chi tiết điểm khác biệt phát hiện được
                </div>
                {conflict.reasons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {conflict.reasons.map((r, idx) => (
                      <span
                        key={`reason-${idx}`}
                        className="text-[11px] px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <ConflictDiffSection
                  title="Khác biệt Từ vựng"
                  count={wordDiffTotal}
                  unitLabel="từ khác"
                  emptyLabel="Không có từ vựng nào khác biệt giữa 2 bản."
                  icon={<Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                  items={wordItems}
                  itemHeading="Từ vựng / Mục khác"
                />
                <ConflictDiffSection
                  title="Khác biệt Bài học"
                  count={lessonDiffTotal}
                  unitLabel="bài khác"
                  emptyLabel="Không có bài học nào khác biệt giữa 2 bản."
                  icon={<BookOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />}
                  items={lessonItems}
                  itemHeading="Bài học / Mục khác"
                />
              </div>
            </div>
          )}

          {isResolving && syncProgress && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/40 px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                <span className="flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                  Đang đồng bộ dữ liệu...
                </span>
                <span className="tabular-nums">{syncProgress.percent}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 dark:bg-indigo-400 rounded-full transition-all duration-200"
                  style={{ width: `${syncProgress.percent}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-indigo-700/80 dark:text-indigo-300/80 font-medium">
                <span>
                  Thời gian: <strong className="tabular-nums">{syncProgress.elapsedLabel}</strong>
                  {syncProgress.etaLabel ? ` • Còn ~${syncProgress.etaLabel}` : ""}
                </span>
                {syncProgress.detailLabel && <span className="tabular-nums">{syncProgress.detailLabel}</span>}
              </div>
            </div>
          )}

          {/* Resolution Buttons: 3 columns side-by-side so everything fits in 1 screen */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
            <button
              type="button"
              disabled={isResolving}
              onClick={() => onResolve("keep_local")}
              className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-all shadow-sm cursor-pointer disabled:opacity-60 text-left"
            >
              <Upload className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-bold leading-snug">Giữ bản trên máy này</div>
                <div className="text-[11px] text-blue-100 font-normal leading-tight mt-0.5">
                  Tải lên &amp; thay thế bản Cloud
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={isResolving}
              onClick={() => onResolve("keep_cloud")}
              className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm cursor-pointer disabled:opacity-60 text-left"
            >
              <Download className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-bold leading-snug">Giữ bản trên Cloud</div>
                <div className="text-[11px] text-emerald-100 font-normal leading-tight mt-0.5">
                  Tải về máy (có tự lưu dự phòng)
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={isResolving}
              onClick={() => onResolve("smart_merge")}
              className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 font-semibold transition-all cursor-pointer disabled:opacity-60 text-left"
            >
              <GitMerge className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-bold leading-snug">Gộp tự động 2 bên</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-normal leading-tight mt-0.5">
                  Giữ tiến độ &amp; bài học mới hơn
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
