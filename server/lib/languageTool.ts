export interface LanguageToolMatch {
  message: string;
  shortMessage?: string;
  offset: number;
  length: number;
  replacements: Array<{ value: string }>;
  context: {
    text: string;
    offset: number;
    length: number;
  };
  rule: {
    id: string;
    description: string;
    category: {
      id: string;
      name: string;
    };
  };
}

export interface LanguageToolResult {
  matches: LanguageToolMatch[];
  degraded?: boolean;
}

export async function checkGrammarWithLanguageTool(
  text: string,
  fetchFn: typeof fetch = fetch
): Promise<LanguageToolResult> {
  if (!text || text.trim().length < 10) {
    return { matches: [] };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const params = new URLSearchParams();
    params.append('text', text);
    params.append('language', 'pt-BR');
    params.append('enabledOnly', 'false');

    const response = await fetchFn('https://api.languagetool.org/v2/check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: params.toString(),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { matches: [], degraded: true };
    }

    const data = (await response.json()) as { matches?: LanguageToolMatch[] };
    return { matches: Array.isArray(data.matches) ? data.matches : [] };
  } catch {
    return { matches: [], degraded: true };
  } finally {
    clearTimeout(timeout);
  }
}
