import React, { useState, useRef } from 'react';
import { Camera, Upload, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { analyzeSymptomImage } from '../services/geminiService';
import { SymptomAnalysis } from '../types';

interface Props {
  onComplete: (data: { image: string; analysis: SymptomAnalysis }) => void;
  onCancel: () => void;
}

const SymptomChecker: React.FC<Props> = ({ onComplete, onCancel }) => {
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Convert to base64
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result as string;
      const base64Data = base64String.split(',')[1];
      const mimeType = file.type;
      
      setImage(base64String);
      setLoading(true);
      setError(null);

      try {
        const analysis = await analyzeSymptomImage(base64Data, mimeType);
        onComplete({ image: base64String, analysis });
      } catch (err) {
        setError("Failed to analyze image. Please try again.");
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 animate-fade-in">
      <h2 className="text-xl font-semibold text-slate-800 mb-4 flex items-center gap-2">
        <Camera className="w-5 h-5 text-teal-600" />
        HealthLens Visual Analysis
      </h2>
      
      <div className="space-y-6">
        {!image ? (
          <div 
            className="border-2 border-dashed border-slate-300 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 transition-colors"
            onClick={() => fileInputRef.current?.click()}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*"
              onChange={handleFileChange}
            />
            <div className="bg-teal-100 p-3 rounded-full mb-3">
              <Upload className="w-6 h-6 text-teal-600" />
            </div>
            <p className="text-slate-600 font-medium">Upload a photo of the concern</p>
            <p className="text-slate-400 text-sm mt-1">Rashes, redness, swelling, etc.</p>
          </div>
        ) : (
          <div className="relative rounded-xl overflow-hidden bg-black/5 aspect-video flex items-center justify-center">
            <img src={image} alt="Symptom" className="h-full object-contain" />
            {loading && (
              <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center text-white backdrop-blur-sm">
                <Loader2 className="w-8 h-8 animate-spin mb-2" />
                <p>Categorizing visual patterns...</p>
              </div>
            )}
            {error && !loading && (
              <div className="absolute inset-0 bg-red-50/90 flex flex-col items-center justify-center text-red-600 p-4 text-center">
                <AlertCircle className="w-8 h-8 mb-2" />
                <p>{error}</p>
                <button 
                  onClick={() => setImage(null)}
                  className="mt-3 px-4 py-2 bg-white rounded-lg shadow-sm text-sm font-medium hover:bg-red-50"
                >
                  Try Again
                </button>
              </div>
            )}
          </div>
        )}
        
        {loading && (
           <div className="text-center text-slate-500 text-sm">
             HealthLens is checking for common concern indicators...
           </div>
        )}

        <div className="flex justify-end pt-4">
           <button onClick={onCancel} className="text-slate-500 hover:text-slate-700 font-medium text-sm">Cancel</button>
        </div>
      </div>
    </div>
  );
};

export default SymptomChecker;