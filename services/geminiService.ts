import { GoogleGenAI, Type, Schema } from "@google/genai";
import { SymptomAnalysis, MedicationInfo, VoiceLog } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

// --- Schemas ---

const symptomSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    category: { type: Type.STRING, description: "Category of the visible concern (e.g., Skin Irritation, Allergic Reaction, External Injury)." },
    severity: { type: Type.STRING, enum: ['Mild', 'Moderate', 'Severe', 'Critical'] },
    description: { type: Type.STRING, description: "A non-diagnostic, visual description of the symptoms observed." },
    recommendation: { type: Type.STRING, description: "Safe next steps (e.g., 'Monitor for changes', 'Clean area', 'Consult a doctor immediately')." },
    possibleRemedies: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING },
      description: "A list of common Over-The-Counter (OTC) medications or home remedies that are typically used for these visual symptoms (e.g., 'Hydrocortisone cream', 'Ice pack', 'Antihistamine'). Do NOT list prescription drugs." 
    }
  },
  required: ["category", "severity", "description", "recommendation", "possibleRemedies"]
};

// We reuse MedicationInfo structure but prompt it to handle food/meds generally
const labelSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: "Name of the medication or food product." },
    dosage: { type: Type.STRING, description: "Dosage (for meds) or Serving Size/Key Nutritional Content (for food)." },
    instructions: { type: Type.STRING, description: "Usage instructions or Preparation/Storage info." },
    warnings: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING },
      description: "Side effects, drug interactions, or allergens." 
    }
  },
  required: ["name", "dosage", "instructions", "warnings"]
};

const voiceLogSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    transcript: { type: Type.STRING, description: "Verbatim transcript of the user's speech." },
    extractedSymptoms: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING },
      description: "List of specific symptoms mentioned." 
    },
    mood: { type: Type.STRING, description: "Inferred emotional state (e.g., Anxious, Fatigue, Optimistic)." },
    psychologicalInsights: { type: Type.STRING, description: "A deep, empathetic analysis of the user's underlying psychological state based on their tone, hesitation, and word choice. Look for signs of stress, burnout, or resilience." },
    copingStrategies: { 
        type: Type.ARRAY, 
        items: { type: Type.STRING }, 
        description: "3 specific, scientifically-backed psychological recommendations (e.g., specific breathing techniques, cognitive reframing, grounding exercises) tailored to the analyzed mood." 
    }
  },
  required: ["transcript", "extractedSymptoms", "mood", "psychologicalInsights", "copingStrategies"]
};

// --- API Calls ---

export const analyzeSymptomImage = async (base64Image: string, mimeType: string): Promise<SymptomAnalysis> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash", 
      contents: {
        parts: [
          { inlineData: { mimeType, data: base64Image } },
          { text: "You are HealthLens, a supportive health assistant. Analyze this image to categorize possible health concerns. Do NOT provide a definitive medical diagnosis. Instead, identify visual patterns (like redness, swelling, etc.), estimate severity/urgency, and provide safe, general guidance. ALSO, suggest common Over-The-Counter (OTC) medications or home remedies that are traditionally used for such symptoms." }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: symptomSchema,
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    return JSON.parse(text) as SymptomAnalysis;
  } catch (error) {
    console.error("Symptom Analysis Error:", error);
    throw error;
  }
};

export const scanMedication = async (base64Image: string, mimeType: string): Promise<MedicationInfo> => {
  try {
    // Using 3-pro-preview for better OCR and complex reasoning (drug interactions vs food ingredients)
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview", 
      contents: {
        parts: [
          { inlineData: { mimeType, data: base64Image } },
          { text: "Analyze this label. It could be a medication bottle OR a food package. Extract key details. If it's a medication: extract Name, Dosage, Instructions, and Warnings (interactions/side-effects). If it's Food: extract Name, Serving Info (as dosage), Prep info (as instructions), and Allergens/Health Warnings (as warnings)." }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: labelSchema,
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    return JSON.parse(text) as MedicationInfo;
  } catch (error) {
    console.error("Label Scan Error:", error);
    throw error;
  }
};

export const processVoiceNote = async (base64Audio: string, mimeType: string): Promise<VoiceLog> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash", // Native audio support
      contents: {
        parts: [
          { inlineData: { mimeType, data: base64Audio } },
          { text: "Listen to this health log. Transcribe it and extract symptoms. CRITICAL: Perform a deep psychological analysis of the speaker's mood based on tone and content. Provide empathetic insights into their mental state and suggest concrete coping strategies." }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: voiceLogSchema,
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    return JSON.parse(text) as VoiceLog;
  } catch (error) {
    console.error("Voice Processing Error:", error);
    throw error;
  }
};

export const generateFinalSummary = async (
  symptom?: SymptomAnalysis, 
  medication?: MedicationInfo, 
  voice?: VoiceLog
): Promise<string> => {
  try {
    const promptData = {
      visualAnalysis: symptom,
      labelData: medication,
      userVoiceLog: voice
    };

    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview", // Complex reasoning for synthesis
      contents: `
        You are HealthLens, an intelligent and empathetic health companion. 
        Your goal is to bring clarity to the user's situation by synthesizing the provided multimodal data into a "Health Lens Journal Entry".

        Data Provided:
        ${JSON.stringify(promptData, null, 2)}

        Instructions:
        1. 🩺 **Status Overview**: Start with a calm, clear summary of observed symptoms (visual and voice). **Bold** key symptoms (e.g., **rash**, **headache**).
        2. 🔍 **Label Insights**: If a label was scanned, analyze it. **Bold** the medication or food name. Highlight any conflicts with symptoms (e.g., allergens, side effects).
        3. 🧠 **Mind & Body**: If voice data is present, briefly mention the user's emotional state (e.g., "You seem anxious about this").
        4. 💡 **HealthLens Perspective**: State clearly if this seems manageable at home or requires a doctor. Mention the estimated severity (e.g., **Mild**, **Moderate**).
        5. 💊 **Suggested Remedies**: List specific **OTC options** or **home remedies** based on the visual/symptom analysis. Use bullet points.
        6. ✅ **Next Steps**: A bulleted list of 3-4 actionable, safe steps.

        Tone: Professional, reassuring, observant, but NOT diagnostic. Always err on the side of safety.
        Format: Clean Markdown with strictly organized point-by-point structure using the emojis provided above.
      `,
    });

    return response.text || "Could not generate HealthLens summary.";
  } catch (error) {
    console.error("Summary Generation Error:", error);
    return "Error generating summary.";
  }
};