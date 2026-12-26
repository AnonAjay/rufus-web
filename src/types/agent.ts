export interface ChatMessage {
  id: string;
  sender: 'user' | 'rufus';
  text: string;
  timestamp: string;
  actions?: string[];
  actionType?: 'speech' | 'action';
  confidence?: number;
  modelUsed?: string;
  accuracy?: string;
  isLive?: boolean;
  authorization?: {
    id: string;
    task: string;
    risk: string;
    status: 'pending' | 'approved' | 'denied';
    initialExpiresInSeconds?: number;
    toolName?: string;
    editableText?: string;
  };
}

export interface AgentChatResponse {
  reply: string;
  model_used: string;
  action_type?: string;
  confidence?: number;
  actions: string[];
  authorization?: ChatMessage['authorization'];
}

export interface AgentVoiceResponse {
  transcript: string;
  reply_text: string;
  model_used: string;
  action_type?: string;
  confidence?: number;
  audio_base64: string;
  audio_mime_type: string;
  actions: string[];
  authorization?: ChatMessage['authorization'];
}

export interface SystemStatus {
  backendOnline: boolean;
  ollamaOnline: boolean;
  lastChecked: string;
}

export interface SessionItem {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  synced: number;
  model_provider?: string;
  model_id?: string;
  message_count?: number;
  last_message?: string;
  last_model?: string;
}
