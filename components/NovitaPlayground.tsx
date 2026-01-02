
"use client";

import React, { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Loader2,
  Download,
  ChevronDown,
  ChevronRight,
  Sun,
  Moon,
  X,
  Maximize2,
  Upload,
  Palette,
  Wand2,
  Image as ImageIcon,
  Film,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ApiKeyDialog } from "@/components/ApiKeyDialog";
import { toast } from "@/hooks/use-toast";
import {
  NOVITA_MODELS,
  ASPECT_RATIOS,
  VIDEO_DURATIONS,
  QUALITY_LEVELS,
  WAN_2_2_RESOLUTIONS,
} from "@/lib/novita-config";
import { createNovitaTask, pollTaskResult, TaskType } from "@/lib/novita-client";
import { translations, Language } from "@/lib/i18n";

const AspectRatioIcon = ({ width, height }: { width: number; height: number }) => {
  const maxDim = 16;
  const ratio = width / height;
  let w, h;
  if (ratio > 1) {
    w = maxDim;
    h = maxDim / ratio;
  } else {
    h = maxDim;
    w = maxDim * ratio;
  }
  return (
    <div className="flex items-center justify-center w-6 h-6 mr-2">
      <div
        style={{ width: `${w}px`, height: `${h}px` }}
        className="border-2 border-current rounded-[1px] opacity-70"
      />
    </div>
  );
};

