import { Component, inject, signal, computed, ElementRef, ViewChild, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatService, ChatMessage } from './chat.service';
import { SUPPORTED_LANGUAGES, CHATBOT_TRANSLATIONS } from './chatbot-translations';

type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';
declare const window: any;

const VOICE_LANG_MAP: Record<string, string> = {
  'en': 'en-IN',
  'mr': 'mr-IN',
  'hi': 'hi-IN',
  'gu': 'gu-IN',
  'kn': 'kn-IN',
  'auto': 'en-IN'
};

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chatbot.component.html',
  styleUrls: ['./chatbot.component.scss']
})
export class ChatbotComponent implements AfterViewChecked {
  public chatService = inject(ChatService);
  
  // Link local component state to global service state so it persists across routes
  isOpen = this.chatService.isOpen;
  messages = this.chatService.messages;
  sessionId = this.chatService.sessionId;
  selectedLanguage = this.chatService.selectedLanguage;
  
  isTyping = signal(false);
  newMessage = signal('');

  // Translations
  supportedLanguages = SUPPORTED_LANGUAGES;
  t = computed(() => {
    let lang = this.selectedLanguage();
    if (lang === 'auto' || !CHATBOT_TRANSLATIONS[lang]) {
      lang = 'en';
    }
    return CHATBOT_TRANSLATIONS[lang];
  });

  // Voice States
  voiceState = signal<VoiceState>('idle');
  voiceError = signal('');
  private recognition: any;
  private synth: SpeechSynthesis | null = null;

  @ViewChild('scrollContainer') private scrollContainer!: ElementRef;

  constructor() {
    this.initSpeechSynthesis();
    this.initSpeechRecognition();
  }

  initSpeechSynthesis() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      // Trigger voice load in Chrome
      setTimeout(() => this.synth?.getVoices(), 50);
    }
  }

  initSpeechRecognition() {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = false;
        this.recognition.interimResults = false;

        this.recognition.onstart = () => {
          this.voiceState.set('listening');
        };

        this.recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          this.newMessage.set(transcript);
          this.sendMessage(); // Auto-send when voice is captured
        };

        this.recognition.onerror = (event: any) => {
          console.error('[Voice] Speech recognition error:', event.error);
          this.voiceState.set('error');
          this.voiceError.set(this.t().errorMic);
          setTimeout(() => this.voiceState.set('idle'), 3000);
        };

        this.recognition.onend = () => {
          if (this.voiceState() === 'listening') {
            this.voiceState.set('idle');
          }
        };
      }
    }
  }

  toggleVoice() {
    if (this.voiceState() === 'speaking') {
      this.stopSpeaking();
    } else if (this.voiceState() === 'listening') {
      this.recognition?.stop();
      this.voiceState.set('idle');
    } else {
      this.startListening();
    }
  }

  startListening() {
    if (!this.recognition) {
      alert(this.t().errorBrowser);
      return;
    }
    this.stopSpeaking(); 
    
    // Phase 2: Dynamically set recognition language based on UI selection
    const currentLang = this.selectedLanguage();
    this.recognition.lang = VOICE_LANG_MAP[currentLang] || 'en-IN';

    try {
      this.recognition.start();
    } catch(e) {
      console.error(e);
    }
  }

  stopSpeaking() {
    if (this.synth) {
      this.synth.cancel();
    }
    this.voiceState.set('idle');
  }

  speakResponse(text: string) {
    if (!this.synth) return;
    this.stopSpeaking(); // clear queue
    
    // Clean markdown characters for TTS
    const cleanText = text.replace(/[*#_`]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Phase 2: Dynamically set TTS language and graceful fallback
    const currentLang = this.selectedLanguage();
    const targetLangCode = VOICE_LANG_MAP[currentLang] || 'en-IN';
    utterance.lang = targetLangCode;

    const voices = this.synth.getVoices();
    if (voices.length > 0) {
      // 1. Try exact match (e.g. mr-IN)
      let selectedVoice = voices.find(v => v.lang.replace('_', '-').toLowerCase() === targetLangCode.toLowerCase());
      
      // 2. Try language-only match (e.g. mr)
      if (!selectedVoice) {
        const langPrefix = targetLangCode.split('-')[0];
        selectedVoice = voices.find(v => v.lang.startsWith(langPrefix));
      }
      
      // 3. Fallback to Hindi if Marathi/Gujarati/Kannada not found locally
      if (!selectedVoice && ['mr', 'gu', 'kn'].includes(currentLang)) {
         selectedVoice = voices.find(v => v.lang.startsWith('hi'));
      }
      
      // 4. Ultimate Fallback to English
      if (!selectedVoice) {
         selectedVoice = voices.find(v => v.lang.startsWith('en'));
      }

      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
    }
    
    utterance.onstart = () => this.voiceState.set('speaking');
    utterance.onend = () => this.voiceState.set('idle');
    utterance.onerror = (e) => {
      console.warn('[Voice] TTS Error:', e);
      this.voiceState.set('idle');
    };
    
    this.synth.speak(utterance);
  }

  toggleChat() {
    this.isOpen.update(v => !v);
  }

  ngAfterViewChecked() {
    this.scrollToBottom();
  }

  private scrollToBottom(): void {
    try {
      if (this.scrollContainer) {
        this.scrollContainer.nativeElement.scrollTop = this.scrollContainer.nativeElement.scrollHeight;
      }
    } catch(err) { }
  }

  sendMessage() {
    const text = this.newMessage().trim();
    if (!text) return;

    this.messages.update(m => [...m, { text, isUser: true }]);
    this.newMessage.set('');
    this.isTyping.set(true);
    
    // If not triggered by voice, set state manually to processing
    if (this.voiceState() === 'idle') {
      this.voiceState.set('processing');
    }

    this.chatService.sendMessage(text, this.chatService.rawHistory, this.sessionId(), this.selectedLanguage()).subscribe({
      next: (res) => {
        // Remove Markdown (**, *, #, _, `) for clean UI display
        const displayReply = res.reply.replace(/[*#_`]/g, '');
        
        this.messages.update(m => [...m, { text: displayReply, isUser: false }]);
        this.chatService.rawHistory.push({ role: 'user', parts: [{ text }] });
        this.chatService.rawHistory.push({ role: 'model', parts: [{ text: res.reply }] }); // Keep raw for Gemini context
        
        if (res.sessionId) this.sessionId.set(res.sessionId);
        this.isTyping.set(false);
        
        // Speak the response aloud!
        this.speakResponse(res.reply);
      },
      error: (err) => {
        const errorMsg = err.error?.error || 'Sorry, I encountered an error connecting to the server.';
        this.messages.update(m => [...m, { text: `Error: ${errorMsg}`, isUser: false }]);
        this.isTyping.set(false);
        this.voiceState.set('idle');
      }
    });
  }
}
