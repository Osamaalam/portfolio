"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import axios from "axios";
import { PlaygroundHeader } from "@/components/ui/PlaygroundHeader";
import {
  BrainIcon,
  EyeIcon,
  GlobeIcon,
  ImageIcon,
  FileTextIcon,
  HelpCircleIcon,
  SearchIcon,
  SparklesIcon,
  MessageSquareIcon,
  LayersIcon,
  SlidersIcon,
  UploadIcon,
  CpuIcon,
  WrenchIcon,
} from "@/components/ui/icons";

// ==========================================
// INTERFACES & PRESETS
// ==========================================

interface OcrDetection {
  class: string;
  confidence: number;
  box: number[]; // [x_min, y_min, x_max, y_max]
  polygon?: number[][]; // [[x1, y1], [x2, y2], ...]
}

interface LogLine {
  timestamp: string;
  sender: string;
  type: "info" | "success" | "warning" | "error" | "process";
  message: string;
}

const POST_PROCESS_PRESETS = [
  { id: "invoice", label: "📊 Rebuild Invoice Table", prompt: "Parse the extracted document text, extract all line items, quantities, prices, taxes, and totals, and re-compile them into a beautifully-structured Markdown relational invoice table with clean alignments." },
  { id: "contacts", label: "🔍 Extract Contact Info", prompt: "Scan the extracted text, locate all physical addresses, phone numbers, email accounts, and URLs, and list them in a clear bulleted index. Under each entry, list its associated name or context if found." },
  { id: "translation", label: "🌐 Translate to Spanish", prompt: "Translate the raw extracted text into highly professional, grammatically-accurate Spanish, preserving all numerical metrics and titles." },
  { id: "correction", label: "✍️ Correct OCR Grammar", prompt: "Analyze the raw OCR text, detect any fuzzy character recognition errors, spelling mistakes, or layout splits, and rewrite the document neatly, restoring proper syntax and structural paragraphs." }
];