export function NovitaPlayground() {
  const { setTheme, theme } = useTheme();
  const [lang, setLang] = useState<Language>("en");
  const t = translations[lang];

  const [apiKey, setApiKey] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [generatedMedia, setGeneratedMedia] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TaskType>("txt2img");

  // Common Parameters
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [seed, setSeed] = useState<number>(-1);
  const [steps, setSteps] = useState(20);
  const [guidance, setGuidance] = useState(7.5);
  const [strength, setStrength] = useState(0.75);
  
  // Model Selection
  const [selectedModel, setSelectedModel] = useState("");

  // Image Specific
  const [width, setWidth] = useState(1024);
  const [height, setHeight] = useState(1024);
  const [aspectRatioLabel, setAspectRatioLabel] = useState("1:1");
  const [quality, setQuality] = useState("standard");
  const [inputImage, setInputImage] = useState<string | null>(null); // Base64 or URL
  const [inputType, setInputType] = useState<"url" | "upload">("url"); // New state for input type
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Video Specific
  const [videoDuration, setVideoDuration] = useState(5);
  // videoResolution removed, using width/height directly

  // LoRA
  const [loraModel, setLoraModel] = useState("");
  const [loraStrength, setLoraStrength] = useState(0.7);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Debug: Log available models to help find correct IDs
  useEffect(() => {
    console.log("State availableModels", availableModels);
  }, [availableModels]);

  useEffect(() => {
    if (!apiKey) return;
    
    const fetchModels = async () => {
      try {
        console.log("Fetching available models...");
        const response = await fetch("/api/proxy", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            targetUrl: "https://api.novita.ai/v3/model?filter.visibility=public",
            method: "GET",
          }),
        });
        const data = await response.json();
        console.log("Available Models Response:", data);
        if (data && data.models) {
             // eslint-disable-next-line @typescript-eslint/no-explicit-any
             const names = data.models.map((m: any) => ({ name: m.name, sd_name: m.sd_name, type: m.type }));
             console.log("Model Names:", names);
             setAvailableModels(names.map((n: { sd_name: string }) => n.sd_name));
        }
      } catch (e) {
        console.error("Failed to fetch models:", e);
      }
    };
    
    fetchModels();
  }, [apiKey]);

  useEffect(() => {
    const storedKey = localStorage.getItem("novita_api_key");
    if (storedKey) setApiKey(storedKey);
    
    // Set default model when tab changes
    setSelectedModel(NOVITA_MODELS[activeTab][0].id);
  }, [activeTab]);

  // Reset aspect ratio to 16:9 if current ratio is not supported by the selected model (Wan/Video)
  useEffect(() => {
    if ((selectedModel.includes("wan") || activeTab.includes("video")) && !["16:9", "9:16"].includes(aspectRatioLabel)) {
      setAspectRatioLabel("16:9");
    }
  }, [selectedModel, activeTab, aspectRatioLabel]);

  // Update default Steps and CFG based on model selection
  useEffect(() => {
    if (selectedModel.includes("z-image-turbo")) {
      setSteps(10);
      setGuidance(1.0);
    } else if (selectedModel.includes("wan")) {
      setSteps(30);
      setGuidance(5.0);
    } else if (selectedModel.includes("flux")) {
       if (selectedModel.includes("schnell")) {
          setSteps(4);
       } else {
          setSteps(20);
       }
       setGuidance(3.5);
    } else {
      setSteps(20);
      setGuidance(7.5);
    }
  }, [selectedModel]);

  const updateDimensions = (ratio: string, q: string, model: string) => {
    if (!model) return;
    const isWan22 = model.includes("wan2.2");
    
    if (isWan22) {
      const resolutions = WAN_2_2_RESOLUTIONS[q as keyof typeof WAN_2_2_RESOLUTIONS];
      const res = resolutions ? resolutions[ratio as keyof typeof resolutions] : null;
      
      if (res) {
        setWidth(res.width);
        setHeight(res.height);
      } else {
         // Fallback to standard
         const std = WAN_2_2_RESOLUTIONS.standard[ratio as keyof typeof WAN_2_2_RESOLUTIONS.standard];
         if (std) {
           setWidth(std.width);
           setHeight(std.height);
         }
      }
    } else {
      const r = ASPECT_RATIOS.find(ar => ar.label === ratio);
      if (r) {
        if (q === 'high') {
          setWidth(r.width * 2);
          setHeight(r.height * 2);
        } else {
          setWidth(r.width);
          setHeight(r.height);
        }
      }
    }
  };

  useEffect(() => {
    updateDimensions(aspectRatioLabel, quality, selectedModel);
  }, [selectedModel, activeTab, aspectRatioLabel, quality]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setInputImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDownload = async () => {
    if (!generatedMedia) return;
    try {
      const response = await fetch(generatedMedia);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `novita-gen-${Date.now()}.${activeTab.includes('video') ? 'mp4' : 'png'}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (e) {
      console.error("Download failed, falling back to new tab", e);
      window.open(generatedMedia, '_blank');
    }
  };

  const handleGenerate = async () => {
    if (!apiKey) {
      toast({
        title: t.errors.noKey,
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    setProgress(0);
    setGeneratedMedia(null);

    try {
      // Prepare LoRA
      const loras = loraModel
        ? [
            activeTab.includes("video")
              ? { path: loraModel, scale: loraStrength }
              : { model_name: loraModel, strength: loraStrength },
          ]
        : undefined;

      // Prepare Resolution
      const finalWidth = width;
      const finalHeight = height;

      // Base64 handling for img2img
      let imageParam = inputImage;
      if (activeTab === "img2img" && inputImage?.startsWith("data:image")) {
        // Strip prefix for Novita API if needed, but client usually handles raw base64 string
        // Novita docs say "base64 decoded content", usually implies the string without 'data:image/png;base64,'
        imageParam = inputImage.split(",")[1];
      }

      // Handle Wan model I2V upload logic
      const finalImageUrl = inputImage;
      if (activeTab === "img2video" && inputType === "upload" && selectedModel.includes("wan")) {
         // TODO: Implement file upload to server here
         // For now, if it's base64, it will likely fail in client unless we upload it
         if (inputImage?.startsWith("data:")) {
             // In a real app, you would:
             // 1. const formData = new FormData(); formData.append('file', file);
             // 2. const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData });
             // 3. const { url } = await uploadRes.json();
             // 4. finalImageUrl = url;
             
             // For now, warn user or let it fail gracefully in client check
             console.warn("Using local upload with Wan model - this requires backend upload implementation.");
         }
      }

      const { taskId, resultUrl: directUrl } = await createNovitaTask(
        activeTab,
        {
          model_name: selectedModel,
          prompt,
          negative_prompt: negativePrompt,
          width: finalWidth,
          height: finalHeight,
          steps,
          guidance_scale: guidance,
          strength,
          seed,
          image_base64: activeTab === "img2img" && imageParam && !imageParam.startsWith("http") ? imageParam : undefined,
          image_url: activeTab === "img2img" && imageParam && imageParam.startsWith("http") ? imageParam : 
                     (activeTab === "img2video" ? (finalImageUrl || undefined) : undefined),
          loras,
          duration: videoDuration,
        },
        apiKey
      );

      toast({
        title: "Task Submitted",
        description: `Task ID: ${taskId}`,
      });

      let resultUrl = directUrl;
      if (!resultUrl) {
        resultUrl = await pollTaskResult(taskId, apiKey, (p) => setProgress(p));
      }
      
      setGeneratedMedia(resultUrl || null);
      
      toast({
        title: "Generation Complete",
        description: "Your media is ready.",
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
      toast({
        title: t.errors.failed,
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background text-foreground transition-colors duration-300">
      
      <div className="flex flex-1 flex-col md:flex-row h-full overflow-hidden">
        {/* Fullscreen Preview Overlay */}
        {previewImage && (
          <div 
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md animate-in fade-in duration-200"
            onClick={() => setPreviewImage(null)}
          >
            <div className="relative w-full h-full flex items-center justify-center p-4">
               <img 
                 src={previewImage} 
                 className="max-w-full max-h-full object-contain shadow-2xl rounded-sm select-none"
                 onClick={(e) => e.stopPropagation()} // Prevent closing when clicking image
                 alt="Preview"
               />
               <button 
                 onClick={() => setPreviewImage(null)}
                 className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-full hover:bg-white/20 transition-colors"
               >
                 <X className="w-6 h-6" />
               </button>
            </div>
          </div>
        )}

        {/* Sidebar - Widened to w-96 (24rem) for better usability */}
        <div className="w-full md:w-96 border-r bg-muted/30 flex flex-col h-full shadow-inner relative flex-shrink-0">
          <div className="flex-1 overflow-y-auto scrollbar-hide p-6 pb-32">
            <div className="space-y-6">
            <Tabs
              defaultValue="txt2img"
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as TaskType)}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2 h-auto gap-2 mb-6">
                <TabsTrigger value="txt2img" className="py-2">{t.tabs.txt2img}</TabsTrigger>
                <TabsTrigger value="img2img" className="py-2">{t.tabs.img2img}</TabsTrigger>
                <TabsTrigger value="txt2video" className="py-2">{t.tabs.txt2video}</TabsTrigger>
                <TabsTrigger value="img2video" className="py-2">{t.tabs.img2video}</TabsTrigger>
              </TabsList>

              <div className="space-y-5">
                {/* Model Selection */}
                <div className="space-y-2">
                  <Label>{t.model}</Label>
                  <Select value={selectedModel} onValueChange={setSelectedModel}>
                    <SelectTrigger>
                      <SelectValue placeholder={t.placeholders.selectModel} />
                    </SelectTrigger>
                    <SelectContent>
                      {NOVITA_MODELS[activeTab]?.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                {/* Image Input for Img2... */}
                {(activeTab === "img2img" || activeTab === "img2video") && (
                  <div className="space-y-2 border-t pt-4 border-dashed">
                    <Label>{t.imageInput}</Label>

                    {/* Tabs for URL vs Upload - Now applied to both Img2Img and Img2Video */}
                    <Tabs value={inputType} onValueChange={(v) => setInputType(v as "url" | "upload")} className="w-full">
                         <TabsList className="grid w-full grid-cols-2 mb-2">
                            <TabsTrigger value="url">{t.inputMethods.url}</TabsTrigger>
                            <TabsTrigger value="upload">{t.inputMethods.upload}</TabsTrigger>
                         </TabsList>
                         
                         <TabsContent value="url" className="mt-0">
                             <div className="mb-4 p-3 bg-muted/30 rounded-md border">
                                 <Label className="text-xs font-semibold mb-2 block">Image URL</Label>
                                 <Input 
                                    placeholder="https://example.com/image.jpg" 
                                    value={inputImage && !inputImage.startsWith("data:") ? inputImage : ""}
                                    onChange={(e) => {
                                      setInputImage(e.target.value);
                                    }}
                                    className="mb-2"
                                 />
                                 {inputImage && !inputImage.startsWith("data:") && (
                                   <div className="relative mt-2 rounded-md overflow-hidden border bg-muted/50 h-32 flex items-center justify-center">
                                     <img 
                                       src={inputImage} 
                                       alt="Preview" 
                                       className="max-h-full max-w-full object-contain"
                                       onError={(e) => {
                                         // Hide broken images to avoid ugly UI
                                         (e.target as HTMLImageElement).style.display = 'none';
                                       }}
                                       onLoad={(e) => {
                                         (e.target as HTMLImageElement).style.display = 'block';
                                       }}
                                     />
                                   </div>
                                 )}
                             </div>
                         </TabsContent>
                         
                         <TabsContent value="upload" className="mt-0">
                             <div>
                                  <input 
                                    type="file" 
                                    accept="image/*" 
                                    className="hidden" 
                                    ref={fileInputRef}
                                    onChange={handleFileChange}
                                  />
                                  
                                  {!inputImage || !inputImage.startsWith("data:") ? (
                                    <div 
                                      onClick={() => fileInputRef.current?.click()}
                                      className="flex flex-col items-center justify-center h-24 w-full rounded-md border border-dashed bg-muted/20 hover:bg-muted/40 hover:border-primary/50 transition-all cursor-pointer"
                                    >
                                      <Upload className="w-6 h-6 text-muted-foreground mb-1" />
                                      <span className="text-xs text-muted-foreground font-medium">{t.uploadPlaceholder}</span>
                                    </div>
                                  ) : (
                                    <div className="relative group flex justify-center bg-muted/40 rounded-md border border-dashed overflow-hidden">
                                      <img
                                        src={inputImage}
                                        alt="Preview"
                                        className="h-32 w-auto max-w-full object-contain cursor-zoom-in hover:opacity-90 transition-opacity p-1"
                                        onClick={() => setPreviewImage(inputImage)}
                                      />
                                      <button 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setInputImage(null);
                                          if (fileInputRef.current) fileInputRef.current.value = "";
                                        }}
                                        className="absolute top-2 right-2 p-1.5 bg-red-500/80 hover:bg-red-600 text-white rounded-full shadow-sm transition-all opacity-0 group-hover:opacity-100"
                                      >
                                         <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                             </div>
                         </TabsContent>
                      </Tabs>
                  </div>
                )}
                
                {/* Prompt */}
                <div className="space-y-2">
                  <Label>{t.prompt}</Label>
                  <Textarea
                    placeholder={t.placeholders.prompt}
                    className="h-28 resize-none text-base"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                  />
                </div>

                {/* Negative Prompt */}
                <div className="space-y-2">
                  <Label>{t.negativePrompt}</Label>
                  <Input
                    placeholder={t.placeholders.negativePrompt}
                    value={negativePrompt}
                    onChange={(e) => setNegativePrompt(e.target.value)}
                  />
                </div>


                {/* Resolution & Quality & Duration */}
                <div className="space-y-4 border-t pt-4 border-dashed">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t.aspectRatio}</Label>
                      <Select
                        value={aspectRatioLabel}
                        onValueChange={setAspectRatioLabel}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select ratio" />
                        </SelectTrigger>
                        <SelectContent>
                          {ASPECT_RATIOS.filter(r => {
                            if (selectedModel.includes("wan") || activeTab.includes("video")) {
                              return ["16:9", "9:16"].includes(r.label);
                            }
                            return true;
                          }).map((r) => (
                            <SelectItem key={r.label} value={r.label}>
                              <div className="flex items-center">
                                <AspectRatioIcon width={r.width} height={r.height} />
                                <span>{r.label}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>{t.quality}</Label>
                      <Select
                        value={quality}
                        onValueChange={setQuality}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select quality" />
                        </SelectTrigger>
                        <SelectContent>
                          {QUALITY_LEVELS.map((q) => (
                            <SelectItem key={q.value} value={q.value}>
                              {q.value === 'standard' ? t.qualityStandard : t.qualityHigh}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {activeTab.includes("video") && (
                    <div className="space-y-2">
                      <Label>{t.videoDuration}</Label>
                      <div className="flex gap-2">
                        {VIDEO_DURATIONS.map((d) => (
                          <Button
                            key={d}
                            variant={videoDuration === d ? "default" : "outline"}
                            size="sm"
                            onClick={() => setVideoDuration(d)}
                            className="flex-1"
                          >
                            {d}s
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Advanced Settings (Steps, Guidance, Seed) - Collapsible */}
                <Collapsible
                  open={isAdvancedOpen}
                  onOpenChange={setIsAdvancedOpen}
                  className="border-t pt-4"
                >
                  <CollapsibleTrigger asChild>
                     <Button variant="ghost" className="flex w-full justify-between p-0 h-auto font-medium hover:bg-transparent">
                        <Label className="cursor-pointer">{t.settings}</Label>
                        {isAdvancedOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-5 pt-4">
                     {/* LoRA Section (Only for Txt2Img or Video) - Nested Collapsible or just Content */}
                    {(activeTab === "txt2img" || activeTab.includes("video")) && (
                      <div className="space-y-3 border-b border-dashed pb-4 mb-4">
                         <div className="flex items-center justify-between">
                            <Label>{t.lora}</Label>
                         </div>
                        <Input
                          placeholder={t.placeholders.enterLora}
                          value={loraModel}
                          onChange={(e) => setLoraModel(e.target.value)}
                        />
                        {loraModel && (
                          <div className="space-y-2 pt-2 bg-muted/50 p-3 rounded-lg">
                            <div className="flex justify-between text-xs font-medium">
                              <span>{t.loraWeight}</span>
                              <span>{loraStrength}</span>
                            </div>
                            <Slider
                              value={[loraStrength]}
                              min={0.1}
                              max={1.0}
                              step={0.1}
                              onValueChange={(v) => setLoraStrength(v[0])}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <Label>{t.steps}</Label>
                        <span className="text-muted-foreground">{steps}</span>
                      </div>
                      <Slider
                        value={[steps]}
                        min={1}
                        max={50}
                        step={1}
                        onValueChange={(v) => setSteps(v[0])}
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <Label>{t.guidance}</Label>
                        <span className="text-muted-foreground">{guidance}</span>
                      </div>
                      <Slider
                        value={[guidance]}
                        min={1}
                        max={20}
                        step={0.5}
                        onValueChange={(v) => setGuidance(v[0])}
                      />
                    </div>
                    {activeTab === "img2img" && (
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <Label>Denoising Strength</Label>
                          <span className="text-muted-foreground">{strength}</span>
                        </div>
                        <Slider
                          value={[strength]}
                          min={0.1}
                          max={1.0}
                          step={0.05}
                          onValueChange={(v) => setStrength(v[0])}
                        />
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label>{t.seed}</Label>
                      <Input
                        type="number"
                        value={seed}
                        onChange={(e) => setSeed(Number(e.target.value))}
                        placeholder="-1 for random"
                      />
                    </div>
                  </CollapsibleContent>
                </Collapsible>
                
              </div>
            </Tabs>
          </div>
          </div>

          {/* Generate Button - Absolutely Positioned Overlay */}
          <div className="absolute bottom-0 left-0 w-full p-6 bg-background/80 backdrop-blur-md border-t z-50 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
            <Button
              onClick={handleGenerate}
              disabled={loading || !prompt}
              className="w-full h-12 text-lg font-semibold shadow-lg hover:shadow-xl transition-all"
              size="lg"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  {t.generating}
                </>
              ) : (
                t.generate
              )}
            </Button>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 h-full bg-muted/10 p-4 md:p-8 flex flex-col items-center justify-center relative overflow-hidden">
          {/* Top Right Controls: Logo, Title, Language, Settings */}
          <div className="absolute top-6 right-6 flex items-center gap-4 z-50 bg-background/50 backdrop-blur-sm p-2 rounded-full border shadow-sm">
             <div className="flex items-center gap-2 px-2">
               <span className="font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-blue-600 hidden sm:inline-block">
                 {t.title}
               </span>
             </div>
             <div className="h-4 w-px bg-border"></div>
             <button
               onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}
               className="px-3 py-1.5 rounded-full text-sm font-medium bg-secondary hover:bg-secondary/80 transition-colors"
             >
               {lang === 'en' ? '中文' : 'English'}
             </button>
             <button
               onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
               className="px-3 py-1.5 rounded-full text-sm font-medium bg-secondary hover:bg-secondary/80 transition-colors flex items-center gap-1"
             >
               {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
               {theme === 'dark' ? 'Light' : 'Dark'}
             </button>
             <ApiKeyDialog lang={lang} onKeyChange={setApiKey} />
          </div>

          {loading ? (
            <div className="text-center space-y-6 animate-in fade-in zoom-in duration-500">
              <div className="relative">
                <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full"></div>
                <Loader2 className="h-16 w-16 animate-spin mx-auto text-primary relative z-10" />
              </div>
              <h3 className="text-2xl font-medium">{t.processing}</h3>
              <div className="w-80 mx-auto">
                 <Progress value={progress} className="h-2" />
              </div>
              <p className="text-muted-foreground text-sm">
                Novita AI is crafting your masterpiece...
              </p>
            </div>
          ) : generatedMedia ? (
            <div className="space-y-6 max-w-5xl w-full flex flex-col items-center animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="relative w-full flex justify-center group">
                  {activeTab.includes("video") ? (
                    <video
                      src={generatedMedia}
                      controls
                      autoPlay
                      loop
                      className="w-auto h-auto max-w-full max-h-[75vh] rounded-lg shadow-2xl"
                    />
                  ) : (
                    <div className="relative cursor-zoom-in" onClick={() => setPreviewImage(generatedMedia)}>
                      <img
                        src={generatedMedia}
                        alt="Generated"
                        className="w-auto h-auto max-w-full max-h-[75vh] rounded-lg shadow-2xl transition-transform hover:scale-[1.01]"
                      />
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 p-1 rounded text-white pointer-events-none">
                         <Maximize2 className="w-4 h-4" />
                      </div>
                    </div>
                  )}
              </div>
              <div className="flex justify-center">
                <Button 
                  variant="default" 
                  size="lg" 
                  className="shadow-lg" 
                  onClick={handleDownload}
                >
                  <Download className="mr-2 h-5 w-5" />
                  {t.download}
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center text-muted-foreground space-y-6 max-w-lg flex flex-col items-center">
              {/* Artistic Totem */}
              <div className="relative w-32 h-32 flex items-center justify-center mb-2">
                <div className="absolute inset-0 bg-gradient-to-tr from-primary/10 to-blue-500/10 rounded-full blur-2xl animate-pulse" />
                
                <div className="relative grid grid-cols-2 gap-3 p-4">
                  <div className="bg-background/80 p-3 rounded-2xl shadow-sm ring-1 ring-border/50 transform -rotate-6 hover:rotate-0 transition-transform duration-500">
                    <Palette className="w-8 h-8 text-pink-500/80" />
                  </div>
                  <div className="bg-background/80 p-3 rounded-2xl shadow-sm ring-1 ring-border/50 transform rotate-6 hover:rotate-0 transition-transform duration-500 mt-2">
                    <Wand2 className="w-8 h-8 text-purple-500/80" />
                  </div>
                  <div className="bg-background/80 p-3 rounded-2xl shadow-sm ring-1 ring-border/50 transform rotate-6 hover:rotate-0 transition-transform duration-500 -mt-2">
                    <ImageIcon className="w-8 h-8 text-blue-500/80" />
                  </div>
                  <div className="bg-background/80 p-3 rounded-2xl shadow-sm ring-1 ring-border/50 transform -rotate-6 hover:rotate-0 transition-transform duration-500">
                    <Film className="w-8 h-8 text-orange-500/80" />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-blue-600 tracking-tight">
                  {t.title}
                </h2>
                <p className="text-lg font-medium text-muted-foreground/80">
                  {t.emptyStateSubtitle}
                </p>
              </div>
            </div>
          )}

          <div className="absolute bottom-4 text-xs text-muted-foreground opacity-50 select-none">
            {t.footer}
          </div>
        </div>
      </div>
    </div>
  );
}
