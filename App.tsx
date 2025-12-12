import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { jsPDF } from 'jspdf';
import { 
  Activity, 
  Camera, 
  Pill, 
  Mic, 
  FileText, 
  Check, 
  Sparkles,
  ArrowRight,
  Home,
  Calendar,
  MessageCircle,
  User,
  Search,
  Heart,
  Flower2,
  Clock,
  Settings,
  Edit2,
  Upload,
  Zap,
  Phone,
  Save,
  PenTool,
  Trash2,
  ChevronLeft,
  LogOut,
  Brain,
  Lightbulb,
  Download,
  CheckCircle2,
  Loader2,
  Bell
} from 'lucide-react';
import SymptomChecker from './components/SymptomChecker';
import MedicationScanner from './components/MedicationScanner';
import VoiceInput from './components/VoiceInput';
import { AppStep, JournalEntry, UserProfile, Note } from './types';
import { generateFinalSummary } from './services/geminiService';

// Helper to render Markdown-like text simply
const SimpleMarkdown = ({ content }: { content: string }) => {
    return (
      <div className="prose prose-slate prose-lg max-w-none prose-headings:font-bold prose-h3:text-teal-700 prose-strong:text-indigo-700 prose-strong:font-black prose-li:marker:text-teal-500">
        <ReactMarkdown>{content}</ReactMarkdown>
      </div>
    );
};