export default function OcrSandbox() {
  // Public IP Info tracking
  const [clientIP, setClientIP] = useState<string>("Detecting...");
  const [ipLocation, setIpLocation] = useState<string>("Secure Workspace");
  const [usageCount, setUsageCount] = useState<number>(0);
  const [isServerWhitelisted, setIsServerWhitelisted] = useState<boolean>(false);
  const maxUsage = 5;

  // Helper to load/save daily usage count (Rule 8)
  const getDailyUsageKey = () => {
    const today = new Date().toISOString().split("T")[0];
    return `portfolio-usage-vision-${today}`;
  };

  // Pipeline configuration states
  const [engine, setEngine] = useState<"tesseract" | "azure" | "yolo">("tesseract");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [targetObject, setTargetObject] = useState<string>("all");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [customPrompt, setCustomPrompt] = useState<string>(POST_PROCESS_PRESETS[0].prompt);
  const [temperature, setTemperature] = useState<number>(0.3);

  // Execution states
  const [isExecuting, setIsRunning] = useState<boolean>(false);
  const [isPostProcessing, setIsPostProcessing] = useState<boolean>(false);
  const [stepText, setStepText] = useState<string>("Ready. Upload a document to begin.");
  const [rawText, setRawText] = useState<string>("");
  const [aiOutput, setAiOutput] = useState<string>("");
  const [detections, setDetections] = useState<OcrDetection[]>([]);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<"image" | "text" | "ai">("image");

  // Terminal & logs
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [activeConsoleTab, setActiveConsoleTab] = useState<"terminal" | "details">("terminal");
  const [selectedDetection, setSelectedDetection] = useState<OcrDetection | null>(null);

  // Telemetry Analytics
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [apiCost, setApiCost] = useState<number>(0);
  const [tokensCount, setTokensCount] = useState<number>(0);

  // Refs for drawing and scrolling
  const logsRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Dynamic CDNs
  const [tesseractLoaded, setTesseractLoaded] = useState<boolean>(false);

  const addLog = useCallback((sender: string, type: LogLine["type"], message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, { timestamp, sender, type, message }]);
  }, []);

  // IP Geolocation via secure backend proxy with high-performance Session Caching (Rule 8)
  const fetchIPAddress = useCallback(async () => {
    try {
      // 1. Check if IP is already cached in this tab session
      if (typeof window !== "undefined") {
        const cachedIp = sessionStorage.getItem("portfolio-client-ip");
        const cachedGeo = sessionStorage.getItem("portfolio-client-geo");
        
        if (cachedIp && cachedGeo) {
          setClientIP(cachedIp);
          setIpLocation(cachedGeo);
          
          // Re-fetch the latest live server usage count to sync browsers (CORS-proof & instant)
          const resCount = await fetch(`/api/vision/ip?ip=${cachedIp}`);
          if (resCount.ok) {
            const dataCount = await resCount.json();
            setIsServerWhitelisted(Boolean(dataCount.isWhitelisted));
            const backendCount = dataCount.usageCount || 0;
            const usageKey = getDailyUsageKey();
            const stored = localStorage.getItem(usageKey);
            const localCount = stored ? parseInt(stored, 10) : 0;
            const finalCount = Math.max(localCount, backendCount);
            setUsageCount(finalCount);
            localStorage.setItem(usageKey, finalCount.toString());
          }
          
          addLog("SYSTEM", "info", `Session Cache Hit: Loaded IP ${cachedIp} from memory.`);
          return; // Zero API hits!
        }
      }

      let clientPublicIp = "";
      try {
        // Fast client-side fetch of public IP (always CORS-allowed by ipify)
        const ipifyRes = await fetch("https://api.ipify.org?format=json");
        if (ipifyRes.ok) {
          const ipifyData = await ipifyRes.json();
          clientPublicIp = ipifyData.ip || "";
        }
      } catch (e) {
        console.warn("ipify lookup failed, falling back to backend IP detection", e);
      }

      const backendUrl = clientPublicIp ? `/api/vision/ip?ip=${clientPublicIp}` : "/api/vision/ip";
      const res = await fetch(backendUrl);
      if (res.ok) {
        const data = await res.json();
        const resolvedIp = data.ip || "127.0.0.1";
        const resolvedGeo = `${data.city || "Doha"}, ${data.country_name || "QA"}`;

        setClientIP(resolvedIp);
        setIpLocation(resolvedGeo);
        setIsServerWhitelisted(Boolean(data.isWhitelisted));
        
        const backendCount = data.usageCount || 0;
        const usageKey = getDailyUsageKey();
        let localCount = 0;
        if (typeof window !== "undefined") {
          const stored = localStorage.getItem(usageKey);
          localCount = stored ? parseInt(stored, 10) : 0;
        }
        const finalCount = Math.max(localCount, backendCount);
        setUsageCount(finalCount);
        if (typeof window !== "undefined") {
          localStorage.setItem(usageKey, finalCount.toString());
        }

        // 2. Save resolved details to sessionStorage to bypass subsequent triggers
        if (typeof window !== "undefined") {
          sessionStorage.setItem("portfolio-client-ip", resolvedIp);
          sessionStorage.setItem("portfolio-client-geo", resolvedGeo);
        }

        addLog("SYSTEM", "info", `Gateway handshake complete. Client IP: ${resolvedIp}`);
      }
    } catch {
      setClientIP("0.0.0.0");
      setIpLocation("Unknown Location");
      
      const usageKey = getDailyUsageKey();
      let localCount = 0;
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem(usageKey);
        localCount = stored ? parseInt(stored, 10) : 0;
      }
      setUsageCount(localCount);
    }
  }, [addLog]);

  useEffect(() => {
    const win = window as unknown as { Tesseract?: unknown };
    const initTimer = setTimeout(() => {
      addLog("SYSTEM", "info", "Multi-Engine AI Vision & Segmenter initialized.");

      if (typeof window !== "undefined") {
        const usageKey = getDailyUsageKey();
        const stored = localStorage.getItem(usageKey);
        if (stored) {
          setUsageCount(parseInt(stored, 10));
        } else {
          setUsageCount(0);
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith("portfolio-usage-vision-") && key !== usageKey) {
              localStorage.removeItem(key);
            }
          }
        }
      }

      void fetchIPAddress();

      if (typeof window !== "undefined" && !win.Tesseract) {
        addLog("SYSTEM", "info", "Loading local browser-bound Tesseract.js engine...");
        const script = document.createElement("script");
        script.src = "https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/4.1.1/tesseract.min.js";
        script.async = true;
        script.onload = () => {
          setTesseractLoaded(true);
          addLog("SYSTEM", "success", "Tesseract.js core OCR engine loaded natively in browser thread.");
        };
        script.onerror = () => {
          addLog("SYSTEM", "error", "Failed to load Tesseract CDN. Local OCR mode disabled.");
        };
        document.body.appendChild(script);
      } else {
        setTesseractLoaded(true);
      }
    }, 0);

    return () => {
      clearTimeout(initTimer);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [addLog, fetchIPAddress]);

  // Auto-scroll logs
  useEffect(() => {
    if (logsRef.current) {
      logsRef.current.scrollTop = logsRef.current.scrollHeight;
    }
  }, [logs]);

  // Reset page state
  const resetWorkspace = () => {
    setStepText("Ready. Upload a document to begin.");
    setRawText("");
    setAiOutput("");
    setDetections([]);
    setSelectedDetection(null);
    setElapsedMs(0);
    setApiCost(0);
    setActiveWorkspaceTab("image");
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    
    // Clear canvas
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  };

  // Handle image uploads
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (file.size > 2 * 1024 * 1024) {
        addLog("UPLOADER", "error", `Blocked: File '${file.name}' (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the 2 MB limit.`);
        alert(`Image size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the 2 MB limit. Please upload an image under 2 MB.`);
        return;
      }
      setSelectedFile(file);
      setImageUrl(URL.createObjectURL(file));
      resetWorkspace();
      addLog("UPLOADER", "info", `Uploaded file '${file.name}' (${(file.size / 1024).toFixed(1)} KB). Format: ${file.type}`);
    }
  };

  // Drag and Drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.size > 2 * 1024 * 1024) {
        addLog("UPLOADER", "error", `Blocked: File '${file.name}' (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the 2 MB limit.`);
        alert(`Image size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the 2 MB limit. Please upload an image under 2 MB.`);
        return;
      }
      setSelectedFile(file);
      setImageUrl(URL.createObjectURL(file));
      resetWorkspace();
      addLog("UPLOADER", "info", `Dropped file '${file.name}' via drag-gesture.`);
    }
  };

  // Draw YOLO bounding boxes and polygons on Canvas
  const drawYoloDetections = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Standardize canvas dimensions to match displayed image sizing
    canvas.width = img.clientWidth;
    canvas.height = img.clientHeight;

    // Align the canvas layout styles to match the centered image boundaries exactly!
    canvas.style.width = `${img.clientWidth}px`;
    canvas.style.height = `${img.clientHeight}px`;
    canvas.style.top = `${img.offsetTop}px`;
    canvas.style.left = `${img.offsetLeft}px`;

    // Clear previous
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (detections.length === 0) return;

    const scaleX = canvas.width / img.naturalWidth;
    const scaleY = canvas.height / img.naturalHeight;

    detections.forEach((det, idx) => {
      const { box, polygon, class: clsName, confidence } = det;

      const x_min = box[0] * scaleX;
      const y_min = box[1] * scaleY;
      const x_max = box[2] * scaleX;
      const y_max = box[3] * scaleY;
      const w = x_max - x_min;
      const h = y_max - y_min;

      // Brand color hashes
      const colorHash = [
        "rgba(6, 182, 212, 0.3)",  // cyan
        "rgba(16, 185, 129, 0.3)", // emerald
        "rgba(249, 115, 22, 0.3)",  // orange
        "rgba(139, 92, 246, 0.3)", // purple
        "rgba(236, 72, 153, 0.3)"  // pink
      ];
      const strokeHash = ["#06b6d4", "#10b981", "#f97316", "#8b5cf6", "#ec4899"];
      const isSelected = selectedDetection === det;
      const cIdx = idx % colorHash.length;

      // 1. Paint Segmentation Mask (Polygons)
      if (polygon && Array.isArray(polygon) && polygon.length > 0) {
        ctx.beginPath();
        const startX = polygon[0][0] * scaleX;
        const startY = polygon[0][1] * scaleY;
        ctx.moveTo(startX, startY);

        for (let p = 1; p < polygon.length; p++) {
          const px = polygon[p][0] * scaleX;
          const py = polygon[p][1] * scaleY;
          ctx.lineTo(px, py);
        }
        ctx.closePath();

        ctx.fillStyle = isSelected ? "rgba(16, 185, 129, 0.5)" : colorHash[cIdx];
        ctx.fill();

        ctx.strokeStyle = isSelected ? "#10b981" : strokeHash[cIdx];
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        ctx.stroke();
      }

      // 2. Paint Bounding Box
      ctx.strokeStyle = isSelected ? "#10b981" : strokeHash[cIdx];
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.setLineDash([4, 4]); // Cool glowing dashed overlay
      ctx.strokeRect(x_min, y_min, w, h);
      ctx.setLineDash([]); // Restore

      // 3. Paint Label Tags
      ctx.fillStyle = isSelected ? "#10b981" : strokeHash[cIdx];
      ctx.font = "bold 9px monospace";
      const labelText = `${clsName.toUpperCase()} (${(confidence * 100).toFixed(0)}%)`;
      const textWidth = ctx.measureText(labelText).width;

      ctx.fillRect(x_min, y_min - 12 >= 0 ? y_min - 12 : y_min, textWidth + 6, 12);

      ctx.fillStyle = "#000000";
      ctx.fillText(labelText, x_min + 3, (y_min - 12 >= 0 ? y_min - 12 : y_min) + 9);
    });
  }, [detections, selectedDetection]);

  // Re-draw when detections update or panel changes dimensions
  useEffect(() => {
    drawYoloDetections();
    window.addEventListener("resize", drawYoloDetections);
    return () => window.removeEventListener("resize", drawYoloDetections);
  }, [drawYoloDetections]);

  // Primary OCR Pipeline Runner
  const runOcrPipeline = async () => {
    if (!selectedFile) {
      alert("Please upload an image file first.");
      return;
    }

    const isWhitelisted = isServerWhitelisted;
    if (usageCount >= maxUsage && !isWhitelisted) {
      alert("Daily sandbox limit reached (5/5). Please contact Osama Alam for unlimited access!");
      return;
    }

    resetWorkspace();
    setIsRunning(true);
    setStepText(`Analyzing document via ${engine.toUpperCase()}...`);

    // Start timer
    timerIntervalRef.current = setInterval(() => {
      setElapsedMs((prev) => prev + 100);
    }, 100);

    // ==========================================
    // ENGINE 1: LOCAL TESSERACT.JS (CLIENT)
    // ==========================================
    if (engine === "tesseract") {
      if (!tesseractLoaded) {
        addLog("TESSERACT", "error", "Local CDN engine not fully initialized. Retrying load.");
        setIsRunning(false);
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        return;
      }

      addLog("TESSERACT", "info", "Initializing sandbox web workers natively in browser...");
      addLog("TESSERACT", "process", "Loading English training metrics (eng.traineddata)...");

      try {
        const win = window as unknown as {
          Tesseract: {
            recognize: (
              img: string,
              lang: string,
              opts: { logger: (m: { status: string; progress: number }) => void }
            ) => Promise<{ data?: { text?: string } }>;
          };
        };
        const Tesseract = win.Tesseract;

        // Run OCR locally
        const result = await Tesseract.recognize(
          imageUrl,
          "eng",
          {
            logger: (m) => {
              if (m.status === "recognizing text") {
                setStepText(`Recognizing characters: ${(m.progress * 100).toFixed(0)}%`);
              }
            },
          }
        );

        const extractedText = result?.data?.text || "[NO_TEXT_DETECTED]";
        addLog("TESSERACT", "success", `Local optical character recognition complete.`);
        setRawText(extractedText);
        setStepText("OCR complete. Trigger post-processing to structure text.");
        setActiveWorkspaceTab("text");
        setTokensCount(Math.floor(extractedText.length / 3));

      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        addLog("TESSERACT", "error", `Local browser parsing failed: ${msg}`);
        setStepText("Local compilation failed.");
      } finally {
        setIsRunning(false);
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      }
    }

    // ==========================================
    // ENGINE 2: AZURE FOUNDRY VISION LLM
    // ==========================================
     else if (engineIsVisionLLM()) {
      addLog("AZURE_VISION", "info", "Preparing Base64 multi-modal image payload for Azure Foundry...");
      
      try {
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("engine", "azure");
        formData.append("prompt", customPrompt); // Custom question/instructions for image description

        const response = await axios.post("/api/vision/process", formData);

        if (!response.data || !response.data.success) {
          throw new Error(response.data?.error || "Upstream vision parsing failed");
        }

        const outText = response.data.text;
        addLog("AZURE_VISION", "success", "Azure Foundry vision processing finished. Output returned.");
        setRawText(outText);
        setAiOutput(outText); // Sync with AI workspace directly
        setStepText("Vision complete. Image analysis completed successfully.");
        setActiveWorkspaceTab("ai");
        
        const estTokens = outText.length / 3 + 240;
        setTokensCount(Math.floor(estTokens));
        setApiCost(estTokens * 0.000015);

      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        addLog("AZURE_VISION", "error", `API handshake failed: ${msg}`);
        setStepText("Handshake failed.");
      } finally {
        setIsRunning(false);
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      }
    }

    // ==========================================
    // ENGINE 3: REAL SERVER-SIDE YOLOe SEGMENTATION
    // ==========================================
    else {
      addLog("YOLOe", "info", `Isolating target object: "${targetObject}"...`);
      addLog("YOLOe", "process", "Spawning backend ultralytics yoloe-11s-seg.pt python runtime...");

      try {
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("engine", "yolo");
        formData.append("targetObject", targetObject); // Named object to detect

        const response = await axios.post("/api/vision/process", formData);

        if (!response.data || !response.data.success) {
          throw new Error(response.data?.error || "YOLOe segmentation failed");
        }

        const data = response.data;
        const list = data.detections || [];
        const diagnostics = data.diagnostics || [];

        // Stream python telemetry diagnostic logs
        diagnostics.forEach((diag: string) => {
          addLog("YOLOe", "process", diag);
        });
        
        addLog("YOLOe", "success", `YOLOe Segmentation complete. Found ${list.length} matching shapes.`);
        setDetections(list);
        setStepText(`YOLOe complete. Detected ${list.length} segmented semantic shapes.`);
        setActiveWorkspaceTab("image");

        if (list.length > 0) {
          // Highlight first object
          setSelectedDetection(list[0]);
          setActiveConsoleTab("details");
          
          // Synthesize fake text represent to make it feel like layout OCR
          const fakeText = list.map((det: OcrDetection, i: number) => `[Shape #${i+1}: ${det.class.toUpperCase()} - Conf: ${(det.confidence*100).toFixed(0)}%]\nBounding Box: ${JSON.stringify(det.box)}`).join("\n\n");
          setRawText(fakeText);
        }

      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        addLog("YOLOe", "error", `Server compilation failed: ${msg}`);
        setStepText("YOLOe execution failed.");
      } finally {
        setIsRunning(false);
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      }
    }

    // Increment Usage Count safely (Rule 8)
    setUsageCount((prev) => {
      const newCount = prev + 1;
      if (typeof window !== "undefined") {
        localStorage.setItem(getDailyUsageKey(), newCount.toString());
      }
      return newCount;
    });
  };

  const engineIsVisionLLM = () => engine === "azure";

  // AI Post-Processing Trigger
  const triggerAiPostProcess = async () => {
    if (!rawText) {
      alert("Please run the OCR extraction step first to gather raw text.");
      return;
    }

    setIsPostProcessing(true);
    setAiOutput("🧠 Restructuring extracted text via Azure Foundry post-processor... Awaiting tokens.");
    addLog("POST_PROCESS", "info", "Sending OCR string coordinates to Azure Foundry...");

    try {
      const response = await axios.post("/api/vision/ai-post-process", {
        text: rawText,
        prompt: customPrompt,
        temperature
      });

      if (!response.data || !response.data.success) {
        throw new Error(response.data?.error || "AI post-processing failed");
      }

      const outText = response.data.text;
      addLog("POST_PROCESS", "success", "Structured text received successfully.");
      setAiOutput(outText);
      setActiveWorkspaceTab("ai");

    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      addLog("POST_PROCESS", "error", `Post-processing failed: ${msg}`);
      setAiOutput(`❌ Failed to process: ${msg}`);
    } finally {
      setIsPostProcessing(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-cyber-dark text-zinc-800 dark:text-zinc-100 font-sans antialiased selection:bg-emerald-500/30 selection:text-emerald-300 transition-colors duration-300 relative overflow-x-clip">
      
      {/* 🌐 Cosmic Grid Backdrop */}
      <div className="absolute inset-0 cyber-grid cyber-grid-radial opacity-30 -z-10 animate-grid-move"></div>

      <PlaygroundHeader brandAccentClass="text-cyan-600 dark:text-cyan-400" />

      {/* 🛠️ Dynamic Workspace Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6 px-4 sm:px-6 lg:px-8 py-10">
        
        {/* Page Title Header */}
        <div className="xl:col-span-12 flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-zinc-200 dark:border-white/[0.04] pb-6 mb-2">
          <div className="flex flex-col gap-2 max-w-4xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 font-mono text-xs uppercase tracking-widest self-start">
              <EyeIcon className="w-3.5 h-3.5" /> AI Computer Vision & Multimodal Sandbox
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-zinc-900 dark:text-white leading-tight">
              Synapse Multi-Engine Vision Sandbox
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed font-sans mt-1 font-medium">
              Experience dynamic computer vision and document intelligence pipelines. Upload an image, choose between client-side Tesseract.js, Vision LLM (Multimodal Q&A), or server-side YOLOe Instance Segmentations to map exact shapes, and write custom prompts to restructure the results.
            </p>
          </div>

          {/* Secure IP & Usage limit panel */}
          <div className="sh-dark-card flex flex-col gap-2 p-4 rounded-xl bg-zinc-950 border border-white/[0.04] font-mono text-xs text-zinc-400 w-full md:w-[320px]">
            <div className="flex justify-between items-center border-b border-white/[0.05] pb-2 mb-1">
              <span className="font-bold text-white">GATEWAY STATUS</span>
              <span className="text-emerald-400 font-bold animate-pulse">● SECURED</span>
            </div>
            <div className="flex justify-between">
              <span>Client IP:</span>
              <span className="text-muted-foreground font-bold">{clientIP}</span>
            </div>
            <div className="flex justify-between">
              <span>Secure Node:</span>
              <span className="text-muted-foreground font-bold line-clamp-1">{ipLocation}</span>
            </div>
            <div className="flex justify-between border-t border-white/[0.05] pt-1.5 mt-1 text-[11px] font-bold">
              <span>Daily Rate Limit:</span>
              <span className="text-emerald-400">
                {isServerWhitelisted ? "UNLIMITED (VIP)" : `${usageCount} / ${maxUsage} Used`}
              </span>
            </div>
          </div>
        </div>

        {/* ==========================================
            LEFT PANEL: SETTINGS & DYNAMIC CONTROL
            ========================================== */}
        <section className="xl:col-span-4 flex flex-col gap-5 glass-panel p-5 rounded-2xl border border-zinc-200 dark:border-white/[0.06] bg-white dark:bg-[#07070a]/90 self-start relative transition-colors duration-300">
          
          <div className="pb-3 border-b border-zinc-200 dark:border-white/[0.05]">
            <h2 className="text-sm font-bold text-black dark:text-white flex items-center gap-2">
              <SlidersIcon className="w-4 h-4 text-cyan-500" /> Vision Configuration Center
            </h2>
            <p className="text-[10px] text-black dark:text-zinc-400 font-mono leading-relaxed mt-0.5 font-semibold">
              Select your extraction engine, upload images, and control AI parameters.
            </p>
          </div>

          {/* Drag & Drop File Upload Zone */}
          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase font-mono tracking-wider font-bold text-black dark:text-zinc-400">
              1. Upload Document Image
            </label>
            <div 
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => document.getElementById("file-input")?.click()}
              className="border-2 border-dashed border-zinc-300 dark:border-white/[0.08] hover:border-cyan-500 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-zinc-50/50 dark:bg-white/[0.01] hover:bg-zinc-100/50 dark:hover:bg-white/[0.02]"
            >
              <input 
                id="file-input"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              {selectedFile ? (
                <div className="flex flex-col items-center gap-1.5">
                  <ImageIcon className="w-6 h-6 text-cyan-500" />
                  <span className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400 font-bold line-clamp-1">{selectedFile.name}</span>
                  <span className="text-[8px] text-zinc-500">{(selectedFile.size / 1024).toFixed(0)} KB (Click to swap)</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5">
                  <UploadIcon className="w-6 h-6 text-zinc-400" />
                  <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400">Drag & Drop image here</span>
                  <span className="text-[9px] text-zinc-400">or click to browse filesystem (Max 2MB)</span>
                </div>
              )}
            </div>
          </div>

          {/* Extraction Engine Selector */}
          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase font-mono tracking-wider font-bold text-black dark:text-zinc-400">
              2. Select Extraction Engine
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["tesseract", "azure", "yolo"] as const).map((key) => {
                const active = engine === key;
                return (
                  <button
                    key={key}
                    onClick={() => { setEngine(key); resetWorkspace(); }}
                    disabled={isExecuting}
                    className={`p-2 rounded-xl border flex flex-col items-center justify-between text-center transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      active 
                        ? "bg-cyan-500/10 border-cyan-500 text-cyan-600 dark:text-white font-bold shadow-[0_0_15px_rgba(6,182,212,0.15)]" 
                        : "bg-zinc-50 dark:bg-white/[0.01] border-zinc-200 dark:border-white/[0.04] text-black dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:border-zinc-300 dark:hover:border-white/[0.1] font-semibold"
                    }`}
                  >
                    <span className="mb-1 flex items-center justify-center">
                      {key === "tesseract" ? <GlobeIcon className="w-4 h-4" /> : key === "azure" ? <BrainIcon className="w-4 h-4" /> : <CpuIcon className="w-4 h-4" />}
                    </span>
                    <span className="text-[8px] font-mono leading-tight uppercase font-bold tracking-wider">
                      {key === "tesseract" ? "Local" : key === "azure" ? "Vision LLM" : "YOLOe"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Engine Explanation Box */}
          <div className="p-3.5 rounded-xl bg-zinc-50/50 dark:bg-white/[0.02] border border-zinc-100 dark:border-white/[0.04] text-[10px] leading-relaxed">
            <div className="flex items-center gap-1.5 font-bold text-black dark:text-white font-mono uppercase tracking-wider mb-1">
              {engine === "tesseract" ? <GlobeIcon className="w-3.5 h-3.5 text-cyan-500" /> : engine === "azure" ? <BrainIcon className="w-3.5 h-3.5 text-purple-500" /> : <CpuIcon className="w-3.5 h-3.5 text-emerald-500" />}
              <span>{engine === "tesseract" ? "Tesseract.js (Local Client-Bound)" : engine === "azure" ? "Vision LLM (Azure Foundry Q&A)" : "YOLOe Segmentation (Server)"}</span>
            </div>
            <p className="text-black dark:text-zinc-400 font-sans font-semibold">
              {engine === "tesseract" && "Parses layout text entirely locally in the browser's thread. No data leaves your machine, ensuring complete privacy compliance."}
              {engine === "azure" && "Answers custom questions about images or provides detailed descriptions using Azure Foundry multimodal Vision LLM (DeepSeek-V4.1-Flash)."}
              {engine === "yolo" && "Spawns a Python Ultralytics instance on the server to run YOLOe Segmentations, isolating and highlighting your named target object. Note: Server-side CPU inference may take 3-5 seconds, so please be patient during execution."}
            </p>
          </div>

          {/* Dynamic Engine Inputs */}
          {engine === "yolo" && (
            <div className="flex flex-col gap-1.5 animate-fade-in">
              <label className="text-[10px] uppercase font-mono tracking-wider font-bold text-black dark:text-zinc-400">
                🏷️ Target Object to Detect
              </label>
              <input
                type="text"
                value={targetObject}
                onChange={(e) => setTargetObject(e.target.value)}
                disabled={isExecuting}
                className="w-full p-2.5 rounded-xl bg-white dark:bg-black/60 border border-zinc-300 dark:border-white/[0.06] text-xs text-black dark:text-zinc-200 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/20 font-bold"
                placeholder="e.g. laptop, cell phone, cup, or 'all'"
              />
              <span className="text-[8px] text-zinc-500 dark:text-zinc-400 leading-none">
                Type any COCO class to isolate highlights (or &apos;all&apos; for everything)
              </span>
              <span className="text-[8px] text-orange-500 dark:text-orange-400 leading-tight font-bold mt-1 block">
                ⚠️ CPU Inference executes on server. Execution requires 10-30s. Please be patient.
              </span>
            </div>
          )}

          {engine === "azure" && (
            <div className="flex flex-col gap-1.5 animate-fade-in">
              <label className="text-[10px] uppercase font-mono tracking-wider font-bold text-black dark:text-zinc-400">
                ❓ Ask a Question / Direct the AI
              </label>
              <textarea
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                rows={3}
                disabled={isExecuting}
                className="w-full p-2.5 rounded-xl bg-white dark:bg-black/60 border border-zinc-300 dark:border-white/[0.06] text-xs text-black dark:text-zinc-200 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/20 font-bold"
                placeholder="Ask anything about the image (e.g. 'Describe this image' or 'List any text present')..."
              />
              <span className="text-[8px] text-zinc-500 dark:text-zinc-400 leading-none">
                Type your custom question or processing instructions for the Multimodal Vision LLM
              </span>
            </div>
          )}

          {/* Primary Action Button */}
          <button
            onClick={runOcrPipeline}
            disabled={isExecuting || !selectedFile}
            className="w-full py-3.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white! font-extrabold text-sm shadow-[0_0_30px_rgba(6,182,212,0.25)] hover:shadow-[0_0_40px_rgba(6,182,212,0.4)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:bg-zinc-800 disabled:text-zinc-600 disabled:shadow-none disabled:cursor-not-allowed"
          >
            {isExecuting ? (
              <>
                <span className="w-2.5 h-2.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Processing Image...
              </>
            ) : (
              <>
                <span>⚡</span> Run Vision Pipeline
              </>
            )}
          </button>

          {/* AI Post-Processing Panel (Only for Non-Gemini engines once text is extracted) */}
          {rawText && engine !== "azure" && (
            <div className="border-t border-zinc-200 dark:border-white/[0.05] pt-4 flex flex-col gap-4 animate-fade-in">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase font-mono tracking-wider font-bold text-black dark:text-zinc-400">
                  3. Select AI Post-Processing Preset
                </label>
                <div className="grid grid-cols-2 gap-2 text-[8px] font-mono">
                  {POST_PROCESS_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => setCustomPrompt(preset.prompt)}
                      className={`p-1.5 rounded-lg border text-left flex items-center gap-2 cursor-pointer transition-all ${
                        customPrompt === preset.prompt
                          ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-600 dark:text-cyan-300 font-bold"
                          : "bg-zinc-50 dark:bg-white/[0.01] border-zinc-200 dark:border-white/[0.03] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/50"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Editable custom instructions Prompt */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] uppercase font-mono tracking-wider font-bold text-black dark:text-zinc-400">
                  4. Customize AI Prompt Instructions
                </label>
                <textarea
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  rows={2}
                  disabled={isPostProcessing}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-black/60 border border-zinc-200 dark:border-white/[0.06] text-xs text-black dark:text-zinc-200 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/20 leading-relaxed resize-none font-bold"
                  placeholder="Ask Gemini to translate, format, or analyze the text..."
                />
              </div>

              {/* Slider & Run post-process button */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1 flex-1">
                  <span className="text-[9px] uppercase font-mono text-black dark:text-zinc-400">Temperature</span>
                  <input
                    type="range"
                    min="0.15"
                    max="0.85"
                    step="0.05"
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="w-full h-1 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                  />
                </div>
                <button
                  onClick={triggerAiPostProcess}
                  disabled={isPostProcessing}
                  className="py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-all cursor-pointer disabled:bg-zinc-800 disabled:text-zinc-600"
                >
                  {isPostProcessing ? "Processing..." : "✨ Restructure"}
                </button>
              </div>
            </div>
          )}

        </section>

        {/* ==========================================
            RIGHT PANEL: HIGH-TECH TOPOLOGY & WORKSPACE
            ========================================== */}
        <section className="xl:col-span-8 flex flex-col gap-6">

          {/* SVG Graph Topology Node Viewer */}
          <div className="glass-panel p-4 rounded-2xl border border-white/[0.06] bg-[#07070a] relative sh-dark-card overflow-hidden min-h-[160px] flex flex-col justify-between">
            <div className="absolute inset-0 bg-[radial-gradient(#06b6d4_1px,transparent_1px)] [background-size:16px_16px] opacity-[0.03]"></div>

            <div className="flex items-center justify-between z-10">
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-mono tracking-widest text-cyan-400 font-semibold">
                  Network Graph Topology
                </span>
                <span className="text-[11px] text-muted-foreground font-bold mt-0.5 uppercase">
                  {engine === "tesseract" ? "Client-Bound Web Worker Loop" : engine === "azure" ? "Azure Foundry Multimodal Pipeline" : "Server-Side YOLOe Segmenter"}
                </span>
              </div>
              <span className="text-[10px] font-mono text-zinc-500">
                {stepText}
              </span>
            </div>

            {/* SVG Interactive Nodes Graph */}
            <div className="relative py-4 grid grid-cols-4 gap-4 z-10">
              
              {/* Connector SVG Line */}
              <div className="absolute inset-x-[12%] top-[45%] h-1 -translate-y-1/2 -z-10">
                <svg className="w-full h-8 overflow-visible" fill="none">
                  <path d="M 0,16 L 300,16" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="2" className="w-full" />
                  {isExecuting && (
                    <path
                      d="M 0,16 L 300,16"
                      stroke="#06b6d4"
                      strokeWidth="2"
                      strokeDasharray="8 20"
                      className="animate-grid-move"
                      style={{ animationDuration: "1.2s" }}
                    />
                  )}
                  {isPostProcessing && (
                    <path
                      d="M 150,16 L 300,16"
                      stroke="#10b981"
                      strokeWidth="2.5"
                      strokeDasharray="5 15"
                      className="animate-grid-move"
                      style={{ animationDuration: "0.8s" }}
                    />
                  )}
                </svg>
              </div>

              {/* Node 1: Upload */}
              <div className="flex flex-col items-center text-center relative">
                <div className={`w-14 h-14 rounded-full border flex items-center justify-center transition-all duration-500 ${
                  selectedFile ? "border-cyan-500 bg-cyan-500/10 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.2)]" : "border-white/8 bg-neutral-900/75 text-zinc-400"
                }`}>
                  <ImageIcon className="w-5 h-5" />
                </div>
                <span className="text-[10px] mt-2 font-bold text-muted-foreground">File Ingest</span>
              </div>

              {/* Node 2: Selected Engine */}
              <div className="flex flex-col items-center text-center relative">
                <div className={`w-14 h-14 rounded-full border flex items-center justify-center transition-all duration-500 ${
                  isExecuting ? "border-cyan-500 bg-cyan-500/10 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.3)] scale-105" : rawText ? "border-cyan-500/40 bg-black/40 text-cyan-400" : "border-white/8 bg-neutral-900/75 text-zinc-400"
                }`}>
                  {engine === "tesseract" ? <GlobeIcon className="w-5 h-5" /> : engine === "azure" ? <BrainIcon className="w-5 h-5" /> : <CpuIcon className="w-5 h-5" />}
                </div>
                <span className="text-[10px] mt-2 font-bold text-muted-foreground uppercase font-mono text-[9px]">
                  {engine === "tesseract" ? "Tesseract Local" : engine === "azure" ? "Vision LLM" : "YOLOe Core"}
                </span>
              </div>

              {/* Node 3: Flow Step 3 */}
              <div className="flex flex-col items-center text-center relative">
                <div className={`w-14 h-14 rounded-full border flex items-center justify-center transition-all duration-500 ${
                  isPostProcessing ? "border-emerald-500 bg-emerald-500/10 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.2)]" : rawText ? "border-cyan-500/40 bg-black/40 text-cyan-400" : "border-white/8 bg-neutral-900/75 text-zinc-400"
                }`}>
                  {engine === "tesseract" ? <FileTextIcon className="w-5 h-5" /> : engine === "azure" ? <HelpCircleIcon className="w-5 h-5" /> : <SearchIcon className="w-5 h-5" />}
                </div>
                <span className="text-[10px] mt-2 font-bold text-muted-foreground">
                  {engine === "tesseract" ? "Extracted Text" : engine === "azure" ? "Ask About Image" : "Object Detection"}
                </span>
              </div>

              {/* Node 4: Flow Step 4 */}
              <div className="flex flex-col items-center text-center relative">
                <div className={`w-14 h-14 rounded-full border flex items-center justify-center transition-all duration-500 ${
                  aiOutput ? "border-emerald-500 bg-emerald-500/10 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.3)] scale-105" : "border-white/8 bg-neutral-900/75 text-zinc-400"
                }`}>
                  {engine === "tesseract" ? <SparklesIcon className="w-5 h-5" /> : engine === "azure" ? <MessageSquareIcon className="w-5 h-5" /> : <LayersIcon className="w-5 h-5" />}
                </div>
                <span className="text-[10px] mt-2 font-bold text-muted-foreground">
                  {engine === "tesseract" ? "Structured Output" : engine === "azure" ? "GenAI Response" : "Segmented Masks"}
                </span>
              </div>

            </div>

            {/* Telemetry Row */}
            <div className="grid grid-cols-4 gap-2 border-t border-white/[0.05] pt-3 text-[10px] font-mono text-zinc-500">
              <div className="flex flex-col">
                <span className="text-[8px] uppercase tracking-wider text-zinc-600">Latency</span>
                <span className="text-white font-bold mt-0.5">{(elapsedMs / 1000).toFixed(1)}s</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[8px] uppercase tracking-wider text-zinc-600">Paid Credits</span>
                <span className="text-emerald-400 font-bold mt-0.5">${apiCost.toFixed(5)}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[8px] uppercase tracking-wider text-zinc-600">Estimated Tokens</span>
                <span className="text-white mt-0.5">{tokensCount.toLocaleString()}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[8px] uppercase tracking-wider text-zinc-600">Shapes Found</span>
                <span className="text-cyan-400 font-bold mt-0.5">{detections.length} masks</span>
              </div>
            </div>

          </div>

          {/* Interactive Document Workspace / Code Splittings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

            {/* Left Side: Document Image and Mask Painter */}
            <div className="lg:col-span-7 flex flex-col h-[420px] rounded-2xl border border-white/[0.06] bg-[#07070a]/95 relative overflow-hidden sh-dark-card">
              
              <div className="bg-[#050507]/90 px-4 py-2 border-b border-white/[0.05] flex items-center justify-between">
                <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest">🖼️ Interactive Segmenter Canvas</span>
                {detections.length > 0 && (
                  <span className="text-[9px] font-mono text-cyan-400 animate-pulse uppercase">Hover shapes for details</span>
                )}
              </div>

              <div className="flex-1 flex items-center justify-center p-4 overflow-hidden bg-[#020203] relative select-none">
                {imageUrl ? (
                  <div className="relative max-h-[340px] max-w-full flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img 
                      ref={imageRef}
                      src={imageUrl}
                      alt="Uploaded OCR Document"
                      className="max-h-[340px] max-w-full object-contain rounded-lg block"
                      onLoad={() => {
                        setTimeout(drawYoloDetections, 100);
                      }}
                    />
                    {/* Semantic Canvas Layer overlayed precisely on top of displaying document */}
                    <canvas 
                      ref={canvasRef}
                      className="absolute pointer-events-auto cursor-crosshair"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-6 text-zinc-600 gap-3 font-sans">
                    <span className="text-4xl">🖼️</span>
                    <span className="text-xs font-bold text-zinc-400">Translucent Canvas Idle</span>
                    <p className="text-[10px] max-w-xs">Upload an image and run YOLOe to paint precise semantic segmentation polygon masks directly here.</p>
                  </div>
                )}
              </div>

            </div>

            {/* Right Side: Text & AI Restructured Panels */}
            <div className="lg:col-span-5 flex flex-col h-[420px] rounded-2xl border border-white/[0.06] bg-[#07070a]/90 relative overflow-hidden sh-dark-card">
              
              {/* Workspace Tab Header */}
              <div className="bg-[#050507]/90 px-4 py-2 border-b border-white/[0.05] flex items-center justify-between">
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveWorkspaceTab("image")}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-mono transition-all cursor-pointer ${
                      activeWorkspaceTab === "image" ? "bg-white/[0.05] text-white" : "text-zinc-500 hover:text-muted-foreground"
                    }`}
                  >
                    Workspace
                  </button>
                  <button
                    onClick={() => setActiveWorkspaceTab("text")}
                    disabled={!rawText}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-mono transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      activeWorkspaceTab === "text" ? "bg-white/[0.05] text-white" : "text-zinc-500 hover:text-muted-foreground"
                    }`}
                  >
                    Raw Text
                  </button>
                  <button
                    onClick={() => setActiveWorkspaceTab("ai")}
                    disabled={!aiOutput}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-mono transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      activeWorkspaceTab === "ai" ? "bg-white/[0.05] text-white" : "text-zinc-500 hover:text-muted-foreground"
                    }`}
                  >
                    AI Output
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></div>
                  <span className="text-[8px] font-mono text-zinc-500 uppercase">Interactive View</span>
                </div>
              </div>

              {/* Active Screen Tab Area */}
              <div className="flex-1 p-4 bg-black/80 font-mono text-[10px] leading-relaxed overflow-y-auto no-scrollbar">
                
                {activeWorkspaceTab === "image" && (
                  <div className="h-full">
                    {detections.length > 0 ? (
                      <div className="flex flex-col gap-3">
                        <span className="text-[9px] uppercase font-bold text-cyan-400 font-mono border-b border-white/[0.05] pb-1 block">Semantic Mask Objects ({detections.length})</span>
                        <div className="flex flex-col gap-2">
                          {detections.map((det, idx) => (
                            <button
                              key={idx}
                              onClick={() => {
                                setSelectedDetection(det);
                                setActiveConsoleTab("details");
                              }}
                              className={`p-2 rounded-xl text-left border flex items-center justify-between cursor-pointer transition-all ${
                                selectedDetection === det 
                                  ? "bg-cyan-500/10 border-cyan-500 text-cyan-300" 
                                  : "bg-white/[0.01] border-white/[0.04] text-zinc-400 hover:text-white"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-xs">🏷️</span>
                                <span className="font-bold">{det.class.toUpperCase()}</span>
                              </div>
                              <span className="text-[9px] font-mono bg-white/[0.04] px-1.5 py-0.5 rounded">
                                {(det.confidence * 100).toFixed(0)}% Match
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-center text-zinc-600 font-sans p-4">
                        <span className="text-3xl mb-1">📊</span>
                        <h6 className="text-[11px] font-bold text-zinc-400 font-mono uppercase">Interactive Object Details</h6>
                        <p className="text-[9px] mt-0.5">Segmented shapes, confidence maps, and class predictions are populated here.</p>
                      </div>
                    )}
                  </div>
                )}

                {activeWorkspaceTab === "text" && (
                  <div className="h-full">
                    <pre className="text-muted-foreground whitespace-pre-wrap leading-normal font-mono text-[10px]">
                      <code>{rawText}</code>
                    </pre>
                  </div>
                )}

                {activeWorkspaceTab === "ai" && (
                  <div className="h-full animate-fade-in">
                    <pre className="text-emerald-400 whitespace-pre-wrap leading-normal font-mono text-[10px]">
                      <code>{aiOutput}</code>
                    </pre>
                  </div>
                )}

              </div>

            </div>

          </div>

          {/* Diagnostic Console Logger */}
          <div className="lg:col-span-12 flex flex-col h-[180px] rounded-2xl border border-white/[0.06] bg-[#07070a]/90 relative overflow-hidden sh-dark-card">
            
            {/* Terminal Tab Headers */}
            <div className="bg-[#050507]/90 px-4 py-2 border-b border-white/[0.05] flex items-center justify-between">
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveConsoleTab("terminal")}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono transition-all cursor-pointer ${
                    activeConsoleTab === "terminal" ? "bg-white/[0.05] text-white" : "text-zinc-500 hover:text-muted-foreground"
                  }`}
                >
                  Diagnostic Console
                </button>
                <button
                  onClick={() => setActiveConsoleTab("details")}
                  disabled={!selectedDetection}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    activeConsoleTab === "details" ? "bg-white/[0.05] text-white" : "text-zinc-500 hover:text-muted-foreground"
                  }`}
                >
                  Active Node Inspector {selectedDetection && `(${selectedDetection.class})`}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></div>
                <span className="text-[8px] font-mono text-zinc-500 uppercase">Live Output Trace</span>
              </div>
            </div>

            {/* Terminal Screen display */}
            <div className="flex-1 p-4 bg-black/80 font-mono text-[10px] leading-relaxed overflow-y-auto" ref={logsRef}>
              
              {activeConsoleTab === "terminal" ? (
                <div className="flex flex-col gap-1.5">
                  {logs.map((log, index) => {
                    let color = "text-zinc-400";
                    if (log.type === "success") color = "text-emerald-400 font-semibold";
                    else if (log.type === "warning") color = "text-orange-400 font-semibold";
                    else if (log.type === "error") color = "text-red-400 font-semibold";
                    else if (log.type === "process") color = "text-cyan-400 font-bold";

                    return (
                      <div key={index} className="flex gap-2 border-b border-white/[0.01] pb-1 last:border-none">
                        <span className="text-zinc-600 select-none">[{log.timestamp}]</span>
                        <span className="text-zinc-500 select-none uppercase font-bold text-[9px] min-w-[70px]">
                          [{log.sender}]
                        </span>
                        <span className={color}>{log.message}</span>
                      </div>
                    );
                  })}
                  {logs.length === 0 && (
                    <span className="text-zinc-500">Awaiting automation trace streams...</span>
                  )}
                </div>
              ) : (
                <div className="h-full">
                  {selectedDetection ? (
                    <div className="flex flex-col gap-2 text-cyan-400 text-[10px]">
                      <div><span className="text-zinc-500">Object Type:</span> <span className="font-bold text-white uppercase">{selectedDetection.class}</span></div>
                      <div><span className="text-zinc-500">Confidence Score:</span> <span className="font-bold text-white">{(selectedDetection.confidence * 100).toFixed(2)}% Match</span></div>
                      <div><span className="text-zinc-500">Bounding Box XYXY:</span> <span className="font-mono text-white text-[9px]">{JSON.stringify(selectedDetection.box)}</span></div>
                      {selectedDetection.polygon && (
                        <div>
                          <span className="text-zinc-500">Semantic Polygon Coordinates ({selectedDetection.polygon.length} points):</span>
                          <div className="max-h-[50px] overflow-y-auto no-scrollbar font-mono text-white text-[8px] mt-1 bg-white/[0.02] p-1.5 rounded-lg border border-white/[0.05] whitespace-pre-wrap">
                            {JSON.stringify(selectedDetection.polygon)}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center text-zinc-600 font-sans p-4">
                      <WrenchIcon className="w-6 h-6 mb-2 text-zinc-500" />
                      <h6 className="text-[11px] font-bold text-zinc-400">No Object Selected</h6>
                      <p className="text-[9px] mt-0.5">Click any segmented shape on the image canvas or sidebar list to inspect its vector metadata.</p>
                    </div>
                  )}
                </div>
              )}

            </div>

          </div>

        </section>

      </main>

      {/* ==========================================
          INFO FEATURES BANNER
          ========================================== */}
      <div className="sh-dark-card mt-6 p-8 rounded-2xl bg-zinc-950 border border-white/[0.04] grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-7xl mx-auto xl:col-span-12">
        <div className="flex flex-col gap-2.5">
          <GlobeIcon className="w-6 h-6 text-cyan-400" />
          <h4 className="font-mono text-sm uppercase tracking-wider font-bold text-white">Client-Bound Tesseract</h4>
          <p className="text-xs text-zinc-400 leading-relaxed font-sans">
            Browser-native parsing executing entirely inside your local V8 browser thread. Perfect data confidentiality.
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <BrainIcon className="w-6 h-6 text-purple-400" />
          <h4 className="font-mono text-sm uppercase tracking-wider font-bold text-white">Azure Foundry Vision-LLMs</h4>
          <p className="text-xs text-zinc-400 leading-relaxed font-sans">
            Multimodal analysis utilizing Azure Foundry Vision LLM (DeepSeek-V4.1-Flash) engines, parsing tables and complex hand-written layouts effortlessly.
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <CpuIcon className="w-6 h-6 text-emerald-400" />
          <h4 className="font-mono text-sm uppercase tracking-wider font-bold text-white">Real YOLOe Seg Models</h4>
          <p className="text-xs text-zinc-400 leading-relaxed font-sans">
            Spawns a real Python Ultralytics engine on the server to execute &apos;yoloe-11s-seg.pt&apos; model, returning precise shape polygons and masks.
          </p>
        </div>
      </div>

      {/* ==========================================
          FOOTER
          ========================================== */}
      <footer className="bg-cyber-sec border-t border-zinc-200 dark:border-white/[0.04] py-12 transition-colors duration-300 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center gap-6">
          <div className="flex items-center gap-3">
            <Image src="/icon.png" alt="Osama Alam Logo" width={32} height={32} className="w-8 h-8 object-contain rounded-full shadow-md border border-zinc-200 dark:border-white/[0.08]" />
            <span className="font-extrabold tracking-tight text-zinc-950 dark:text-white text-base">Osama Alam</span>
          </div>
          <p className="text-zinc-500 dark:text-zinc-400 text-xs font-mono max-w-md leading-relaxed">
            Multi-agent orchestration frameworks, self-correcting prompt systems, and premium high-performance Web3 architecture.
          </p>
          <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-600 border-t border-zinc-200 dark:border-white/[0.02] w-full pt-6 mt-4 flex flex-col sm:flex-row justify-between gap-4 items-center max-w-4xl">
            <span>© {new Date().getFullYear()} Osama Alam. All rights reserved. Operations Islamabad/Doha.</span>
            <span>Made with Next.js v16 & Tailwind v4. Secure compliance active.</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
