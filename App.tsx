import { MessageSquarePlus } from 'lucide-react';

import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Search, MapPin, Image as ImageIcon, Send, Loader2, Sparkles, ImagePlus } from 'lucide-react';
import Markdown from 'react-markdown';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

type Message = {
  role: 'user' | 'model';
  text: string;
  imageUrl?: string;
};

type Mode = 'search' | 'maps' | 'image';

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: 'مرحباً! أنا مساعدك الذكي. يمكنني البحث في الويب، استخدام بيانات خرائط جوجل، أو إنشاء وتعديل الصور. كيف يمكنني مساعدتك اليوم؟' }
  ]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<Mode>('search');
  const [isTyping, setIsTyping] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSend = async () => {
    if (!input.trim() && !selectedImage) return;

    const userMessage = input;
    setInput('');
    
    // Add user message to UI
    let newMessages = [...messages, { role: 'user' as const, text: userMessage, imageUrl: selectedImage || undefined }];
    setMessages(newMessages);
    setIsTyping(true);

    try {
      if (mode === 'image') {
        // Image Generation or Editing
        const parts: any[] = [];
        
        if (selectedImage) {
          const base64Data = selectedImage.split(',')[1];
          const mimeType = selectedImage.split(';')[0].split(':')[1];
          parts.push({
            inlineData: {
              data: base64Data,
              mimeType: mimeType,
            }
          });
        }
        
        if (userMessage.trim()) {
          parts.push({ text: userMessage });
        }

        const response = await ai.models.generateContent({
          model: selectedImage ? 'gemini-3.1-flash-image-preview' : 'gemini-3.1-flash-image-preview', // Edit is just flash-image
          contents: { parts },
          config: {
             imageConfig: {
                 aspectRatio: "1:1",
                 imageSize: "1K"
             }
          }
        });

        let generatedImageUrl: string | undefined;
        let generatedText = '';
        
        // Find the image part
        const partsResponse = response.candidates?.[0]?.content?.parts || [];
        for (const part of partsResponse) {
          if (part.inlineData) {
            generatedImageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          } else if (part.text) {
            generatedText += part.text;
          }
        }
        
        setMessages(prev => [...prev, { role: 'model', text: generatedText || 'تم إنشاء الصورة بنجاح!', imageUrl: generatedImageUrl }]);
        setSelectedImage(null); // Clear after use
        
      } else {
        // Text chat with Search or Maps
        const previousContent = newMessages.map(m => ({
            role: m.role,
            parts: [{text: m.text}]
        }));
        // Note: SDK structure for history requires formatting if we were passing full history. 
        // For simplicity, we just send the latest prompt or use chat session.
        // But for tools, a unified call is better. Let's just send the latest user message for tool grounding.
        
        const tools = [];
        if (mode === 'search') {
          tools.push({ googleSearch: {} });
        } else if (mode === 'maps') {
          tools.push({ googleMaps: {} });
        }

        const response = await ai.models.generateContent({
          model: 'gemini-3.1-pro-preview',
          contents: userMessage,
          config: {
            tools: tools.length > 0 ? tools : undefined
          }
        });

        setMessages(prev => [...prev, { role: 'model', text: response.text || 'لا توجد إجابة' }]);
      }
    } catch (error: any) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'model', text: `عذراً، حدث خطأ: ${error.message}` }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="min-h-screen bg-editorial-bg text-editorial-text flex flex-col items-center justify-center p-4 md:p-8 font-serif" dir="rtl">
      
      {/* Header */}
      <header className="w-full max-w-4xl flex justify-between items-baseline mb-6 border-b border-black/10 pb-4">
        <div className="flex items-center gap-3 text-2xl font-black tracking-tighter">
          <Sparkles className="text-black/60" />
          الذكاء الاصطناعي الشامل.
        </div>
        <div className="font-sans text-[10px] uppercase font-light text-black/40 tracking-[0.2em] hidden sm:block">الإصدار ٠١</div>
      </header>

      {/* Main Chat Area */}
      <main className="max-w-4xl w-full flex-grow flex flex-col bg-white border-[8px] border-white shadow-xl rounded-2xl overflow-hidden relative">
        
        {/* Modes Bar */}
        <div className="flex bg-gray-50 border-b border-gray-100 p-2 gap-2 font-sans overflow-x-auto">
          <button 
            onClick={() => setMode('search')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${mode === 'search' ? 'bg-black text-white' : 'bg-transparent text-gray-500 hover:bg-gray-100'}`}
          >
            <Search size={16} />
            بحث جوجل
          </button>
          <button 
            onClick={() => setMode('maps')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${mode === 'maps' ? 'bg-black text-white' : 'bg-transparent text-gray-500 hover:bg-gray-100'}`}
          >
            <MapPin size={16} />
            خرائط جوجل
          </button>
          <button 
            onClick={() => setMode('image')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${mode === 'image' ? 'bg-black text-white' : 'bg-transparent text-gray-500 hover:bg-gray-100'}`}
          >
            <ImageIcon size={16} />
            إنشاء الصور وتعديلها
          </button>
        </div>

        {/* Chat History */}
        <div className="flex-grow p-6 overflow-y-auto space-y-6 font-sans">
          {messages.map((msg, index) => (
            <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl p-4 ${
                msg.role === 'user' 
                  ? 'bg-black text-white rounded-tl-sm' 
                  : 'bg-editorial-accent/30 text-black border border-black/5 rounded-tr-sm'
              }`}>
                {msg.imageUrl && (
                  <img src={msg.imageUrl} alt="User Context" className="max-w-xs md:max-w-sm rounded-xl mb-3 border border-black/10" referrerPolicy="no-referrer" />
                )}
                {msg.text && (
                  <div className="prose prose-sm prose-p:leading-relaxed prose-pre:bg-black/5 prose-pre:text-black">
                    <Markdown>{msg.text}</Markdown>
                  </div>
                )}
              </div>
            </div>
          ))}
          {isTyping && (
             <div className="flex justify-start">
              <div className="bg-editorial-accent/30 border border-black/5 rounded-2xl rounded-tr-sm p-4 flex items-center gap-2">
                 <Loader2 size={16} className="animate-spin text-black/50" />
                 <span className="text-black/50 text-sm font-medium">جاري التفكير...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-white border-t border-gray-100 font-sans">
          {selectedImage && mode === 'image' && (
            <div className="mb-3 relative inline-block">
              <img src={selectedImage} alt="Preview" className="h-20 w-20 object-cover rounded-lg border border-gray-200" referrerPolicy="no-referrer" />
              <button onClick={() => setSelectedImage(null)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">×</button>
            </div>
          )}
          <div className="flex items-end gap-2 bg-gray-50 p-2 rounded-2xl border border-gray-200 focus-within:border-black/30 transition-colors">
            {mode === 'image' && (
              <label className="p-3 text-gray-500 hover:text-black transition-colors cursor-pointer rounded-xl hover:bg-gray-200/50">
                <ImagePlus size={20} />
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            )}
            <textarea 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                mode === 'search' ? 'اسأل عن أي شيء، سأبحث في جوجل...' : 
                mode === 'maps' ? 'ابحث عن أماكن أو معالم باستخدام خرائط جوجل...' : 
                'صف الصورة التي تريد إنشاؤها أو ارفع صورة لتعديلها...'
              }
              className="w-full bg-transparent border-none focus:outline-none resize-none p-3 max-h-32 text-sm leading-relaxed"
              rows={1}
              autoFocus
            />
            <button 
              onClick={handleSend}
              disabled={(!input.trim() && !selectedImage) || isTyping}
              className="p-3 bg-black text-white rounded-xl hover:bg-black/80 transition-colors disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed"
            >
              <Send size={20} className="scale-x-[-1]" />
            </button>
          </div>
        </div>

      </main>
    </div>
  );
}

