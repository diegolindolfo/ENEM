import { auth } from '../firebase';

async function getAuthHeaders() {
  const user = auth.currentUser;
  if (!user) throw new Error("User not authenticated");
  const token = await user.getIdToken();
  const customKey = localStorage.getItem('custom_gemini_api_key');
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
  
  if (customKey) {
    headers['x-api-key'] = customKey;
  }
  
  return headers;
}

export async function preGradeEssay(text: string, themePrompt: string) {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/pre-grade', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, themePrompt }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(errorData?.error || "AI analysis failed");
  }
  return response.json();
}

export async function verifyRepertoire(text: string) {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/verify-repertoire', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(errorData?.error || "Verification failed");
  }
  const data = await response.json();
  return data.result;
}

export async function generateQuickComment(text: string, issue: string) {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/quick-comment', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, issue }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(errorData?.error || "Comment generation failed");
  }
  const data = await response.json();
  return data.comment;
}

export async function analyzeEssayDraft(text: string, themePrompt: string) {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/analyze-essay', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, themePrompt }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(errorData?.error || "Analysis failed");
  }
  return response.json();
}

export async function transcribeImage(base64Data: string, mimeType: string) {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/transcribe', {
    method: 'POST',
    headers,
    body: JSON.stringify({ base64Data, mimeType }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(errorData?.error || "Transcription failed");
  }
  const data = await response.json();
  return data.text;
}

export async function generateRewritePlan(text: string, themePrompt: string, feedback: string, scores: any) {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/rewrite-plan', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, themePrompt, feedback, scores }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(errorData?.error || "Plan generation failed");
  }
  const data = await response.json();
  return data.plan;
}

// Tutor chat — stateless on client, server recreates session per message
export function createTutorChat(text: string, themePrompt: string, feedback: string, scores: any) {
  const context = { text, themePrompt, feedback, scores };
  const history: { role: string; parts: { text: string }[] }[] = [];

  return {
    sendMessage: async ({ message }: { message: string }) => {
      const headers = await getAuthHeaders();
      const response = await fetch('/api/ai/tutor-chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({ message, history, context }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error || "Tutor chat failed");
      }
      const data = await response.json();

      // Track history for multi-turn
      history.push({ role: 'user', parts: [{ text: message }] });
      history.push({ role: 'model', parts: [{ text: data.text }] });

      return data;
    }
  };
}
