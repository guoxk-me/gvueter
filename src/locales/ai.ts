import { i18n } from './index';
import zhCN from './zh-CN/ai';
import enUS from './en-US/ai';
import type { AppLocale, LocaleMessages } from './types';

// AI modified: only load panel copy with the async assistant, leaving the launcher in the shell.
const messages = { 'zh-CN': zhCN, 'en-US': enUS } satisfies Record<
  AppLocale,
  LocaleMessages<typeof zhCN>
>;
for (const [locale, ai] of Object.entries(messages)) {
  i18n.global.mergeLocaleMessage(locale, { shell: { ai } });
}
