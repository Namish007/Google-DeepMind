import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Loader2, AlertCircle } from 'lucide-react';
import { processVoiceNote } from '../services/geminiService';
import { VoiceLog } from '../types';

interface Props {
  onComplete: (data: VoiceLog) => void;
  onCancel: () => void;
}

const VoiceInput: React.FC<Props> = ({ onComplete, onCancel }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [duration, setDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Prefer standard mime types that Gemini supports nicely
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        setProcessing(true);
        const blob = new Blob(chunksRef.current, { type: mimeType });
        
        // Convert blob to base64
        const reader = new FileReader();
        reader.onloadend = async () => {
            const base64String = reader.result as string;
            // Strip header (e.g., "data:audio/webm;base64,")
            const base64Data = base64String.split(',')[1]; 
            
            try {
                const result = await processVoiceNote(base64Data, mimeType);
                onComplete(result);
            } catch (error) {
                console.error(error);
                setProcessing(false);
                setIsRecording(false);
                setDuration(0);
                alert("Failed to process audio. Please try again.");
            }
        };
        reader.readAsDataURL(blob);

        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      
      // Timer
      timerRef.current = window.setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);

    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Microphone access denied or not available.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      if (timerRef.current) window.clearInterval(timerRef.current);
      setIsRecording(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
      <h2 className="text-xl font-semibold text-slate-800 mb-4 flex items-center gap-2">
        <Mic className="w-5 h-5 text-rose-500" />
        Voice Log
      </h2>

      <div className="flex flex-col items-center py-8">
        {processing ? (
          <div className="flex flex-col items-center animate-pulse">
            <Loader2 className="w-12 h-12 text-teal-600 animate-spin mb-4" />
            <p className="text-slate-600 font-medium">Transcribing & Structuring...</p>
          </div>
        ) : (
          <>
             <div className="text-4xl font-mono text-slate-700 mb-8 tracking-wider">
               {formatTime(duration)}
             </div>

             {!isRecording ? (
               <button
                 onClick={startRecording}
                 className="w-20 h-20 bg-rose-500 rounded-full flex items-center justify-center text-white shadow-lg hover:bg-rose-600 hover:scale-105 transition-all ring-4 ring-rose-100"
               >
                 <Mic className="w-8 h-8" />
               </button>
             ) : (
               <button
                 onClick={stopRecording}
                 className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center text-white shadow-lg hover:bg-slate-900 transition-all ring-4 ring-slate-200"
               >
                 <Square className="w-6 h-6 fill-current" />
               </button>
             )}

             <p className="mt-6 text-slate-500 text-sm">
               {isRecording ? "Recording... describe your symptoms." : "Tap to start recording"}
             </p>
          </>
        )}
      </div>
      
      {!processing && (
          <div className="flex justify-end pt-4">
            <button onClick={onCancel} className="text-slate-500 hover:text-slate-700 font-medium text-sm">Cancel</button>
          </div>
      )}
    </div>
  );
};

export default VoiceInput;