const App: React.FC = () => {
  // Start at ONBOARDING
  const [currentStep, setCurrentStep] = useState<AppStep>(AppStep.ONBOARDING);
  
  // Data State
  const [history, setHistory] = useState<JournalEntry[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile>({
    name: '',
    mobile: '',
    avatar: null,
    bio: 'Focusing on mindful wellness 🌱'
  });
  const [notes, setNotes] = useState<Note[]>([]); // State for user notes

  // Settings State
  const [healthSyncEnabled, setHealthSyncEnabled] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isSyncingHealth, setIsSyncingHealth] = useState(false);

  // Onboarding Form State
  const [tempName, setTempName] = useState('');
  const [tempMobile, setTempMobile] = useState('');
  const [mobileError, setMobileError] = useState('');

  // Current Entry State
  const [entry, setEntry] = useState<Partial<JournalEntry>>({
    id: crypto.randomUUID(),
    timestamp: Date.now()
  });
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [greetingEmoji, setGreetingEmoji] = useState('👋');
  
  // UI State for History
  const [viewingHistory, setViewingHistory] = useState(false);

  // Chat/Note Input State
  const [noteInput, setNoteInput] = useState('');

  // Profile Image Upload Ref
  const profileInputRef = useRef<HTMLInputElement>(null);

  // --- Persistence Effects ---
  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem('healthLens_history');
      if (savedHistory) setHistory(JSON.parse(savedHistory));

      const savedProfile = localStorage.getItem('healthLens_profile');
      if (savedProfile) {
          const parsedProfile = JSON.parse(savedProfile);
          setUserProfile(parsedProfile);
          // If profile exists with a name, skip onboarding
          if (parsedProfile && parsedProfile.name) {
            setCurrentStep(AppStep.DASHBOARD);
          }
      }

      const savedNotes = localStorage.getItem('healthLens_notes');
      if (savedNotes) setNotes(JSON.parse(savedNotes));

      const savedSync = localStorage.getItem('healthLens_sync');
      if (savedSync) setHealthSyncEnabled(JSON.parse(savedSync));
      
      const savedNotif = localStorage.getItem('healthLens_notifications');
      if (savedNotif) setNotificationsEnabled(JSON.parse(savedNotif));

    } catch (e) {
      console.error("Error loading from local storage", e);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('healthLens_history', JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    // Only save if we have meaningful data to avoid overwriting with empty state during logout race conditions
    if (userProfile.name) {
      localStorage.setItem('healthLens_profile', JSON.stringify(userProfile));
    }
  }, [userProfile]);

  useEffect(() => {
    localStorage.setItem('healthLens_notes', JSON.stringify(notes));
  }, [notes]);
  
  useEffect(() => {
    localStorage.setItem('healthLens_sync', JSON.stringify(healthSyncEnabled));
  }, [healthSyncEnabled]);
  
  useEffect(() => {
    localStorage.setItem('healthLens_notifications', JSON.stringify(notificationsEnabled));
  }, [notificationsEnabled]);

  useEffect(() => {
    const hours = new Date().getHours();
    if (hours < 12) setGreetingEmoji('🌅');
    else if (hours < 18) setGreetingEmoji('☀️');
    else setGreetingEmoji('🌙');
  }, []);

  const handleFinishEntry = async () => {
    if (generatingSummary) return; // Prevent double clicks
    
    setCurrentStep(AppStep.SUMMARY);
    setGeneratingSummary(true);
    const summary = await generateFinalSummary(entry.symptomAnalysis, entry.medicationInfo, entry.voiceLog);
    
    const completedEntry: JournalEntry = {
        ...entry,
        finalSummary: summary,
        timestamp: Date.now(),
        id: crypto.randomUUID() // Ensure unique ID on save
    } as JournalEntry;

    // Save to history
    setHistory(prev => [completedEntry, ...prev]);
    
    // Update local entry state to show the summary immediately
    setEntry(completedEntry);
    setGeneratingSummary(false);
  };

  const resetEntry = () => {
    // Completely reset for a fresh start
    setEntry({ id: crypto.randomUUID(), timestamp: Date.now() });
    setViewingHistory(false);
    setCurrentStep(AppStep.DASHBOARD);
  };
  
  const handleViewHistoryEntry = (histEntry: JournalEntry) => {
    setEntry(histEntry);
    setViewingHistory(true);
    setCurrentStep(AppStep.SUMMARY);
  };

  const handleProfileImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
        const reader = new FileReader();
        reader.onloadend = () => {
            setUserProfile(prev => ({...prev, avatar: reader.result as string}));
        };
        reader.readAsDataURL(file);
    }
  };

  const handleMobileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, ''); // Remove non-digits
    if (val.length <= 10) {
      setTempMobile(val);
      if (val.length === 10) {
        setMobileError('');
      }
    }
  };

  const handleOnboardingSubmit = () => {
    if (tempMobile.length !== 10) {
        setMobileError('Please enter a valid 10-digit phone number.');
        return;
    }

    if (tempName.trim()) {
        const newProfile = { ...userProfile, name: tempName, mobile: tempMobile };
        setUserProfile(newProfile);
        // Force save immediately to ensure persistence works right away
        localStorage.setItem('healthLens_profile', JSON.stringify(newProfile));
        setCurrentStep(AppStep.DASHBOARD);
    }
  };

  const handleLogout = () => {
      // 1. Clear Local Storage
      localStorage.removeItem('healthLens_history');
      localStorage.removeItem('healthLens_profile');
      localStorage.removeItem('healthLens_notes');
      localStorage.removeItem('healthLens_sync');
      localStorage.removeItem('healthLens_notifications');
      
      // 2. Reset React State Variables Manually (Immediate UI feedback)
      setHistory([]);
      setNotes([]);
      setHealthSyncEnabled(false);
      setNotificationsEnabled(false);
      setTempName('');
      setTempMobile('');
      setMobileError('');
      
      setUserProfile({
          name: '',
          mobile: '',
          avatar: null,
          bio: 'Focusing on mindful wellness 🌱'
      });

      // 3. Force Navigation to Onboarding
      setCurrentStep(AppStep.ONBOARDING);
      
      // 4. Force Page Reload to guarantee clean slate
      window.location.reload();
  };

  const handleSaveNote = () => {
      if (noteInput.trim()) {
          const newNote: Note = {
              id: crypto.randomUUID(),
              timestamp: Date.now(),
              content: noteInput
          };
          setNotes(prev => [newNote, ...prev]);
          setNoteInput('');
      }
  };

  const handleDeleteNote = (id: string) => {
      setNotes(prev => prev.filter(n => n.id !== id));
  };

  const handleExportPDF = () => {
    setIsExporting(true);
    setTimeout(() => {
        const doc = new jsPDF();
        
        doc.setFontSize(22);
        doc.setTextColor(13, 148, 136); // Teal color
        doc.text(`HealthLens Report: ${userProfile.name}`, 10, 20);
        
        doc.setFontSize(12);
        doc.setTextColor(100);
        doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 10, 30);
        doc.text(`Mobile: ${userProfile.mobile || 'N/A'}`, 10, 36);

        let yPos = 50;
        
        if (history.length === 0) {
            doc.text("No history recorded yet.", 10, yPos);
        }

        history.forEach((h, index) => {
            if (yPos > 250) {
                doc.addPage();
                yPos = 20;
            }
            
            doc.setDrawColor(200);
            doc.line(10, yPos, 200, yPos);
            yPos += 10;
            
            doc.setFontSize(14);
            doc.setTextColor(0);
            doc.text(`Entry ${history.length - index}: ${new Date(h.timestamp).toLocaleString()}`, 10, yPos);
            yPos += 8;
            
            doc.setFontSize(10);
            doc.setTextColor(80);
            
            // Simple logic to strip markdown chars for PDF
            const cleanSummary = (h.finalSummary || "No summary").replace(/[*#]/g, '');
            const lines = doc.splitTextToSize(cleanSummary, 190);
            doc.text(lines, 10, yPos);
            
            yPos += (lines.length * 5) + 15;
        });

        doc.save(`HealthLens_Report_${new Date().toISOString().split('T')[0]}.pdf`);
        setIsExporting(false);
    }, 1000);
  };

  const toggleHealthSync = () => {
      if (healthSyncEnabled) {
          setHealthSyncEnabled(false);
      } else {
          setIsSyncingHealth(true);
          // Simulate API delay
          setTimeout(() => {
              setIsSyncingHealth(false);
              setHealthSyncEnabled(true);
          }, 2000);
      }
  };
  
  const toggleNotifications = () => {
      if (!notificationsEnabled) {
          // Request permission if enabling
          if ("Notification" in window) {
              Notification.requestPermission();
          }
      }
      setNotificationsEnabled(prev => !prev);
  };

  // --- Render Functions ---

  const renderOnboarding = () => (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden p-4">
        {/* Background Gradients for Onboarding (matches app theme) */}
        <div className="bg-white/80 rounded-[2rem] shadow-2xl p-8 w-full max-w-md z-10 animate-fade-in-up border border-white/50 backdrop-blur-xl">
            <div className="flex flex-col items-center mb-8">
                <div className="bg-gradient-to-tr from-teal-400 to-emerald-500 p-4 rounded-3xl shadow-lg shadow-teal-200 mb-4">
                    <Flower2 className="w-10 h-10 text-white fill-current" />
                </div>
                <h1 className="text-3xl font-bold text-slate-800">HealthLens</h1>
            </div>

            <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-slate-800 mb-2">Let's Get Started</h2>
                <p className="text-slate-500 text-sm">Please provide your details to create your personalized health profile.</p>
            </div>

            <div className="space-y-4 mb-8">
                <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <User className="h-5 w-5 text-slate-400 group-focus-within:text-teal-500 transition-colors" />
                    </div>
                    <input 
                        type="text" 
                        value={tempName}
                        onChange={(e) => setTempName(e.target.value)}
                        className="block w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 transition-all"
                        placeholder="Full Name" 
                    />
                </div>
                
                <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Phone className="h-5 w-5 text-slate-400 group-focus-within:text-teal-500 transition-colors" />
                    </div>
                    <input 
                        type="tel" 
                        value={tempMobile}
                        onChange={handleMobileChange}
                        className={`block w-full pl-12 pr-4 py-4 bg-slate-50 border rounded-2xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/50 transition-all ${mobileError ? 'border-red-500 focus:border-red-500' : 'border-slate-200 focus:border-teal-500'}`}
                        placeholder="Mobile Number (10 digits)" 
                        inputMode="numeric"
                    />
                </div>
                {mobileError && <p className="text-red-500 text-xs px-2">{mobileError}</p>}
            </div>

            <button 
                onClick={handleOnboardingSubmit}
                disabled={!tempName.trim() || tempMobile.length !== 10}
                className={`w-full py-4 rounded-2xl font-bold text-lg text-white shadow-xl transition-all duration-300 transform 
                ${tempName.trim() && tempMobile.length === 10
                    ? 'bg-gradient-to-r from-teal-400 to-emerald-400 hover:scale-[1.02] hover:shadow-emerald-200' 
                    : 'bg-slate-300 cursor-not-allowed'}`}
            >
                Continue
            </button>

            <p className="text-center text-xs text-slate-400 mt-6">
                By continuing, you agree to our Privacy Policy
            </p>
        </div>
    </div>
  );

  const renderDashboard = () => (
    <div className="flex flex-col h-full animate-fade-in">
      {/* Greeting Section */}
      <div className="mb-8 px-2 pt-2">
        <div className="flex justify-between items-start">
            <div className="flex items-center gap-2 mb-2">
                <div className="bg-teal-100 p-2 rounded-xl">
                <Flower2 className="w-6 h-6 text-teal-600 fill-current" />
                </div>
                <h1 className="text-2xl font-bold text-slate-800 tracking-tight">HealthLens</h1>
            </div>
            <button 
                onClick={toggleNotifications}
                className="p-2 bg-white/50 backdrop-blur-md rounded-full border border-white/50 shadow-sm hover:bg-white transition-all"
                aria-label="Toggle Notifications"
            >
                <Bell className={`w-6 h-6 ${notificationsEnabled ? 'text-teal-600 fill-teal-100' : 'text-slate-400'}`} />
            </button>
        </div>

        <h2 className="text-3xl font-bold text-slate-900 mb-1">
          Welcome Back, {userProfile.name}! {greetingEmoji}
        </h2>
        <p className="text-slate-500 font-medium">Your Daily Health Dashboard</p>
      </div>

      {/* Bento Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-24">
        
        {/* Left Column: Symptom Analyzer (Tall Card) */}
        <button 
          onClick={() => setCurrentStep(AppStep.SYMPTOM_CHECK)}
          className={`relative overflow-hidden rounded-[2rem] p-8 text-left transition-all duration-300 hover:shadow-xl group flex flex-col justify-between h-80 md:h-auto border-0
            ${entry.symptomAnalysis 
              ? 'bg-gradient-to-br from-emerald-100 to-teal-100 ring-2 ring-teal-400' 
              : 'bg-gradient-to-br from-[#7ee8fa] to-[#80ffdb] hover:scale-[1.02]' 
            }`}
            aria-label="Start Symptom and Vision Analysis"
        >
           {/* Decorative background icon */}
           <div className="absolute -top-4 -right-4 p-8 opacity-20 pointer-events-none transform rotate-12 group-hover:rotate-0 transition-transform duration-500">
              <Search className="w-40 h-40 text-teal-900" />
           </div>

           <div className="z-10 relative">
             <div className="w-14 h-14 bg-white/30 rounded-full flex items-center justify-center mb-6 backdrop-blur-md shadow-sm text-teal-900 border border-white/40">
               <div className="relative">
                 <Search className="w-7 h-7" />
                 <Heart className="w-3 h-3 absolute -top-1 -right-1 text-teal-800 fill-current" />
               </div>
             </div>
             <h3 className="text-2xl font-bold text-teal-950 leading-tight mb-2">
               Symptom & Vision <br/> Analysis
             </h3>
             <p className="text-teal-900/80 font-medium text-sm">
                {entry.symptomAnalysis ? "✨ Analysis Complete" : "Identify concerns instantly."}
             </p>
           </div>

           <div className="z-10 mt-6">
              <div className="inline-flex items-center justify-center px-6 py-3 bg-teal-900/10 backdrop-blur-sm border border-teal-900/10 text-teal-950 font-bold rounded-xl group-hover:bg-teal-900 group-hover:text-white transition-all duration-300">
                {entry.symptomAnalysis ? "View Results" : "Start Scan"}
              </div>
           </div>

           {entry.symptomAnalysis && (
            <div className="absolute top-6 right-6 bg-white rounded-full p-2 shadow-sm animate-bounce-slow">
              <Check className="w-5 h-5 text-emerald-600" />
            </div>
          )}
        </button>

        {/* Right Column: Stacked Cards */}
        <div className="flex flex-col gap-5">
          
          {/* Medication Card */}
          <button 
            onClick={() => setCurrentStep(AppStep.MEDICATION_SCAN)}
            className={`relative overflow-hidden rounded-[2rem] p-7 text-left transition-all duration-300 hover:shadow-lg group flex-1 min-h-[160px] border-0
              ${entry.medicationInfo 
                ? 'bg-gradient-to-br from-orange-100 to-rose-100 ring-2 ring-rose-400' 
                : 'bg-gradient-to-br from-[#ff9a9e] to-[#fecfef] hover:scale-[1.02]' 
              }`}
            aria-label="Start Medication Scan"
          >
             <div className="absolute -bottom-8 -right-8 p-4 opacity-20 pointer-events-none transform -rotate-12 group-hover:rotate-0 transition-transform">
                <Pill className="w-32 h-32 text-rose-900" />
             </div>

             <div className="flex flex-col h-full justify-between z-10 relative">
               <div className="flex justify-between items-start">
                  <div className="w-12 h-12 bg-white/30 rounded-2xl flex items-center justify-center mb-2 backdrop-blur-md text-rose-900 border border-white/40">
                    <Pill className="w-6 h-6" />
                  </div>
                  {entry.medicationInfo && (
                    <div className="bg-white rounded-full p-1.5 shadow-sm">
                      <Check className="w-4 h-4 text-rose-600" />
                    </div>
                  )}
               </div>
               
               <div>
                 <h3 className="text-xl font-bold text-rose-950 mb-1 leading-tight">Medication Scan <br/> & Reminders</h3>
                 {!entry.medicationInfo && (
                    <div className="mt-3 inline-block bg-white/40 px-4 py-1.5 rounded-full text-rose-950 font-bold text-xs backdrop-blur-sm">
                        Manage Now
                    </div>
                 )}
               </div>
             </div>
          </button>

          {/* Voice Journal Card */}
          <button 
            onClick={() => setCurrentStep(AppStep.VOICE_LOG)}
            className={`relative overflow-hidden rounded-[2rem] p-7 text-left transition-all duration-300 hover:shadow-lg group flex-1 min-h-[160px] border-0
              ${entry.voiceLog 
                ? 'bg-gradient-to-br from-indigo-100 to-purple-100 ring-2 ring-indigo-400' 
                : 'bg-gradient-to-br from-[#a18cd1] to-[#fbc2eb] hover:scale-[1.02]' 
              }`}
             aria-label="Open Voice Journal"
          >
             <div className="absolute -bottom-6 -right-6 p-4 opacity-20 pointer-events-none group-hover:scale-110 transition-transform">
                <Mic className="w-32 h-32 text-indigo-900" />
             </div>

             <div className="flex flex-col h-full justify-between z-10 relative">
                <div className="flex justify-between items-start">
                  <div className="w-12 h-12 bg-white/30 rounded-2xl flex items-center justify-center mb-2 backdrop-blur-md text-indigo-900 border border-white/40">
                    <Mic className="w-6 h-6" />
                  </div>
                  {entry.voiceLog && (
                    <div className="bg-white rounded-full p-1.5 shadow-sm">
                      <Check className="w-4 h-4 text-indigo-600" />
                    </div>
                  )}
                </div>

                <div>
                   <h3 className="text-xl font-bold text-indigo-950 mb-1 leading-tight">Voice Journal <br/> & Mood Tracker</h3>
                   {entry.voiceLog && <span className="text-xs font-bold text-indigo-800">Recorded 🎙️</span>}
                </div>
             </div>
          </button>
        </div>
      </div>

      {/* Wellness Tips (Bottom) */}
      <div className="mb-24 bg-gradient-to-r from-amber-200 to-yellow-100 rounded-[2.5rem] p-8 flex items-center justify-between relative overflow-hidden group hover:shadow-lg transition-all border border-yellow-100">
          <div className="absolute -right-10 -bottom-10 opacity-20">
              <Sparkles className="w-48 h-48 text-amber-600 rotate-45" />
          </div>
          <div className="z-10 relative">
              <div className="flex items-center gap-3 mb-3">
                  <div className="bg-white/60 p-2 rounded-xl text-amber-700 shadow-sm">
                      <Zap className="w-5 h-5 fill-current" />
                  </div>
                  <h3 className="text-lg font-bold text-amber-900 uppercase tracking-wider text-xs">Daily Insight</h3>
              </div>
              <p className="text-amber-950 font-bold text-lg max-w-lg leading-relaxed">
                  "Small steps lead to big changes. Try a 5-minute stretch today! 🧘‍♀️"
              </p>
          </div>
      </div>

      {/* Generate Report Button (Floating if ready) */}
      {(entry.symptomAnalysis || entry.medicationInfo || entry.voiceLog) && (
        <div className="fixed bottom-24 left-1/2 transform -translate-x-1/2 z-20 animate-fade-in-up w-full max-w-md px-4">
          <button 
            onClick={handleFinishEntry}
            disabled={generatingSummary}
            className={`w-full text-white px-6 py-4 rounded-2xl font-bold shadow-2xl shadow-slate-900/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-between group border border-slate-700
            ${generatingSummary ? 'bg-slate-700 cursor-wait' : 'bg-slate-900 hover:bg-slate-800'}`}
          >
            <div className="flex items-center gap-3">
              <div className="bg-yellow-400 p-1.5 rounded-lg text-slate-900">
                {generatingSummary ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 fill-current" />}
              </div>
              <span className="text-lg">{generatingSummary ? 'Synthesizing...' : 'Generate Daily Report'}</span>
            </div>
            {!generatingSummary && <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-white group-hover:translate-x-1 transition-all" />}
          </button>
        </div>
      )}
    </div>
  );

  const renderSummary = () => (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in pb-32">
      <div 
        className="flex items-center gap-2 text-sm text-slate-500 mb-4 cursor-pointer hover:text-slate-800 transition-colors font-medium w-fit" 
        onClick={() => {
            if (viewingHistory) {
                setViewingHistory(false);
                setCurrentStep(AppStep.HISTORY);
            } else {
                setCurrentStep(AppStep.DASHBOARD);
            }
        }}
      >
        <ChevronLeft className="w-4 h-4" />
        <span>Back to {viewingHistory ? 'History' : 'Dashboard'}</span>
      </div>

      <div className="bg-white p-8 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-100 relative overflow-hidden">
        {/* Background decorative blob */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-teal-50 rounded-full blur-3xl opacity-50 -mr-20 -mt-20 pointer-events-none"></div>

        <div className="flex items-center gap-4 mb-8 pb-6 border-b border-slate-100 relative z-10">
          <div className="w-16 h-16 bg-gradient-to-br from-teal-100 to-emerald-200 rounded-2xl flex items-center justify-center shadow-inner">
            <Activity className="w-8 h-8 text-teal-700" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-800">HealthLens Journal 📝</h2>
            <p className="text-slate-500 font-medium flex items-center gap-2">
              <Clock className="w-4 h-4" />
              {new Date(entry.timestamp || 0).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        </div>

        {generatingSummary ? (
          <div className="py-24 text-center">
             <div className="relative inline-block mb-6">
                <div className="absolute inset-0 bg-teal-300 blur-2xl opacity-40 rounded-full animate-pulse"></div>
                <div className="relative bg-white p-6 rounded-full shadow-lg border border-slate-50">
                    <LoaderIcon />
                </div>
             </div>
             <p className="text-2xl text-slate-800 font-semibold mb-3 tracking-tight" style={{ fontFamily: '"Times New Roman", Times, serif' }}>Synthesizing Insights...</p>
             <p className="text-slate-500 max-w-xs mx-auto">Gemini is connecting the dots between your symptoms, meds, and notes to provide personalized care.</p>
          </div>
        ) : (
          <div className="space-y-8 relative z-10">
            {/* New: Psychological Insights Section (only if voice log exists) */}
            {entry.voiceLog && entry.voiceLog.psychologicalInsights && (
               <div className="bg-gradient-to-br from-indigo-50 to-violet-50 p-6 rounded-[2rem] border border-indigo-100 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-200 rounded-full blur-3xl opacity-30 -mr-10 -mt-10"></div>
                  
                  <div className="relative z-10">
                      <div className="flex items-center gap-3 mb-4">
                          <div className="bg-white p-2.5 rounded-xl text-indigo-600 shadow-sm">
                              <Brain className="w-6 h-6" />
                          </div>
                          <h3 className="text-xl font-bold text-indigo-950">Mind & Mood Insights</h3>
                      </div>
                      
                      <div className="mb-6">
                        <p className="text-indigo-900/80 italic text-lg leading-relaxed font-medium">
                            "{entry.voiceLog.psychologicalInsights}"
                        </p>
                      </div>

                      <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-5 border border-indigo-100">
                          <div className="flex items-center gap-2 mb-3 text-indigo-800 font-bold uppercase text-xs tracking-wider">
                              <Lightbulb className="w-4 h-4" /> Personalized Coping Strategies
                          </div>
                          <ul className="grid gap-3">
                              {entry.voiceLog.copingStrategies?.map((strategy, idx) => (
                                  <li key={idx} className="flex items-start gap-3 text-slate-700 text-sm font-medium">
                                      <span className="bg-indigo-100 text-indigo-600 w-5 h-5 flex items-center justify-center rounded-full text-xs font-bold mt-0.5">{idx + 1}</span>
                                      {strategy}
                                  </li>
                              ))}
                          </ul>
                      </div>
                  </div>
               </div>
            )}

            <div className="prose prose-lg prose-slate max-w-none prose-headings:font-bold prose-h3:text-teal-700 prose-strong:text-indigo-700 prose-strong:font-black prose-li:marker:text-teal-500">
               {entry.finalSummary && <SimpleMarkdown content={entry.finalSummary} />}
            </div>

            {/* Visual breakdown of captured data */}
            <div className="grid md:grid-cols-2 gap-4 pt-6 border-t border-slate-100">
                {entry.symptomAnalysis && (
                  <div className="bg-emerald-50 p-5 rounded-3xl border border-emerald-100 flex flex-col justify-between">
                    <div>
                        <div className="flex items-center gap-2 mb-3 text-emerald-800 font-bold uppercase text-xs tracking-wider">
                            <Camera className="w-4 h-4"/> Visual Analysis
                        </div>
                        <p className="text-slate-700 font-bold text-lg mb-1">{entry.symptomAnalysis.category}</p>
                        <p className="text-sm text-slate-500 mb-3">{entry.symptomAnalysis.severity}</p>
                    </div>
                    {entry.symptomAnalysis.possibleRemedies && entry.symptomAnalysis.possibleRemedies.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                          {entry.symptomAnalysis.possibleRemedies.slice(0, 2).map((r, i) => (
                              <span key={i} className="text-xs bg-white px-2 py-1 rounded-lg border border-emerald-200 text-emerald-700 font-bold shadow-sm">{r}</span>
                          ))}
                      </div>
                    )}
                  </div>
                )}
                 {entry.medicationInfo && (
                  <div className="bg-rose-50 p-5 rounded-3xl border border-rose-100 flex flex-col justify-between">
                    <div>
                        <div className="flex items-center gap-2 mb-3 text-rose-800 font-bold uppercase text-xs tracking-wider">
                            <Pill className="w-4 h-4"/> Scanned Label
                        </div>
                        <p className="text-slate-700 font-bold text-lg mb-1">{entry.medicationInfo.name}</p>
                        <p className="text-sm text-slate-500">{entry.medicationInfo.dosage}</p>
                    </div>
                  </div>
                )}
                {entry.voiceLog && (
                  <div className="bg-indigo-50 p-5 rounded-3xl border border-indigo-100 flex flex-col justify-between col-span-2 md:col-span-1">
                     <div>
                        <div className="flex items-center gap-2 mb-3 text-indigo-800 font-bold uppercase text-xs tracking-wider">
                            <Mic className="w-4 h-4"/> Mood & Voice
                        </div>
                        <p className="text-slate-700 italic">"{entry.voiceLog.transcript.substring(0, 60)}..."</p>
                        <div className="mt-2 text-sm font-bold text-indigo-600">Mood: {entry.voiceLog.mood}</div>
                     </div>
                  </div>
                )}
            </div>

            {viewingHistory ? (
                <div className="flex gap-4">
                     <button 
                        onClick={() => {
                            setViewingHistory(false);
                            setCurrentStep(AppStep.HISTORY);
                        }}
                        className="flex-1 py-4 rounded-2xl bg-slate-100 text-slate-700 font-bold text-lg hover:bg-slate-200 transition-all flex items-center justify-center gap-2"
                    >
                        <ArrowRight className="w-5 h-5 rotate-180" /> Back to History
                    </button>
                    <button 
                        onClick={resetEntry}
                        className="flex-1 py-4 rounded-2xl bg-slate-900 text-white font-bold text-lg hover:bg-slate-800 hover:scale-[1.01] transition-all shadow-xl shadow-slate-200 flex items-center justify-center gap-2"
                    >
                        <Sparkles className="w-5 h-5 text-yellow-400" /> New Entry
                    </button>
                </div>
            ) : (
                <button 
                onClick={resetEntry}
                className="w-full py-5 rounded-2xl bg-slate-900 text-white font-bold text-lg hover:bg-slate-800 hover:scale-[1.01] transition-all shadow-xl shadow-slate-200 flex items-center justify-center gap-2"
                >
                <Sparkles className="w-5 h-5 text-yellow-400" /> Start New Entry
                </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const renderHistory = () => (
    <div className="max-w-2xl mx-auto pb-32 animate-fade-in px-4">
        <h2 className="text-3xl font-bold text-slate-800 mb-8 flex items-center gap-3">
            <span className="bg-purple-100 p-3 rounded-2xl shadow-sm">📜</span> Wellness History
        </h2>

        {history.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-[2.5rem] shadow-sm border border-slate-100">
                <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 text-5xl shadow-inner">
                    🌱
                </div>
                <h3 className="text-2xl font-bold text-slate-800 mb-2">No records yet</h3>
                <p className="text-slate-500 mb-6 max-w-xs mx-auto">Complete a daily check-in to see your history here.</p>
                <button 
                   onClick={() => setCurrentStep(AppStep.DASHBOARD)}
                   className="px-6 py-3 bg-teal-50 text-teal-700 font-bold rounded-xl hover:bg-teal-100 transition-colors"
                >
                    Go to Dashboard
                </button>
            </div>
        ) : (
            <div className="space-y-5">
                {history.map((histEntry, index) => {
                    // Assign random-ish colors based on index for variety
                    const colors = [
                        'bg-gradient-to-br from-teal-50 to-emerald-50 border-teal-100',
                        'bg-gradient-to-br from-indigo-50 to-blue-50 border-indigo-100',
                        'bg-gradient-to-br from-rose-50 to-pink-50 border-rose-100',
                        'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-100'
                    ];
                    const bgClass = colors[index % colors.length];

                    return (
                        <div 
                            key={histEntry.id} 
                            onClick={() => handleViewHistoryEntry(histEntry)}
                            className={`p-6 rounded-[2rem] shadow-sm border ${bgClass} hover:shadow-lg hover:scale-[1.01] transition-all group cursor-pointer relative overflow-hidden`}
                        >
                            <div className="absolute top-0 right-0 w-24 h-24 bg-white/40 rounded-full blur-2xl -mr-8 -mt-8 pointer-events-none"></div>
                            
                            <div className="flex justify-between items-start mb-4 relative z-10">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wide bg-white/60 px-2 py-1 rounded-md backdrop-blur-sm shadow-sm">
                                            {new Date(histEntry.timestamp).toLocaleDateString()}
                                        </span>
                                        <span className="text-xs font-medium text-slate-400">
                                            {new Date(histEntry.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                        </span>
                                    </div>
                                    <p className="text-xl font-bold text-slate-800">Daily Snapshot</p>
                                </div>
                                <div className="flex gap-1">
                                    {histEntry.symptomAnalysis && <span className="bg-emerald-100 text-emerald-700 w-8 h-8 flex items-center justify-center rounded-full shadow-sm text-sm border border-emerald-200" title="Symptom Check">📷</span>}
                                    {histEntry.medicationInfo && <span className="bg-rose-100 text-rose-700 w-8 h-8 flex items-center justify-center rounded-full shadow-sm text-sm border border-rose-200" title="Meds Scanned">💊</span>}
                                    {histEntry.voiceLog && <span className="bg-indigo-100 text-indigo-700 w-8 h-8 flex items-center justify-center rounded-full shadow-sm text-sm border border-indigo-200" title="Voice Note">🎙️</span>}
                                </div>
                            </div>
                            
                            {histEntry.voiceLog?.mood && (
                                <div className="inline-block bg-white/60 px-3 py-1 rounded-full text-sm text-indigo-600 font-bold mb-4 border border-white/50 shadow-sm backdrop-blur-sm">
                                    Mood: {histEntry.voiceLog.mood}
                                </div>
                            )}
                            
                            <div className="line-clamp-2 text-slate-600 text-sm mb-5 leading-relaxed opacity-80 h-10">
                                {/* Strip markdown roughly for preview */}
                                {histEntry.finalSummary?.replace(/[*#]/g, '')}
                            </div>
                            
                            <button className="w-full bg-white/80 hover:bg-white py-3 rounded-xl text-slate-800 font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-all">
                                Read Full Entry <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 group-hover:translate-x-1 transition-all" />
                            </button>
                        </div>
                    );
                })}
            </div>
        )}
    </div>
  );

  const renderProfile = () => (
    <div className="max-w-xl mx-auto pb-32 animate-fade-in px-4">
        <h2 className="text-3xl font-bold text-slate-800 mb-8 flex items-center gap-3">
            <span className="bg-blue-100 p-3 rounded-2xl shadow-sm">👤</span> Profile & Stats
        </h2>

        <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100 mb-8 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-r from-blue-400 to-indigo-500 opacity-10"></div>
            
            <div className="relative z-10 pt-4">
                <div 
                    className="w-32 h-32 mx-auto bg-white rounded-full p-1 shadow-xl mb-4 relative group cursor-pointer"
                    onClick={() => profileInputRef.current?.click()}
                    title="Click to change profile picture"
                >
                    <div className="w-full h-full rounded-full overflow-hidden bg-slate-100 border-4 border-white relative">
                         {userProfile.avatar ? (
                            <img src={userProfile.avatar} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-300">
                                <User className="w-14 h-14" />
                            </div>
                        )}
                        <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
                            <Camera className="w-8 h-8 text-white" />
                        </div>
                    </div>
                    <div className="absolute bottom-1 right-1 bg-blue-500 p-2 rounded-full border-2 border-white text-white shadow-md">
                        <Edit2 className="w-3 h-3" />
                    </div>
                </div>
                <input 
                    type="file" 
                    ref={profileInputRef} 
                    className="hidden" 
                    accept="image/*"
                    onChange={handleProfileImageUpload}
                />

                <h3 className="text-2xl font-bold text-slate-800 mb-1">{userProfile.name}</h3>
                {userProfile.mobile && <p className="text-slate-400 text-sm mb-2">{userProfile.mobile}</p>}
                <p className="text-slate-500 mb-8 font-medium">{userProfile.bio}</p>

                <div className="grid grid-cols-2 gap-4">
                    <div className="bg-orange-50 p-5 rounded-[1.5rem] border border-orange-100 flex flex-col items-center justify-center">
                        <span className="text-3xl font-black text-orange-500 mb-1">{history.length}</span>
                        <span className="text-xs font-bold text-orange-800 uppercase tracking-wider">Entries 📝</span>
                    </div>
                    <div className="bg-purple-50 p-5 rounded-[1.5rem] border border-purple-100 flex flex-col items-center justify-center">
                        <span className="text-3xl font-black text-purple-500 mb-1">{history.length > 0 ? '2' : '0'}</span>
                        <span className="text-xs font-bold text-purple-800 uppercase tracking-wider">Streak 🔥</span>
                    </div>
                </div>
            </div>
        </div>

        <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 mb-8">
            <h4 className="font-bold text-slate-800 mb-4 flex items-center gap-2 px-2">
                <Settings className="w-5 h-5 text-slate-400" /> Settings
            </h4>
            <ul className="space-y-1">
                <li 
                    onClick={toggleNotifications}
                    className="flex items-center justify-between p-4 hover:bg-slate-50 rounded-2xl cursor-pointer transition-colors group"
                >
                    <div className="flex items-center gap-3">
                        <Bell className={`w-5 h-5 ${notificationsEnabled ? 'text-teal-500' : 'text-slate-400'}`} />
                        <span className="text-slate-600 font-medium group-hover:text-slate-900">Notifications</span>
                    </div>
                    <div className={`w-12 h-7 rounded-full relative shadow-inner transition-colors duration-300 ${notificationsEnabled ? 'bg-teal-500' : 'bg-slate-300'}`}>
                        <div className={`w-5 h-5 bg-white rounded-full absolute top-1 shadow-sm transition-all duration-300 ${notificationsEnabled ? 'right-1' : 'left-1'}`}></div>
                    </div>
                </li>
                
                <li 
                    onClick={toggleHealthSync}
                    className="flex items-center justify-between p-4 hover:bg-slate-50 rounded-2xl cursor-pointer transition-colors group"
                >
                    <div className="flex flex-col">
                        <span className="text-slate-600 font-medium group-hover:text-slate-900">Sync with Apple Health</span>
                        {healthSyncEnabled && <span className="text-xs text-teal-600 font-bold">● Active & Syncing</span>}
                    </div>
                    {isSyncingHealth ? (
                        <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
                    ) : (
                        healthSyncEnabled ? (
                            <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center">
                                <CheckCircle2 className="w-5 h-5 text-teal-600" />
                            </div>
                        ) : (
                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center group-hover:bg-slate-200">
                                <ArrowRight className="w-4 h-4 text-slate-400" />
                            </div>
                        )
                    )}
                </li>

                <li 
                    onClick={handleExportPDF}
                    className={`flex items-center justify-between p-4 hover:bg-slate-50 rounded-2xl cursor-pointer transition-colors group ${isExporting ? 'opacity-50 pointer-events-none' : ''}`}
                >
                    <span className="text-slate-600 font-medium group-hover:text-slate-900">Export Data (PDF)</span>
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center group-hover:bg-slate-200">
                        {isExporting ? <Loader2 className="w-4 h-4 animate-spin text-slate-400" /> : <Download className="w-4 h-4 text-slate-400" />}
                    </div>
                </li>
            </ul>
        </div>

        <button 
            type="button"
            onClick={handleLogout}
            className="w-full py-4 rounded-2xl bg-red-50 text-red-600 font-bold text-lg hover:bg-red-100 transition-all flex items-center justify-center gap-2 group border border-red-100 cursor-pointer mb-8"
        >
            <LogOut className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            Logout
        </button>
    </div>
  );

  const renderChat = () => (
      <div className="max-w-2xl mx-auto pb-32 animate-fade-in px-4">
          <h2 className="text-3xl font-bold text-slate-800 mb-8 flex items-center gap-3">
              <span className="bg-indigo-100 p-3 rounded-2xl shadow-sm">💬</span> My Health Notes
          </h2>
          
          <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 mb-6">
              <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <PenTool className="w-5 h-5 text-slate-500" />
                  </div>
                  <div className="flex-grow">
                      <label className="block text-sm font-bold text-slate-700 mb-2">Write a note to yourself</label>
                      <textarea
                          className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all resize-none"
                          rows={4}
                          placeholder="Log symptoms, thoughts, or questions for your doctor..."
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                      ></textarea>
                      <div className="flex justify-end mt-3">
                          <button 
                              onClick={handleSaveNote}
                              disabled={!noteInput.trim()}
                              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white shadow-md transition-all
                              ${noteInput.trim() ? 'bg-indigo-600 hover:bg-indigo-700 hover:scale-[1.02]' : 'bg-slate-300 cursor-not-allowed'}`}
                          >
                              <Save className="w-4 h-4" /> Save Note
                          </button>
                      </div>
                  </div>
              </div>
          </div>

          <div className="space-y-4">
              <h3 className="text-lg font-bold text-slate-800 px-2">Saved Notes</h3>
              {notes.length === 0 ? (
                   <div className="text-center py-12 bg-slate-50 rounded-[2rem] border border-dashed border-slate-200">
                      <p className="text-slate-400">No notes yet. Write something above! 👆</p>
                   </div>
              ) : (
                  notes.map(note => (
                      <div key={note.id} className="bg-white p-6 rounded-[1.5rem] shadow-sm border border-slate-100 hover:shadow-md transition-all group">
                          <div className="flex justify-between items-start mb-2">
                              <span className="text-xs font-bold text-slate-400 uppercase tracking-wide bg-slate-100 px-2 py-1 rounded-md">
                                  {new Date(note.timestamp).toLocaleDateString()} • {new Date(note.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              </span>
                              <button 
                                  onClick={() => handleDeleteNote(note.id)}
                                  className="text-slate-300 hover:text-red-500 transition-colors p-1"
                              >
                                  <Trash2 className="w-4 h-4" />
                              </button>
                          </div>
                          <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{note.content}</p>
                      </div>
                  ))
              )}
          </div>
      </div>
  );


  return (
    <div 
        className="min-h-screen font-sans text-slate-900 selection:bg-teal-100 pb-24 md:pb-0 relative bg-cover bg-center bg-fixed"
        style={{
            backgroundImage: "url('https://images.unsplash.com/photo-1505330622279-bf7d7fc918f4?q=80&w=2070&auto=format&fit=crop')"
        }}
    >
      {/* Overlay to ensure readability against the background */}
      <div className="absolute inset-0 bg-slate-50/70 backdrop-blur-sm z-0 pointer-events-none"></div>

      <div className="relative z-10 h-full">
        {currentStep === AppStep.ONBOARDING ? (
            renderOnboarding()
        ) : (
            <div className="max-w-4xl mx-auto p-4 md:p-8 h-full min-h-screen flex flex-col justify-between">
                <main className="flex-grow pt-2">
                    {currentStep === AppStep.DASHBOARD && renderDashboard()}
                    
                    {currentStep === AppStep.SYMPTOM_CHECK && (
                    <div className="max-w-2xl mx-auto mt-8">
                        <SymptomChecker 
                        onComplete={(data) => {
                            setEntry(prev => ({ ...prev, symptomImage: data.image, symptomAnalysis: data.analysis }));
                            setCurrentStep(AppStep.DASHBOARD);
                        }}
                        onCancel={() => setCurrentStep(AppStep.DASHBOARD)}
                        />
                    </div>
                    )}

                    {currentStep === AppStep.MEDICATION_SCAN && (
                    <div className="max-w-2xl mx-auto mt-8">
                        <MedicationScanner 
                        onComplete={(data) => {
                            setEntry(prev => ({ ...prev, medicationImage: data.image, medicationInfo: data.info }));
                            setCurrentStep(AppStep.DASHBOARD);
                        }}
                        onCancel={() => setCurrentStep(AppStep.DASHBOARD)}
                        />
                    </div>
                    )}

                    {currentStep === AppStep.VOICE_LOG && (
                    <div className="max-w-2xl mx-auto mt-8">
                        <VoiceInput 
                        onComplete={(data) => {
                            setEntry(prev => ({ ...prev, voiceLog: data }));
                            setCurrentStep(AppStep.DASHBOARD);
                        }}
                        onCancel={() => setCurrentStep(AppStep.DASHBOARD)}
                        />
                    </div>
                    )}

                    {currentStep === AppStep.SUMMARY && renderSummary()}
                    {currentStep === AppStep.HISTORY && renderHistory()}
                    {currentStep === AppStep.PROFILE && renderProfile()}
                    {currentStep === AppStep.CHAT && renderChat()}
                </main>

                {/* Bottom Navigation Bar */}
                <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-white/95 backdrop-blur-xl px-2 py-2 rounded-[2.5rem] shadow-2xl shadow-slate-300/50 border border-slate-200 z-50 flex items-center justify-between gap-2 w-[90%] max-w-[380px]">
                    <button 
                        onClick={() => setCurrentStep(AppStep.DASHBOARD)}
                        className={`flex-1 flex flex-col items-center gap-1 py-3 px-4 rounded-[2rem] transition-all duration-300 ${currentStep === AppStep.DASHBOARD ? 'bg-teal-50 text-teal-700 shadow-inner' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
                        aria-label="Home"
                    >
                        <Home className={`w-6 h-6 ${currentStep === AppStep.DASHBOARD ? 'fill-current' : 'stroke-current'}`} />
                        {currentStep === AppStep.DASHBOARD && <span className="text-[10px] font-bold">Home</span>}
                    </button>
                    
                    <button 
                        onClick={() => setCurrentStep(AppStep.HISTORY)}
                        className={`flex-1 flex flex-col items-center gap-1 py-3 px-4 rounded-[2rem] transition-all duration-300 ${currentStep === AppStep.HISTORY ? 'bg-purple-50 text-purple-700 shadow-inner' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
                        aria-label="History"
                    >
                        <Calendar className={`w-6 h-6 ${currentStep === AppStep.HISTORY ? 'fill-current' : 'stroke-current'}`} />
                        {currentStep === AppStep.HISTORY && <span className="text-[10px] font-bold">History</span>}
                    </button>
                    
                    <button 
                        onClick={() => setCurrentStep(AppStep.CHAT)}
                        className={`flex-1 flex flex-col items-center gap-1 py-3 px-4 rounded-[2rem] transition-all duration-300 ${currentStep === AppStep.CHAT ? 'bg-indigo-50 text-indigo-700 shadow-inner' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
                        aria-label="Chat Notes"
                    >
                        <MessageCircle className={`w-6 h-6 ${currentStep === AppStep.CHAT ? 'fill-current' : 'stroke-current'}`} />
                        {currentStep === AppStep.CHAT && <span className="text-[10px] font-bold">My Notes</span>}
                    </button>
                    
                    <button 
                        onClick={() => setCurrentStep(AppStep.PROFILE)}
                        className={`flex-1 flex flex-col items-center gap-1 py-3 px-4 rounded-[2rem] transition-all duration-300 ${currentStep === AppStep.PROFILE ? 'bg-blue-50 text-blue-700 shadow-inner' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
                        aria-label="Profile"
                    >
                        <User className={`w-6 h-6 ${currentStep === AppStep.PROFILE ? 'fill-current' : 'stroke-current'}`} />
                        {currentStep === AppStep.PROFILE && <span className="text-[10px] font-bold">Profile</span>}
                    </button>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};

// Small helper for loading state in summary
const LoaderIcon = () => (
    <svg className="animate-spin h-10 w-10 text-teal-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);

export default App;