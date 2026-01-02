/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/ban-ts-comment */

// Removing unused import
const BASE_URL = "https://api.novita.ai/v3/async";

export type TaskType = "txt2img" | "img2img" | "txt2video" | "img2video";

export interface NovitaTaskParams {
  model_name: string;
  prompt: string;
  negative_prompt?: string;
  width?: number;
  height?: number;
  steps?: number;
  guidance_scale?: number;
  seed?: number;
  strength?: number; // Denoising strength for img2img
  image_base64?: string; // For img2img
  image_url?: string; // For img2video
  loras?: Array<{ model_name: string; strength: number } | { path: string; scale: number }>;
  duration?: number; // For video
}

export interface TaskResponse {
  task_id: string;
}

export interface TaskResult {
  task: {
    task_id: string;
    status: "QUEUED" | "PROCESSING" | "SUCCEEDED" | "FAILED";
    progress_percent?: number;
  };
  images?: Array<{ image_url: string; image_type: string; image_base64?: string }>;
  videos?: Array<{ video_url: string; video_type: string }>;
}

export const createNovitaTask = async (
  type: TaskType,
  params: NovitaTaskParams,
  apiKey: string
): Promise<{ taskId: string; resultUrl?: string }> => {
  let endpoint = "";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let body: any = {};

  // Construct request body based on type
  switch (type) {
    case "txt2img":
      if (params.model_name.includes("z-image-turbo")) {
        // Use dedicated endpoint for Z-Image Turbo
        // Docs: https://novita.ai/docs/api-reference/model-apis-z-image-turbo-lora
        endpoint = "/z-image-turbo-lora";
        body = {
          prompt: params.prompt,
          seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
          size: `${params.width || 1024}*${params.height || 1024}`,
          loras: params.loras?.map((l: any) => ({
            path: l.path || l.model_name,
            scale: l.strength || l.scale || 1.0
          })) || [],
        };
      } else if (params.model_name === "hunyuan-image-3") {
        // Hunyuan Image 3 (Tencent)
        // Docs: https://novita.ai/docs/api-reference/model-apis-hunyuan-image-3
        endpoint = "/hunyuan-image-3";
        body = {
          prompt: params.prompt,
          seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
          size: `${params.width || 1024}*${params.height || 1024}`,
        };
      } else if (params.model_name.includes("flux")) {
         // Flux.1 Dev / Schnell
         // Using dedicated endpoints based on model name
         endpoint = params.model_name.includes("schnell") ? "/flux-1-schnell" : "/flux-1-dev";
         body = {
            prompt: params.prompt,
            width: params.width || 1024,
            height: params.height || 1024,
            steps: params.steps || (params.model_name.includes("schnell") ? 4 : 20),
            seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
            image_num: 1,
            response_image_type: "png",
            guidance_scale: params.guidance_scale || 3.5,
         };
      } else {
        // Fallback for SDXL or other future models
        endpoint = "/txt2img";
        body = {
          extra: {
            response_image_type: "png",
            enable_nsfw_detection: false,
          },
          request: {
            model_name: params.model_name,
            prompt: params.prompt,
            negative_prompt: params.negative_prompt,
            width: params.width || 1024,
            height: params.height || 1024,
            image_num: 1,
            steps: params.steps || 30,
            guidance_scale: params.guidance_scale || 7,
            seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
            sampler_name: "Euler a",
          },
        };
      }

      break;
    case "img2img":
      if (params.model_name.includes("flux")) {
        // Flux.1 Dev Img2Img
        // Using dedicated endpoint
        endpoint = "/flux-1-dev";
        body = {
          prompt: params.prompt,
          image_base64: params.image_base64,
          image_url: params.image_url,
          strength: params.strength || 0.75,
          width: params.width || 1024,
          height: params.height || 1024,
          steps: params.steps || 20,
          seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
          image_num: 1,
          response_image_type: "png",
          guidance_scale: params.guidance_scale || 3.5,
        };
      } else if (params.model_name === "qwen-image-edit") {
        // Qwen Image Edit
        endpoint = "/qwen-image-edit";
        body = {
          prompt: params.prompt,
          image: params.image_base64 || params.image_url,
          seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
          output_format: "png",
        };
      } else if (params.model_name.startsWith("wan")) {
         // Redirect to I2V logic
         endpoint = params.model_name.startsWith("wan2.2") ? "/wan-2.2-i2v" : "/wan-i2v";
         
         if (params.model_name.startsWith("wan2.2")) {
            // Helper for Wan 2.2 I2V resolution enum
            const getWan22I2VResolution = (w?: number, h?: number): string => {
               if (!w || !h) return "720P";
               const maxDim = Math.max(w, h);
               if (maxDim <= 832) return "480P";
               if (maxDim <= 1280) return "720P";
               return "1080P";
            };
            
            body = {
              input: {
                prompt: params.prompt,
                negative_prompt: params.negative_prompt,
                img_url: params.image_url || params.image_base64, 
              },
              parameters: {
                resolution: getWan22I2VResolution(params.width, params.height),
                duration: params.duration || 5,
                seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
                prompt_extend: true,
              },
            };
         } else {
             // Wan 2.1 I2V structure
             body = {
              prompt: params.prompt,
              image_url: params.image_url || params.image_base64,
              width: params.width || 1280,
              height: params.height || 720,
              steps: params.steps || 30,
              guidance_scale: params.guidance_scale || 5,
              seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
            };
         }
      } else {
        endpoint = "/img2img";
        body = {
        extra: {
          response_image_type: "png",
        },
        request: {
          model_name: params.model_name,
          prompt: params.prompt,
          negative_prompt: params.negative_prompt,
          sampler_name: "Euler a",
          image_base64: params.image_base64,
          width: params.width,
          height: params.height,
          image_num: 1,
          steps: params.steps,
          guidance_scale: params.guidance_scale,
          seed: params.seed || -1,
        }
      };
    }
      break;
    case "txt2video":
      if (params.model_name.startsWith("wan2.2")) {
        endpoint = "/wan-2.2-t2v";
        body = {
          input: {
            prompt: params.prompt,
            negative_prompt: params.negative_prompt,
          },
          parameters: {
            size: `${params.width || 1280}*${params.height || 720}`,
            duration: params.duration || 5,
            seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
            prompt_extend: true,
             // eslint-disable-next-line @typescript-eslint/no-explicit-any
             loras: params.loras?.map((l: any) => ({
               path: l.path || l.model_name,
               scale: l.scale || l.strength || 1.0,
             })),
          },
        };
      } else {
        // Wan 2.1 T2V
        endpoint = "/wan-t2v";
        body = {
          // model_name removed
          prompt: params.prompt,
          negative_prompt: params.negative_prompt,
          width: params.width || 1280,
          height: params.height || 720,
          steps: params.steps || 30,
          guidance_scale: params.guidance_scale || 5,
          seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          loras: params.loras?.map((l: any) => ({
            path: l.path || l.model_name,
            scale: l.scale || l.strength || 1.0,
          })),
        };
      }
      break;
    case "img2video":
        if (params.model_name.startsWith("wan2.2")) {
        endpoint = "/wan-2.2-i2v";
        // Check for valid URL
        if (!params.image_url || !params.image_url.startsWith("http")) {
           throw new Error("Wan 2.2 I2V requires a public image URL (http/https). Local image upload (Base64) is not supported.");
        }
        
        // Helper to determine resolution string
        const getWan22I2VResolution = (w?: number, h?: number): string => {
           if (!w || !h) return "720P";
           const maxDim = Math.max(w, h);
           if (maxDim <= 832) return "480P";
           if (maxDim <= 1280) return "720P";
           return "1080P";
        };
        body = {
          input: {
            prompt: params.prompt,
            negative_prompt: params.negative_prompt,
            img_url: params.image_url,
          },
          parameters: {
            resolution: getWan22I2VResolution(params.width, params.height),
            duration: params.duration || 5,
            seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
            prompt_extend: true,
             // eslint-disable-next-line @typescript-eslint/no-explicit-any
             loras: params.loras?.map((l: any) => ({
              path: l.path || l.model_name,
              scale: l.scale || l.strength || 1.0,
            })),
          },
        };
      } else {
        // Wan 2.1 I2V
        endpoint = "/wan-i2v";
        if (!params.image_url || !params.image_url.startsWith("http")) {
           throw new Error("Wan 2.1 I2V requires a public image URL (http/https). Local image upload (Base64) is not supported.");
        }

        body = {
          prompt: params.prompt,
          image_url: params.image_url,
          width: params.width || 1280,
          height: params.height || 720,
          steps: params.steps || 30,
          guidance_scale: params.guidance_scale || 5,
          seed: params.seed && params.seed !== -1 ? params.seed : Math.floor(Math.random() * 2147483647),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          loras: params.loras?.map((l: any) => ({
            path: l.path || l.model_name,
            scale: l.scale || l.strength || 1.0,
          })),
        };
      }
      break;
  }

  try {
    const targetUrl = `${BASE_URL}${endpoint}`;
    
    // Use internal proxy to avoid CORS
    const response = await fetch("/api/proxy", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        targetUrl,
        method: "POST",
        body,
      }),
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = await response.json();

    if (!response.ok) {
       console.error("API Error Response:", JSON.stringify(data, null, 2));
       throw new Error(`API Error: ${data.code || response.status} - ${data.message || data.reason || 'Unknown error'}`);
    }

    console.log("Create Task Response:", JSON.stringify(data, null, 2));

    // Handle sync response (Z-Image Turbo, Flux Schnell, etc.)
    // Some endpoints might return images immediately
    if (data.images && data.images.length > 0) {
       return {
         taskId: data.task?.task_id || "sync-task",
         // eslint-disable-next-line @typescript-eslint/no-explicit-any
         resultUrl: data.images[0].image_url || (data.images[0] as any).url
       };
    }
    
    return { taskId: data.task_id || data.task?.task_id };
  } catch (error) {
    console.error("Novita API Error:", error);
    throw error;
  }
};

