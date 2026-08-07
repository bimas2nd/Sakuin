import OpenAI from "openai";

type AIProvider = "groq" | "openai" | "custom" | "ollama";

export interface AIProviderConfig {
  baseURL: string | undefined;
  apiKey: string;
  chatModel: string;
  visionModel: string;
  label: string;
  needsKey: boolean;
}

function ollamaConfig(): AIProviderConfig {
  return {
    baseURL: process.env.OLLAMA_BASE_URL || "http://localhost:11434/v1",
    apiKey: "ollama",
    chatModel: process.env.OLLAMA_CHAT_MODEL || "qwen3:4b-instruct",
    visionModel: process.env.OLLAMA_VISION_MODEL || "qwen2.5vl:7b",
    label: "Ollama (lokal)",
    needsKey: false,
  };
}

function resolveProvider(): AIProviderConfig {
  const provider = (process.env.AI_PROVIDER || "groq").toLowerCase() as AIProvider;
  const apiKey = process.env.AI_API_KEY || "";
  const customChat = process.env.AI_CHAT_MODEL || "gpt-4o-mini";

  switch (provider) {
    case "ollama":
      return ollamaConfig();
    case "openai":
      if (!apiKey) return ollamaConfig();
      return {
        baseURL: undefined,
        apiKey,
        chatModel: process.env.AI_CHAT_MODEL || "gpt-4o-mini",
        visionModel: process.env.AI_VISION_MODEL || "gpt-4o-mini",
        label: "OpenAI",
        needsKey: true,
      };
    case "custom": {
      if (!apiKey) return ollamaConfig();
      const baseURL = process.env.AI_BASE_URL;
      if (!baseURL) return ollamaConfig();
      return {
        baseURL,
        apiKey,
        chatModel: process.env.AI_CHAT_MODEL || customChat,
        visionModel: process.env.AI_VISION_MODEL || customChat,
        label: "Custom API",
        needsKey: true,
      };
    }
    case "groq":
    default:
      if (!apiKey) return ollamaConfig();
      return {
        baseURL: "https://api.groq.com/openai/v1",
        apiKey,
        chatModel: process.env.AI_CHAT_MODEL || "llama-3.1-8b-instant",
        visionModel: process.env.AI_VISION_MODEL || "llama-3.2-11b-vision-preview",
        label: "Groq",
        needsKey: true,
      };
  }
}

export const AI_CONFIG: AIProviderConfig = resolveProvider();

export const ai = new OpenAI({
  baseURL: AI_CONFIG.baseURL,
  apiKey: AI_CONFIG.apiKey,
});

export const AI_CHAT_MODEL = AI_CONFIG.chatModel;
export const AI_VISION_MODEL = AI_CONFIG.visionModel;
export const GROQ_CHAT_MODEL = process.env.AI_CHAT_MODEL || "llama-3.1-8b-instant";
export const GROQ_VISION_MODEL = process.env.AI_VISION_MODEL || "llama-3.2-11b-vision-preview";
export const AI_PROVIDER_LABEL = AI_CONFIG.label;
export const AI_IS_LOCAL = AI_CONFIG.label === "Ollama (lokal)";
