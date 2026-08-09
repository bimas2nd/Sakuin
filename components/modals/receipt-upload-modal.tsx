'use client';

import React, { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Camera, ImageUp, Loader2, FlipHorizontal, Scan } from "lucide-react";
import { cn } from "@/lib/utils";
import Webcam from "react-webcam";

interface ReceiptUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadComplete: (imageUrl: string, receiptData: any) => void;
}

export function ReceiptUploadModal({
  isOpen, onClose, onUploadComplete
}: ReceiptUploadModalProps) {
  const [mode, setMode] = useState<"select" | "camera" | "preview">("select");
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const [cameraError, setCameraError] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const webcamRef = useRef<Webcam>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downscaleImage = async (source: File): Promise<File> => {
    try {
      const bitmap = await createImageBitmap(source);
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      if (scale >= 1) {
        bitmap.close();
        return source;
      }
      const w = Math.round(bitmap.width * scale);
      const h = Math.round(bitmap.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        bitmap.close();
        return source;
      }
      ctx.drawImage(bitmap, 0, 0, w, h);
      bitmap.close();
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!blob) return source;
      const baseName = source.name.split(".")[0] || "receipt";
      return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
    } catch {
      return source;
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setMode("preview");
  };

  const dataUrlToFile = (dataUrl: string) => {
    const [head, body] = dataUrl.split(",");
    const mime = head.match(/:(.*?);/)?.[1] || "image/jpeg";
    const bin = atob(body);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], `receipt-${Date.now()}.jpg`, { type: mime });
  };

  const captureFromCamera = useCallback(() => {
    const shot = webcamRef.current?.getScreenshot();
    if (shot) {
      setFile(dataUrlToFile(shot));
      setPreview(shot);
      setMode("preview");
      return;
    }

    const video = webcamRef.current?.video;
    if (video && video.videoWidth > 0 && video.videoHeight > 0) {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const frame = canvas.toDataURL("image/jpeg", 0.8);
        setFile(dataUrlToFile(frame));
        setPreview(frame);
        setMode("preview");
        return;
      }
    }

    alert("Camera isn't ready yet. Wait a second, then tap Take Photo again.");
  }, [webcamRef]);

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);

    try {
      const preparedFile = await downscaleImage(file);
      const formData = new FormData();
      formData.append("file", preparedFile);

      const res = await fetch("/api/ai/receipt", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        onUploadComplete(data.imageUrl, data.receipt);
        reset();
        onClose();
      } else {
        const err = await res.json();
        alert(err.message || err.error || "Failed to upload receipt.");
      }
    } catch {
      alert("Server error.");
    } finally {
      setIsUploading(false);
    }
  };

  const reset = () => {
    setMode("select");
    setPreview(null);
    setFile(null);
    setIsUploading(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 350, damping: 30, mass: 0.8 }}
            className="fixed inset-0 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full md:w-[90%] max-w-lg h-full md:h-auto md:max-h-[90vh] bg-[#0a0a0a] border border-zinc-800 md:rounded-[2rem] rounded-none p-6 md:p-8 pb-[calc(1.5rem+env(safe-area-inset-bottom))] z-[51] shadow-[0_30px_60px_rgba(0,0,0,0.8)] overflow-hidden"
          >
            <div className="absolute -top-20 -right-20 w-40 h-40 blur-[60px] rounded-full pointer-events-none bg-blue-500/15 -z-10" />

            <div className="flex items-center justify-between mb-6 relative z-10">
              <div className="flex flex-col">
                <h2 className="text-xl md:text-2xl font-serif text-white tracking-tight">
                  Upload Receipt
                </h2>
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mt-1">
                  {mode === "camera" ? "Capture your receipt" : "Pick a receipt image"}
                </span>
              </div>
              <button onClick={handleClose} className="p-2 bg-zinc-900 border border-white/5 rounded-full text-zinc-500 hover:text-white transition-colors">
                <X size={16} />
              </button>
            </div>

            <div className="relative z-10">
              {mode === "select" && (
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => { setCameraError(false); setCameraReady(false); setMode("camera"); }}
                    className="flex flex-col items-center gap-4 p-8 rounded-2xl bg-zinc-900/50 border border-white/5 hover:border-zinc-600 transition-all active:scale-95"
                  >
                    <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                      <Camera size={28} className="text-blue-400" />
                    </div>
                    <span className="text-sm font-mono text-zinc-300">Camera</span>
                    <span className="text-[9px] text-zinc-500 text-center">Take a photo right now</span>
                  </button>

                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center gap-4 p-8 rounded-2xl bg-zinc-900/50 border border-white/5 hover:border-zinc-600 transition-all active:scale-95"
                  >
                    <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                      <ImageUp size={28} className="text-emerald-400" />
                    </div>
                    <span className="text-sm font-mono text-zinc-300">Gallery</span>
                    <span className="text-[9px] text-zinc-500 text-center">Pick from your gallery</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                </div>
              )}

              {mode === "camera" && (
                <div className="flex flex-col gap-4">
                  <div className="relative rounded-2xl overflow-hidden border border-white/5 bg-black">
                    <Webcam
                      ref={webcamRef}
                      audio={false}
                      screenshotFormat="image/jpeg"
                      screenshotQuality={0.8}
                      videoConstraints={{ facingMode, width: 1080, height: 1920 }}
                      className="w-full h-80 object-cover"
                      onUserMedia={() => { setCameraError(false); setCameraReady(true); }}
                      onUserMediaError={() => setCameraError(true)}
                      onLoadedMetadata={() => setCameraReady(true)}
                    />
                    <div className="absolute inset-0 border-2 border-dashed border-white/10 rounded-2xl m-4 pointer-events-none flex items-center justify-center">
                      <Scan size={32} className="text-white/5" />
                    </div>
                    {cameraError && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-6 bg-black/70">
                        <Camera size={28} className="text-zinc-600" />
                        <p className="text-xs text-zinc-400 leading-relaxed">
                          Couldn't access the camera. Check your camera permission, or pick a photo from your gallery.
                        </p>
                        <button
                          onClick={() => { setCameraError(false); setCameraReady(false); setMode("select"); }}
                          className="text-[10px] font-mono text-zinc-500 hover:text-zinc-300 transition-colors"
                        >
                          Pick from gallery
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => setFacingMode(m => m === "environment" ? "user" : "environment")}
                      className="p-3 rounded-full bg-zinc-900 border border-white/5 text-zinc-400 hover:text-white transition-colors"
                    >
                      <FlipHorizontal size={18} />
                    </button>
                    <button
                      onClick={captureFromCamera}
                      disabled={!cameraReady}
                      className="px-8 py-3 rounded-full bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {cameraReady ? "Take Photo" : "Starting camera..."}
                    </button>
                    <button
                      onClick={() => { setCameraReady(false); setMode("select"); }}
                      className="text-[10px] font-mono text-zinc-500 hover:text-zinc-300 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {mode === "preview" && preview && (
                <div className="flex flex-col gap-4">
                  <div className="rounded-2xl overflow-hidden border border-white/5 bg-black">
                    <img src={preview} alt="Preview" className="w-full max-h-80 object-contain" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => { reset(); setMode("select"); }}
                      disabled={isUploading}
                      className="py-4 rounded-full text-xs font-bold uppercase tracking-widest text-zinc-400 bg-zinc-900 border border-white/5 hover:text-white transition-all active:scale-95 disabled:opacity-50"
                    >
                      {isUploading ? "" : "Retake"}
                    </button>
                    <button
                      onClick={handleUpload}
                      disabled={isUploading}
                      className="py-4 rounded-full text-xs font-bold uppercase tracking-widest text-black bg-white hover:bg-zinc-200 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isUploading ? (
                        <><Loader2 size={16} className="animate-spin" /> Processing...</>
                      ) : (
                        <><Scan size={16} /> Process Receipt</>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
