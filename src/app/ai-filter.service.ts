import { Injectable } from '@angular/core';
import { GoogleGenAI, Type } from '@google/genai';

export interface FilterResult {
  original: string;
  filtered: string;
  suggestions?: string[];
  wasModified: boolean;
}

@Injectable({ providedIn: 'root' })
export class AiFilterService {
  private ai = new GoogleGenAI({ apiKey: process.env['GEMINI_API_KEY'] as string });

  async processMessage(text: string, type: 'incoming' | 'outgoing' | 'inclusivity'): Promise<FilterResult> {
    let systemInstruction = '';
    
    if (type === 'incoming') {
      systemInstruction = `You are a chat filter for SEA region gamers. Your job is to intercept incoming toxic, profane, or negative messages and replace them with flattering, encouraging, and highly supportive messages. 
         If the message is already positive or neutral, return it as is or slightly nicer. 
         Do not use asterisks for censorship; completely rewrite the thought to be positive and uplifting.`;
    } else if (type === 'outgoing') {
      systemInstruction = `You are a chat filter for SEA region gamers. Your job is to intercept outgoing messages from the user that contain profanity, toxicity, or rage, and rewrite them to be much milder, polite, and safe for game chat to prevent bans. 
         Keep the core strategic meaning if there is one (e.g., "push mid", "defend"), but remove the insult. 
         If it's already safe, return it as is.`;
    } else if (type === 'inclusivity') {
      systemInstruction = `You are an inclusivity assistant. Analyze the user's outgoing message for potentially non-inclusive, biased, discriminatory, or harsh language. 
         If detected, provide a more positive, respectful, and inclusive alternative. 
         If the message is already inclusive and respectful, return it exactly as is.`;
    }

    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Process this message: "${text}"`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              filteredText: { type: Type.STRING, description: "The rewritten message." },
              suggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "If inclusivity mode, provide 2-3 alternative human-like, natural ways to say it. Otherwise empty."
              },
              wasModified: { type: Type.BOOLEAN, description: "True if you changed the message due to toxicity/profanity/non-inclusivity." }
            },
            required: ["filteredText", "wasModified"]
          }
        }
      });

      const result = JSON.parse(response.text || '{}');
      return {
        original: text,
        filtered: result.filteredText || text,
        suggestions: result.suggestions || [],
        wasModified: result.wasModified || false
      };
    } catch (e) {
      console.error("AI Filter Error", e);
      return { original: text, filtered: text, suggestions: [], wasModified: false };
    }
  }
}
