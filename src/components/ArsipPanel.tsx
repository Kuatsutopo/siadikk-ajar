"use client";

// ============================================================
// SIADIKK Ajar — Panel Arsip (Tab 3)
// Riwayat perangkat ajar tersimpan di perangkat (localStorage)
// maupun cloud (terenkripsi). Muat ulang, hapus, atau buat baru.
// ============================================================

import React from "react";
import { Archive, CloudDownload, FileText, Plus, Trash2, Loader2 } from "lucide-react";
import { List, ListItem, Button } from "konsta/react";
import type { Draft } from "@/types/modul-ajar";

interface ArsipPanelProps {
  drafts: Draft[];
  draftId: string;
  onLoad: (d: Draft) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
  onRestoreCloud: () => void;
  restoring: boolean;
}

function tanggalRelatif(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const sekarang = Date.now();
  const selisih = sekarang - d.getTime();
  const menit = Math.floor(selisih / 60000);
  if (menit < 1) return "baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari < 7) return `${hari} hari lalu`;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

export default function ArsipPanel({ drafts, draftId, onLoad, onDelete, onNew, onRestoreCloud, restoring }: ArsipPanelProps) {
  return (
    <div className="no-print flex h-full flex-col bg-kanvas">
      {/* Header aksi */}
      <div className="flex-none border-b border-garis bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-utama text-white">
            <Archive size={18} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-800">Arsip Perangkat Ajar</p>
            <p className="text-[11px] text-slate-500">
              {drafts.length > 0 ? `${drafts.length} draf tersimpan di perangkat ini` : "Belum ada draf tersimpan"}
            </p>
          </div>
          <div className="ml-auto flex gap-2">
            <Button
              onClick={onRestoreCloud}
              disabled={restoring}
              className="bg-white! text-utama! border border-utama/40 normal-case shadow-none"
            >
              <span className="flex items-center gap-1.5 text-xs font-bold">
                {restoring ? <Loader2 size={13} className="animate-spin" /> : <CloudDownload size={13} />}
                Sinkron
              </span>
            </Button>
            <Button onClick={onNew} className="bg-aksi! text-white! normal-case shadow-none">
              <span className="flex items-center gap-1.5 text-xs font-bold">
                <Plus size={13} /> Baru
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* Daftar draf */}
      <div className="scroll-mandiri min-h-0 flex-1 px-4 py-4">
        {drafts.length === 0 ? (
          <div className="mt-16 text-center">
            <FileText size={44} className="mx-auto text-slate-300" />
            <p className="mt-4 text-sm font-bold text-slate-500">Arsip masih kosong</p>
            <p className="mx-auto mt-1 max-w-xs text-xs text-slate-400">
              Setiap perangkat ajar yang dibuat otomatis tersimpan di perangkat ini. Tekan tombol Baru untuk mulai menyusun.
            </p>
          </div>
        ) : (
          <List inset strong className="mx-0! rounded-2xl border border-garis shadow-sm">
            {drafts.map((d) => (
              <ListItem
                key={d.id}
                title={d.title}
                subtitle={`Diperbarui ${tanggalRelatif(d.updatedAt)}${d.generated ? "" : " — kerangka saja (belum dibuat AI)"}`}
                media={
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      d.id === draftId ? "bg-utama text-white" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <FileText size={17} />
                  </span>
                }
                after={
                  <span className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onLoad(d)}
                      className="rounded-lg bg-utama px-3 py-1.5 text-xs font-bold text-white transition hover:bg-utama-tua active:scale-95"
                    >
                      Muat
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(d.id)}
                      title="Hapus draf"
                      className="rounded-lg border border-red-200 bg-white px-2 py-1.5 text-red-500 transition hover:bg-red-50 active:scale-95"
                    >
                      <Trash2 size={14} />
                    </button>
                  </span>
                }
              />
            ))}
          </List>
        )}

        <p className="mt-4 px-1 text-[11px] leading-relaxed text-slate-400">
          Draf aktif tersimpan otomatis di perangkat saat Anda mengedit. Tekan Simpan (Ctrl+S / Cmd+S) untuk menyalin
          ke cloud dalam bentuk terenkripsi agar dapat dimuat di perangkat lain.
        </p>
      </div>
    </div>
  );
}