export const pollTaskResult = async (
  taskId: string,
  apiKey: string,
  onProgress?: (percent: number) => void
): Promise<string> => {
  const pollInterval = 1000;
  const maxAttempts = 600; // 10 minutes timeout for video generation
  let lastData: any = null;

  for (let i = 0; i < maxAttempts; i++) {
    try {
      const response = await fetch("/api/proxy", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetUrl: `${BASE_URL}/task-result?task_id=${taskId}`,
          method: "GET",
        }),
      });

      if (!response.ok) {
        throw new Error(`Polling Error: ${response.status}`);
      }

      const data: TaskResult = await response.json();
      lastData = data;
      const anyData: any = data as any;
      const status = (data.task && data.task.status) ? data.task.status : anyData.status;

      // Log status to console for user to see
      console.log(`Polling attempt ${i+1}/${maxAttempts}: Status=${status}`, data);

      if (status === "SUCCEEDED" || status === "COMPLETED" || status === "FINISHED" || status === "SUCCESS" || status === "TASK_STATUS_SUCCEED") {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const d: any = data as any;
        
        // Check for standard image_url in images array
        if (data.images && data.images.length > 0) {
            if (data.images[0].image_url) return data.images[0].image_url;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            if ((data.images[0] as any).url) return (data.images[0] as any).url;
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
             // @ts-ignore
            if (data.images[0].image_base64) return `data:image/png;base64,${data.images[0].image_base64}`;
        }

        // Check for videos
        if (data.videos && data.videos.length > 0) {
            if (data.videos[0].video_url) return data.videos[0].video_url;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            if ((data.videos[0] as any).url) return (data.videos[0] as any).url;
        }

        // Check for top-level fields
        if (d.image_url) return d.image_url;
        if (d.video_url) return d.video_url;
        if (d.output_url) return d.output_url;
        if (d.result_url) return d.result_url;

        // Check for nested result object
        if (d.result) {
            if (d.result.images && d.result.images.length > 0) {
                 if (d.result.images[0].url) return d.result.images[0].url;
                 if (d.result.images[0].image_url) return d.result.images[0].image_url;
            }
            if (d.result.videos && d.result.videos.length > 0) {
                 if (d.result.videos[0].url) return d.result.videos[0].url;
                 if (d.result.videos[0].video_url) return d.result.videos[0].video_url;
            }
        }

        throw new Error("Task succeeded but no output found. Check console for full response.");
      } else if (status === "FAILED" || status === "TASK_STATUS_FAILED") {
        throw new Error(`Task failed. Reason: ${JSON.stringify(data)}`);
      }

      await new Promise((resolve) => setTimeout(resolve, pollInterval));
    } catch (error) {
      console.error("Polling error:", error);
      throw error;
    }
  }
  throw new Error(`Task timed out. Last Status: ${JSON.stringify(lastData)}`);
};
