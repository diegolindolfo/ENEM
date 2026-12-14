import { auth } from '../firebase';

export type EmailNotificationPayload =
  | {
      type: 'essay_graded';
      to: string;
      studentName: string;
      themeTitle: string;
      totalScore: number;
      essayId: string;
    }
  | {
      type: 'new_theme';
      bcc: string[];
      themeTitle: string;
    };

export async function sendEmailNotification(payload: EmailNotificationPayload) {
  try {
    const user = auth.currentUser;
    if (!user) return;
    const token = await user.getIdToken();

    const response = await fetch('/api/send-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => null);
      console.error('Failed to send email notification:', error);
    }
  } catch (error) {
    console.error('Error calling /api/send-email:', error);
  }
}
