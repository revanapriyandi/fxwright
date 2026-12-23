import { t } from '@/lib/i18n';

/** What makes each provider worth choosing, in a few words. */
export const REASONS: Partial<Record<string, string>> = {
  claude: t('With Claude Code, or a key'),
  codex: t('With your ChatGPT plan'),
  openrouter: t('Hundreds of models'),
  openai: t('GPT, with a key'),
  gemini: t('Has a free tier'),
  deepseek: t('Very cheap'),
  xai: t('Grok, with a key'),
  mistral: t('From Europe'),
  groq: t('Very fast'),
  ollama: t('Free and local'),
  custom: t('Your own server'),
};
