import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from '../core/services/api.service';
import { Observable } from 'rxjs';

export interface ChatResponse {
  reply: string;
  sessionId?: string;
}

export interface ChatMessage {
  text: string;
  isUser: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private api = inject(ApiService);

  // Global State for Chatbot persistence
  isOpen = signal(false);
  selectedLanguage = signal<string>('auto');
  messages = signal<ChatMessage[]>([
    { text: 'Hello Admin! How can I assist you with the ERP today?', isUser: false }
  ]);
  sessionId = signal<string | undefined>(undefined);
  rawHistory: any[] = [];

  sendMessage(message: string, history: any[] = [], sessionId?: string, language: string = 'auto'): Observable<ChatResponse> {
    return this.api.post<ChatResponse>('chat/message', { message, history, sessionId, language });
  }
}
