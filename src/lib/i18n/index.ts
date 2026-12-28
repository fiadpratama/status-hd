import { EN_DICTIONARY } from "./en";
import { ID_DICTIONARY } from "./id";
import type { Dictionary, Locale } from "./types";

export {
  LOCALE_COOKIE_NAME,
  saveLocalePreference,
  type Dictionary,
  type Locale,
} from "./types";

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en: EN_DICTIONARY,
  id: ID_DICTIONARY,
};
